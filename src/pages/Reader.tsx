import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Download, Loader2, Lock, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react"
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs"
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { useBookmarks } from "@/features/materials/useBookmarks"
import { MATERIAL_SELECT, type Material } from "@/features/materials/constants"
import { LinkButton } from "@/components/ui/button"
import { cn } from "@/lib/utils"

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

type Status = "loading" | "ready" | "locked" | "missing" | "error"

export default function Reader() {
  const { materialId = "" } = useParams()
  const { user, isPremium, isAdmin } = useAuth()
  const bm = useBookmarks()
  const [material, setMaterial] = useState<Material | null>(null)
  const [status, setStatus] = useState<Status>("loading")
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [pageInput, setPageInput] = useState("1")
  const [zoom, setZoom] = useState(1)
  const [full, setFull] = useState(false)
  const [rendering, setRendering] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const startPage = useRef(1)

  // 1. Load material details, then ask storage for a short-lived link. The DATABASE decides if this user may open the file.
  useEffect(() => {
    let cancelled = false
    let doc: pdfjs.PDFDocumentProxy | null = null
    async function run() {
      setStatus("loading")
      const { data } = await supabase.from("study_materials").select(MATERIAL_SELECT).eq("id", materialId).maybeSingle()
      if (cancelled) return
      if (!data) return setStatus("missing")
      const m = data as unknown as Material
      setMaterial(m)
      if (m.is_premium && !(isPremium || isAdmin)) return setStatus("locked")

      if (user) {
        const prog = await supabase.from("study_progress").select("last_page").eq("user_id", user.id).eq("material_id", m.id).maybeSingle()
        startPage.current = prog.data?.last_page ?? 1
      }
      const signed = await supabase.storage.from("materials").createSignedUrl(m.file_path, 600)
      if (cancelled) return
      if (signed.error || !signed.data) return setStatus(m.is_premium ? "locked" : "error")
      try {
        doc = await pdfjs.getDocument({ url: signed.data.signedUrl, standardFontDataUrl: "/standard_fonts/" }).promise
        if (cancelled) return void doc.destroy()
        setPdf(doc)
        const p = Math.min(Math.max(startPage.current, 1), doc.numPages)
        setPage(p)
        setPageInput(String(p))
        setStatus("ready")
      } catch {
        if (!cancelled) setStatus("error")
      }
    }
    void run()
    return () => { cancelled = true; void doc?.destroy() }
  }, [materialId, user, isPremium, isAdmin])

  // 2. Track width for fit-to-width
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [status, full])

  // 3. Draw the current page
  useEffect(() => {
    if (!pdf || !canvasRef.current || width === 0) return
    let task: pdfjs.RenderTask | null = null
    let cancelled = false
    async function draw() {
      setRendering(true)
      const p = await pdf!.getPage(page)
      if (cancelled) return
      const base = p.getViewport({ scale: 1 })
      const fit = Math.max(width - 16, 200) / base.width
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const vp = p.getViewport({ scale: fit * zoom * dpr })
      const canvas = canvasRef.current!
      canvas.width = vp.width
      canvas.height = vp.height
      canvas.style.width = `${vp.width / dpr}px`
      canvas.style.height = `${vp.height / dpr}px`
      task = p.render({ canvasContext: canvas.getContext("2d")!, viewport: vp })
      try { await task.promise } catch { /* cancelled by a newer render */ }
      if (!cancelled) setRendering(false)
    }
    void draw()
    return () => { cancelled = true; task?.cancel() }
  }, [pdf, page, zoom, width])

  // 4. Save reading progress
  useEffect(() => {
    if (status !== "ready" || !user || !pdf || !material) return
    const t = setTimeout(() => {
      const row: Record<string, unknown> = { user_id: user.id, material_id: material.id, last_page: page, last_opened_at: new Date().toISOString() }
      if (page === pdf.numPages) row.completed = true
      void supabase.from("study_progress").upsert(row, { onConflict: "user_id,material_id" })
    }, 800)
    return () => clearTimeout(t)
  }, [page, status, user, pdf, material])

  const go = useCallback((n: number) => {
    if (!pdf) return
    const p = Math.min(Math.max(n, 1), pdf.numPages)
    setPage(p)
    setPageInput(String(p))
    wrapRef.current?.scrollTo({ top: 0 })
  }, [pdf])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).tagName === "INPUT") return
      if (e.key === "ArrowRight" || e.key === "PageDown") go(page + 1)
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(page - 1)
      if (e.key === "Escape") setFull(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, page])

  async function download() {
    if (!material) return
    const { data } = await supabase.storage.from("materials").createSignedUrl(material.file_path, 60, { download: `${material.title}.pdf` })
    if (data) window.location.href = data.signedUrl
  }

  const canDownload = !!material?.allow_download && (!material.is_premium || isPremium || isAdmin)
  const marked = material ? bm.ids.has(material.id) : false
  const btn = "grid h-11 w-11 place-items-center rounded-xl text-white/90 hover:bg-white/10 disabled:opacity-40"

  if (status === "loading")
    return <div className="grid min-h-screen place-items-center"><Loader2 className="h-6 w-6 animate-spin text-violet" /></div>

  if (status !== "ready")
    return (
      <div className="grid min-h-screen place-items-center px-5">
        <div className="max-w-sm rounded-2xl border border-line bg-white p-8 text-center shadow-soft">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-violet-soft text-violet"><Lock className="h-5 w-5" /></span>
          <h1 className="mt-4 text-xl font-bold">
            {status === "locked" ? "Premium material" : status === "missing" ? "Material not found" : "Could not open this file"}
          </h1>
          <p className="mt-2 text-slate">
            {status === "locked" ? `"${material?.title}" is part of Premium. Upgrade to read all notes, papers and questions.`
              : status === "missing" ? "It may have been removed or is not available for you."
              : "Please check your connection and try again."}
          </p>
          {status === "locked" && <LinkButton to="/app/subscription" className="mt-5 w-full">See Premium plans</LinkButton>}
          <Link to="/app/library" className="mt-4 inline-block text-sm font-medium text-violet">Back to library</Link>
        </div>
      </div>
    )

  return (
    <div className={cn("flex flex-col bg-[#1b1f33]", full ? "fixed inset-0 z-50" : "h-[100dvh]")}>
      <header className="flex items-center gap-1 bg-navy px-2 pt-safe text-white">
        {!full && <button onClick={() => history.back()} className={btn} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>}
        <div className="min-w-0 flex-1 px-1 py-2">
          <p className="truncate text-sm font-semibold">{material?.title}</p>
          <p className="truncate text-xs text-white/60">{material?.subject?.name}</p>
        </div>
        <button className={btn} onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} aria-label="Zoom out"><ZoomOut className="h-5 w-5" /></button>
        <button onClick={() => setZoom(1)} className="hidden h-11 min-w-12 rounded-xl px-1 text-xs text-white/80 hover:bg-white/10 sm:block" aria-label="Reset zoom">{Math.round(zoom * 100)}%</button>
        <button className={btn} onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} aria-label="Zoom in"><ZoomIn className="h-5 w-5" /></button>
        <button className={btn} onClick={() => material && bm.toggle(material.id)} aria-label={marked ? "Remove bookmark" : "Bookmark"} aria-pressed={marked}><Bookmark className={cn("h-5 w-5", marked && "fill-white")} /></button>
        {canDownload && <button className={btn} onClick={download} aria-label="Download"><Download className="h-5 w-5" /></button>}
        <button className={btn} onClick={() => setFull((f) => !f)} aria-label={full ? "Exit full screen" : "Full screen"}>{full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}</button>
      </header>

      <div ref={wrapRef} className="relative flex-1 overflow-auto px-2 py-3">
        <canvas ref={canvasRef} className="mx-auto block bg-white shadow-lift" />
        {rendering && <Loader2 className="absolute right-4 top-4 h-5 w-5 animate-spin text-white/70" />}
      </div>

      <footer className="flex items-center justify-center gap-2 bg-navy px-3 py-2 pb-safe text-white">
        <button className={btn} onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft className="h-5 w-5" /></button>
        <form onSubmit={(e) => { e.preventDefault(); go(parseInt(pageInput, 10) || 1) }} className="flex items-center gap-2 text-sm">
          <input
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
            onBlur={() => setPageInput(String(page))}
            inputMode="numeric"
            aria-label="Page number"
            className="h-10 w-14 rounded-lg bg-white/10 text-center text-white focus:outline-none focus:ring-2 focus:ring-electric"
          />
          <span className="text-white/70">of {pdf?.numPages}</span>
        </form>
        <button className={btn} onClick={() => go(page + 1)} disabled={!pdf || page >= pdf.numPages} aria-label="Next page"><ChevronRight className="h-5 w-5" /></button>
      </footer>
    </div>
  )
}
