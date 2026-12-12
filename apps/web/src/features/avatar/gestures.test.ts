import { AnimationClip, NumberKeyframeTrack, Object3D } from "three"
import { expect, it } from "vitest"
import { createGestures } from "./gestures"

it("keeps the visible pose through interruption, replay and return to idle", () => {
  const model = new Object3D()
  const gestures = createGestures(model, [
    new AnimationClip("No", 1, [
      new NumberKeyframeTrack(".position[x]", [0, 0.2, 1], [0, 1, 0]),
    ]),
    new AnimationClip("Wink", 1, [
      new NumberKeyframeTrack(".position[y]", [0, 0.1, 1], [0, 1, 0]),
    ]),
  ])

  gestures.pose("No", 0.2, 0.2)
  expect(model.position.x).toBeCloseTo(1)
  gestures.pose("Wink", 0, 0)
  expect(model.position.x).toBeCloseTo(1)
  gestures.pose("Wink", 0.06, 0.06)
  const interrupted = model.position.clone()
  expect(interrupted.x).toBeGreaterThan(0)
  expect(interrupted.y).toBeGreaterThan(0)
  gestures.pose("No", 0, 0)
  expect(model.position.distanceTo(interrupted)).toBeCloseTo(0)
  gestures.pose("No", 0.2, 0.2)
  expect(model.position.x).toBeCloseTo(1)
  expect(model.position.y).toBe(0)
  gestures.pose("No", 0, 0)
  expect(model.position.x).toBeCloseTo(1)
  gestures.pose("Idle", 1, 1)
  expect(model.position.length()).toBe(0)
  gestures.dispose()
})

it("finishes fading the old turn while other gestures keep interrupting", () => {
  const model = new Object3D()
  const gestures = createGestures(model, [
    new AnimationClip("No", 1, [
      new NumberKeyframeTrack(".position[x]", [0, 0.2, 1], [0, 1, 0]),
    ]),
    new AnimationClip("Wink", 1, [
      new NumberKeyframeTrack(".position[y]", [0, 0.1, 1], [0, 1, 0]),
    ]),
  ])
  gestures.pose("No", 0.2, 0)
  for (let i = 0; i < 5; i++) {
    gestures.pose("Wink", 0, 0)
    gestures.pose("Wink", 0.033, 0.033)
  }
  expect(model.position.x).toBe(0)
  gestures.dispose()
})
