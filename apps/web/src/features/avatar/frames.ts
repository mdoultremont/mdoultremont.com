import { playback } from "./motion"
import type { Gesture, Motion } from "./motion"

// The fallback atlas stores yaw, pitch and four expressions in seven columns.
const sequences: Record<Gesture, number[]> = {
  No: [
    8, 6, 3, 1, 0, 0, 1, 3, 6, 9, 12, 15, 16, 16, 15, 13, 10, 7, 4, 2, 1, 1, 2,
    4, 7, 10, 12, 13, 13, 12, 10, 9, 8,
  ],
  Yes: [
    8, 19, 18, 18, 19, 21, 8, 24, 26, 28, 28, 27, 25, 23, 8, 21, 19, 18, 18, 19,
    21, 8, 24, 26, 27, 27, 26, 24, 23, 8,
  ],
  Wink: [8, 29, 31, 32, 33, 33, 33, 33, 32, 31, 30, 29, 8],
  Blink: [8, 35, 37, 38, 38, 37, 35, 34, 8],
  "Tip cap": [8, 39, 40, 41, 42, 43, 43, 43, 43, 42, 42, 41, 41, 40, 39, 8],
  Laugh: [8, 44, 45, 47, 48, 48, 47, 45, 44, 45, 47, 48, 48, 47, 46, 45, 44, 8],
}

export async function createFrames(
  canvas: HTMLCanvasElement,
  update: (state: Motion) => void
) {
  const atlas = new Image()
  atlas.src = "/media/avatar/motions.webp"
  await atlas.decode()
  const ctx = canvas.getContext("2d")!
  const size = atlas.naturalWidth / 7
  canvas.width = canvas.height = size
  return playback(
    update,
    (name) => sequences[name].length / 25,
    (state, time, drift) => {
      const index =
        state === "Idle" ? 8 : sequences[state][Math.floor(time * 25)]
      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(
        atlas,
        (index % 7) * size,
        Math.floor(index / 7) * size,
        size,
        size,
        0,
        Math.sin(drift * 2.1) * 3,
        size,
        size
      )
    },
    () => {
      atlas.src = ""
    }
  )
}
