import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { Card } from "@/components/ui/misc"

export default function AdminOverview() {
  const [c, setC] = useState<Record<string, number>>({})
  useEffect(() => {
    const count = (table: string, filter?: (q: any) => any) => {
      let q = supabase.from(table).select("*", { count: "exact", head: true })
      if (filter) q = filter(q)
      return q.then((r) => r.count ?? 0)
    }
    Promise.all([
      count("profiles"), count("subjects"), count("chapters"), count("study_materials"),
      count("study_materials", (q) => q.eq("is_published", true)),
    ]).then(([students, subjects, chapters, materials, published]) => setC({ students, subjects, chapters, materials, published }))
  }, [])
  const stats = [["Students", c.students], ["Subjects", c.subjects], ["Chapters", c.chapters], ["Materials", c.materials], ["Published", c.published]]
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold md:text-3xl">Admin overview</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map(([l, v]) => <Card key={l as string} className="!p-4"><p className="text-sm text-slate">{l}</p><p className="mt-1 text-3xl font-bold">{v ?? "–"}</p></Card>)}
      </div>
      <Card>
        <h2 className="text-lg font-semibold">How to add content</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate">
          <li>Open <Link className="font-medium text-violet" to="/admin/structure">Subjects & chapters</Link>, pick a semester and add its subjects and chapters.</li>
          <li>Open <Link className="font-medium text-violet" to="/admin/materials">Study materials</Link>, choose the subject, upload a PDF and set Free or Premium.</li>
          <li>Tick <strong>Published</strong> so students can see it. Untick it to hide it.</li>
        </ol>
        <p className="mt-4 text-sm text-slate">Adding universities, courses and years from this screen comes in Phase 4. For now they are managed in Supabase.</p>
      </Card>
    </div>
  )
}
