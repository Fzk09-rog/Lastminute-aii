import { useEffect, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ChevronRight, ClipboardCheck, Loader2, Play } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { callAiRaw } from "@/lib/ai"
import { useAuth } from "@/features/auth/AuthProvider"
import { QuotaBadge, useQuota } from "@/features/ai/useQuota"
import SubjectChapterPicker from "@/features/ai/SubjectChapterPicker"
import { Button } from "@/components/ui/button"
import { Card, EmptyState, inputClass } from "@/components/ui/misc"

type Row = {
  id: string; subject_name: string; chapter_title: string | null; difficulty: string; question_count: number; created_at: string
  attempt: { score: number; total: number } | { score: number; total: number }[] | null
}

export default function MockTests() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { quota, refresh } = useQuota()
  const [subjectId, setSubjectId] = useState("")
  const [chapterId, setChapterId] = useState("")
  const [difficulty, setDifficulty] = useState("medium")
  const [count, setCount] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    if (!user) return
    supabase.from("mock_tests").select("id, subject_name, chapter_title, difficulty, question_count, created_at, attempt:mock_test_attempts(score, total)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20)
      .then(({ data }) => setRows((data as unknown as Row[]) ?? []))
  }, [user])

  async function start(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError("")
    try {
      const r = await callAiRaw<{ testId: string }>({ action: "mock_create", subjectId, chapterId: chapterId || null, difficulty, count })
      navigate(`/app/mock-tests/${r.testId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
      setBusy(false)
      refresh()
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Mock Tests</h1>
        <p className="mt-1 text-slate">Timed multiple-choice tests written by AI for your subject.</p>
      </div>

      <Card>
        <form onSubmit={start} className="space-y-4">
          <QuotaBadge quota={quota} feature="mock_test" noun="tests" />
          <SubjectChapterPicker subjectId={subjectId} chapterId={chapterId} onSubject={setSubjectId} onChapter={setChapterId} requireSubject />
          <div className="grid gap-3 sm:grid-cols-2">
            <select aria-label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={inputClass}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
            <select aria-label="Number of questions" value={count} onChange={(e) => setCount(Number(e.target.value))} className={inputClass}>
              {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} questions · {Math.round(n * 1.5)} min</option>)}
            </select>
          </div>
          <p className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">Questions are AI-generated practice, not real exam papers. Preparing a test can take up to a minute.</p>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" size="lg" disabled={busy || !subjectId}>
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" />Preparing your test…</> : <><Play className="h-4 w-4" />Start test</>}
          </Button>
        </form>
      </Card>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Your tests</h2>
        {rows.length === 0 ? <EmptyState icon={ClipboardCheck} title="No tests yet" text="Start your first mock test above." /> : (
          <Card className="!p-0"><ul className="divide-y divide-line">
            {rows.map((r) => {
              const a = Array.isArray(r.attempt) ? r.attempt[0] : r.attempt
              return (
                <li key={r.id}>
                  <Link to={`/app/mock-tests/${r.id}`} className="flex items-center gap-3 px-4 py-4 md:px-6">
                    <span className={`grid h-12 w-14 shrink-0 place-items-center rounded-xl text-sm font-bold ${a ? "bg-violet-soft text-violet" : "bg-warning/15 text-[#8a6212]"}`}>{a ? `${a.score}/${a.total}` : "Open"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.subject_name}{r.chapter_title ? ` · ${r.chapter_title}` : ""}</span>
                      <span className="block text-sm capitalize text-slate">{r.difficulty} · {r.question_count} questions · {new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate" />
                  </Link>
                </li>
              )
            })}
          </ul></Card>
        )}
      </div>
    </div>
  )
}
