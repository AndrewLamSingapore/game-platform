import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyP4ELocalTarget } from '../scripts/tabletop-auth-edge-verification.mjs';

test('P4E client integration accepts only a loopback CLI stack with distinct JWT keys', () => {
  const publicKey = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.fixture';
  const secretKey = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.fixture';
  assert.doesNotThrow(() => verifyP4ELocalTarget('http://127.0.0.1:54321', publicKey, secretKey));
  for (const url of ['https://vtrfgckzpjgtmqsnumur.supabase.co',
    'https://bksyjvppcwfgwoelnyvp.supabase.co', 'http://localhost:54321',
    'http://127.0.0.1.evil.test:54321', 'http://127.0.0.1:54321/path']) {
    assert.throws(() => verifyP4ELocalTarget(url, publicKey, secretKey), /ephemeral CLI/);
  }
  assert.throws(() => verifyP4ELocalTarget('http://127.0.0.1:54321', publicKey, publicKey), /ephemeral CLI/);
  assert.throws(() => verifyP4ELocalTarget('http://127.0.0.1:54321', 'sb_publishable_live', secretKey), /ephemeral CLI/);
});
