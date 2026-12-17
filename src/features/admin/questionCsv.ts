// Turns rows from a CSV file into the format the database import function expects, and checks them first.
export type ImportRow = {
  chapter?: string; type: string; marks?: string; question: string; answer: string
  options?: string[]; correct?: string; premium?: boolean; source?: string; year?: string
}

export const CSV_HEADERS = ["chapter", "type", "marks", "question", "answer", "option_a", "option_b", "option_c", "option_d", "correct", "premium", "source", "year"]

export const CSV_TEMPLATE = [
  CSV_HEADERS.join(","),
  `1,short,2,"EXAMPLE: Define accounting.","EXAMPLE answer: Accounting is the process of recording, classifying and summarising financial transactions.",,,,,,no,,`,
  `1,mcq,1,"EXAMPLE: Which is the accounting equation?","Assets = Liabilities + Equity","Assets = Liabilities - Equity","Assets = Liabilities + Equity","Assets + Liabilities = Equity","None of these",B,yes,,`,
  `2,long,8,"EXAMPLE: Explain the golden rules of accounting.","EXAMPLE answer outline: Personal, real and nominal account rules.",,,,,,yes,,`,
].join("\n")

const truthy = (v?: string) => ["yes", "y", "true", "1", "premium"].includes((v ?? "").trim().toLowerCase())
const letterToNumber = (v: string) => {
  const t = v.trim().toUpperCase()
  if (/^[A-F]$/.test(t)) return String(t.charCodeAt(0) - 64)
  return /^[1-6]$/.test(t) ? t : ""
}

export function csvToRows(records: Record<string, string>[]): { rows: ImportRow[]; problems: string[] } {
  const rows: ImportRow[] = []
  const problems: string[] = []
  records.forEach((raw, idx) => {
    const r: Record<string, string> = {}
    for (const [k, v] of Object.entries(raw)) r[k.trim().toLowerCase()] = (v ?? "").toString().trim()
    const line = idx + 2   // line 1 is the header
    const type = (r.type ?? "").toLowerCase()
    if (!["short", "long", "mcq"].includes(type)) return void problems.push(`Line ${line}: type must be short, long or mcq`)
    if ((r.question ?? "").length < 3) return void problems.push(`Line ${line}: question is empty`)
    if (!r.answer) return void problems.push(`Line ${line}: answer is empty`)
    const row: ImportRow = { chapter: r.chapter || undefined, type, marks: r.marks || undefined, question: r.question, answer: r.answer, premium: truthy(r.premium), source: r.source || undefined, year: r.year || undefined }
    if (type === "mcq") {
      const options = ["option_a", "option_b", "option_c", "option_d", "option_e", "option_f"].map((k) => r[k] ?? "").filter(Boolean)
      if (options.length < 2) return void problems.push(`Line ${line}: an MCQ needs at least 2 options`)
      const correct = letterToNumber(r.correct ?? "")
      if (!correct || Number(correct) > options.length) return void problems.push(`Line ${line}: "correct" must be a letter A-${String.fromCharCode(64 + options.length)} that matches an option`)
      row.options = options
      row.correct = correct
    }
    rows.push(row)
  })
  return { rows, problems }
}
