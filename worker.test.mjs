import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const { default: worker } = await import(moduleUrl);

const makeEnvironment = (overrides = {}) => ({
  ASSETS: { fetch: async () => new Response('profile') },
  CONTACT_ACCESS_CODE: 'a'.repeat(32),
  NOTIFICATION_EMAIL: 'owner@example.com',
  PRIVATE_CONTACT_EMAIL: 'private@example.com',
  PRIVATE_CONTACT_PHONE: '+1 555 0100',
  REQUEST_LIMITER: { limit: async () => ({ success: true }) },
  RESEND_API_KEY: 'test-key',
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

test('access request sends a notification with the requester details', async () => {
  const originalFetch = globalThis.fetch;
  let sentEmail;
  globalThis.fetch = async (_url, options) => {
    sentEmail = JSON.parse(options.body);
    return new Response('{}', { status: 200 });
  };

  try {
    const response = await worker.fetch(
      postJson('/api/access-requests', {
        name: 'Recruiter',
        email: 'recruiter@example.com',
        message: 'Interested in the profile.',
        website: ''
      }),
      makeEnvironment()
    );

    assert.equal(response.status, 200);
    assert.deepEqual(sentEmail.to, ['owner@example.com']);
    assert.match(sentEmail.text, /recruiter@example\.com/);
    assert.match(sentEmail.text, /Interested in the profile\./);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('request endpoint rejects traffic over its rate limit', async () => {
  const response = await worker.fetch(
    postJson('/api/access-requests', {
      name: 'Recruiter',
      email: 'recruiter@example.com',
      message: '',
      website: ''
    }),
    makeEnvironment({ REQUEST_LIMITER: { limit: async () => ({ success: false }) } })
  );

  assert.equal(response.status, 429);
});

test('request endpoint stays disabled without email configuration', async () => {
  const response = await worker.fetch(
    postJson('/api/access-requests', {
      name: 'Recruiter',
      email: 'recruiter@example.com',
      message: '',
      website: ''
    }),
    makeEnvironment({ RESEND_API_KEY: '' })
  );

  assert.equal(response.status, 503);
});