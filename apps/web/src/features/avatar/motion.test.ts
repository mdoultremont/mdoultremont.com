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
  expect(draw).toHaveBeenLastCalledWith(
    "Idle",
    expect.any(Number),
    0,
    expect.any(Number)
  )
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

it("blinks without changing the controls and stops when idle motion is disabled", () => {
  const { player, draw, update } = setup()
  player.idle(true)
  vi.advanceTimersByTime(6200)
  expect(draw.mock.calls.some(([state]) => state === "Blink")).toBe(true)
  expect(update).not.toHaveBeenCalled()
  player.idle(false)
  draw.mockClear()
  vi.advanceTimersByTime(7000)
  expect(draw).not.toHaveBeenCalled()
})

it("resumes with a bounded step even after a long pause", () => {
  const { player, draw } = setup()
  player.idle(true)
  vi.advanceTimersByTime(2800)
  player.idle(false)
  vi.advanceTimersByTime(10000)
  player.idle(true)
  expect(draw.mock.lastCall?.[2]).toBeGreaterThan(2)
  expect(draw.mock.lastCall?.[3]).toBeLessThanOrEqual(0.05)
  player.dispose()
})
