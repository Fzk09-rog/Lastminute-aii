import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { QuotaBadge, useQuota } from "@/features/ai/useQuota"
import ChatPanel from "@/features/ai/ChatPanel"
import ToolPanel from "@/features/ai/ToolPanel"
import EvaluatorPanel from "@/features/ai/EvaluatorPanel"
import { Chip } from "@/components/ui/misc"

const noteStyles = [
  { value: "short", label: "Short notes" }, { value: "detailed", label: "Detailed notes" }, { value: "easy", label: "Easy explanation" },
  { value: "definitions", label: "Key definitions" }, { value: "important_points", label: "Important points" }, { value: "exam_revision", label: "Exam revision notes" },
]
const questionKinds = [
  { value: "mixed", label: "Mixed" }, { value: "short", label: "Short answer" }, { value: "long", label: "Long answer" }, { value: "mcq", label: "MCQs" },
]

const tab = (short: string, long: string): ReactNode => (<><span className="md:hidden">{short}</span><span className="hidden md:inline">{long}</span></>)

/**
 * On phones this page covers the whole screen (no top bar, no bottom nav) so the chat gets all the room.
 * On laptops it sits inside the normal layout.
 */
export default function AIAssistant() {
  const [active, setActive] = useState<"chat" | "notes" | "questions" | "evaluate">("chat")
  const { quota, refresh } = useQuota()
  const feature = active === "evaluate" ? "evaluation" : active

  return (
    <div className="max-md:fixed max-md:inset-0 max-md:z-40 max-md:flex max-md:flex-col max-md:bg-bg max-md:pt-safe md:space-y-4">
      {/* Phone header */}
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-white px-2 md:hidden">
        <Link to="/app" aria-label="Back to home" className="grid h-11 w-11 place-items-center rounded-xl hover:bg-violet-soft"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 truncate text-base font-bold">AI Study Assistant</h1>
        <QuotaBadge quota={quota} feature={feature} noun="left" />
      </header>

      {/* Laptop title */}
      <div className="hidden md:block">
        <h1 className="text-3xl font-bold">AI Study Assistant</h1>
        <p className="mt-1 text-slate">Ask doubts, generate notes and practise questions.</p>
      </div>

      <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2 no-scrollbar md:border-0 md:bg-transparent md:p-0" role="tablist">
        <Chip active={active === "chat"} onClick={() => setActive("chat")}>{tab("Ask a doubt", "Ask a doubt")}</Chip>
        <Chip active={active === "notes"} onClick={() => setActive("notes")}>{tab("Notes", "Notes generator")}</Chip>
        <Chip active={active === "questions"} onClick={() => setActive("questions")}>{tab("Practice", "Practice questions")}</Chip>
        <Chip active={active === "evaluate"} onClick={() => setActive("evaluate")}>{tab("Evaluate", "Answer evaluator")}</Chip>
      </div>

      <div className={active === "chat" ? "max-md:flex max-md:min-h-0 max-md:flex-1 max-md:flex-col" : "max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:pb-safe"}>
        {active === "chat" && <ChatPanel quota={quota} refreshQuota={refresh} />}
        {active === "notes" && <div className="max-md:p-3"><ToolPanel key="n" action="notes" quota={quota} refreshQuota={refresh} optionLabel="Notes style" optionKey="style" options={noteStyles} noun="notes" cta="Generate notes" showAudio /></div>}
        {active === "evaluate" && <div className="max-md:p-3"><EvaluatorPanel quota={quota} refreshQuota={refresh} /></div>}
        {active === "questions" && <div className="max-md:p-3"><ToolPanel key="q" action="questions" quota={quota} refreshQuota={refresh} optionLabel="Question type" optionKey="kind" options={questionKinds} extra="count" noun="sets" cta="Generate questions" banner="These are AI-generated practice suggestions, not guaranteed exam predictions." /></div>}
      </div>
    </div>
  )
}
