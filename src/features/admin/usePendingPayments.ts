import { useEffect, useRef, useState } from "react"
import { supabase } from "@/lib/supabase"

function beep() {
  try {
    const ctx = new AudioContext()
    ;[0, 0.28].forEach((delay) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.connect(g); g.connect(ctx.destination); o.frequency.value = 880
      const t = ctx.currentTime + delay
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      o.start(t); o.stop(t + 0.25)
    })
  } catch { /* sound is optional */ }
}

/** Live count of payments waiting for the admin. Beeps and flashes the tab title when a new one arrives. */
export function usePendingPayments() {
  const [count, setCount] = useState(0)
  const [flash, setFlash] = useState(false)
  const last = useRef<number | null>(null)

  useEffect(() => {
    const original = document.title
    async function refresh() {
      const { count: c } = await supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "submitted")
      const n = c ?? 0
      if (last.current !== null && n > last.current) {
        beep(); setFlash(true)
        document.title = "💰 New payment to verify"
      }
      last.current = n
      setCount(n)
    }
    void refresh()
    const channel = supabase.channel("admin-payments-alert")
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => void refresh())
      .subscribe()
    const poll = setInterval(() => void refresh(), 30000)   // safety net if realtime is blocked
    return () => { void supabase.removeChannel(channel); clearInterval(poll); document.title = original }
  }, [])

  const dismiss = () => { setFlash(false); document.title = "LastMinute AI | Exam preparation for college students" }
  return { count, flash, dismiss }
}
