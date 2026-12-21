import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import {
  createIdTokenVerifier,
  readSiweProof,
} from '../server/utils/id-token.ts'

const subject = 'eip155:1:0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'
const clientId = 'example-client'

test('validates ID tokens against the configured issuer and its signing keys', async (t) => {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const key = { ...(await exportJWK(publicKey)), kid: 'one', alg: 'RS256' }
  const server = createServer((_, response) => {
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({ keys: [key] }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const issuer = `http://127.0.0.1:${server.address().port}`
  const discovery = { issuer, jwks_uri: issuer + '/jwks' }
  assert.throws(() => createIdTokenVerifier('https://other.example', discovery))
  const verify = createIdTokenVerifier(issuer, discovery)
  const now = Math.floor(Date.now() / 1000)
  async function sign(overrides, signer = privateKey) {
    return new SignJWT({
      iss: issuer,
      sub: subject,
      aud: clientId,
      iat: now,
      exp: now + 300,
      ...overrides,
    })
      .setProtectedHeader({ alg: 'RS256', kid: key.kid })
      .sign(signer)
  }
  assert.equal(await verify(await sign({}), clientId), subject)
  const other = await generateKeyPair('RS256')
  await assert.rejects(verify(await sign({}, other.privateKey), clientId))
  for (const claims of [
    { iss: issuer + '/other' },
    { aud: 'other' },
    { aud: [clientId, 'other'] },
    { azp: 'other' },
    { sub: '' },
    { sub: undefined },
    { exp: now - 1 },
    { exp: undefined },
    { iat: undefined },
    { iat: now + 120 },
  ]) {
    await assert.rejects(
      verify(await sign(claims), clientId),
      JSON.stringify(claims),
    )
  }
})

test('checks UserInfo subject even when no SIWE proof was requested', () => {
  assert.equal(readSiweProof({ sub: subject }, subject), null)
  const info = { sub: subject, siwe_message: 'text', siwe_signature: '0x01' }
  assert.deepEqual(readSiweProof(info, subject), {
    message: 'text',
    signature: '0x01',
  })
  for (const sub of [undefined, subject.toLowerCase(), 'other']) {
    assert.throws(() => readSiweProof({ sub }, subject), /subject/)
    assert.throws(() => readSiweProof({ ...info, sub }, subject), /subject/)
  }
  for (const field of ['siwe_message', 'siwe_signature']) {
    for (const value of [undefined, '', false, null]) {
      assert.throws(
        () => readSiweProof({ ...info, [field]: value }, subject),
        /Incomplete/,
      )
    }
  }
})
