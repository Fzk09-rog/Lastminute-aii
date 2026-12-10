// DEMO DATA ONLY. Replace with real, verified content from the database in Phase 2+.
export const demoStudent = {
  name: "Aarav",
  university: "Demo University",
  course: "B.Com",
  semester: "Semester 3",
}

export type DemoSubject = {
  id: string
  name: string
  code: string
  progress: number
  chapters: string
  tone: string
}

export const demoSubjects: DemoSubject[] = [
  { id: "s1", name: "Financial Accounting", code: "DEMO-101", progress: 72, chapters: "9 of 12 chapters", tone: "bg-violet" },
  { id: "s2", name: "Business Statistics", code: "DEMO-102", progress: 45, chapters: "5 of 11 chapters", tone: "bg-electric" },
  { id: "s3", name: "Corporate Law", code: "DEMO-103", progress: 28, chapters: "3 of 10 chapters", tone: "bg-success" },
  { id: "s4", name: "Cost Accounting", code: "DEMO-104", progress: 60, chapters: "6 of 10 chapters", tone: "bg-warning" },
]

export const demoRecent = [
  { id: "r1", title: "Depreciation Methods", meta: "Financial Accounting · Chapter 4 · Notes", type: "Notes" },
  { id: "r2", title: "Measures of Dispersion", meta: "Business Statistics · Chapter 3 · Important questions", type: "Questions" },
  { id: "r3", title: "Demo Model Paper 1", meta: "Corporate Law · Model paper", type: "Paper" },
]

export const demoExams = [
  { id: "e1", subject: "Financial Accounting", date: "In 12 days", day: "22", month: "Dec" },
  { id: "e2", subject: "Business Statistics", date: "In 15 days", day: "25", month: "Dec" },
  { id: "e3", subject: "Corporate Law", date: "In 19 days", day: "29", month: "Dec" },
]

export const demoRevision = [
  "Partnership accounts: admission of a partner",
  "Probability: Bayes' theorem",
  "Companies Act: types of share capital",
]

export const plans = [
  {
    id: "free",
    name: "Free",
    price: "₹0",
    period: "forever",
    blurb: "Try it out before you commit.",
    features: [
      "Limited study materials",
      "Limited important questions",
      "5 AI questions per day",
      "Basic chapter summaries",
      "1 mock test per week",
    ],
    cta: "Start free",
    featured: false,
  },
  {
    id: "monthly",
    name: "Premium Monthly",
    price: "₹99",
    period: "per month",
    blurb: "Everything, when exams are close.",
    features: [
      "All available study materials",
      "Previous year papers",
      "AI doubt solver and notes generator",
      "AI mock tests and study planner",
      "Quick revision and audio revision",
      "Higher daily AI limits",
    ],
    cta: "Get Monthly",
    featured: false,
  },
  {
    id: "semester",
    name: "Premium Semester",
    price: "₹249",
    period: "for 6 months",
    blurb: "One payment for the whole semester.",
    features: [
      "Everything in Monthly",
      "Full six-month access",
      "Highest daily AI limits",
      "Complete semester resources",
      "Priority access to new materials",
    ],
    cta: "Get Semester",
    featured: true,
  },
]

export const faqs = [
  { q: "Which universities and courses are covered?", a: "We are starting with Bengaluru universities and colleges for B.Com, BBA, BCA, BA and B.Sc. More universities, courses and subjects are added regularly, with no app update needed." },
  { q: "Is the study material verified?", a: "Every material shows its source and a verification status, so you can see what has been checked. AI-generated content is always labelled as AI-generated." },
  { q: "Can the AI predict my exam questions?", a: "No. The AI generates practice questions based on your syllabus and notes. They are study suggestions, not guaranteed exam predictions." },
  { q: "Are AI marks the same as university marks?", a: "No. The answer evaluator gives suggested marks against a clear rubric to help you improve. It is not an official university evaluation." },
  { q: "How do payments work?", a: "Payments are handled securely by Razorpay. Premium access is switched on only after the payment is confirmed on our server." },
  { q: "Can I use it on my phone?", a: "Yes. LastMinute AI is a web app that works in your phone browser and can be added to your home screen like an app." },
]
