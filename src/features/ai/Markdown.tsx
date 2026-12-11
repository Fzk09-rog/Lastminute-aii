import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

/** Safe: react-markdown does not render raw HTML. */
export default function Markdown({ children }: { children: string }) {
  return (
    <div className="md-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: (p) => <a {...p} target="_blank" rel="noopener noreferrer nofollow" /> }}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
