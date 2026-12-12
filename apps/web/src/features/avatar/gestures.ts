import { AnimationMixer, LoopOnce, MathUtils } from "three"
import type { AnimationAction, AnimationClip, Object3D } from "three"
import type { Gesture, Motion } from "./motion"

export function createGestures(model: Object3D, clips: AnimationClip[]) {
  const mixer = new AnimationMixer(model)
  const byName = new Map(clips.map((clip) => [clip.name, clip]))
  const fading = new Map<AnimationAction, { weight: number; age: number }>()
  let current: AnimationAction | undefined

  function release(action: AnimationAction) {
    action.stop()
    mixer.uncacheClip(action.getClip())
  }

  return {
    duration: (name: Gesture) => byName.get(name)!.duration,
    pose(state: Motion, time: number, delta: number) {
      if (!current && state === "Idle") return
      // Freeze the visible pose on interruption, including unfinished fades.
      if (current?.getClip().name !== state || time < current.time) {
        if (current) {
          fading.set(current, { weight: current.getEffectiveWeight(), age: 0 })
        }
        current = undefined
        if (state !== "Idle") {
          const clip = byName.get(state)!
          // A repeat may need two different frames of the same clip at once.
          current = mixer.clipAction(
            mixer.existingAction(clip) ? clip.clone() : clip
          )
          current.setLoop(LoopOnce, 1).play()
          current.paused = true
        }
      }
      let mix = 1
      for (const [action, fade] of fading) {
        fade.age += delta
        if (!current || fade.age >= 0.125 || !fade.weight) {
          release(action)
          fading.delete(action)
        } else {
          const weight =
            fade.weight * (1 - MathUtils.smoothstep(fade.age, 0, 0.125))
          action.setEffectiveWeight(weight)
          mix -= weight
        }
      }
      if (current) {
        current.time = time
        current.setEffectiveWeight(mix)
      }
      mixer.update(0)
    },
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(model)
    },
  }
}
