import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "@/lib/supabase"

export type Quota = { tier: "free" | "premium"; features: Record<string, { used: number; limit: number; period?: "day" | "week" }> }

export function useQuota() {
  const [quota, setQuota] = useState<Quota | null>(null)
  const refresh = useCallback(async () => {
    const { data } = await supabase.rpc("get_ai_quota")
    if (data) setQuota(data as Quota)
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  return { quota, refresh }
}

export function QuotaBadge({ quota, feature, noun }: { quota: Quota | null; feature: string; noun: string }) {
  const q = quota?.features[feature]
  if (!q) return null
  if (q.limit === 0) return <Link to="/app/subscription" className="rounded-full bg-warning/15 px-3 py-1 text-xs font-medium text-[#8a6212] underline">Premium feature. Upgrade</Link>
  const left = Math.max(q.limit - q.used, 0)
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium ${left === 0 ? "bg-red-50 text-red-700" : "bg-violet-soft text-violet"}`}>
      {noun === "left" ? `${left} of ${q.limit} left` : `${left} of ${q.limit} ${noun} left ${q.period === "week" ? "this week" : "today"}`}
    </span>
  )
}
