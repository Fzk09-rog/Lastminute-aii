import { Link } from "react-router-dom"
import { BookOpen, ChevronRight } from "lucide-react"
import { useAuth } from "@/features/auth/AuthProvider"
import { useSubjects } from "@/features/courses/useSubjects"
import { EmptyState, Spinner } from "@/components/ui/misc"

const tones = ["bg-violet", "bg-electric", "bg-success", "bg-warning"]

export default function Courses() {
  const { enrollment } = useAuth()
  const { subjects, loading } = useSubjects()
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">My Courses</h1>
        <p className="mt-1 text-slate">{enrollment?.course?.name} · {enrollment?.semester?.name} · {enrollment?.university?.name}</p>
      </div>
      {loading ? <Spinner /> : subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="No subjects yet" text="Subjects for your semester have not been added yet. You can change your semester in Settings." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((s, i) => {
            const pct = s.total ? Math.round((s.done / s.total) * 100) : 0
            return (
              <Link key={s.id} to={`/app/courses/${s.id}`} className="group rounded-2xl border border-line bg-white p-5 shadow-soft transition-shadow hover:shadow-lift">
                <span className={`block h-1.5 w-10 rounded-full ${tones[i % tones.length]}`} />
                <div className="mt-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold leading-snug">{s.name}</h2>
                    {s.code && <p className="mt-0.5 text-xs text-slate">{s.code}</p>}
                  </div>
                  <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-slate transition-transform group-hover:translate-x-0.5" />
                </div>
                <div className="mt-5 flex justify-between text-sm"><span className="text-slate">{s.done} of {s.total} materials read</span><span className="font-semibold">{pct}%</span></div>
                <div className="mt-2 h-1.5 rounded-full bg-bg"><div className={`h-1.5 rounded-full ${tones[i % tones.length]}`} style={{ width: `${pct}%` }} /></div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
