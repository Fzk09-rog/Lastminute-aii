import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Check, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { callAiRaw } from "@/lib/ai"
import { useAuth } from "@/features/auth/AuthProvider"
import { Button, LinkButton } from "@/components/ui/button"
import { Card } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Test = { id: string; subject_name: string; chapter_title: string | null; difficulty: string; question_count: number; duration_seconds: number; questions: { q: string; options: string[] }[]; created_at: string }
type Result = { selected: number; correct: number; is_correct: boolean; explanation: string }
type Attempt = { score: number; total: number; time_taken_seconds: number; results: Result[] }

const fmt = (s: number) => `${Math.floor(Math.max(s, 0) / 60)}:${String(Math.max(s, 0) % 60).padStart(2, "0")}`

export default function MockTestRunner() {
  const { testId = "" } = useParams()
  const { user } = useAuth()
  const [test, setTest] = useState<Test | null>(null)
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [state, setState] = useState<"loading" | "missing" | "ready">("loading")
  const [answers, setAnswers] = useState<number[]>([])
  const [idx, setIdx] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submitting = useRef(false)
  const storeKey = `mock:${testId}`

  useEffect(() => {
    if (!user) return
    async function load() {
      const [t, a] = await Promise.all([
        supabase.from("mock_tests").select("*").eq("id", testId).maybeSingle(),
        supabase.from("mock_test_attempts").select("score, total, time_taken_seconds, results").eq("test_id", testId).maybeSingle(),
      ])
      if (!t.data) return setState("missing")
      const tt = t.data as Test
      setTest(tt)
      if (a.data) setAttempt(a.data as Attempt)
      let saved: number[] = []
      try { saved = JSON.parse(localStorage.getItem(storeKey) ?? "[]") } catch { /* ignore */ }
      setAnswers(saved.length === tt.question_count ? saved : Array(tt.question_count).fill(-1))
      setRemaining(Math.round(tt.duration_seconds - (Date.now() - new Date(tt.created_at).getTime()) / 1000))
      setState("ready")
    }
    void load()
  }, [testId, user, storeKey])

  const submit = useCallback(async () => {
    if (!test || submitting.current) return
    submitting.current = true
    setBusy(true); setError(""); setConfirm(false)
    try {
      const r = await callAiRaw<{ score: number; total: number; timeTaken: number; results: Result[] }>({ action: "mock_submit", testId: test.id, answers })
      setAttempt({ score: r.score, total: r.total, time_taken_seconds: r.timeTaken, results: r.results })
      try { localStorage.removeItem(storeKey) } catch { /* ignore */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit. Please try again.")
      submitting.current = false
    } finally {
      setBusy(false)
    }
  }, [test, answers, storeKey])

  // countdown; auto-submit when time is up
  useEffect(() => {
    if (state !== "ready" || attempt || !test) return
    const t = setInterval(() => setRemaining(Math.round(test.duration_seconds - (Date.now() - new Date(test.created_at).getTime()) / 1000)), 1000)
    return () => clearInterval(t)
  }, [state, attempt, test])
  useEffect(() => { if (state === "ready" && !attempt && test && remaining <= 0) void submit() }, [remaining, state, attempt, test, submit])

  function pick(i: number, o: number) {
    setAnswers((a) => {
      const n = [...a]; n[i] = o
      try { localStorage.setItem(storeKey, JSON.stringify(n)) } catch { /* ignore */ }
      return n
    })
  }

  if (state === "loading") return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-violet" /></div>
  if (state === "missing" || !test) return (
    <div className="mx-auto max-w-sm py-16 text-center"><p className="text-xl font-bold">Test not found</p><LinkButton to="/app/mock-tests" className="mt-5">Back to mock tests</LinkButton></div>
  )

  // ---------- Results ----------
  if (attempt) {
    const pct = Math.round((attempt.score / attempt.total) * 100)
    const wrong = attempt.results.filter((r) => !r.is_correct).length
    return (
      <div className="space-y-5">
        <Link to="/app/mock-tests" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate hover:text-ink"><ArrowLeft className="h-4 w-4" />Mock tests</Link>
        <Card>
          <p className="text-sm text-slate">{test.subject_name}{test.chapter_title ? ` · ${test.chapter_title}` : ""} · <span className="capitalize">{test.difficulty}</span></p>
          <div className="mt-3 flex items-center gap-5">
            <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-violet-soft"><div className="text-center"><p className="text-3xl font-bold text-violet">{attempt.score}</p><p className="text-xs text-slate">of {attempt.total}</p></div></div>
            <div><p className="text-2xl font-bold">{pct}%</p><p className="text-slate">{wrong === 0 ? "Perfect score!" : `${wrong} to review below`} · {fmt(attempt.time_taken_seconds)} taken</p></div>
          </div>
        </Card>
        <h2 className="text-lg font-semibold">Review your answers</h2>
        <div className="space-y-3">
          {test.questions.map((q, i) => {
            const r = attempt.results[i]
            return (
              <Card key={i} className={cn(!r.is_correct && "border-red-200")}>
                <div className="flex gap-3">
                  {r.is_correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{i + 1}. {q.q}</p>
                    <ul className="mt-3 space-y-2">
                      {q.options.map((o, oi) => (
                        <li key={oi} className={cn("rounded-xl border px-3.5 py-2.5 text-[15px]", oi === r.correct ? "border-success bg-success/10" : oi === r.selected ? "border-red-300 bg-red-50" : "border-line")}>
                          <span className="mr-2 font-semibold">{"ABCD"[oi]}.</span>{o}
                          {oi === r.correct && <span className="ml-2 text-xs font-semibold text-success">Correct</span>}
                          {oi === r.selected && oi !== r.correct && <span className="ml-2 text-xs font-semibold text-red-600">Your answer</span>}
                        </li>
                      ))}
                    </ul>
                    {r.selected === -1 && <p className="mt-2 text-sm text-slate">You did not answer this question.</p>}
                    {r.explanation && <p className="mt-3 rounded-xl bg-bg px-3.5 py-3 text-sm"><span className="font-semibold">Why: </span>{r.explanation}</p>}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
        <p className="text-center text-xs text-slate">AI-generated questions and explanations. Check important answers with your textbook.</p>
        <LinkButton to="/app/mock-tests" size="lg" className="w-full sm:w-auto">Take another test</LinkButton>
      </div>
    )
  }

  // ---------- Taking the test (full screen on phones) ----------
  const q = test.questions[idx]
  const answered = answers.filter((a) => a >= 0).length
  const low = remaining < 60
  return (
    <div className="max-md:fixed max-md:inset-0 max-md:z-40 max-md:flex max-md:flex-col max-md:bg-bg max-md:pt-safe">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-white px-2 md:rounded-2xl md:border md:px-4">
        <Link to="/app/mock-tests" aria-label="Leave test (timer keeps running)" className="grid h-11 w-11 place-items-center rounded-xl hover:bg-violet-soft"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{test.subject_name}</p><p className="text-xs text-slate">{answered} of {test.question_count} answered</p></div>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums", low ? "bg-red-50 text-red-700" : "bg-violet-soft text-violet")} role="timer"><Clock className="h-4 w-4" />{fmt(remaining)}</span>
      </header>

      <div className="max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:p-3 md:mt-4">
        <Card>
          <p className="text-sm font-medium text-slate">Question {idx + 1} of {test.question_count}</p>
          <p className="mt-2 text-lg font-semibold leading-snug">{q.q}</p>
          <ul className="mt-4 space-y-2.5" role="radiogroup" aria-label="Options">
            {q.options.map((o, oi) => (
              <li key={oi}>
                <button role="radio" aria-checked={answers[idx] === oi} onClick={() => pick(idx, oi)}
                  className={cn("flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors", answers[idx] === oi ? "border-violet bg-violet-soft" : "border-line bg-white hover:border-violet")}>
                  <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border text-sm font-semibold", answers[idx] === oi ? "border-violet bg-violet text-white" : "border-line")}>{answers[idx] === oi ? <Check className="h-4 w-4" /> : "ABCD"[oi]}</span>
                  <span className="text-[15px]">{o}</span>
                </button>
              </li>
            ))}
          </ul>
          {answers[idx] >= 0 && <button onClick={() => pick(idx, -1)} className="mt-3 text-sm font-medium text-slate hover:text-ink">Clear my answer</button>}
        </Card>

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Question navigator">
          {test.questions.map((_, i) => (
            <button key={i} onClick={() => setIdx(i)} aria-label={`Go to question ${i + 1}`} aria-current={i === idx}
              className={cn("grid h-10 w-10 place-items-center rounded-xl border text-sm font-medium", i === idx ? "border-navy bg-navy text-white" : answers[i] >= 0 ? "border-violet bg-violet-soft text-violet" : "border-line bg-white")}>{i + 1}</button>
          ))}
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>

      <footer className="shrink-0 border-t border-line bg-white p-3 pb-safe md:mt-4 md:rounded-2xl md:border">
        {confirm ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm">{answered < test.question_count ? `${test.question_count - answered} question(s) unanswered. ` : ""}Submit your test now?</p>
            <div className="flex gap-2"><Button variant="secondary" onClick={() => setConfirm(false)}>Keep going</Button><Button onClick={() => void submit()} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit</Button></div>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setIdx((i) => Math.max(i - 1, 0))} disabled={idx === 0}>Previous</Button>
            {idx < test.question_count - 1
              ? <Button className="flex-1" onClick={() => setIdx((i) => i + 1)}>Next</Button>
              : <Button className="flex-1" onClick={() => setConfirm(true)}>Finish</Button>}
            <Button variant="dark" onClick={() => setConfirm(true)} disabled={busy}>Submit</Button>
          </div>
        )}
      </footer>
    </div>
  )
}
