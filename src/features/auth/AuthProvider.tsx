import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { Session, User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

export type Profile = { id: string; full_name: string; phone: string | null; onboarding_completed: boolean }
export type Enrollment = {
  id: string
  university_id: string
  course_id: string
  course_year_id: string
  semester_id: string
  university: { name: string } | null
  course: { name: string } | null
  course_year: { name: string } | null
  semester: { name: string; number: number } | null
}

type AuthState = {
  ready: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  enrollment: Enrollment | null
  isAdmin: boolean
  isPremium: boolean
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isPremium, setIsPremium] = useState(false)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setInitialized(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id ?? null

  const load = useCallback(async (id: string) => {
    const [p, e, r, sub] = await Promise.all([
      supabase.from("profiles").select("id, full_name, phone, onboarding_completed").eq("id", id).maybeSingle(),
      supabase
        .from("enrollments")
        .select(
          "id, university_id, course_id, course_year_id, semester_id, university:universities(name), course:courses(name), course_year:course_years(name), semester:semesters(name, number)"
        )
        .eq("user_id", id)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", id),
      supabase.from("subscriptions").select("id").eq("user_id", id).eq("status", "active").gt("current_period_end", new Date().toISOString()).limit(1),
    ])
    setIsAdmin((r.data ?? []).some((x: { role: string }) => x.role === "admin"))
    setIsPremium((sub.data ?? []).length > 0)
    setProfile((p.data as Profile | null) ?? null)
    setEnrollment((e.data as unknown as Enrollment | null) ?? null)
    setLoadedFor(id)
  }, [])

  useEffect(() => {
    if (!userId) {
      setProfile(null)
      setEnrollment(null)
      setIsAdmin(false)
      setIsPremium(false)
      setLoadedFor(null)
      return
    }
    void load(userId)
  }, [userId, load])

  const value = useMemo<AuthState>(
    () => ({
      ready: initialized && (!userId || loadedFor === userId),
      session,
      user: session?.user ?? null,
      profile,
      enrollment,
      isAdmin,
      isPremium,
      refresh: async () => {
        if (userId) await load(userId)
      },
      signOut: async () => {
        await supabase.auth.signOut()
      },
    }),
    [initialized, userId, loadedFor, session, profile, enrollment, isAdmin, isPremium, load]
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error("useAuth must be used inside AuthProvider")
  return v
}
