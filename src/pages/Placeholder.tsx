import { Link } from "react-router-dom"
import { ChevronRight, Hammer, type LucideIcon } from "lucide-react"

type Related = { to: string; label: string; icon: LucideIcon }

export default function Placeholder({
  title, description, phase, related,
}: { title: string; description: string; phase: string; related?: Related[] }) {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      {related && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white md:hidden">
          {related.map(({ to, label, icon: I }) => (
            <li key={to}>
              <Link to={to} className="flex h-14 items-center gap-3 px-4 font-medium">
                <I className="h-5 w-5 text-violet" /> <span className="flex-1">{label}</span> <ChevronRight className="h-4 w-4 text-slate" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center md:p-14">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-violet-soft text-violet"><Hammer className="h-5 w-5" /></span>
        <p className="mt-4 font-semibold">Coming in {phase}</p>
        <p className="mx-auto mt-1.5 max-w-md text-slate">{description}</p>
      </div>
    </div>
  )
}
