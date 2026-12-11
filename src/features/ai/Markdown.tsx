import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

/** Free AI models sometimes answer with LaTeX. Convert the common bits to readable plain text. */
export function tidyMath(md: string): string {
  return md
    .replace(/\\\[([\s\S]*?)\\\]/g, (_m, x) => `\n${String(x).trim()}\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_m, x) => String(x).trim())
    .replace(/\\text(?:bf|it|rm)?\{([^{}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^{}]*)\}/g, "$1")
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1) / ($2)")
    .replace(/\\times/g, "×").replace(/\\cdot/g, "·").replace(/\\div/g, "÷")
    .replace(/\\(?:rightarrow|to)\b/g, "→").replace(/\\leq?\b/g, "≤").replace(/\\geq?\b/g, "≥")
    .replace(/\\%/g, "%").replace(/\\,/g, " ")
}

/** Safe: react-markdown does not render raw HTML. */
export default function Markdown({ children }: { children: string }) {
  return (
    <div className="md-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: (p) => <a {...p} target="_blank" rel="noopener noreferrer nofollow" /> }}>
        {tidyMath(children)}
      </ReactMarkdown>
    </div>
  )
}
