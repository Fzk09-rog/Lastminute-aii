import { Link } from "react-router-dom"
import { Bookmark, BadgeCheck, Lock } from "lucide-react"
import { typeMeta, type Material } from "./constants"
import { cn } from "@/lib/utils"

export default function MaterialRow({
  m, locked, bookmarked, onToggleBookmark,
}: { m: Material; locked: boolean; bookmarked: boolean; onToggleBookmark: (id: string) => void }) {
  const Icon = typeMeta[m.material_type].icon
  return (
    <li className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
      <Link to={`/app/reader/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3.5">
        <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", locked ? "bg-bg text-slate" : "bg-violet-soft text-violet")}>
          {locked ? <Lock className="h-[18px] w-[18px]" /> : <Icon className="h-[18px] w-[18px]" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium">{m.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate">
            <span className="truncate">
              {m.subject?.name}{m.chapter ? ` · Ch ${m.chapter.number}` : ""} · {typeMeta[m.material_type].label}
            </span>
            <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-medium", m.is_premium ? "bg-warning/15 text-[#8a6212]" : "bg-success/10 text-success")}>
              {m.is_premium ? "Premium" : "Free"}
            </span>
            {m.verification_status === "verified" && <span className="inline-flex items-center gap-1 text-xs font-medium text-success"><BadgeCheck className="h-3.5 w-3.5" />Verified</span>}
            {m.verification_status === "demo" && <span className="rounded-md bg-bg px-1.5 py-0.5 text-xs font-medium">Demo</span>}
          </span>
        </span>
      </Link>
      <button
        onClick={() => onToggleBookmark(m.id)}
        aria-label={bookmarked ? "Remove bookmark" : "Add bookmark"}
        aria-pressed={bookmarked}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-violet-soft"
      >
        <Bookmark className={cn("h-5 w-5", bookmarked ? "fill-violet text-violet" : "text-slate")} />
      </button>
    </li>
  )
}
