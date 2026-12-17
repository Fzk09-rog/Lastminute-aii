import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { Card } from "@/components/ui/misc"

type Audit = { created_at: string; actor_email: string | null; action: string; details: Record<string, unknown> | null }
type Adm = { user_id: string; full_name: string; email: string }

function summary(a: Audit) {
  const d = a.details ?? {}
  const parts: string[] = []
  for (const k of ["title", "key", "utr", "amount", "days", "note", "reason", "inserted", "rejected", "years", "semesters", "valid_until"]) if (d[k] !== undefined && d[k] !== null && d[k] !== "") parts.push(`${k}: ${typeof d[k] === "object" ? JSON.stringify(d[k]) : String(d[k]).slice(0, 60)}`)
  return parts.join(" · ")
}

export default function AdminSettings() {
  const [audit, setAudit] = useState<Audit[] | null>(null)
  const [admins, setAdmins] = useState<Adm[]>([])
  const [error, setError] = useState("")
  useEffect(() => {
    supabase.rpc("admin_list_audit", { p_limit: 150 }).then(({ data, error }) => { if (error) setError(error.message); else setAudit((data as Audit[]) ?? []) })
    supabase.rpc("admin_list_admins").then(({ data }) => setAdmins((data as Adm[]) ?? []))
  }, [])
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Settings &amp; audit log</h1>
      <Card>
        <h2 className="text-lg font-semibold">Where each setting lives</h2>
        <ul className="mt-2 space-y-1.5 text-[15px] text-slate">
          <li><Link to="/admin/payments" className="font-medium text-violet">Payments</Link>: UPI ID, prices, Premium days, Telegram test.</li>
          <li><Link to="/admin/ai" className="font-medium text-violet">AI settings &amp; usage</Link>: models, daily limits, usage.</li>
          <li><Link to="/admin/announcements" className="font-medium text-violet">Announcements</Link>: messages shown behind the bell.</li>
        </ul>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Admins</h2>
        <ul className="mt-2 divide-y divide-line">{admins.map((a) => <li key={a.user_id} className="py-2.5"><span className="font-medium">{a.full_name || "(no name)"}</span> <span className="text-slate">{a.email}</span></li>)}</ul>
        <p className="mt-3 text-sm text-slate">For safety, admins can only be added in Supabase (SQL Editor), never from this website. Ask the new admin to sign up first, then run: <code className="rounded bg-bg px-1.5 py-0.5">insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = 'their@email.com' on conflict do nothing;</code></p>
      </Card>
      <Card className="!p-0">
        <h2 className="px-4 pt-4 text-lg font-semibold md:px-6 md:pt-5">Audit log</h2>
        <p className="px-4 pb-2 text-sm text-slate md:px-6">The latest 150 important actions: approvals, Premium changes, announcements, uploads and settings.</p>
        {error && <p role="alert" className="mx-4 mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {!audit && !error ? <div className="grid h-24 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div> : (
          <ul className="divide-y divide-line">
            {(audit ?? []).map((a, i) => (
              <li key={i} className="px-4 py-3 md:px-6">
                <p className="text-[15px]"><span className="font-semibold">{a.action}</span> <span className="text-slate">by {a.actor_email ?? "system"}</span></p>
                <p className="text-xs text-slate">{new Date(a.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{summary(a) ? ` · ${summary(a)}` : ""}</p>
              </li>
            ))}
            {audit?.length === 0 && <li className="px-6 py-6 text-slate">Nothing recorded yet.</li>}
          </ul>
        )}
      </Card>
    </div>
  )
}
