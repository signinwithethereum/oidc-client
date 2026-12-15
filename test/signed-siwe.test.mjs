import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSignedSiwe } from '../server/utils/signed-siwe.ts'

const context = {
  issuer: 'https://example.com/',
  redirectUri: 'https://client.example/callback',
  subject: 'eip155:1:0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
}
const prefix = `example.com wants you to sign in with your Ethereum account:
0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2


URI: https://example.com
Version: 1
Chain ID: 1
Nonce: 12345678
Issued At: 2024-02-29T12:00:00Z`
const resources = `\nResources:\n- ${context.redirectUri}`
const raw = prefix + resources

test('only accepts the original signed string', () => {
  const message = parseSignedSiwe(raw, context)
  assert.equal(message.prepareMessage(), raw)
  assert.throws(() => parseSignedSiwe({ ...message }, context))
})

test('binds the signed proof to the configured issuer, redirect and subject', () => {
  for (const text of [
    raw.replace('example.com wants', 'other.example wants'),
    'http://' + raw,
    raw.replace('URI: https://example.com', 'URI: https://other.example'),
    prefix,
    raw.replace(context.redirectUri, 'https://other.example/callback'),
    raw.replace('Chain ID: 1', 'Chain ID: 10'),
  ]) {
    assert.throws(() => parseSignedSiwe(text, context), /does not match/)
  }
  assert.throws(
    () =>
      parseSignedSiwe(raw, {
        ...context,
        subject: 'eip155:1:0x0000000000000000000000000000000000000001',
      }),
    /does not match/,
  )
})

test('all supplied timestamps must represent instants', () => {
  const unsupported = '2016-12-31T23:59:60Z'
  assert.throws(() =>
    parseSignedSiwe(raw.replace('2024-02-29T12:00:00Z', unsupported), context),
  )
  for (const field of ['Expiration Time', 'Not Before']) {
    assert.throws(() =>
      parseSignedSiwe(
        `${prefix}\n${field}: ${unsupported}${resources}`,
        context,
      ),
    )
    const valid = `${prefix}\n${field}: 2024-02-29T13:00:00.010+01:00${resources}`
    assert.equal(parseSignedSiwe(valid, context).prepareMessage(), valid)
  }
})
