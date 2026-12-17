import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Eye, EyeOff, HelpCircle, Lock } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { Card, Chip, EmptyState, Spinner } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Q = {
  id: string; question_type: "short" | "long" | "mcq"; marks: number; question_text: string; is_premium: boolean
  chapter: { number: number; title: string } | null; options: { position: number; option_text: string }[]
}
type Answer = { answer_text: string; correct_position: number | null }
const typeLabel = { short: "Short answer", long: "Long answer", mcq: "MCQ" } as const

function QuestionCard({ q }: { q: Q }) {
  const { isPremium, isAdmin } = useAuth()
  const [answer, setAnswer] = useState<Answer | null | undefined>(undefined)
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const locked = q.is_premium && !(isPremium || isAdmin)

  async function toggle() {
    if (shown) return setShown(false)
    setShown(true)
    if (locked || answer !== undefined) return
    setBusy(true)
    const { data } = await supabase.from("question_answers").select("answer_text, correct_position").eq("question_id", q.id).maybeSingle()
    setAnswer((data as Answer | null) ?? null)
    setBusy(false)
  }

  return (
    <Card className="!p-4 md:!p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
        <span className="rounded-md bg-violet-soft px-2 py-0.5 text-violet">{typeLabel[q.question_type]}</span>
        <span className="rounded-md bg-bg px-2 py-0.5">{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
        {q.chapter && <span className="text-slate">Ch {q.chapter.number}</span>}
        <span className={cn("rounded-md px-2 py-0.5", q.is_premium ? "bg-warning/15 text-[#8a6212]" : "bg-success/10 text-success")}>{q.is_premium ? "Premium answer" : "Free"}</span>
      </div>
      <p className="mt-3 text-[17px] font-medium leading-snug">{q.question_text}</p>
      {q.question_type === "mcq" && (
        <ul className="mt-3 space-y-2">
          {[...q.options].sort((a, b) => a.position - b.position).map((o) => {
            const correct = shown && answer?.correct_position === o.position
            return <li key={o.position} className={cn("rounded-xl border px-3.5 py-2.5 text-[15px]", correct ? "border-success bg-success/10" : "border-line")}><span className="mr-2 font-semibold">{"ABCDEF"[o.position - 1]}.</span>{o.option_text}{correct && <span className="ml-2 text-xs font-semibold text-success">Correct</span>}</li>
          })}
        </ul>
      )}
      <button onClick={() => void toggle()} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold hover:bg-violet-soft">
        {shown ? <EyeOff className="h-4 w-4" /> : locked ? <Lock className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{shown ? "Hide answer" : "Show answer"}
      </button>
      {shown && (
        <div className="mt-3 rounded-xl bg-bg px-4 py-3 text-[15px]">
          {locked ? (
            <p>This answer is part of Premium. <Link to="/app/subscription" className="font-semibold text-violet underline">Upgrade to read it</Link></p>
          ) : busy ? "Loading…" : answer ? <p className="whitespace-pre-line">{answer.answer_text}</p> : <p className="text-slate">No answer is available for this question yet.</p>}
        </div>
      )}
    </Card>
  )
}

export default function QuestionList({ subjectId, chapterId }: { subjectId: string; chapterId: string }) {
  const [type, setType] = useState("")
  const [items, setItems] = useState<Q[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      let q = supabase.from("questions").select("id, question_type, marks, question_text, is_premium, chapter:chapters(number, title), options:question_options(position, option_text)").eq("subject_id", subjectId).eq("is_published", true)
      if (chapterId) q = q.eq("chapter_id", chapterId)
      if (type) q = q.eq("question_type", type)
      const { data, error } = await q.order("created_at", { ascending: false }).limit(200)
      if (cancelled) return
      setError(error ? "Could not load questions. Please try again." : "")
      setItems((data as unknown as Q[]) ?? [])
      setLoading(false)
    }
    void run()
    return () => { cancelled = true }
  }, [subjectId, chapterId, type])

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:px-0">
        <Chip active={type === ""} onClick={() => setType("")}>All questions</Chip>
        {(["short", "long", "mcq"] as const).map((t) => <Chip key={t} active={type === t} onClick={() => setType(t)}>{typeLabel[t]}</Chip>)}
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={HelpCircle} title="No questions yet" text="Important questions for this subject have not been added yet." />
      ) : (
        <div className="space-y-3">{items.map((q) => <QuestionCard key={q.id} q={q} />)}</div>
      )}
    </div>
  )
}
