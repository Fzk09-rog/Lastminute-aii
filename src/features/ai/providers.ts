// Names change often: the admin page's "Find models" button reads each provider's live list.
// Plain-language info shown on the Admin > AI settings page. Model names and free limits change often: always check the provider's own page.
export const PROVIDER_INFO: Record<string, { label: string; secret: string; getKey: string; suggested: string; note: string; prefer: RegExp[] }> = {
  openrouter: { label: "OpenRouter", secret: "OPENROUTER_API_KEY", getKey: "openrouter.ai/keys", suggested: "openrouter/free", note: "Free models: about 50 requests a day for the whole account (1,000 after buying $10 of credits). Free model names end in :free.", prefer: [/^openrouter\/free$/, /llama.*70b.*:free$/, /gemma.*:free$/] },
  groq: { label: "Groq", secret: "GROQ_API_KEY", getKey: "console.groq.com/keys", suggested: "llama-3.3-70b-versatile", note: "Very fast. The free tier has per-minute and per-day limits that differ by model.", prefer: [/gpt-oss-120b/, /llama-3\.3-70b/, /llama-4/, /qwen.*32b/, /llama.*70b/] },
  nvidia: { label: "NVIDIA NIM", secret: "NVIDIA_API_KEY", getKey: "build.nvidia.com (key starts with nvapi-)", suggested: "meta/llama-3.3-70b-instruct", note: "Around 40 requests a minute per key. NVIDIA presents the free API as a development trial, so read its terms before charging students. Some accounts get slow replies, so use Test.", prefer: [/nemotron.*super/, /llama-3\.3-nemotron/, /llama-3\.1-70b/, /llama-4/, /gpt-oss-120b/] },
  gemini: { label: "Google Gemini", secret: "GEMINI_API_KEY", getKey: "aistudio.google.com/apikey", suggested: "gemini-2.5-flash", note: "Generous free tier, but on the free tier Google may use prompts to improve its products.", prefer: [/^gemini-[\d.]+-flash$/, /^gemini-[\d.]+-flash-lite$/] },
  cerebras: { label: "Cerebras", secret: "CEREBRAS_API_KEY", getKey: "cloud.cerebras.ai", suggested: "gpt-oss-120b", note: "Very fast. Its model list changes often, so use Test and check the exact model name in your Cerebras dashboard.", prefer: [/gpt-oss-120b/, /llama.*70b/, /qwen.*(235b|32b)/] },
  mistral: { label: "Mistral", secret: "MISTRAL_API_KEY", getKey: "console.mistral.ai", suggested: "mistral-small-latest", note: "The free plan needs phone verification and may require allowing your data to be used for training.", prefer: [/^mistral-small-latest$/, /^mistral-medium-latest$/, /^mistral-large-latest$/] },
}
export const PROVIDER_IDS = Object.keys(PROVIDER_INFO)

/** Pick a sensible chat model from a live list: first preference that matches, newest version, avoiding preview/tiny models when possible. */
export function suggestModel(provider: string, models: string[]): string | null {
  const bad = /preview|experimental|exp\b|thinking|-8b|-1b|-3b|mini$|nano/i
  const pool = models.some((m) => !bad.test(m)) ? models.filter((m) => !bad.test(m)) : models
  for (const re of PROVIDER_INFO[provider]?.prefer ?? []) {
    const hits = pool.filter((m) => re.test(m))
    if (hits.length) return hits[hits.length - 1]
  }
  return null
}
