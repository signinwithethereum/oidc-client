import { SiweMessage } from '@signinwithethereum/siwe'

interface ProofContext {
  issuer: string
  redirectUri: string
  subject: string
}

// Require the original signed bytes. The 4.1 parser validates calendar dates
// but can accept timestamps that JavaScript Date cannot represent.
export function parseSignedSiwe(
  raw: unknown,
  expected: ProofContext,
): SiweMessage {
  if (typeof raw !== 'string') throw new Error('Expected a signed SIWE string')
  const message = new SiweMessage(raw)
  if (message.prepareMessage() !== raw)
    throw new Error('SIWE message changed during parsing')
  for (const time of [
    message.issuedAt,
    message.expirationTime,
    message.notBefore,
  ]) {
    if (time !== undefined && !Number.isFinite(Date.parse(time))) {
      throw new Error('Invalid SIWE timestamp')
    }
  }
  // Match the provider's signed origin, first resource and eip155 account ID.
  const issuer = new URL(expected.issuer)
  if (
    message.domain !== issuer.host ||
    (message.scheme !== undefined &&
      message.scheme + ':' !== issuer.protocol) ||
    message.uri !== issuer.origin ||
    message.resources?.[0] !== expected.redirectUri ||
    `eip155:${message.chainId}:${message.address}`.toLowerCase() !==
      expected.subject.toLowerCase()
  ) {
    throw new Error('SIWE proof does not match the OIDC login')
  }
  return message
}
