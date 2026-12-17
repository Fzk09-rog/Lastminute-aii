import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Loader2, Megaphone, Send, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, EmptyState, inputClass } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type A = { id: string; title: string; body: string; audience: string; is_active: boolean; starts_at: string; ends_at: string | null }
const audienceLabel: Record<string, string> = { all: "Everyone", premium: "Premium students", free: "Free students" }

export default function AdminAnnouncements() {
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [audience, setAudience] = useState("all")
  const [days, setDays] = useState("0")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [rows, setRows] = useState<A[]>([])

  const load = useCallback(async () => {
    const { data } = await supabase.from("announcements").select("id, title, body, audience, is_active, starts_at, ends_at").order("created_at", { ascending: false }).limit(50)
    setRows((data as A[]) ?? [])
  }, [])
  useEffect(() => { void load() }, [load])

  async function post(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError("")
    const ends = Number(days) > 0 ? new Date(Date.now() + Number(days) * 86400000).toISOString() : null
    const { error } = await supabase.from("announcements").insert({ title: title.trim(), body: body.trim(), audience, ends_at: ends })
    setBusy(false)
    if (error) return setError(error.message)
    setTitle(""); setBody(""); void load()
  }
  const live = (a: A) => a.is_active && new Date(a.starts_at) <= new Date() && (!a.ends_at || new Date(a.ends_at) > new Date())

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Announcements</h1>
      <Card>
        <form onSubmit={post} className="space-y-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title, e.g. New notes added for Semester 3" aria-label="Title" className={inputClass} />
          <textarea required value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={3} placeholder="Message" aria-label="Message" className={`${inputClass} h-auto py-3`} />
          <div className="grid gap-3 sm:grid-cols-2">
            <select aria-label="Who sees it" value={audience} onChange={(e) => setAudience(e.target.value)} className={inputClass}>{Object.entries(audienceLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <select aria-label="How long" value={days} onChange={(e) => setDays(e.target.value)} className={inputClass}><option value="0">Show until I remove it</option><option value="1">Show for 1 day</option><option value="3">Show for 3 days</option><option value="7">Show for 7 days</option><option value="30">Show for 30 days</option></select>
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Post announcement</Button>
          <p className="text-xs text-slate">Students see it behind the bell icon. They are not emailed or pushed.</p>
        </form>
      </Card>
      {rows.length === 0 ? <EmptyState icon={Megaphone} title="No announcements yet" text="Post one above." /> : (
        <Card className="!p-0"><ul className="divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start gap-3 px-4 py-4 md:px-6">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.title}</p>
                <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[15px] text-slate">{a.body}</p>
                <p className="mt-1 text-xs text-slate">{audienceLabel[a.audience]} · {new Date(a.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}{a.ends_at ? ` to ${new Date(a.ends_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", live(a) ? "bg-success/10 text-success" : "bg-bg text-slate")}>{live(a) ? "Live" : a.is_active ? "Not live" : "Hidden"}</span>
              <Button size="sm" variant="secondary" onClick={async () => { await supabase.from("announcements").update({ is_active: !a.is_active }).eq("id", a.id); void load() }}>{a.is_active ? "Hide" : "Show"}</Button>
              <button onClick={async () => { if (confirm(`Delete "${a.title}"?`)) { await supabase.from("announcements").delete().eq("id", a.id); void load() } }} aria-label={`Delete ${a.title}`} className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul></Card>
      )}
    </div>
  )
}
