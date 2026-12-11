import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useSubjects } from "@/features/courses/useSubjects"
import { inputClass } from "@/components/ui/misc"

export default function SubjectChapterPicker({
  subjectId, chapterId, onSubject, onChapter, requireSubject = false, showChapter = true,
}: { subjectId: string; chapterId: string; onSubject: (id: string) => void; onChapter: (id: string) => void; requireSubject?: boolean; showChapter?: boolean }) {
  const { subjects } = useSubjects()
  const [chapters, setChapters] = useState<{ id: string; number: number; title: string }[]>([])

  useEffect(() => {
    onChapter("")
    setChapters([])
    if (subjectId) supabase.from("chapters").select("id, number, title").eq("subject_id", subjectId).order("number").then(({ data }) => setChapters(data ?? []))
  }, [subjectId])

  return (
    <div className={`grid gap-3 ${showChapter ? "sm:grid-cols-2" : ""}`}>
      <select aria-label="Subject" value={subjectId} onChange={(e) => onSubject(e.target.value)} className={inputClass} required={requireSubject}>
        <option value="">{requireSubject ? "Choose a subject" : "Any subject"}</option>
        {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {showChapter && (
        <select aria-label="Chapter" value={chapterId} onChange={(e) => onChapter(e.target.value)} disabled={!subjectId} className={inputClass}>
          <option value="">Whole subject</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.number}. {c.title}</option>)}
        </select>
      )}
    </div>
  )
}
