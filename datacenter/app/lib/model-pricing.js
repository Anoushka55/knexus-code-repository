// lib/model-pricing.js — list prices per million tokens, for cost telemetry.
//
// The model is set by LLM_MODEL, so pricing is configuration too. Either add
// the model to the table below, or set LLM_PRICE_INPUT_PER_MTOK and
// LLM_PRICE_OUTPUT_PER_MTOK (USD) and they apply to whichever model is in use.
// A model with no price records zero cost, never a wrong one.
export const MODEL_PRICES_USD_PER_MTOK = {
  'gpt-4o': { input: 2.5, output: 10 },
};

function priceFor(model) {
  const input = Number(process.env.LLM_PRICE_INPUT_PER_MTOK);
  const output = Number(process.env.LLM_PRICE_OUTPUT_PER_MTOK);
  if (input > 0 && output > 0) return { input, output };
  return MODEL_PRICES_USD_PER_MTOK[model];
}

export function costUsd(model, inputTokens, outputTokens) {
  const p = priceFor(model);
  if (!p) return 0;
  return Math.round(((inputTokens * p.input + outputTokens * p.output) / 1e6) * 1e6) / 1e6;
}
