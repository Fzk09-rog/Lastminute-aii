import { Zap } from "lucide-react"
import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

export function Logo({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5", className)} aria-label="LastMinute AI home">
      <span className={cn("grid h-9 w-9 place-items-center rounded-xl", dark ? "bg-white/10" : "bg-navy")}>
        <Zap className="h-5 w-5 text-electric" fill="currentColor" strokeWidth={1.5} />
      </span>
      <span className={cn("text-[17px] font-bold tracking-tight", dark ? "text-white" : "text-ink")}>
        LastMinute <span className="text-violet">AI</span>
      </span>
    </Link>
  )
}
