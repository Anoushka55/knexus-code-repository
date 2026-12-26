// lib/llm.js — the only place the platform talks to the model.
//
// Server-only. Calls any chat-completions style API (the request and response
// format used by OpenAI, Azure OpenAI and most gateways). Every API route and
// server helper goes through callLLM / streamLLM, so switching provider is a
// configuration change, not a code change.
//
// Configuration (environment variables, never in code):
//   LLM_API_URL      full chat-completions endpoint
//                    e.g. https://api.openai.com/v1/chat/completions
//   LLM_API_KEY      the API key
//   LLM_MODEL        model or deployment name, default gpt-4o
//   LLM_AUTH_HEADER  header that carries the key, default Authorization
//                    (sent as "Bearer <key>"). For any other header name,
//                    for example api-key, the key is sent as is.
//   LLM_EXTRA_HEADERS  optional JSON object of extra headers, for gateways that
//                    need more than a key, e.g. {"x-charge-code":"ABC123"}
//
// TLS: certificate verification stays ON. If the corporate proxy re-signs
// traffic, point Node at the corporate root with NODE_EXTRA_CA_CERTS.

export const DEFAULT_MODEL = 'gpt-4o';

export const llmModel = () => process.env.LLM_MODEL || DEFAULT_MODEL;

/** True when the endpoint and key are present. */
export const llmConfigured = () => Boolean(process.env.LLM_API_URL && process.env.LLM_API_KEY);

export const LLM_NOT_CONFIGURED = 'LLM_API_URL and LLM_API_KEY must be set on the server.';

const endpoint = () => process.env.LLM_API_URL;

function headers() {
  if (!llmConfigured()) throw Object.assign(new Error(LLM_NOT_CONFIGURED), { status: 500 });
  const name = process.env.LLM_AUTH_HEADER || 'Authorization';
  const key = process.env.LLM_API_KEY;
  let extra = {};
  if (process.env.LLM_EXTRA_HEADERS) {
    try { extra = JSON.parse(process.env.LLM_EXTRA_HEADERS); } catch { throw Object.assign(new Error('LLM_EXTRA_HEADERS must be a JSON object.'), { status: 500 }); }
  }
  return {
    'Content-Type': 'application/json',
    [name]: name.toLowerCase() === 'authorization' ? `Bearer ${key}` : key,
    ...extra,
  };
}

function buildBody({ system, messages, maxTokens, temperature, json, stream }) {
  const msgs = [...(system ? [{ role: 'system', content: system }] : []), ...messages];
  return {
    model: llmModel(),
    messages: msgs,
    ...(maxTokens ? { max_tokens: maxTokens } : {}),
    ...(temperature !== undefined ? { temperature } : {}),
    ...(json ? { response_format: { type: 'json_object' } } : {}),
    ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
  };
}

async function failure(res) {
  const body = await res.json().catch(() => ({}));
  const message = body?.error?.message || body?.message || `Model service error (${res.status})`;
  return Object.assign(new Error(message), { status: res.status });
}

/**
 * One request, one answer.
 * @param {{system?:string, messages:{role:string,content:string}[], maxTokens?:number,
 *          temperature?:number, json?:boolean}} opts
 * @returns {Promise<{text:string, usage:{input:number, output:number}, model:string}>}
 */
export async function callLLM(opts) {
  const res = await fetch(endpoint(), { method: 'POST', headers: headers(), body: JSON.stringify(buildBody(opts)) });
  if (!res.ok) throw await failure(res);
  const data = await res.json();
  return {
    text: data.choices?.[0]?.message?.content ?? '',
    usage: { input: data.usage?.prompt_tokens ?? 0, output: data.usage?.completion_tokens ?? 0 },
    model: llmModel(),
  };
}

/**
 * Streaming variant. Yields text chunks; the final value (the generator's
 * return) is the usage record: `const r = yield* streamLLM(...)` or read it
 * from the `onUsage` callback.
 */
export async function* streamLLM({ onUsage, ...opts }) {
  const res = await fetch(endpoint(), {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(buildBody({ ...opts, stream: true })),
  });
  if (!res.ok) throw await failure(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const usage = { input: 0, output: 0 };
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      let parsed;
      try { parsed = JSON.parse(payload); } catch { continue; }
      if (parsed.usage) {
        usage.input = parsed.usage.prompt_tokens ?? usage.input;
        usage.output = parsed.usage.completion_tokens ?? usage.output;
      }
      const delta = parsed.choices?.[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
  onUsage?.(usage);
  return usage;
}

/**
 * Convenience for server helpers that only need the text back.
 * @param {{prompt:string, system?:string, maxTokens?:number, temperature?:number, json?:boolean}} opts
 * @returns {Promise<string>}
 */
export async function callModelServer({ prompt, system, maxTokens = 1024, temperature, json }) {
  const { text } = await callLLM({ system, messages: [{ role: 'user', content: prompt }], maxTokens, temperature, json });
  return text;
}
