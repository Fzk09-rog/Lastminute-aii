import { useEffect, useState } from "react"
import { ArrowLeft, Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { cn } from "@/lib/utils"

type Opt = { id: string; label: string; sub?: string }
type Sel = { id: string; name: string }

const titles = ["Select your university", "Select your course", "Select your year or regulation", "Select your semester", "Complete your profile"]

export default function EnrollmentWizard({ mode, onSaved }: { mode: "onboarding" | "edit"; onSaved: () => void }) {
  const { user, profile, refresh } = useAuth()
  const lastStep = mode === "onboarding" ? 4 : 3
  const [step, setStep] = useState(0)
  const [uni, setUni] = useState<Sel | null>(null)
  const [course, setCourse] = useState<Sel | null>(null)
  const [year, setYear] = useState<Sel | null>(null)
  const [sem, setSem] = useState<Sel | null>(null)
  const [options, setOptions] = useState<Opt[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [name, setName] = useState(profile?.full_name ?? "")
  const [phone, setPhone] = useState(profile?.phone ?? "")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (step > 3) return
    let cancelled = false
    async function run() {
      setLoading(true)
      setError("")
      let rows: Opt[] = []
      let err: string | undefined
      if (step === 0) {
        const r = await supabase.from("universities").select("id, name, city").eq("is_active", true).order("name")
        err = r.error?.message
        rows = (r.data ?? []).map((x) => ({ id: x.id, label: x.name, sub: x.city ?? undefined }))
      } else if (step === 1 && uni) {
        const r = await supabase.from("courses").select("id, name").eq("university_id", uni.id).eq("is_active", true).order("name")
        err = r.error?.message
        rows = (r.data ?? []).map((x) => ({ id: x.id, label: x.name }))
      } else if (step === 2 && course) {
        const r = await supabase.from("course_years").select("id, name, year_number, regulation:academic_regulations(name)").eq("course_id", course.id).order("year_number")
        err = r.error?.message
        rows = (r.data ?? []).map((x: any) => ({ id: x.id, label: x.name, sub: x.regulation?.name }))
      } else if (step === 3 && year) {
        const r = await supabase.from("semesters").select("id, name, number").eq("course_year_id", year.id).order("number")
        err = r.error?.message
        rows = (r.data ?? []).map((x) => ({ id: x.id, label: x.name }))
      }
      if (cancelled) return
      if (err) setError("Could not load options. Please check your connection and try again.")
      setOptions(rows)
      setLoading(false)
    }
    void run()
    return () => { cancelled = true }
  }, [step, uni, course, year])

  async function save(finalName?: string, finalPhone?: string) {
    if (!user || !uni || !course || !year || !sem) return
    setSaving(true)
    setError("")
    const e1 = await supabase.from("enrollments").upsert(
      { user_id: user.id, university_id: uni.id, course_id: course.id, course_year_id: year.id, semester_id: sem.id },
      { onConflict: "user_id" }
    )
    if (e1.error) {
      setSaving(false)
      return setError("Could not save your selection. Please try again.")
    }
    if (mode === "onboarding") {
      const e2 = await supabase
        .from("profiles")
        .update({ full_name: finalName, phone: finalPhone || null, onboarding_completed: true })
        .eq("id", user.id)
      if (e2.error) {
        setSaving(false)
        return setError("Could not save your profile. Please try again.")
      }
    }
    await refresh()
    setSaving(false)
    onSaved()
  }

  function choose(o: Opt) {
    const sel = { id: o.id, name: o.label }
    if (step === 0) { setUni(sel); setCourse(null); setYear(null); setSem(null) }
    if (step === 1) { setCourse(sel); setYear(null); setSem(null) }
    if (step === 2) { setYear(sel); setSem(null) }
    if (step === 3) setSem(sel)
    if (step < 3) setStep(step + 1)
  }

  const current = [uni, course, year, sem][step]

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-6 flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${lastStep + 1}`}>
        {Array.from({ length: lastStep + 1 }).map((_, i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-violet" : "bg-line")} />
        ))}
      </div>
      <p className="text-sm font-medium text-slate">Step {step + 1} of {lastStep + 1}</p>
      <h2 className="mt-1 text-2xl font-bold">{titles[step]}</h2>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {step <= 3 && (
        <div className="mt-5 space-y-2.5">
          {loading && <div className="grid h-32 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div>}
          {!loading && options.length === 0 && !error && (
            <p className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-slate">Nothing is available here yet. More options are added regularly.</p>
          )}
          {!loading && options.map((o) => (
            <button
              key={o.id}
              onClick={() => choose(o)}
              className={cn(
                "flex min-h-14 w-full items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-colors hover:border-violet",
                current?.id === o.id ? "border-violet ring-1 ring-violet" : "border-line"
              )}
            >
              <span>
                <span className="block font-medium">{o.label}</span>
                {o.sub && <span className="block text-sm text-slate">{o.sub}</span>}
              </span>
              {current?.id === o.id && <Check className="h-5 w-5 text-violet" />}
            </button>
          ))}
          {step === 3 && sem && (
            <Button className="mt-3 w-full" size="lg" disabled={saving} onClick={() => (mode === "edit" ? save() : setStep(4))}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}{mode === "edit" ? "Save changes" : "Continue"}
            </Button>
          )}
        </div>
      )}

      {step === 4 && (
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => { e.preventDefault(); void save(name.trim(), phone.trim()) }}
        >
          <div className="rounded-xl bg-violet-soft p-4 text-sm">
            <p className="font-semibold">{course?.name} · {sem?.name}</p>
            <p className="text-slate">{uni?.name} · {year?.name}</p>
          </div>
          <div>
            <label htmlFor="n" className="mb-1.5 block text-sm font-medium">Full name</label>
            <input id="n" required value={name} onChange={(e) => setName(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-white px-4 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20" />
          </div>
          <div>
            <label htmlFor="p" className="mb-1.5 block text-sm font-medium">Phone (optional)</label>
            <input id="p" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-white px-4 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20" />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={saving || !name.trim()}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}Finish setup
          </Button>
        </form>
      )}

      {step > 0 && (
        <button onClick={() => setStep(step - 1)} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      )}
    </div>
  )
}
