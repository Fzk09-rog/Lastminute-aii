import { FunctionsHttpError } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

export type AiResult = { text: string; conversationId: string | null; remaining: number; limit: number; model: string }

export async function callAi(body: Record<string, unknown>): Promise<AiResult> {
  const { data, error } = await supabase.functions.invoke("ai", { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const j = await error.context.json()
        throw new Error(j.error ?? "Something went wrong. Please try again.")
      } catch (e) {
        if (e instanceof Error && e.message !== "Unexpected end of JSON input") throw e
      }
    }
    throw new Error("Could not reach the AI service. Please check your connection and try again.")
  }
  return data as AiResult
}
