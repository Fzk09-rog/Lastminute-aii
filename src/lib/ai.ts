import { FunctionsHttpError } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

export type AiResult = { text: string; conversationId: string | null; remaining: number; limit: number; model: string }

/** Calls the secure "ai" Edge Function and turns server errors into readable messages. */
export async function callAiRaw<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("ai", { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      let message = ""
      try { message = (await error.context.json()).error ?? "" } catch { /* not JSON */ }
      throw new Error(message || "Something went wrong. Please try again.")
    }
    throw new Error("Could not reach the AI service. Please check your connection and try again.")
  }
  return data as T
}

export const callAi = (body: Record<string, unknown>) => callAiRaw<AiResult>(body)
