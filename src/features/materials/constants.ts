import { BookOpenText, FileCheck2, FileQuestion, FileText, History, ScrollText, Zap, type LucideIcon } from "lucide-react"

export type MaterialType =
  | "complete_notes" | "chapter_notes" | "important_questions" | "answers"
  | "previous_paper" | "model_paper" | "quick_revision"

export const typeMeta: Record<MaterialType, { label: string; icon: LucideIcon }> = {
  complete_notes: { label: "Complete notes", icon: BookOpenText },
  chapter_notes: { label: "Chapter notes", icon: FileText },
  important_questions: { label: "Important questions", icon: FileQuestion },
  answers: { label: "Answers", icon: FileCheck2 },
  previous_paper: { label: "Previous papers", icon: History },
  model_paper: { label: "Model papers", icon: ScrollText },
  quick_revision: { label: "Quick revision", icon: Zap },
}

export const typeOrder = Object.keys(typeMeta) as MaterialType[]

export type Material = {
  id: string
  title: string
  description: string | null
  material_type: MaterialType
  is_premium: boolean
  allow_download: boolean
  verification_status: "unverified" | "verified" | "demo"
  source_attribution: string | null
  academic_year: string | null
  subject_id: string
  chapter_id: string | null
  file_path: string
  subject: { name: string } | null
  chapter: { number: number; title: string } | null
}

export const MATERIAL_SELECT =
  "id, title, description, material_type, is_premium, allow_download, verification_status, source_attribution, academic_year, subject_id, chapter_id, file_path, subject:subjects!inner(name, semester_id), chapter:chapters(number, title)"
