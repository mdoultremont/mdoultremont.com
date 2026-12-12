import { afterEach, expect, it, vi } from "vitest"
import { playback } from "./motion"

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup() {
  vi.useFakeTimers()
  vi.stubGlobal("requestAnimationFrame", (draw: FrameRequestCallback) =>
    setTimeout(() => draw(performance.now()), 16)
  )
  vi.stubGlobal("cancelAnimationFrame", clearTimeout)
  const draw = vi.fn<Parameters<typeof playback>[2]>()
  const update = vi.fn<Parameters<typeof playback>[0]>()
  const dispose = vi.fn<() => void>()
  const player = playback(update, () => 0.1, draw, dispose)
  return { player, draw, update, dispose }
}

it("returns to a still pose after a requested gesture when idle motion is off", () => {
  const { player, draw, update } = setup()
  player.idle(false)
  expect(vi.getTimerCount()).toBe(0)
  player.play("Blink")
  vi.advanceTimersByTime(120)
  expect(update.mock.calls).toEqual([["Blink"], ["Idle"]])
  expect(draw).toHaveBeenLastCalledWith("Idle", expect.any(Number), 0)
  expect(vi.getTimerCount()).toBe(0)
})

it("lets a new gesture interrupt the current one and resumes a single idle loop", () => {
  const { player, draw, update, dispose } = setup()
  player.idle(true)
  player.play("Yes")
  vi.advanceTimersByTime(80)
  player.play("No")
  vi.advanceTimersByTime(48)
  expect(update).toHaveBeenLastCalledWith("No")
  vi.advanceTimersByTime(80)
  expect(update.mock.calls).toEqual([["Yes"], ["No"], ["Idle"]])
  expect(draw.mock.lastCall?.[2]).toBeGreaterThan(0)
  expect(vi.getTimerCount()).toBe(1)
  player.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})
