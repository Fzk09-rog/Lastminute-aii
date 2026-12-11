import { useState } from "react"
import { useQuota } from "@/features/ai/useQuota"
import ChatPanel from "@/features/ai/ChatPanel"
import ToolPanel from "@/features/ai/ToolPanel"
import { Chip } from "@/components/ui/misc"

const noteStyles = [
  { value: "short", label: "Short notes" }, { value: "detailed", label: "Detailed notes" }, { value: "easy", label: "Easy explanation" },
  { value: "definitions", label: "Key definitions" }, { value: "important_points", label: "Important points" }, { value: "exam_revision", label: "Exam revision notes" },
]
const questionKinds = [
  { value: "mixed", label: "Mixed" }, { value: "short", label: "Short answer" }, { value: "long", label: "Long answer" }, { value: "mcq", label: "MCQs" },
]

export default function AIAssistant() {
  const [tab, setTab] = useState<"chat" | "notes" | "questions">("chat")
  const { quota, refresh } = useQuota()
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">AI Study Assistant</h1>
        <p className="mt-1 text-slate">Ask doubts, generate notes and practise questions.</p>
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
        <Chip active={tab === "chat"} onClick={() => setTab("chat")}>Ask a doubt</Chip>
        <Chip active={tab === "notes"} onClick={() => setTab("notes")}>Notes generator</Chip>
        <Chip active={tab === "questions"} onClick={() => setTab("questions")}>Practice questions</Chip>
      </div>
      {tab === "chat" && <ChatPanel quota={quota} refreshQuota={refresh} />}
      {tab === "notes" && <ToolPanel key="n" action="notes" quota={quota} refreshQuota={refresh} optionLabel="Notes style" optionKey="style" options={noteStyles} noun="notes" cta="Generate notes" showAudio />}
      {tab === "questions" && <ToolPanel key="q" action="questions" quota={quota} refreshQuota={refresh} optionLabel="Question type" optionKey="kind" options={questionKinds} extra="count" noun="sets" cta="Generate questions" banner="These are AI-generated practice suggestions, not guaranteed exam predictions." />}
    </div>
  )
}
