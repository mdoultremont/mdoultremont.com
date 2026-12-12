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
  draw: (state: Motion, elapsed: number, drift: number) => void,
  dispose: () => void
): Player {
  let state: Motion = "Idle"
  let start = 0
  let drift = 0
  let moving = false
  let previous = 0
  let frame = 0

  function tick(now: number) {
    if (moving) drift += Math.min(now - previous, 50) / 1000
    previous = now
    const elapsed = Math.max(0, now - start) / 1000
    if (state !== "Idle" && elapsed >= duration(state)) {
      state = "Idle"
      update(state)
    }
    draw(state, elapsed, moving ? drift : 0)
    if (moving || state !== "Idle") frame = requestAnimationFrame(tick)
  }

  function refresh() {
    cancelAnimationFrame(frame)
    tick(performance.now())
  }

  return {
    play(gesture) {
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
