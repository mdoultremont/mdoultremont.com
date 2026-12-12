import { useEffect, useRef, useState } from "react"
import { gestures } from "./motion"
import type { Motion, Player } from "./motion"
import { createFrames } from "./frames"

export function AvatarPage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<Player | null>(null)
  const [motion, setMotion] = useState<Motion>("Idle")
  const [idle, setIdle] = useState(true)
  const [mode, setMode] = useState<"loading" | "scene" | "frames" | "failed">(
    "loading"
  )
  const ready = mode === "scene" || mode === "frames"

  useEffect(() => {
    const target = canvas.current!
    let cancelled = false
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    function sync() {
      setIdle(!media.matches)
    }
    sync()
    media.addEventListener("change", sync)
    async function init() {
      let next: Player
      let scene = false
      try {
        if (target.getContext("webgl2", { alpha: true, antialias: true })) {
          const { createScene } = await import("./scene")
          if (cancelled) return
          next = await createScene(target, setMotion)
          scene = true
        } else {
          next = await createFrames(target, setMotion)
        }
      } catch {
        if (!cancelled) setMode("failed")
        return
      }
      if (cancelled) {
        next.dispose()
        return
      }
      player.current = next
      setMode(scene ? "scene" : "frames")
    }
    void init()
    return () => {
      cancelled = true
      media.removeEventListener("change", sync)
      player.current?.dispose()
      player.current = null
    }
  }, [])
  useEffect(() => {
    player.current?.idle(idle)
  }, [idle, ready])

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-svh max-w-3xl flex-col items-center justify-center gap-6 px-5 py-10 sm:gap-9"
    >
      <h1 className="sr-only">Matthieu's animated avatar</h1>
      <div className="relative w-full max-w-[min(58svh,30rem)]">
        {!ready && (
          <img
            src="/media/avatar/avatar.webp"
            alt=""
            className="absolute inset-0 w-full"
          />
        )}
        <canvas
          ref={canvas}
          aria-label="Animated 3D portrait of Matthieu"
          className={`relative aspect-square w-full ${mode === "scene" ? "cursor-grab active:cursor-grabbing" : ""}`}
        />
      </div>
      <section aria-label="Animation controls" className="w-full max-w-md">
        <div className="mb-4 flex min-h-11 items-center justify-between gap-2 text-sm text-muted-foreground">
          <p aria-live="polite" className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-brand" />
            {mode === "failed"
              ? "Animation unavailable"
              : !ready
                ? "Loading…"
                : motion}
          </p>
          <button
            type="button"
            disabled={!ready}
            aria-pressed={idle}
            onClick={() => setIdle(!idle)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium hover:text-ink"
          >
            Idle motion
            <span
              className={`flex h-5 w-8 items-center rounded-full p-0.5 ${idle ? "bg-ink" : "bg-line"}`}
            >
              <span
                className={`size-4 rounded-full bg-white transition-transform ${idle ? "translate-x-3" : ""}`}
              />
            </span>
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {gestures.map((gesture) => (
            <button
              type="button"
              key={gesture}
              disabled={!ready}
              aria-pressed={motion === gesture}
              onClick={() => player.current?.play(gesture)}
              className="min-h-12 cursor-pointer rounded-xl border border-line bg-white px-2 text-sm font-medium shadow-xs transition-colors hover:border-ink active:translate-y-px disabled:opacity-50 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {gesture}
            </button>
          ))}
        </div>
        <p className="mt-5 min-h-5 text-center text-xs text-muted-foreground">
          {mode === "scene" ? "Drag to rotate" : ""}
        </p>
      </section>
    </main>
  )
}
