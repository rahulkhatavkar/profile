import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const { default: worker } = await import(moduleUrl);

const makeEnvironment = (overrides = {}) => ({
  ASSETS: { fetch: async () => new Response('profile') },
  CONTACT_ACCESS_CODE: 'a'.repeat(32),
  PRIVATE_CONTACT_EMAIL: 'private@example.com',
  PRIVATE_CONTACT_PHONE: '+1 555 0100',
  REQUEST_LIMITER: { limit: async () => ({ success: true }) },
  ...overrides
});

const postJson = (path, body) => new Request(`https://profile.test${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body)
});

test('private contact is not returned for an incorrect code', async () => {
  const response = await worker.fetch(
    postJson('/api/private-contact', { code: 'wrong-code' }),
    makeEnvironment()
  );

  assert.equal(response.status, 401);
  assert.doesNotMatch(await response.text(), /private@example\.com|555 0100/);
});

test('private contact is returned only after a valid code', async () => {
  const response = await worker.fetch(
    postJson('/api/private-contact', { code: 'a'.repeat(32) }),
    makeEnvironment()
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    email: 'private@example.com',
    phone: '+1 555 0100'
  });
});

test('access request API has been removed in favor of the hosted form', async () => {
  const response = await worker.fetch(
    postJson('/api/access-requests', {}),
    makeEnvironment()
  );

  assert.equal(response.status, 404);
});