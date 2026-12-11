import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { inputClass } from "@/components/ui/misc"

type Opt = { id: string; name: string }

/** University > Course > Year > Semester. Calls onChange with the chosen semester id (or "" if incomplete). */
export default function SemesterPicker({ onChange }: { onChange: (semesterId: string) => void }) {
  const [unis, setUnis] = useState<Opt[]>([])
  const [courses, setCourses] = useState<Opt[]>([])
  const [years, setYears] = useState<Opt[]>([])
  const [sems, setSems] = useState<Opt[]>([])
  const [u, setU] = useState("")
  const [c, setC] = useState("")
  const [y, setY] = useState("")
  const [s, setS] = useState("")

  useEffect(() => { supabase.from("universities").select("id, name").order("name").then(({ data }) => setUnis(data ?? [])) }, [])
  useEffect(() => {
    setC(""); setY(""); setS(""); setCourses([]); setYears([]); setSems([]); onChange("")
    if (u) supabase.from("courses").select("id, name").eq("university_id", u).order("name").then(({ data }) => setCourses(data ?? []))
  }, [u])
  useEffect(() => {
    setY(""); setS(""); setYears([]); setSems([]); onChange("")
    if (c) supabase.from("course_years").select("id, name").eq("course_id", c).order("year_number").then(({ data }) => setYears(data ?? []))
  }, [c])
  useEffect(() => {
    setS(""); setSems([]); onChange("")
    if (y) supabase.from("semesters").select("id, name").eq("course_year_id", y).order("number").then(({ data }) => setSems(data ?? []))
  }, [y])
  useEffect(() => { onChange(s) }, [s])

  const sel = (label: string, value: string, set: (v: string) => void, opts: Opt[], disabled: boolean) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)} disabled={disabled} className={inputClass}>
      <option value="">{label}</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  )
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {sel("University", u, setU, unis, false)}
      {sel("Course", c, setC, courses, !u)}
      {sel("Year", y, setY, years, !c)}
      {sel("Semester", s, setS, sems, !y)}
    </div>
  )
}
