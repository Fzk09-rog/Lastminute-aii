import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"

export type SubjectSummary = { id: string; name: string; code: string | null; total: number; done: number }

/** Subjects of the student's semester with real material counts and completion. */
export function useSubjects() {
  const { enrollment, user } = useAuth()
  const [subjects, setSubjects] = useState<SubjectSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!enrollment || !user) return
    let cancelled = false
    async function run() {
      const subj = await supabase.from("subjects").select("id, name, code").eq("semester_id", enrollment!.semester_id).eq("is_active", true).order("sort_order").order("name")
      const rows = subj.data ?? []
      const ids = rows.map((s) => s.id)
      const [mats, prog] = ids.length
        ? await Promise.all([
            supabase.from("study_materials").select("id, subject_id").in("subject_id", ids).eq("is_published", true),
            supabase.from("study_progress").select("material_id").eq("user_id", user!.id).eq("completed", true),
          ])
        : [{ data: [] }, { data: [] }]
      const doneIds = new Set((prog.data ?? []).map((p: { material_id: string }) => p.material_id))
      const out = rows.map((s) => {
        const m = (mats.data ?? []).filter((x: { subject_id: string }) => x.subject_id === s.id)
        return { ...s, total: m.length, done: m.filter((x: { id: string }) => doneIds.has(x.id)).length }
      })
      if (!cancelled) {
        setSubjects(out)
        setLoading(false)
      }
    }
    void run()
    return () => { cancelled = true }
  }, [enrollment, user])

  return { subjects, loading }
}
