import { useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight, BookOpenCheck, BrainCircuit, CalendarCheck, Check, ChevronDown, ClipboardCheck,
  FileQuestion, GraduationCap, Library, Menu, MessageSquareText, ScrollText, Sparkles, Timer,
  Volume2, X, Zap, ShieldCheck, Smartphone, Search,
} from "lucide-react"
import { Logo } from "@/components/Logo"
import { LinkButton } from "@/components/ui/button"
import { faqs, plans } from "@/data/demo"
import { cn } from "@/lib/utils"

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "Courses", href: "#courses" },
  { label: "How it works", href: "#how" },
  { label: "Pricing", href: "#pricing" },
]

function Navbar() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur pt-safe">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} className="text-[15px] font-medium text-slate transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <LinkButton to="/login" variant="ghost" size="sm">Login</LinkButton>
          <LinkButton to="/register" size="sm">Get Started</LinkButton>
        </div>
        <button
          className="grid h-11 w-11 place-items-center rounded-xl hover:bg-violet-soft md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-white px-5 pb-5 pt-2 md:hidden">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-b border-line py-3.5 text-base font-medium">
              {l.label}
            </a>
          ))}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <LinkButton to="/login" variant="secondary">Login</LinkButton>
            <LinkButton to="/register">Get Started</LinkButton>
          </div>
        </div>
      )}
    </header>
  )
}

/* Original product preview built in code: no stock photos */
function HeroPreview() {
  const subjects = [
    { n: "Financial Accounting", p: 72, c: "bg-violet" },
    { n: "Business Statistics", p: 45, c: "bg-electric" },
    { n: "Corporate Law", p: 28, c: "bg-success" },
  ]
  return (
    <div className="relative mx-auto mb-14 w-full max-w-[560px] sm:mb-10">
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
        <div className="flex items-center gap-1.5 border-b border-line bg-bg px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-line" /><span className="h-2.5 w-2.5 rounded-full bg-line" /><span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="ml-3 rounded-md bg-white px-3 py-1 text-xs text-slate border border-line">lastminute.ai/app</span>
        </div>
        <div className="grid grid-cols-[52px_1fr] sm:grid-cols-[150px_1fr]">
          <div className="hidden bg-navy p-3 sm:block">
            {["Overview", "My Courses", "AI Assistant", "Mock Tests"].map((t, i) => (
              <div key={t} className={cn("mb-1 rounded-lg px-3 py-2 text-xs font-medium", i === 0 ? "bg-violet text-white" : "text-white/60")}>{t}</div>
            ))}
          </div>
          <div className="bg-navy p-3 sm:hidden">
            {[Library, BookOpenCheck, Sparkles, Timer].map((I, i) => (
              <div key={i} className={cn("mb-1 grid h-8 place-items-center rounded-lg", i === 0 ? "bg-violet text-white" : "text-white/60")}><I className="h-4 w-4" /></div>
            ))}
          </div>
          <div className="space-y-3 p-4 pb-16">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Good evening, Aarav</p>
                <p className="text-xs text-slate">B.Com · Semester 3</p>
              </div>
              <div className="rounded-lg bg-violet-soft px-2.5 py-1.5 text-xs font-semibold text-violet">12 days to exam</div>
            </div>
            <div className="space-y-2.5 rounded-xl border border-line p-3">
              {subjects.map((s) => (
                <div key={s.n}>
                  <div className="mb-1 flex justify-between text-xs"><span className="font-medium">{s.n}</span><span className="text-slate">{s.p}%</span></div>
                  <div className="h-1.5 rounded-full bg-bg"><div className={cn("h-1.5 rounded-full", s.c)} style={{ width: `${s.p}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-16 left-3 w-[82%] rounded-2xl border border-line bg-white p-4 shadow-lift sm:-bottom-12 sm:-left-6 sm:w-[300px]">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-violet"><Sparkles className="h-3.5 w-3.5" />AI doubt solver</div>
        <p className="text-[13px] font-medium">What is the difference between straight-line and written-down value depreciation?</p>
        <p className="mt-2 text-xs leading-relaxed text-slate">Straight-line charges the same amount every year. Written-down value charges a fixed percentage on the reducing balance…</p>
      </div>
      <div className="absolute -right-2 -top-4 hidden items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-lift sm:flex">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-success/10 text-success"><Check className="h-4 w-4" /></span>
        <div><p className="text-xs font-semibold">Mock test: 18/20</p><p className="text-[11px] text-slate">Chapter 4 · Medium</p></div>
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 md:pb-24 md:pt-20">
      <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-slate">
            <span className="h-2 w-2 rounded-full bg-success" /> Built for Bengaluru college students
          </p>
          <h1 className="text-[2.5rem] font-extrabold leading-[1.05] sm:text-5xl lg:text-[3.5rem]">
            Your Exams. Your Preparation. Your Best Performance.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate">
            Everything you need to prepare smarter. Complete study materials and AI-powered exam preparation in one place.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <LinkButton to="/register" size="lg">Start Preparing <ArrowRight className="h-4 w-4" /></LinkButton>
            <a href="#features" className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-white px-6 text-base font-semibold transition-colors hover:bg-bg">
              Explore Features
            </a>
          </div>
          <p className="mt-5 text-sm text-slate">Free plan available. No card needed.</p>
        </div>
        <HeroPreview />
      </div>
    </section>
  )
}

function Benefits() {
  const items = [
    { icon: Library, t: "Organised by your syllabus", d: "University, course, semester, subject and chapter, exactly how your exams are structured." },
    { icon: ShieldCheck, t: "Sources you can see", d: "Every material shows where it came from and whether it has been verified." },
    { icon: Smartphone, t: "Works on your phone", d: "Read notes and practise on any browser. Add it to your home screen." },
  ]
  return (
    <section className="border-y border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
        {items.map(({ icon: I, t, d }) => (
          <div key={t} className="flex gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-soft text-violet"><I className="h-5 w-5" /></span>
            <div><h3 className="font-semibold">{t}</h3><p className="mt-1 text-[15px] leading-relaxed text-slate">{d}</p></div>
          </div>
        ))}
      </div>
    </section>
  )
}

function SectionHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <h2 className="text-3xl font-bold sm:text-4xl">{title}</h2>
      {sub && <p className="mt-3 text-lg text-slate">{sub}</p>}
    </div>
  )
}

function HowItWorks() {
  const steps = [
    { icon: GraduationCap, t: "Choose your university", d: "Pick from the universities we cover." },
    { icon: ScrollText, t: "Select your course", d: "B.Com, BBA, BCA, BA or B.Sc, and your semester." },
    { icon: Library, t: "Open your study materials", d: "Notes, questions and papers for every subject." },
    { icon: BrainCircuit, t: "Prepare with AI", d: "Ask doubts, take mock tests, plan your revision." },
  ]
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
      <SectionHead title="Ready in four steps" sub="Set it up once. We remember your course and semester." />
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(({ icon: I, t, d }, i) => (
          <li key={t} className="rounded-2xl border border-line bg-white p-6 shadow-soft">
            <div className="mb-5 flex items-center justify-between">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-electric"><I className="h-5 w-5" /></span>
              <span className="text-sm font-semibold text-slate">Step {i + 1}</span>
            </div>
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-slate">{d}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Features() {
  const items = [
    { icon: Library, t: "Complete study library", d: "Chapter-wise notes, previous year papers and model papers in one searchable place." },
    { icon: MessageSquareText, t: "AI doubt solver", d: "Ask in plain language and get step-by-step explanations with examples." },
    { icon: FileQuestion, t: "Important questions", d: "Short, long and MCQ practice questions with suggested answers." },
    { icon: ClipboardCheck, t: "AI mock tests", d: "Timed tests by subject and chapter, with scores and explanations for every mistake." },
    { icon: Zap, t: "Quick revision", d: "Key definitions, formulas and summaries for the night before." },
    { icon: CalendarCheck, t: "Study planner", d: "Tell us your exam date and daily hours. Get a realistic schedule." },
  ]
  return (
    <section id="features" className="scroll-mt-20 bg-white py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHead title="Everything for exam week, in one place" />
        <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ icon: I, t, d }) => (
            <div key={t}>
              <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-violet-soft text-violet"><I className="h-5 w-5" /></span>
              <h3 className="text-lg font-semibold">{t}</h3>
              <p className="mt-1.5 leading-relaxed text-slate">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Courses() {
  const courses = [
    { n: "B.Com", d: "Accounting, taxation, law" },
    { n: "BBA", d: "Management, marketing, finance" },
    { n: "BCA", d: "Programming, databases, networks" },
    { n: "BA", d: "Languages, history, economics" },
    { n: "B.Sc", d: "Sciences and mathematics" },
  ]
  return (
    <section id="courses" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
      <SectionHead title="Courses we are starting with" sub="More universities and subjects are added from our admin dashboard as verified content arrives." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {courses.map((c, i) => (
          <div key={c.n} className={cn("rounded-2xl border border-line bg-white p-5 shadow-soft transition-shadow hover:shadow-lift", i === 4 && "col-span-2 md:col-span-1")}>
            <p className="text-2xl font-bold">{c.n}</p>
            <p className="mt-1.5 text-sm text-slate">{c.d}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function AIShowcase() {
  const tools = [
    { icon: Sparkles, t: "Notes generator", d: "Short, detailed or easy-explanation notes for any chapter." },
    { icon: ClipboardCheck, t: "Answer evaluator", d: "Suggested marks, missing points and how to improve. Not official university marks." },
    { icon: Volume2, t: "Audio revision", d: "Listen to your notes while travelling." },
    { icon: Search, t: "Answers from your materials", d: "The assistant prefers verified notes and shows its sources." },
  ]
  return (
    <section className="bg-navy py-20 text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">An AI tutor that knows your syllabus</h2>
          <p className="mt-4 text-lg leading-relaxed text-white/70">
            Ask a question and get an answer grounded in your subject. AI-generated questions are practice suggestions, not exam predictions.
          </p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {tools.map(({ icon: I, t, d }) => (
              <div key={t}>
                <I className="mb-2 h-5 w-5 text-electric" />
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-white/60">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-2 p-5">
          <div className="space-y-4">
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-violet px-4 py-3 text-[15px]">Explain the golden rules of accounting with an example</div>
            <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-white/10 px-4 py-3 text-[15px] leading-relaxed">
              There are three rules, one for each type of account.
              <p className="mt-2 text-white/70"><strong className="text-white">Personal:</strong> debit the receiver, credit the giver. <strong className="text-white">Real:</strong> debit what comes in, credit what goes out…</p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 text-xs text-white/70"><BookOpenCheck className="h-3.5 w-3.5" /> Source: Demo notes, Chapter 2</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
      <SectionHead title="Simple pricing for students" sub="Start free. Upgrade when exams get close." />
      <div className="grid gap-5 lg:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className={cn("relative flex flex-col rounded-2xl border bg-white p-7 shadow-soft", p.featured ? "border-violet ring-1 ring-violet" : "border-line")}>
            {p.featured && <span className="absolute -top-3 left-7 rounded-full bg-violet px-3 py-1 text-xs font-semibold text-white">Best value</span>}
            <h3 className="text-lg font-semibold">{p.name}</h3>
            <p className="mt-1 text-sm text-slate">{p.blurb}</p>
            <p className="mt-5"><span className="text-4xl font-bold tracking-tight">{p.price}</span> <span className="text-slate">{p.period}</span></p>
            <ul className="mt-6 flex-1 space-y-3">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5 text-[15px]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{f}</li>
              ))}
            </ul>
            <LinkButton to="/register" variant={p.featured ? "primary" : "secondary"} className="mt-7 w-full">{p.cta}</LinkButton>
          </div>
        ))}
      </div>
    </section>
  )
}

function FAQ() {
  return (
    <section className="bg-white py-20">
      <div className="mx-auto max-w-3xl px-5">
        <SectionHead title="Questions students ask" />
        <div className="divide-y divide-line rounded-2xl border border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <ChevronDown className="h-5 w-5 shrink-0 text-slate transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 leading-relaxed text-slate">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function CTA() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <div className="rounded-3xl bg-navy px-6 py-14 text-center text-white sm:px-12">
        <h2 className="mx-auto max-w-xl text-3xl font-bold sm:text-4xl">Exams are close. Start with what matters.</h2>
        <p className="mx-auto mt-3 max-w-md text-white/70">Pick your course and get to your notes in under two minutes.</p>
        <LinkButton to="/register" size="lg" className="mt-8">Start Preparing</LinkButton>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="bg-navy text-white pb-safe">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo dark />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">AI-powered exam preparation for college students.</p>
        </div>
        {[
          { h: "Product", l: [["Features", "#features"], ["Courses", "#courses"], ["Pricing", "#pricing"]] },
          { h: "Support", l: [["Contact", "mailto:support@example.com"], ["Help centre", "#"]] },
          { h: "Legal", l: [["Privacy policy", "/privacy"], ["Terms of use", "/terms"]] },
        ].map((c) => (
          <div key={c.h}>
            <h3 className="mb-3 text-sm font-semibold">{c.h}</h3>
            <ul className="space-y-2.5 text-sm text-white/60">
              {c.l.map(([t, h]) => (
                <li key={t}>{h.startsWith("/") ? <Link to={h} className="hover:text-white">{t}</Link> : <a href={h} className="hover:text-white">{t}</a>}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">© {new Date().getFullYear()} LastMinute AI. All rights reserved.</div>
    </footer>
  )
}

export default function Landing() {
  return (
    <div>
      <Navbar />
      <main>
        <Hero />
        <Benefits />
        <HowItWorks />
        <Features />
        <Courses />
        <AIShowcase />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </div>
  )
}
