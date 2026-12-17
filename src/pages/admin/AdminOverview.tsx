import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { formatINR } from "@/lib/upi"
import { Card } from "@/components/ui/misc"

type Stats = {
  students: number; new_students_7d: number; premium_active: number; pending_payments: number; revenue_month: number; revenue_total: number
  ai_requests_today: number; ai_requests_7d: number; materials: number; questions: number; live_announcements: number
}

export default function AdminOverview() {
  const [s, setS] = useState<Stats | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    supabase.rpc("admin_overview_stats").then(({ data, error }) => { if (error) setError(error.message); else setS(data as Stats) })
  }, [])

  const cards: [string, string | number, string?][] = s ? [
    ["Students", s.students, `${s.new_students_7d} joined this week`],
    ["Premium students", s.premium_active],
    ["Revenue this month", formatINR(Number(s.revenue_month)), `${formatINR(Number(s.revenue_total))} in total`],
    ["Payments to verify", s.pending_payments],
    ["AI requests today", s.ai_requests_today, `${s.ai_requests_7d} in 7 days`],
    ["Published materials", s.materials],
    ["Published questions", s.questions],
    ["Live announcements", s.live_announcements],
  ] : []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold md:text-3xl">Admin overview</h1>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!s && !error && <div className="grid h-32 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div>}
      {s && s.pending_payments > 0 && (
        <Link to="/admin/payments" className="flex items-center justify-between rounded-2xl border border-warning/40 bg-warning/15 px-5 py-4 font-medium">
          <span>{s.pending_payments} payment{s.pending_payments === 1 ? "" : "s"} waiting for your verification</span><ArrowRight className="h-5 w-5" />
        </Link>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([label, value, sub]) => (
          <Card key={label} className="!p-4"><p className="text-sm text-slate">{label}</p><p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>{sub && <p className="mt-1 text-xs text-slate">{sub}</p>}</Card>
        ))}
      </div>
      <Card>
        <h2 className="text-lg font-semibold">Adding content for a new college</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate">
          <li><Link className="font-medium text-violet" to="/admin/academics">Academic structure</Link>: add the university, its course, then generate years and semesters.</li>
          <li><Link className="font-medium text-violet" to="/admin/structure">Subjects &amp; chapters</Link>: add each semester's subjects and chapters.</li>
          <li><Link className="font-medium text-violet" to="/admin/materials">Materials &amp; papers</Link>: upload PDFs. <Link className="font-medium text-violet" to="/admin/questions">Questions</Link>: add or import important questions.</li>
          <li>Tick <strong>Published</strong> on each item so students can see it.</li>
        </ol>
      </Card>
    </div>
  )
}
