import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, FileText } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { useMaterials } from "@/features/materials/useMaterials"
import { useBookmarks } from "@/features/materials/useBookmarks"
import { typeMeta, typeOrder } from "@/features/materials/constants"
import MaterialRow from "@/features/materials/MaterialRow"
import QuestionList from "@/features/questions/QuestionList"
import { Card, Chip, EmptyState, Spinner } from "@/components/ui/misc"

type Chapter = { id: string; number: number; title: string }

export default function Subject() {
  const { subjectId = "" } = useParams()
  const { enrollment, isPremium, isAdmin } = useAuth()
  const bm = useBookmarks()
  const [name, setName] = useState("")
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [chapterId, setChapterId] = useState("")
  const [type, setType] = useState("")
  const [view, setView] = useState<"materials" | "questions">("materials")

  useEffect(() => {
    supabase.from("subjects").select("name").eq("id", subjectId).maybeSingle().then(({ data }) => setName(data?.name ?? ""))
    supabase.from("chapters").select("id, number, title").eq("subject_id", subjectId).order("number").then(({ data }) => setChapters((data as Chapter[]) ?? []))
  }, [subjectId])

  const { items, loading, error } = useMaterials({ semesterId: enrollment!.semester_id, subjectId, chapterId, type })
  const canOpenPremium = isPremium || isAdmin

  return (
    <div className="space-y-5">
      <Link to="/app/courses" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate hover:text-ink"><ArrowLeft className="h-4 w-4" />My Courses</Link>
      <h1 className="text-2xl font-bold md:text-3xl">{name || "Subject"}</h1>

      <div className="flex gap-2" role="tablist">
        <Chip active={view === "materials"} onClick={() => setView("materials")}>Study materials</Chip>
        <Chip active={view === "questions"} onClick={() => setView("questions")}>Important questions</Chip>
      </div>

      {chapters.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate">Chapter</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:px-0">
            <Chip active={chapterId === ""} onClick={() => setChapterId("")}>All chapters</Chip>
            {chapters.map((c) => <Chip key={c.id} active={chapterId === c.id} onClick={() => setChapterId(c.id)}>{c.number}. {c.title}</Chip>)}
          </div>
        </div>
      )}

      {view === "questions" ? <QuestionList subjectId={subjectId} chapterId={chapterId} /> : (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:px-0">
            <Chip active={type === ""} onClick={() => setType("")}>All types</Chip>
            {typeOrder.map((t) => <Chip key={t} active={type === t} onClick={() => setType(t)}>{typeMeta[t].label}</Chip>)}
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {loading ? <Spinner /> : items.length === 0 ? (
            <EmptyState icon={FileText} title="Nothing here yet" text="No materials match this chapter and type yet." />
          ) : (
            <Card><ul className="divide-y divide-line">
              {items.map((m) => <MaterialRow key={m.id} m={m} locked={m.is_premium && !canOpenPremium} bookmarked={bm.ids.has(m.id)} onToggleBookmark={bm.toggle} />)}
            </ul></Card>
          )}
        </>
      )}
    </div>
  )
}
