import { createRemoteJWKSet, jwtVerify } from 'jose'

// Keep the provider's signing keys cached with its discovery document.
export function createIdTokenVerifier(
  issuer: string,
  discovery: { issuer: string; jwks_uri: string },
) {
  if (discovery.issuer !== issuer) throw new Error('OIDC issuer mismatch')
  const keys = createRemoteJWKSet(new URL(discovery.jwks_uri))

  return async (token: string, clientId: string): Promise<string> => {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer,
      audience: clientId,
      requiredClaims: ['exp', 'iat', 'sub'],
    })
    // This client has no additional trusted audiences.
    if (
      (Array.isArray(payload.aud) && payload.aud.length !== 1) ||
      (payload.azp !== undefined && payload.azp !== clientId) ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.iat !== 'number' ||
      payload.iat > Date.now() / 1000 + 60
    ) {
      throw new Error('Invalid OIDC ID token claims')
    }
    return payload.sub
  }
}

export function readSiweProof(
  userinfo: { sub: string; siwe_message?: string; siwe_signature?: string },
  subject: string,
) {
  if (!subject || userinfo.sub !== subject) {
    throw new Error('OIDC subject mismatch')
  }
  const { siwe_message: message, siwe_signature: signature } = userinfo
  if (message === undefined && signature === undefined) return null
  if (
    typeof message !== 'string' ||
    !message ||
    typeof signature !== 'string' ||
    !signature
  ) {
    throw new Error('Incomplete SIWE proof')
  }
  return { message, signature }
}
