import assert from 'node:assert/strict'
import test from 'node:test'
import { has__SAFErequestOrigin } from '../src/lib/requestOriginCore.mjs'

test('allows requests without an Origin header', () =>
{
    assert.equal(has__SAFErequestOrigin({
        origin: null,
        host: 'professorbenjamin.biz',
    }), true)
})

test('allows a public origin matching Host behind a reverse proxy', () =>
{
    assert.equal(has__SAFErequestOrigin({
        origin: 'https://professorbenjamin.biz',
        host: 'professorbenjamin.biz',
    }), true)
})

test('allows a public origin matching X-Forwarded-Host', () =>
{
    assert.equal(has__SAFErequestOrigin({
        origin: 'https://professorbenjamin.biz',
        host: '127.0.0.1:3000',
        forwarded_host: 'professorbenjamin.biz',
    }), true)
})

test('uses only the first forwarded host supplied by the trusted proxy', () =>
{
    assert.equal(has__SAFErequestOrigin({
        origin: 'https://professorbenjamin.biz',
        host: '127.0.0.1:3000',
        forwarded_host: 'professorbenjamin.biz, internal-proxy',
    }), true)
})

test('rejects cross-site and malformed origins', () =>
{
    assert.equal(has__SAFErequestOrigin({
        origin: 'https://attacker.example',
        host: 'professorbenjamin.biz',
    }), false)
    assert.equal(has__SAFErequestOrigin({
        origin: 'not a URL',
        host: 'professorbenjamin.biz',
    }), false)
})
