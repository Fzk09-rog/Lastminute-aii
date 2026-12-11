import { useEffect, useState } from "react"
import { Library as LibraryIcon, Search } from "lucide-react"
import { useAuth } from "@/features/auth/AuthProvider"
import { useSubjects } from "@/features/courses/useSubjects"
import { useMaterials } from "@/features/materials/useMaterials"
import { useBookmarks } from "@/features/materials/useBookmarks"
import { typeMeta, typeOrder } from "@/features/materials/constants"
import MaterialRow from "@/features/materials/MaterialRow"
import { Card, Chip, EmptyState, Spinner, inputClass } from "@/components/ui/misc"

export default function Library() {
  const { enrollment, isPremium, isAdmin } = useAuth()
  const { subjects } = useSubjects()
  const bm = useBookmarks()
  const [search, setSearch] = useState("")
  const [debounced, setDebounced] = useState("")
  const [type, setType] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [access, setAccess] = useState("")

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const { items, loading, error } = useMaterials({ semesterId: enrollment!.semester_id, subjectId, type, access, search: debounced })
  const canOpenPremium = isPremium || isAdmin

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Study Materials</h1>
        <p className="mt-1 text-slate">{enrollment?.course?.name} · {enrollment?.semester?.name}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_200px_160px]">
        <label className="relative">
          <span className="sr-only">Search materials</span>
          <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title" className={`${inputClass} pl-10`} />
        </label>
        <select aria-label="Subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputClass}>
          <option value="">All subjects</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select aria-label="Access" value={access} onChange={(e) => setAccess(e.target.value)} className={inputClass}>
          <option value="">Free and premium</option>
          <option value="free">Free only</option>
          <option value="premium">Premium only</option>
        </select>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:px-0">
        <Chip active={type === ""} onClick={() => setType("")}>All</Chip>
        {typeOrder.map((t) => <Chip key={t} active={type === t} onClick={() => setType(t)}>{typeMeta[t].label}</Chip>)}
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={LibraryIcon} title="No materials found" text={debounced || type || subjectId || access ? "Try clearing a filter or searching for something else." : "Materials for your semester have not been added yet."} />
      ) : (
        <Card><ul className="divide-y divide-line">
          {items.map((m) => <MaterialRow key={m.id} m={m} locked={m.is_premium && !canOpenPremium} bookmarked={bm.ids.has(m.id)} onToggleBookmark={bm.toggle} />)}
        </ul></Card>
      )}
    </div>
  )
}
