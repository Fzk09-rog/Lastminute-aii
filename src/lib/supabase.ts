import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && key)

// The anon/publishable key is designed to be public. Your data is protected by Row Level Security in the database.
export const supabase = createClient(url ?? "http://localhost:54321", key ?? "not-configured")
