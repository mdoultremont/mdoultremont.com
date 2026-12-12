import {
  AnimationMixer,
  LoopOnce,
  Mesh,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"
import { playback } from "./motion"
import type { Motion } from "./motion"

export async function createScene(
  canvas: HTMLCanvasElement,
  update: (state: Motion) => void
) {
  const { scene: model, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync("/media/avatar/avatar.glb")
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  const camera = new OrthographicCamera(-2.3, 2.3, 2.3, -2.3, 0.1, 20)
  camera.position.z = 8
  const scene = new Scene()
  scene.add(model)
  const mixer = new AnimationMixer(model)
  const actions = new Map(
    animations.map((clip) => [
      clip.name,
      mixer.clipAction(clip).setLoop(LoopOnce, 1),
    ])
  )
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableZoom = false
  controls.minPolarAngle = Math.PI / 3
  controls.maxPolarAngle = (2 * Math.PI) / 3

  function render() {
    renderer.render(scene, camera)
  }
  controls.addEventListener("change", render)
  const resize = new ResizeObserver(() => {
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))
    renderer.setSize(size, size, false)
    render()
  })
  resize.observe(canvas)

  let current: Motion = "Idle"
  return playback(
    update,
    (name) => actions.get(name)!.getClip().duration,
    (state, time, drift) => {
      if (state !== current) {
        mixer.stopAllAction()
        if (state !== "Idle") actions.get(state)!.reset().play()
        current = state
      }
      if (state !== "Idle") mixer.setTime(time)
      model.rotation.y = Math.sin(drift * 1.24) * 0.045
      model.rotation.z = Math.sin(drift * 1.8) * 0.015
      model.position.y = Math.sin(drift * 2.1) * 0.034
      render()
    },
    () => {
      resize.disconnect()
      controls.dispose()
      mixer.stopAllAction()
      model.traverse((object) => {
        if (object instanceof Mesh) {
          object.geometry.dispose()
          object.material.map?.dispose()
          object.material.dispose()
        }
      })
      renderer.dispose()
    }
  )
}
