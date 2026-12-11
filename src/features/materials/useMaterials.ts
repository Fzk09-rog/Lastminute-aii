import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { MATERIAL_SELECT, type Material } from "./constants"

export type MaterialFilters = { semesterId: string; subjectId?: string; chapterId?: string; type?: string; access?: string; search?: string }

export function useMaterials(f: MaterialFilters) {
  const [items, setItems] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      let q = supabase.from("study_materials").select(MATERIAL_SELECT).eq("is_published", true).eq("subject.semester_id", f.semesterId)
      if (f.subjectId) q = q.eq("subject_id", f.subjectId)
      if (f.chapterId) q = q.eq("chapter_id", f.chapterId)
      if (f.type) q = q.eq("material_type", f.type)
      if (f.access === "free") q = q.eq("is_premium", false)
      if (f.access === "premium") q = q.eq("is_premium", true)
      const term = (f.search ?? "").replace(/[%_,()]/g, " ").trim()
      if (term) q = q.ilike("title", `%${term}%`)
      const { data, error } = await q.order("created_at", { ascending: false }).limit(200)
      if (cancelled) return
      setError(error ? "Could not load materials. Please try again." : "")
      setItems((data as unknown as Material[]) ?? [])
      setLoading(false)
    }
    void run()
    return () => { cancelled = true }
  }, [f.semesterId, f.subjectId, f.chapterId, f.type, f.access, f.search])

  return { items, loading, error }
}
