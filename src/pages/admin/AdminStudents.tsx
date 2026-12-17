import { useCallback, useEffect, useState } from "react"
import { Crown, Loader2, Search, ShieldCheck } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, EmptyState, inputClass } from "@/components/ui/misc"
import { Users } from "lucide-react"

type S = { user_id: string; full_name: string; email: string; phone: string | null; joined_at: string; university_name: string | null; course_name: string | null; semester_name: string | null; premium_until: string | null; is_admin: boolean; total: number }
const PAGE = 25
const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })

function Row({ s, onChanged }: { s: S; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(30)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function grant() {
    setBusy(true); setError("")
    const { error } = await supabase.rpc("admin_grant_premium", { p_user: s.user_id, p_days: days, p_note: note })
    setBusy(false)
    if (error) return setError(error.message)
    setOpen(false); setNote(""); onChanged()
  }
  async function cancel() {
    if (!confirm(`Remove Premium from ${s.full_name || s.email}? It ends immediately.`)) return
    const { error } = await supabase.rpc("admin_cancel_premium", { p_user: s.user_id })
    if (error) setError(error.message); else onChanged()
  }

  return (
    <li className="px-4 py-4 md:px-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-medium">{s.full_name || "(no name)"}
            {s.is_admin && <span className="inline-flex items-center gap-1 rounded-md bg-navy px-2 py-0.5 text-xs text-white"><ShieldCheck className="h-3 w-3" />Admin</span>}
            {s.premium_until ? <span className="inline-flex items-center gap-1 rounded-md bg-warning/15 px-2 py-0.5 text-xs text-[#8a6212]"><Crown className="h-3 w-3" />Premium until {date(s.premium_until)}</span> : <span className="rounded-md bg-bg px-2 py-0.5 text-xs text-slate">Free</span>}
          </p>
          <p className="truncate text-sm text-slate">{s.email}{s.phone ? ` · ${s.phone}` : ""}</p>
          <p className="truncate text-sm text-slate">{s.course_name ? `${s.course_name} · ${s.semester_name} · ${s.university_name}` : "Has not finished setup"} · joined {date(s.joined_at)}</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setOpen((o) => !o)}>Give Premium</Button>
          {s.premium_until && <Button size="sm" variant="ghost" onClick={() => void cancel()}>Remove</Button>}
        </div>
      </div>
      {open && (
        <div className="mt-3 flex flex-col gap-3 rounded-xl bg-bg p-3 sm:flex-row sm:items-end">
          <div><label className="mb-1 block text-xs font-medium text-slate">Days</label>
            <select aria-label="Days of Premium" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-11 rounded-xl border border-line bg-white px-3">{[7, 30, 90, 183, 365].map((d) => <option key={d} value={d}>{d} days</option>)}</select></div>
          <div className="flex-1"><label className="mb-1 block text-xs font-medium text-slate">Reason (saved in the audit log)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="e.g. scholarship, tester, refund" className="h-11 w-full rounded-xl border border-line bg-white px-3" /></div>
          <Button onClick={() => void grant()} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Confirm</Button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </li>
  )
}

export default function AdminStudents() {
  const [search, setSearch] = useState("")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<S[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => { const t = setTimeout(() => { setQ(search); setPage(0) }, 350); return () => clearTimeout(t) }, [search])
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_students", { p_search: q || null, p_limit: PAGE, p_offset: page * PAGE })
    setError(error?.message ?? ""); setRows((data as S[]) ?? []); setLoading(false)
  }, [q, page])
  useEffect(() => { setLoading(true); void load() }, [load])
  const total = rows[0]?.total ?? 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h1 className="text-2xl font-bold md:text-3xl">Students</h1>{total > 0 && <p className="text-sm text-slate">{total} total</p>}</div>
      <label className="relative block"><span className="sr-only">Search students</span><Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email or phone" className={`${inputClass} pl-10`} /></label>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? <div className="grid h-32 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div> : rows.length === 0 ? <EmptyState icon={Users} title="No students found" text={q ? "Try a different search." : "Students appear here after they sign up."} /> : (
        <>
          <Card className="!p-0"><ul className="divide-y divide-line">{rows.map((s) => <Row key={s.user_id} s={s} onChanged={() => void load()} />)}</ul></Card>
          <div className="flex items-center justify-between">
            <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span className="text-sm text-slate">Page {page + 1} of {Math.max(Math.ceil(total / PAGE), 1)}</span>
            <Button variant="secondary" size="sm" disabled={(page + 1) * PAGE >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </>
      )}
    </div>
  )
}
