import {
  AmbientLight,
  DirectionalLight,
  MathUtils,
  Mesh,
  MeshPhongMaterial,
  OrthographicCamera,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from "three"
import type { Texture } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"
import { createGestures } from "./gestures"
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
  const key = new DirectionalLight(0xfffaf3, 0.65)
  key.position.set(-3, 5, 6)
  scene.add(model, new AmbientLight(0xffffff, 2.8), key)
  const gestures = createGestures(model, animations)
  const eyes: { map: Texture; origin: Vector2; height: number; mesh: Mesh }[] =
    []
  const cap: Mesh[] = []
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const { name, map, side, vertexColors } = part.material
    if (name === "Crimson cap") cap.push(part)
    else if (map)
      eyes.push({
        map,
        origin: map.offset.clone(),
        height: map.repeat.y,
        mesh: part,
      })
    else if (name !== "Gold hoop") return

    // Only the glossy pieces need normals. Keep the studio bake elsewhere.
    part.geometry.computeVertexNormals()
    part.material.dispose()
    part.material = new MeshPhongMaterial({
      map,
      side,
      vertexColors,
      shininess: map ? 45 : name === "Gold hoop" ? 32 : 14,
      specular: map ? 0x686868 : name === "Gold hoop" ? 0xffe6a1 : 0x692c30,
    })
  })

  function render() {
    renderer.render(scene, camera)
  }
  const resize = new ResizeObserver(() => {
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))
    renderer.setSize(size, size, false)
    render()
  })
  resize.observe(canvas)

  const hover = matchMedia("(any-hover: hover) and (any-pointer: fine)")
  const pointer = new Vector2()
  const gaze = new Vector2()
  const glance = new Vector2()
  let glanceAt = 2
  let glanceUntil = 0
  let looking = false
  let drag:
    | {
        id: number
        x: number
        y: number
        yaw: number
        pitch: number
        moved: boolean
      }
    | undefined

  function point(event: PointerEvent) {
    const box = canvas.getBoundingClientRect()
    return new Vector2(
      (2 * (event.clientX - box.left)) / box.width - 1,
      1 - (2 * (event.clientY - box.top)) / box.height
    )
  }

  function move(event: PointerEvent) {
    if (drag) {
      if (event.pointerId !== drag.id) return
      const x = event.clientX - drag.x
      const y = event.clientY - drag.y
      if (!drag.moved && Math.hypot(x, y) < 6) return
      drag.moved = true
      const scale = (Math.PI * 2) / canvas.clientWidth
      model.rotation.y =
        MathUtils.euclideanModulo(drag.yaw + x * scale + Math.PI, 2 * Math.PI) -
        Math.PI
      model.rotation.x = MathUtils.clamp(
        drag.pitch + y * scale,
        -Math.PI / 6,
        Math.PI / 6
      )
      render()
    } else if (hover.matches && event.pointerType === "mouse") {
      pointer.copy(point(event)).clampScalar(-1, 1)
      looking = true
    }
  }

  function leave() {
    looking = false
  }

  function down(event: PointerEvent) {
    if (drag || !event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      yaw: model.rotation.y,
      pitch: model.rotation.x,
      moved: false,
    }
  }

  function end(event: PointerEvent) {
    if (event.pointerId !== drag?.id) return
    const tap = !drag.moved && event.type === "pointerup"
    drag = undefined
    if (!tap) return
    const ray = new Raycaster()
    ray.setFromCamera(point(event), camera)
    const [hit] = ray.intersectObject(model)
    if (hit)
      player.play(cap.some((mesh) => mesh === hit.object) ? "Tip cap" : "Laugh")
  }

  const events = new AbortController()
  const options = { signal: events.signal }
  canvas.addEventListener("pointerdown", down, options)
  window.addEventListener("pointermove", move, options)
  window.addEventListener("blur", leave, options)
  document.addEventListener("pointerleave", leave, options)
  canvas.addEventListener("pointerup", end, options)
  canvas.addEventListener("lostpointercapture", end, options)

  const player = playback(
    update,
    gestures.duration,
    (state, time, drift, delta) => {
      gestures.pose(state, time, delta)
      if (drift > glanceAt) {
        glance.set(Math.random() - 0.5, Math.random() * 0.6 - 0.3)
        glanceUntil = drift + 0.65
        glanceAt = drift + 3 + Math.random() * 3
      }
      const target = looking ? pointer : glance
      const attention =
        drift &&
        !drag &&
        (looking || drift < glanceUntil) &&
        (state === "Idle" || state === "Blink")
      const x = attention ? target.x : 0
      const y = attention ? target.y : 0
      gaze.x = drift ? MathUtils.damp(gaze.x, x, 22, delta) : 0
      gaze.y = drift ? MathUtils.damp(gaze.y, y, 22, delta) : 0
      for (const { map, origin, height, mesh } of eyes) {
        // The blink morph compresses the eye to 7.5% and drops it 3 units
        // in a 64-unit UV square. Crop the iris with the lids as they close.
        const closed = mesh.morphTargetInfluences![0]
        const scale = 1 - closed * 0.925
        map.repeat.y = height * scale
        map.offset.set(
          origin.x - gaze.x * 0.078,
          0.5 + (origin.y - 0.5) * scale + closed * (3 / 64) + gaze.y * 0.055
        )
      }
      if (!drag && drift) {
        model.rotation.y = MathUtils.damp(
          model.rotation.y,
          x * 0.16 + Math.sin(drift * 1.24) * 0.028,
          6,
          delta
        )
        model.rotation.x = MathUtils.damp(model.rotation.x, -y * 0.1, 6, delta)
      }
      model.rotation.z = Math.sin(drift * 1.8) * 0.015
      model.position.y = Math.sin(drift * 2.1) * 0.028
      render()
    },
    () => {
      events.abort()
      resize.disconnect()
      gestures.dispose()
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
  return player
}
