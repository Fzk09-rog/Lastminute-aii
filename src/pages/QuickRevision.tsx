import { Link } from "react-router-dom"
import { CalendarDays, ChevronRight, ClipboardCheck } from "lucide-react"
import { useQuota } from "@/features/ai/useQuota"
import ToolPanel from "@/features/ai/ToolPanel"

export default function QuickRevision() {
  const { quota, refresh } = useQuota()
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Quick Revision</h1>
        <p className="mt-1 text-slate">A one-page sheet of key concepts, definitions and points for last-minute study.</p>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white md:hidden">
        {[{ to: "/app/mock-tests", label: "Mock Tests", icon: ClipboardCheck }, { to: "/app/planner", label: "Study Planner", icon: CalendarDays }].map(({ to, label, icon: I }) => (
          <li key={to}><Link to={to} className="flex h-14 items-center gap-3 px-4 font-medium"><I className="h-5 w-5 text-violet" /><span className="flex-1">{label}</span><ChevronRight className="h-4 w-4 text-slate" /></Link></li>
        ))}
      </ul>
      <ToolPanel action="revision" quota={quota} refreshQuota={refresh} optionLabel="Type" optionKey="style" options={[{ value: "sheet", label: "Revision sheet" }]} noun="sheets" cta="Create revision sheet" showAudio />
    </div>
  )
}
