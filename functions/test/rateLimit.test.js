import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientIp, isRateLimited, trackedCount } from '../lib/rateLimit.js';
import { SECRET } from './helpers.js';

process.env.ALTCHA_SECRET = SECRET;
const { handle } = await import('../contact.js');

test('the edge header wins over a forwarded-for the client can write', () => {
  assert.equal(clientIp({ headers: { 'x-envoy-external-address': '203.0.113.7', 'x-forwarded-for': '1.2.3.4, 100.64.0.1' } }), '203.0.113.7');
  assert.equal(clientIp({ headers: { 'X-Envoy-External-Address': ' 203.0.113.8 ' } }), '203.0.113.8');
});

test('without the edge header, the left-most forwarded-for entry, then "unknown"', () => {
  assert.equal(clientIp({ headers: { 'X-Forwarded-For': '198.51.100.1, 100.64.0.1' } }), '198.51.100.1');
  assert.equal(clientIp({ headers: {} }), 'unknown');
  assert.equal(clientIp({}), 'unknown');
});

test('three requests a minute, then refused', () => {
  const ip = `rl-test-${Math.random()}`;
  assert.deepEqual([1, 2, 3, 4].map(() => isRateLimited(ip)), [false, false, false, true]);
});

test('a flood of addresses cannot grow the table without bound', () => {
  for (let i = 0; i < 12_000; i++) isRateLimited(`flood-${i}`);
  assert.ok(trackedCount() <= 10_000, String(trackedCount()));
  assert.equal(isRateLimited('flood-11999'), false, 'the newest are kept');
});

test('rotating a forged forwarded-for does not get around the limit', async () => {
  const codes = [];
  for (let i = 0; i < 5; i++) {
    const r = await handle({
      httpMethod: 'POST',
      headers: { origin: 'https://lorenzo.loconsole.eu', 'x-envoy-external-address': '192.0.2.55', 'x-forwarded-for': `10.9.9.${i}` },
      body: '{}',
    });
    codes.push(r.statusCode);
  }
  assert.deepEqual(codes, [400, 400, 400, 429, 429]);
});
