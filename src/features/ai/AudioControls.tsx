import { useEffect, useState } from "react"
import { Pause, Play, Square, Volume2 } from "lucide-react"

function plain(md: string) {
  return md.replace(/```[\s\S]*?```/g, " ").replace(/[#*_`>|~-]+/g, " ").replace(/\[(.*?)\]\(.*?\)/g, "$1").replace(/\s+/g, " ").trim()
}

/** Reads text aloud using the browser's built-in speech. Quality and voices depend on the device. */
export default function AudioControls({ text }: { text: string }) {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle")
  const [rate, setRate] = useState(1)

  useEffect(() => () => { if (supported) window.speechSynthesis.cancel() }, [supported, text])
  if (!supported) return null

  function play() {
    if (state === "paused") { window.speechSynthesis.resume(); return setState("playing") }
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(plain(text))
    u.rate = rate
    u.lang = "en-IN"
    u.onend = () => setState("idle")
    u.onerror = () => setState("idle")
    window.speechSynthesis.speak(u)
    setState("playing")
  }
  const btn = "grid h-11 w-11 place-items-center rounded-xl border border-line bg-white hover:bg-violet-soft"
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Audio revision">
      <Volume2 className="h-4 w-4 text-slate" />
      {state === "playing"
        ? <button className={btn} onClick={() => { window.speechSynthesis.pause(); setState("paused") }} aria-label="Pause"><Pause className="h-5 w-5" /></button>
        : <button className={btn} onClick={play} aria-label="Listen"><Play className="h-5 w-5" /></button>}
      <button className={btn} onClick={() => { window.speechSynthesis.cancel(); setState("idle") }} aria-label="Stop" disabled={state === "idle"}><Square className="h-4 w-4" /></button>
      <select aria-label="Speed" value={rate} onChange={(e) => setRate(Number(e.target.value))} disabled={state !== "idle"} className="h-11 rounded-xl border border-line bg-white px-2 text-sm">
        <option value={0.8}>0.8x</option><option value={1}>1x</option><option value={1.25}>1.25x</option><option value={1.5}>1.5x</option>
      </select>
    </div>
  )
}
