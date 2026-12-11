import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"

export function useBookmarks() {
  const { user } = useAuth()
  const [ids, setIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!user) return
    supabase.from("bookmarks").select("material_id").eq("user_id", user.id).then(({ data }) => {
      setIds(new Set((data ?? []).map((b: { material_id: string }) => b.material_id)))
    })
  }, [user])

  const toggle = useCallback(
    async (materialId: string) => {
      if (!user) return
      const has = ids.has(materialId)
      setIds((prev) => {
        const n = new Set(prev)
        if (has) n.delete(materialId)
        else n.add(materialId)
        return n
      })
      const { error } = has
        ? await supabase.from("bookmarks").delete().eq("user_id", user.id).eq("material_id", materialId)
        : await supabase.from("bookmarks").insert({ user_id: user.id, material_id: materialId })
      if (error) {
        setIds((prev) => {
          const n = new Set(prev)
          if (has) n.add(materialId)
          else n.delete(materialId)
          return n
        })
      }
    },
    [user, ids]
  )

  return { ids, toggle }
}
