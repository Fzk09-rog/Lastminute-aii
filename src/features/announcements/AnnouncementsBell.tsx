import { useCallback, useEffect, useRef, useState } from "react"
import { Bell, Megaphone } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { cn } from "@/lib/utils"

type Item = { id: string; title: string; body: string; starts_at: string }

export default function AnnouncementsBell({ variant }: { variant: "mobile" | "desktop" }) {
  const { user } = useAuth()
  const [items, setItems] = useState<Item[]>([])
  const [read, setRead] = useState<Set<string>>(new Set())
  const [fresh, setFresh] = useState<Set<string>>(new Set())   // unread when the panel was opened (kept highlighted)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    if (!user) return
    const [a, r] = await Promise.all([
      supabase.from("announcements").select("id, title, body, starts_at").order("starts_at", { ascending: false }).limit(20),
      supabase.from("announcement_reads").select("announcement_id").eq("user_id", user.id),
    ])
    setItems((a.data as Item[]) ?? [])
    setRead(new Set((r.data ?? []).map((x: { announcement_id: string }) => x.announcement_id)))
  }, [user])

  useEffect(() => {
    void load()
    const t = setInterval(() => void load(), 5 * 60 * 1000)
    const onFocus = () => void load()
    window.addEventListener("focus", onFocus)
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus) }
  }, [load])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    document.addEventListener("mousedown", onDown); document.addEventListener("keydown", onKey)
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey) }
  }, [open])

  const unread = items.filter((i) => !read.has(i.id))

  async function toggle() {
    const next = !open
    setOpen(next)
    if (next && unread.length > 0 && user) {
      setFresh(new Set(unread.map((u) => u.id)))
      setRead((prev) => new Set([...prev, ...unread.map((u) => u.id)]))
      await supabase.from("announcement_reads").upsert(unread.map((u) => ({ user_id: user.id, announcement_id: u.id })), { onConflict: "user_id,announcement_id", ignoreDuplicates: true })
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => void toggle()}
        aria-label={unread.length ? `Notifications, ${unread.length} new` : "Notifications"}
        aria-expanded={open}
        className={cn("relative grid h-11 w-11 place-items-center rounded-xl hover:bg-violet-soft", variant === "desktop" && "border border-line bg-white")}
      >
        <Bell className="h-5 w-5" />
        {unread.length > 0 && <span className="absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-violet px-1 text-[11px] font-bold text-white">{unread.length > 9 ? "9+" : unread.length}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Announcements" className="fixed inset-x-3 top-16 z-50 max-h-[75vh] overflow-y-auto rounded-2xl border border-line bg-white shadow-lift md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-[380px]">
          <div className="border-b border-line px-4 py-3 font-semibold">Announcements</div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-slate">Nothing new right now.</p>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className={cn("flex gap-3 px-4 py-3.5", fresh.has(i.id) && "bg-violet-soft/60")}>
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-soft text-violet"><Megaphone className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <p className="font-medium">{i.title}</p>
                    <p className="mt-0.5 whitespace-pre-line text-[15px] text-slate">{i.body}</p>
                    <p className="mt-1 text-xs text-slate">{new Date(i.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
