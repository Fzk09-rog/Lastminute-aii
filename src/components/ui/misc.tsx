import type { ReactNode } from "react"
import { Loader2, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors",
        active ? "border-navy bg-navy text-white" : "border-line bg-white text-slate hover:text-ink"
      )}
    >
      {children}
    </button>
  )
}

export function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-violet-soft text-violet"><Icon className="h-5 w-5" /></span>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-slate">{text}</p>
    </div>
  )
}

export function Spinner() {
  return <div className="grid h-40 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div>
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-2xl border border-line bg-white p-5 shadow-soft md:p-6", className)}>{children}</section>
}

export const inputClass =
  "h-12 w-full rounded-xl border border-line bg-white px-4 text-base placeholder:text-slate/70 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20"
