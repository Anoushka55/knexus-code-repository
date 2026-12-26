// The model layer is provider-neutral: configuration is environment only, and
// the request/response format is chat-completions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callLLM, streamLLM, llmConfigured, llmModel } from '../llm.js';
import { costUsd } from '../model-pricing.js';

const ENV = ['LLM_API_URL', 'LLM_API_KEY', 'LLM_MODEL', 'LLM_AUTH_HEADER', 'LLM_EXTRA_HEADERS', 'LLM_PRICE_INPUT_PER_MTOK', 'LLM_PRICE_OUTPUT_PER_MTOK'];
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
const realFetch = globalThis.fetch;
function reset() {
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  globalThis.fetch = realFetch;
}

test('not configured without both URL and key', () => {
  reset(); delete process.env.LLM_API_URL; delete process.env.LLM_API_KEY;
  assert.equal(llmConfigured(), false);
  process.env.LLM_API_URL = 'https://x.test/v1/chat/completions';
  assert.equal(llmConfigured(), false);
  process.env.LLM_API_KEY = 'k';
  assert.equal(llmConfigured(), true);
  reset();
});

test('sends model, system message and bearer key; reads text and usage', async () => {
  process.env.LLM_API_URL = 'https://x.test/v1/chat/completions';
  process.env.LLM_API_KEY = 'secret'; process.env.LLM_MODEL = 'my-model';
  delete process.env.LLM_AUTH_HEADER; delete process.env.LLM_EXTRA_HEADERS;
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ choices: [{ message: { content: 'hello' } }], usage: { prompt_tokens: 7, completion_tokens: 3 } }), { status: 200 });
  };
  const r = await callLLM({ system: 'be brief', messages: [{ role: 'user', content: 'hi' }], maxTokens: 50 });
  assert.equal(seen.url, 'https://x.test/v1/chat/completions');
  assert.equal(seen.init.headers.Authorization, 'Bearer secret');
  assert.equal(seen.body.model, 'my-model');
  assert.deepEqual(seen.body.messages[0], { role: 'system', content: 'be brief' });
  assert.equal(seen.body.max_tokens, 50);
  assert.equal(r.text, 'hello');
  assert.deepEqual(r.usage, { input: 7, output: 3 });
  reset();
});

test('custom auth header and extra headers', async () => {
  process.env.LLM_API_URL = 'https://x.test/chat'; process.env.LLM_API_KEY = 'secret';
  process.env.LLM_AUTH_HEADER = 'api-key'; process.env.LLM_EXTRA_HEADERS = '{"x-charge-code":"ABC"}';
  let headers;
  globalThis.fetch = async (_u, init) => { headers = init.headers; return new Response(JSON.stringify({ choices: [{ message: { content: '' } }] }), { status: 200 }); };
  await callLLM({ messages: [{ role: 'user', content: 'x' }] });
  assert.equal(headers['api-key'], 'secret');
  assert.equal(headers.Authorization, undefined);
  assert.equal(headers['x-charge-code'], 'ABC');
  reset();
});

test('provider errors surface with status and message', async () => {
  process.env.LLM_API_URL = 'https://x.test/chat'; process.env.LLM_API_KEY = 'k';
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'bad key' } }), { status: 401 });
  await assert.rejects(() => callLLM({ messages: [{ role: 'user', content: 'x' }] }), (e) => e.status === 401 && /bad key/.test(e.message));
  reset();
});

test('streams text chunks and reports usage', async () => {
  process.env.LLM_API_URL = 'https://x.test/chat'; process.env.LLM_API_KEY = 'k';
  const sse = [
    'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n',
    'data: {"choices":[],"usage":{"prompt_tokens":5,"completion_tokens":2}}\n\n',
    'data: [DONE]\n\n',
  ].join('');
  globalThis.fetch = async () => new Response(sse, { status: 200 });
  let usage; let out = '';
  for await (const t of streamLLM({ messages: [{ role: 'user', content: 'x' }], onUsage: (u) => { usage = u; } })) out += t;
  assert.equal(out, 'Hello');
  assert.deepEqual(usage, { input: 5, output: 2 });
  reset();
});

test('spend: table price, env override, and zero for unknown models', () => {
  reset();
  assert.equal(llmModel(), 'gpt-4o');
  assert.ok(costUsd('gpt-4o', 1_000_000, 0) > 0);
  assert.equal(costUsd('unknown-model', 1000, 1000), 0);
  process.env.LLM_PRICE_INPUT_PER_MTOK = '1'; process.env.LLM_PRICE_OUTPUT_PER_MTOK = '2';
  assert.equal(costUsd('unknown-model', 1_000_000, 1_000_000), 3);
  reset();
});
