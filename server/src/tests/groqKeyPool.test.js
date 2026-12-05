process.env.PGLITE_DATA_DIR = 'memory://';

import assert from 'assert';
import { z } from 'zod';
import { env, parseGroqApiKeys } from '../config/env.js';
import { GroqKeyPool, groqKeyPool, maskApiKey } from '../services/ai/groqKeyPool.js';
import { requestStructuredJSON, transcribeAudioBuffer } from '../services/ai/groqClient.js';
import { createApp } from '../index.js';
import { closeDb } from '../db/pool.js';

console.log('1. Verifying env parsing & backward compatibility...');
assert.deepStrictEqual(
  parseGroqApiKeys('  gsk_valid_alpha_1111 , , gsk_valid_bravo_2222  ', 'gsk_single_fallback_9999'),
  ['gsk_valid_alpha_1111', 'gsk_valid_bravo_2222']
);
assert.deepStrictEqual(
  parseGroqApiKeys('', '  gsk_single_fallback_9999  '),
  ['gsk_single_fallback_9999']
);
assert.deepStrictEqual(
  parseGroqApiKeys('gsk_key_pertama,gsk_key_kedua,gsk_key_ketiga', 'your_groq_api_key_here'),
  []
);

// Loaded from server/.env
assert.strictEqual(env.HAS_GROQ_KEY, true);
assert.strictEqual(env.GROQ_API_KEYS.length, 2);
assert.strictEqual(groqKeyPool.size(), 2);

console.log('2. Verifying safe key masking & Round-Robin rotation...');
const rawKeys = [
  'gsk_secret_key_number_one_AAAA',
  'gsk_secret_key_number_two_BBBB',
  'gsk_secret_key_number_three_CCCC',
];
assert.strictEqual(maskApiKey(rawKeys[0], 0), 'Key #1 (...AAAA)');
assert.ok(!maskApiKey(rawKeys[0], 0).includes('gsk_secret'));

let fakeNow = 1_000_000;
const capturedLogs = [];
const mockLogger = {
  warn: (msg) => capturedLogs.push(msg),
  info: (msg) => capturedLogs.push(msg),
};

const pool = new GroqKeyPool(rawKeys, {
  rateLimitCooldownMs: 60_000,
  quotaCooldownMs: 120_000,
  authCooldownMs: 300_000,
  nowFn: () => fakeNow,
  logger: mockLogger,
});

const usedOrder = [];
for (let i = 0; i < 4; i++) {
  const res = await pool.fetchWithRotation({
    context: 'test:rr',
    requestFn: async (apiKey) => {
      usedOrder.push(apiKey);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.strictEqual(res.ok, true);
}
assert.deepStrictEqual(usedOrder, [rawKeys[0], rawKeys[1], rawKeys[2], rawKeys[0]]);

console.log('3. Verifying HTTP 429 cooldown + automatic fallback + 401/403 failover & safe logs...');
// Next RR index is Key #2 (index 1). Simulate Key #2 hitting 429 and Key #3 hitting 401, falling back to Key #1!
const failoverCalls = [];
const failoverRes = await pool.fetchWithRotation({
  context: 'chat:llama-3.3-70b-versatile',
  requestFn: async (apiKey) => {
    failoverCalls.push(apiKey);
    if (apiKey === rawKeys[1]) {
      return new Response(
        JSON.stringify({ error: { message: 'Rate limit reached for model', code: 'rate_limit_exceeded' } }),
        { status: 429 }
      );
    }
    if (apiKey === rawKeys[2]) {
      return new Response(
        JSON.stringify({ error: { message: 'Invalid API Key', code: 'invalid_api_key' } }),
        { status: 401 }
      );
    }
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"score":95}' } }] }), {
      status: 200,
    });
  },
});

assert.strictEqual(failoverRes.ok, true);
assert.deepStrictEqual(failoverCalls, [rawKeys[1], rawKeys[2], rawKeys[0]]);
assert.strictEqual(pool.getStats().activeKeys, 1);
assert.strictEqual(pool.getStats().coolingDownKeys, 2);

// Subsequent request during cooldown must bypass Key #2 and Key #3 and go straight to Key #1
const duringCooldownCalls = [];
await pool.fetchWithRotation({
  context: 'chat:during-cooldown',
  requestFn: async (apiKey) => {
    duringCooldownCalls.push(apiKey);
    return new Response('{}', { status: 200 });
  },
});
assert.deepStrictEqual(duringCooldownCalls, [rawKeys[0]]);

// Advance clock by 61 seconds: Key #2 (60s 429 cooldown) recovers, Key #3 (300s 401 cooldown) stays in cooldown
fakeNow += 61_000;
assert.strictEqual(pool.getStats().activeKeys, 2);

// Ensure full secret keys NEVER appear in any log line
for (const line of capturedLogs) {
  for (const secret of rawKeys) {
    assert.ok(!line.includes(secret), `Log leaked secret key: ${line}`);
  }
}
assert.ok(capturedLogs.some((l) => l.includes('Key #2 (...BBBB)') && l.includes('Switching to Key #3 (...CCCC)')));
assert.ok(capturedLogs.some((l) => l.includes('Key #3 (...CCCC)') && l.includes('Switching to Key #1 (...AAAA)')));

console.log('4. Verifying requestStructuredJSON & transcribeAudioBuffer integration with fallback...');
const originalFetch = globalThis.fetch;
try {
  const clientPool = new GroqKeyPool([rawKeys[0], rawKeys[1]], {
    nowFn: () => fakeNow,
    logger: mockLogger,
  });

  let chatCallCount = 0;
  globalThis.fetch = async (_url, options) => {
    chatCallCount += 1;
    const auth = options.headers?.Authorization || '';
    if (auth === `Bearer ${rawKeys[0]}`) {
      return new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 });
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: JSON.stringify({ summary: 'Rotated OK' }) } }] }),
      { status: 200 }
    );
  };

  const jsonRes = await requestStructuredJSON({
    systemPrompt: 'Test system',
    userPrompt: 'Test user',
    schema: z.object({ summary: z.string() }),
    keyPool: clientPool,
  });
  assert.strictEqual(jsonRes.ok, true);
  assert.strictEqual(jsonRes.data.summary, 'Rotated OK');
  assert.strictEqual(chatCallCount, 2);

  // Reset pool with 2 keys where first Whisper call hits 403 and second succeeds
  const whisperPool = new GroqKeyPool([rawKeys[0], rawKeys[1]], {
    nowFn: () => fakeNow,
    logger: mockLogger,
  });
  let whisperCallCount = 0;
  globalThis.fetch = async (_url, options) => {
    whisperCallCount += 1;
    const auth = options.headers?.Authorization || '';
    if (auth === `Bearer ${rawKeys[0]}`) {
      return new Response(JSON.stringify({ error: { message: 'Forbidden key' } }), { status: 403 });
    }
    return new Response(JSON.stringify({ text: 'Halo rekruter AI' }), { status: 200 });
  };

  const whisperRes = await transcribeAudioBuffer({
    buffer: Buffer.from('fake-audio'),
    language: 'id',
    keyPool: whisperPool,
  });
  assert.strictEqual(whisperRes.ok, true);
  assert.strictEqual(whisperRes.text, 'Halo rekruter AI');
  assert.strictEqual(whisperCallCount, 2);
} finally {
  globalThis.fetch = originalFetch;
}

console.log('5. Verifying /api/health endpoint with active 2-key pool...');
const app = await createApp();
const server = await new Promise((resolve) => {
  const s = app.listen(0, () => resolve(s));
});

try {
  const port = server.address().port;
  const res = await fetch(`http://127.0.0.1:${port}/api/health`);
  const payload = await res.json();
  assert.strictEqual(res.status, 200);
  assert.strictEqual(payload.success, true);
  assert.strictEqual(payload.data.status, 'ok');
  assert.strictEqual(payload.data.aiConfigured, true);
  assert.strictEqual(payload.data.aiKeyPool.totalKeys, 2);
  assert.strictEqual(payload.data.aiKeyPool.activeKeys, 2);
  assert.strictEqual(payload.data.aiKeyPool.coolingDownKeys, 0);
  console.log('   /api/health response:', JSON.stringify(payload.data));
} finally {
  server.close();
  await closeDb();
}

console.log('ALL GROQ MULTI-KEY ROTATION & HEALTH VERIFICATION TESTS PASSED!');
