import { useEffect, useState } from "react"
import { Bookmark } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { MATERIAL_SELECT, type Material } from "@/features/materials/constants"
import { useBookmarks } from "@/features/materials/useBookmarks"
import MaterialRow from "@/features/materials/MaterialRow"
import { Card, EmptyState, Spinner } from "@/components/ui/misc"

export default function Bookmarks() {
  const { user, isPremium, isAdmin } = useAuth()
  const bm = useBookmarks()
  const [items, setItems] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    supabase
      .from("bookmarks")
      .select(`created_at, material:study_materials!inner(${MATERIAL_SELECT})`)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setItems(((data ?? []) as unknown as { material: Material }[]).map((r) => r.material))
        setLoading(false)
      })
  }, [user])

  const visible = items.filter((m) => bm.ids.has(m.id))
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Bookmarks</h1>
      {loading ? <Spinner /> : visible.length === 0 ? (
        <EmptyState icon={Bookmark} title="No bookmarks yet" text="Tap the bookmark icon on any material to save it here." />
      ) : (
        <Card><ul className="divide-y divide-line">
          {visible.map((m) => <MaterialRow key={m.id} m={m} locked={m.is_premium && !(isPremium || isAdmin)} bookmarked onToggleBookmark={bm.toggle} />)}
        </ul></Card>
      )}
    </div>
  )
}
