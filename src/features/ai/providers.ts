// Plain-language info shown on the Admin > AI settings page. Model names and free limits change often: always check the provider's own page.
export const PROVIDER_INFO: Record<string, { label: string; secret: string; getKey: string; suggested: string; note: string }> = {
  openrouter: { label: "OpenRouter", secret: "OPENROUTER_API_KEY", getKey: "openrouter.ai/keys", suggested: "openrouter/free", note: "Free models: about 50 requests a day for the whole account (1,000 after buying $10 of credits). Free model names end in :free." },
  groq: { label: "Groq", secret: "GROQ_API_KEY", getKey: "console.groq.com/keys", suggested: "llama-3.3-70b-versatile", note: "Very fast. The free tier has per-minute and per-day limits that differ by model." },
  nvidia: { label: "NVIDIA NIM", secret: "NVIDIA_API_KEY", getKey: "build.nvidia.com (key starts with nvapi-)", suggested: "meta/llama-3.3-70b-instruct", note: "Around 40 requests a minute per key. NVIDIA presents the free API as a development trial, so read its terms before charging students. Some accounts get slow replies, so use Test." },
  gemini: { label: "Google Gemini", secret: "GEMINI_API_KEY", getKey: "aistudio.google.com/apikey", suggested: "gemini-2.5-flash", note: "Generous free tier, but on the free tier Google may use prompts to improve its products." },
  cerebras: { label: "Cerebras", secret: "CEREBRAS_API_KEY", getKey: "cloud.cerebras.ai", suggested: "gpt-oss-120b", note: "Very fast. Its model list changes often, so use Test and check the exact model name in your Cerebras dashboard." },
  mistral: { label: "Mistral", secret: "MISTRAL_API_KEY", getKey: "console.mistral.ai", suggested: "mistral-small-latest", note: "The free plan needs phone verification and may require allowing your data to be used for training." },
}
export const PROVIDER_IDS = Object.keys(PROVIDER_INFO)
