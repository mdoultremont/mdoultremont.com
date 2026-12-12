export const gestures = [
  "Yes",
  "No",
  "Wink",
  "Blink",
  "Tip cap",
  "Laugh",
] as const
export type Gesture = (typeof gestures)[number]
export type Motion = Gesture | "Idle"

export type Player = {
  play: (gesture: Gesture) => void
  idle: (enabled: boolean) => void
  dispose: () => void
}

export function playback(
  update: (state: Motion) => void,
  duration: (gesture: Gesture) => number,
  draw: (state: Motion, elapsed: number, drift: number, delta: number) => void,
  dispose: () => void
): Player {
  let state: Motion = "Idle"
  let start = 0
  let drift = 0
  let moving = false
  let previous = performance.now()
  let nextBlink = 3 + Math.random() * 3
  let frame = 0

  function tick(now: number) {
    const delta = Math.min(Math.max(0, now - previous), 50) / 1000
    if (moving) drift += delta
    previous = now
    const elapsed = Math.max(0, now - start) / 1000
    if (state !== "Idle" && elapsed >= duration(state)) {
      state = "Idle"
      update(state)
    }
    const blink = drift - nextBlink
    if (moving && state === "Idle" && blink >= 0 && blink < duration("Blink")) {
      draw("Blink", blink, drift, delta)
    } else {
      if (blink >= 0) nextBlink = drift + 3 + Math.random() * 3
      draw(state, elapsed, moving ? drift : 0, delta)
    }
    if (moving || state !== "Idle") frame = requestAnimationFrame(tick)
  }

  function refresh() {
    cancelAnimationFrame(frame)
    tick(performance.now())
  }

  return {
    play(gesture) {
      nextBlink = drift + 3 + Math.random() * 3
      state = gesture
      start = performance.now()
      update(state)
      refresh()
    },
    idle(enabled) {
      moving = enabled
      refresh()
    },
    dispose() {
      cancelAnimationFrame(frame)
      dispose()
    },
  }
}
