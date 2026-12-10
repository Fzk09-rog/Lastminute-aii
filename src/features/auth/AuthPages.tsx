import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"
import { CheckCircle2, Loader2, MailCheck } from "lucide-react"
import { Logo } from "@/components/Logo"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { useAuth } from "./AuthProvider"

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-7 shadow-soft sm:p-9">
        <Logo />
        <h1 className="mt-7 text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1.5 text-slate">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}

function Field(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, id, ...rest } = props
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <input
        id={id}
        {...rest}
        className="h-12 w-full rounded-xl border border-line bg-white px-4 text-base placeholder:text-slate/70 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20"
      />
    </div>
  )
}

function ErrorBox({ message }: { message: string }) {
  return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>
}

function friendly(message: string) {
  const m = message.toLowerCase()
  if (m.includes("invalid login")) return "Email or password is incorrect."
  if (m.includes("email not confirmed")) return "Please verify your email first. Check your inbox for the link."
  if (m.includes("rate limit")) return "Too many attempts. Please wait a few minutes and try again."
  if (m.includes("password should be")) return "Password must be at least 8 characters."
  return message
}

export function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError("")
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return setError(friendly(error.message))
    navigate("/app", { replace: true })
  }

  return (
    <Shell title="Welcome back" subtitle="Log in to continue preparing.">
      <form onSubmit={submit} className="space-y-4">
        <Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <Field id="password" label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-medium text-violet">Forgot password?</Link></div>
        {error && <ErrorBox message={error} />}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Log in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate">New here? <Link to="/register" className="font-semibold text-violet">Create an account</Link></p>
    </Shell>
  )
}

export function Register() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const navigate = useNavigate()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError("")
    if (password.length < 8) return setError("Password must be at least 8 characters.")
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/login` },
    })
    setBusy(false)
    if (error) return setError(friendly(error.message))
    if (data.user && data.user.identities?.length === 0) return setError("This email already has an account. Try logging in.")
    if (data.session) return navigate("/onboarding", { replace: true })
    setSent(true)
  }

  if (sent)
    return (
      <Shell title="Check your email">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-soft text-violet"><MailCheck className="h-7 w-7" /></span>
          <p className="mt-4 text-slate">We sent a verification link to <strong className="text-ink">{email}</strong>. Open it, then log in to continue. Check spam if you don't see it.</p>
          <Link to="/login" className="mt-6 inline-block font-semibold text-violet">Go to login</Link>
        </div>
      </Shell>
    )

  return (
    <Shell title="Create your account" subtitle="Free to start. No card needed.">
      <form onSubmit={submit} className="space-y-4">
        <Field id="name" label="Full name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <Field id="password" label="Password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
        {error && <ErrorBox message={error} />}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Create account</Button>
        <p className="text-center text-xs text-slate">By continuing you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy policy</Link>.</p>
      </form>
      <p className="mt-6 text-center text-sm text-slate">Already have an account? <Link to="/login" className="font-semibold text-violet">Log in</Link></p>
    </Shell>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError("")
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` })
    setBusy(false)
    if (error) return setError(friendly(error.message))
    setSent(true)
  }

  return (
    <Shell title="Reset your password" subtitle="Enter your email and we will send you a reset link.">
      {sent ? (
        <p className="rounded-xl bg-violet-soft p-4 text-sm">If an account exists for <strong>{email}</strong>, a reset link is on its way.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field id="email" label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <ErrorBox message={error} />}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-violet">Back to login</Link></p>
    </Shell>
  )
}

export function ResetPassword() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (done) {
      const t = setTimeout(() => navigate("/app", { replace: true }), 1500)
      return () => clearTimeout(t)
    }
  }, [done, navigate])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError("Password must be at least 8 characters.")
    setBusy(true)
    setError("")
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setError(friendly(error.message))
    setDone(true)
  }

  if (!ready) return <Shell title="Reset password"><Loader2 className="mx-auto h-6 w-6 animate-spin text-violet" /></Shell>
  if (!user)
    return (
      <Shell title="Link expired" subtitle="This reset link is invalid or has expired.">
        <Link to="/forgot-password" className="font-semibold text-violet">Request a new link</Link>
      </Shell>
    )
  if (done)
    return (
      <Shell title="Password updated">
        <p className="flex items-center gap-2 text-success"><CheckCircle2 className="h-5 w-5" /> Taking you to your dashboard…</p>
      </Shell>
    )
  return (
    <Shell title="Choose a new password">
      <form onSubmit={submit} className="space-y-4">
        <Field id="password" label="New password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <ErrorBox message={error} />}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Update password</Button>
      </form>
    </Shell>
  )
}
