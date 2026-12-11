import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { BookMarked, ChevronRight, CreditCard, Loader2, LogOut, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import EnrollmentWizard from "@/features/courses/EnrollmentWizard"

export default function Settings() {
  const { user, profile, enrollment, refresh, signOut, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState(profile?.full_name ?? "")
  const [phone, setPhone] = useState(profile?.phone ?? "")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState("")
  const [editing, setEditing] = useState(false)

  async function saveProfile() {
    if (!user) return
    setSaving(true)
    setMsg("")
    const { error } = await supabase.from("profiles").update({ full_name: name.trim(), phone: phone.trim() || null }).eq("id", user.id)
    if (!error) await refresh()
    setSaving(false)
    setMsg(error ? "Could not save. Please try again." : "Saved")
  }

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Profile & Settings</h1>

      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white md:hidden">
        {[{ to: "/app/bookmarks", label: "Bookmarks", icon: BookMarked }, { to: "/app/subscription", label: "My Subscription", icon: CreditCard }, ...(isAdmin ? [{ to: "/admin", label: "Admin dashboard", icon: ShieldCheck }] : [])].map(({ to, label, icon: I }) => (
          <li key={to}><Link to={to} className="flex h-14 items-center gap-3 px-4 font-medium"><I className="h-5 w-5 text-violet" /><span className="flex-1">{label}</span><ChevronRight className="h-4 w-4 text-slate" /></Link></li>
        ))}
      </ul>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft md:p-6">
        <h2 className="text-lg font-semibold">Your details</h2>
        <p className="mt-0.5 text-sm text-slate">{user?.email}</p>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="sn" className="mb-1.5 block text-sm font-medium">Full name</label>
            <input id="sn" value={name} onChange={(e) => setName(e.target.value)} className="h-12 w-full rounded-xl border border-line px-4 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20" />
          </div>
          <div>
            <label htmlFor="sp" className="mb-1.5 block text-sm font-medium">Phone</label>
            <input id="sp" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 w-full rounded-xl border border-line px-4 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20" />
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={saveProfile} disabled={saving || !name.trim()}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Save changes</Button>
            {msg && <span className="text-sm text-slate" role="status">{msg}</span>}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft md:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Academic preferences</h2>
            <p className="mt-1 text-slate">
              {enrollment?.course?.name} · {enrollment?.semester?.name}
              <br />
              <span className="text-sm">{enrollment?.university?.name} · {enrollment?.course_year?.name}</span>
            </p>
          </div>
          {!editing && <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>Change</Button>}
        </div>
        {editing && (
          <div className="mt-6 border-t border-line pt-6">
            <EnrollmentWizard mode="edit" onSaved={() => setEditing(false)} />
            <button onClick={() => setEditing(false)} className="mt-4 text-sm font-medium text-slate hover:text-ink">Cancel</button>
          </div>
        )}
      </section>

      <Button variant="secondary" className="w-full sm:w-auto" onClick={() => void signOut().then(() => navigate("/"))}>
        <LogOut className="h-4 w-4" /> Log out
      </Button>
    </div>
  )
}
