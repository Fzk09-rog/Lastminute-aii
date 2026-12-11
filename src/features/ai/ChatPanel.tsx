import { useEffect, useRef, useState, type FormEvent } from "react"
import { History, Loader2, Plus, SendHorizonal, Sparkles } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { callAi } from "@/lib/ai"
import { useAuth } from "@/features/auth/AuthProvider"
import { QuotaBadge, type Quota } from "./useQuota"
import SubjectChapterPicker from "./SubjectChapterPicker"
import Markdown from "./Markdown"
import { cn } from "@/lib/utils"

type Msg = { role: "user" | "assistant"; content: string }
type Conv = { id: string; title: string }

const starters = ["Explain the basics of this subject in simple words", "Give me 5 key points to revise quickly", "What mistakes do students often make here?"]

export default function ChatPanel({ quota, refreshQuota }: { quota: Quota | null; refreshQuota: () => void }) {
  const { user } = useAuth()
  const [subjectId, setSubjectId] = useState("")
  const [, setChapterId] = useState("")
  const [convs, setConvs] = useState<Conv[]>([])
  const [convId, setConvId] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const endRef = useRef<HTMLDivElement>(null)

  async function loadConvs() {
    if (!user) return
    const { data } = await supabase.from("ai_conversations").select("id, title").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(20)
    setConvs(data ?? [])
  }
  useEffect(() => { void loadConvs() }, [user])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [msgs, busy])

  async function open(id: string) {
    setError("")
    if (!id) { setConvId(null); setMsgs([]); return }
    const { data } = await supabase.from("ai_messages").select("role, content").eq("conversation_id", id).order("created_at")
    setConvId(id)
    setMsgs((data as Msg[]) ?? [])
  }

  async function send(text: string) {
    const message = text.trim()
    if (!message || busy) return
    setBusy(true); setError(""); setInput("")
    setMsgs((m) => [...m, { role: "user", content: message }])
    try {
      const r = await callAi({ action: "chat", message, conversationId: convId, subjectId: subjectId || null })
      setMsgs((m) => [...m, { role: "assistant", content: r.text }])
      if (!convId && r.conversationId) { setConvId(r.conversationId); void loadConvs() }
    } catch (e) {
      setMsgs((m) => m.slice(0, -1))
      setInput(message)
      setError(e instanceof Error ? e.message : "Something went wrong.")
    } finally {
      setBusy(false)
      refreshQuota()
    }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void send(input) }

  return (
    <div className="flex h-[calc(100dvh-15rem)] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-soft md:h-[calc(100dvh-13rem)]">
      <div className="space-y-3 border-b border-line p-3 md:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <QuotaBadge quota={quota} feature="chat" noun="questions" />
          <div className="ml-auto flex items-center gap-2">
            {convs.length > 0 && (
              <label className="relative">
                <span className="sr-only">Previous chats</span>
                <History className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
                <select value={convId ?? ""} onChange={(e) => void open(e.target.value)} className="h-11 max-w-[11rem] rounded-xl border border-line bg-white pl-9 pr-2 text-sm">
                  <option value="">History</option>
                  {convs.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </label>
            )}
            <button onClick={() => void open("")} className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-medium hover:bg-violet-soft"><Plus className="h-4 w-4" />New</button>
          </div>
        </div>
        <SubjectChapterPicker subjectId={subjectId} chapterId="" onSubject={setSubjectId} onChapter={setChapterId} showChapter={false} />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3 md:p-5" aria-live="polite">
        {msgs.length === 0 && !busy && (
          <div className="mx-auto max-w-md pt-6 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-violet-soft text-violet"><Sparkles className="h-5 w-5" /></span>
            <p className="mt-3 font-semibold">Ask me anything about your subject</p>
            <p className="mt-1 text-sm text-slate">Pick a subject above for better answers. I explain in simple steps with examples.</p>
            <div className="mt-4 flex flex-col gap-2">
              {starters.map((s) => <button key={s} onClick={() => void send(s)} className="rounded-xl border border-line px-4 py-3 text-left text-sm hover:border-violet">{s}</button>)}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cn("flex", m.role === "user" && "justify-end")}>
            <div className={cn("max-w-[92%] rounded-2xl px-4 py-3 md:max-w-[80%]", m.role === "user" ? "rounded-br-md bg-violet text-white" : "rounded-bl-md bg-bg")}>
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown>{m.content}</Markdown>}
            </div>
          </div>
        ))}
        {busy && <div className="flex"><div className="rounded-2xl rounded-bl-md bg-bg px-4 py-3"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div></div>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-line p-3 md:p-4">
        {error && <p role="alert" className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <form onSubmit={submit} className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 768px)").matches) { e.preventDefault(); void send(input) } }}
            maxLength={2000}
            rows={1}
            placeholder="Type your question"
            aria-label="Your question"
            className="max-h-32 min-h-12 flex-1 resize-none rounded-xl border border-line px-4 py-3 text-base focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-violet text-white hover:bg-[#5f46d4] disabled:opacity-50"><SendHorizonal className="h-5 w-5" /></button>
        </form>
        <p className="mt-2 text-center text-[11px] text-slate">AI can make mistakes. Check important answers with your textbook.</p>
      </div>
    </div>
  )
}
