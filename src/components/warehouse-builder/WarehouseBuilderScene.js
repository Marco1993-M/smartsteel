"use client"

import { FullScreenQuad } from "three/addons/postprocessing/Pass.js"
import { DepthTexture, HalfFloatType, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget } from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { ContactShadows, OrbitControls } from "@react-three/drei"
import { RotateCw } from "lucide-react"
import { useReducedMotion } from "framer-motion"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Float32BufferAttribute, BoxGeometry, Mesh, MeshBasicMaterial, CanvasTexture, DataTexture, DoubleSide, ExtrudeGeometry, LinearFilter, LinearMipmapLinearFilter, PMREMGenerator, Matrix4, Path, Quaternion, RepeatWrapping, Shape, Vector3 } from "three"
import { ATLAS_W06_PROFILES } from "../../lib/atlasW06Geometry"
import { ATLAS_W08_PROFILES } from "../../lib/atlasW08Geometry"
import { ATLAS_W10_PROFILES } from "../../lib/atlasW10Geometry"
import { ATLAS_W12_PROFILES } from "../../lib/atlasW12Geometry"
import { ATLAS_W15_PROFILES } from "../../lib/atlasW15Geometry"
import { WAREHOUSE_SHEETING_COLORS } from "../../lib/warehouseBuilderStore"
import { getAtlasWarehousePlan } from "../../lib/atlasWarehousePlan"
import AtlasWarehousePlanViewer from "../atlas/AtlasWarehousePlanViewer"

const ATLAS_PROFILES_BY_SPAN = {
  6: ATLAS_W06_PROFILES,
  8: ATLAS_W08_PROFILES,
  10: ATLAS_W10_PROFILES,
  12: ATLAS_W12_PROFILES,
  15: ATLAS_W15_PROFILES,
}

const SCENE_SCALE = 0.18
// The steel geometry starts at local y = 0. Build the slab down from that plane.
const FLOOR_Y = -0.55
const SLAB_DEPTH = 0.1 * SCENE_SCALE
const MIN_GROUND_SIZE = 9
const GROUND_MARGIN_M = 10

function getGroundDimensions(width, length) {
  const margin = GROUND_MARGIN_M * SCENE_SCALE * 2
  return {
    width: Math.max(MIN_GROUND_SIZE, Number(width) * SCENE_SCALE + margin),
    length: Math.max(MIN_GROUND_SIZE, Number(length) * SCENE_SCALE + margin),
  }
}

function createLippedChannelGeometry(profile, length, scale) {
  const web = (profile.webMm / 1000) * scale
  const flange = (profile.flangeMm / 1000) * scale
  const lip = (profile.lipMm / 1000) * scale
  const thickness = (profile.thicknessMm / 1000) * scale
  const halfWeb = web / 2
  const halfFlange = flange / 2
  const shape = new Shape()

  // Small visual bend radii on the W08 folds. Preserve the outside dimensions.
  const rounded = Object.values(ATLAS_W08_PROFILES).includes(profile)
  const outer = rounded ? thickness * 2 : 0
  const inner = outer / 2
  const x = halfFlange, y = halfWeb, t = thickness
  function bend(cx, cy, dx, dy, radius) {
    if (!radius) return shape.lineTo(cx, cy)
    shape.lineTo(cx - dx * radius, cy)
    shape.quadraticCurveTo(cx, cy, cx, cy + dy * radius)
  }
  function turn(cx, cy, dy, dx, radius) {
    if (!radius) return shape.lineTo(cx, cy)
    shape.lineTo(cx, cy - dy * radius)
    shape.quadraticCurveTo(cx, cy, cx + dx * radius, cy)
  }
  shape.moveTo(0, -y)
  bend(x, -y, 1, 1, outer)
  shape.lineTo(x, -y + lip)
  shape.lineTo(x - t, -y + lip)
  turn(x - t, -y + t, -1, -1, inner)
  bend(-x + t, -y + t, -1, 1, inner)
  turn(-x + t, y - t, 1, 1, inner)
  bend(x - t, y - t, 1, -1, inner)
  shape.lineTo(x - t, y - lip)
  shape.lineTo(x, y - lip)
  turn(x, y, 1, -1, outer)
  bend(-x, y, -1, -1, outer)
  turn(-x, -y, -1, 1, outer)
  shape.closePath()

  const geometry = new ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 3,
  })
  geometry.translate(0, 0, -length / 2)
  geometry.computeVertexNormals()
  // A fixed, local occlusion profile avoids screen-space noise on thin steel.
  // Store the signed length coordinate so the end falloff interpolates correctly.
  const { position, normal } = geometry.attributes
  const occlusion = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / halfFlange
    const v = position.getY(i) / halfWeb
    const inward = Math.max(0, Math.min(1, -u * normal.getX(i) - v * normal.getY(i)))
    occlusion[3*i] = position.getZ(i) / length
    occlusion[3*i+1] = length / web
    occlusion[3*i+2] = inward
  }
  geometry.setAttribute("channelAO", new Float32BufferAttribute(occlusion, 3))
  return geometry
}

function channelOcclusion(shader) {
  shader.vertexShader = "attribute vec3 channelAO; varying vec3 vChannelAO;\n" +
    shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vChannelAO = channelAO;`)
  shader.fragmentShader = "varying vec3 vChannelAO;\n" +
    shader.fragmentShader.replace("#include <aomap_fragment>", `#include <aomap_fragment>
      float endDistance = (0.5 - abs(vChannelAO.x)) * vChannelAO.y;
      float joint = 1.0 - smoothstep(0.0, 1.6, endDistance);
      float visibility = (1.0 - 0.22 * vChannelAO.z) * (1.0 - 0.28 * joint);
      reflectedLight.indirectDiffuse *= visibility;
      reflectedLight.indirectSpecular *= visibility;`)
}

function LippedChannelMember({
  profile,
  length,
  scale,
  materialProps,
  rotation = [0, 0, 0],
  backToBack = false,
}) {
  const geometry = useMemo(() => createLippedChannelGeometry(profile, length, scale), [length, profile, scale])
  const pairOffset = (profile === ATLAS_W08_PROFILES.column
    ? profile.flangeMm / 2 + W08_HALF_PLATE_MM
    : (profile.flangeMm - profile.thicknessMm) / 2) * scale / 1000

  useEffect(() => () => geometry.dispose(), [geometry])

  if (!backToBack) {
    return (
      <mesh geometry={geometry} rotation={rotation} castShadow receiveShadow>
        <meshPhysicalMaterial {...materialProps} side={DoubleSide} onBeforeCompile={channelOcclusion} />
      </mesh>
    )
  }

  return (
    <group rotation={rotation}>
      <mesh geometry={geometry} position={[pairOffset, 0, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...materialProps} side={DoubleSide} onBeforeCompile={channelOcclusion} />
      </mesh>
      <mesh geometry={geometry} position={[-pairOffset, 0, 0]} scale={[-1, 1, 1]} castShadow receiveShadow>
        <meshPhysicalMaterial {...materialProps} side={DoubleSide} onBeforeCompile={channelOcclusion} />
      </mesh>
    </group>
  )
}

function BraceBetween({ start, end, thickness, materialProps }) {
  const geometry = useMemo(() => {
    const startPoint = new Vector3(...start)
    const endPoint = new Vector3(...end)
    const direction = endPoint.clone().sub(startPoint)
    const length = direction.length()
    const midpoint = startPoint.clone().add(endPoint).multiplyScalar(0.5)
    const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), direction.normalize())
    return { length, midpoint, quaternion }
  }, [end, start])

  return (
    <mesh position={geometry.midpoint} quaternion={geometry.quaternion} castShadow>
      <boxGeometry args={[thickness, thickness, geometry.length]} />
      <meshPhysicalMaterial {...materialProps} />
    </mesh>
  )
}

function LippedChannelBetween({ start, end, profile, scale, materialProps, backToBack = false }) {
  const placement = useMemo(() => {
    const startPoint = new Vector3(...start)
    const endPoint = new Vector3(...end)
    const direction = endPoint.clone().sub(startPoint)
    const length = direction.length()
    const midpoint = startPoint.clone().add(endPoint).multiplyScalar(0.5)
    const memberAxis = direction.normalize()
    const sectionDepthAxis = new Vector3(0, 0, 1)
    const sectionWebAxis = memberAxis.clone().cross(sectionDepthAxis).normalize()
    const orientation = new Matrix4().makeBasis(sectionDepthAxis, sectionWebAxis, memberAxis)
    const quaternion = new Quaternion().setFromRotationMatrix(orientation)
    return { length, midpoint, quaternion }
  }, [end, start])

  return (
    <group position={placement.midpoint} quaternion={placement.quaternion}>
      <LippedChannelMember profile={profile} length={placement.length} scale={scale} materialProps={materialProps} backToBack={backToBack} />
    </group>
  )
}

// PC38 and PC36 reference shapes in W08 mm. Other spans use proportional
// visual proxies based on the member webs, not fabrication dimensions.
function w08Profile(ridge, pitch) {
  const c = Math.cos(pitch), s = Math.sin(pitch)
  const bolts = []
  if (ridge) {
    const reach = 685 * c
    for (const side of [-1, 1]) {
      for (const along of [119, 239, 585]) {
        for (const down of [55, 145]) bolts.push([side * (along * c - down * s), -along * s - down * c])
      }
      for (const along of [344, 485]) bolts.push([side * (along * c - 74 * s), -along * s - 74 * c])
    }
    return {
      outline: [[0, 0], [reach, -685*s], [610, -370], [-610, -370], [-reach, -685*s]],
      folds: [[0, 1, 75], [4, 0, 75], [2, 3, 75]],
      bolts,
    }
  }
  for (const along of [60, 180, 909, 1029]) {
    for (const down of [55, 145]) bolts.push([along*c + down*s, along*s - down*c])
  }
  for (const x of [55, 145]) for (const y of [-253, -373]) bolts.push([x, y])
  return {
    outline: [[0, 0], [1089*c, 1089*s], [1089*c + 200*s, 1089*s - 200*c], [200, -433], [0, -433]],
    folds: [[0, 1, 50], [2, 3, 50], [4, 0, 50]],
    bolts,
  }
}

// The photos show branding absent from the flat patterns. Mask the web
// so the scene behind the letters is visible without extruding every glyph.
function bracketStencil(ridge, mirrored, code) {
  const canvas = document.createElement("canvas")
  canvas.width = 2048
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, 2048, 512)
  ctx.translate(1024, 256)
  ctx.scale(mirrored ? -4 : 4, 4)
  ctx.fillStyle = ctx.strokeStyle = "black"
  ctx.textAlign = "center"
  if (ridge) {
    ctx.font = "900 46px Arial"
    ctx.fillText("SMARTSTEEL.CO.ZA", 0, 16, 468)
  } else {
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(-41, -55, 82, 82, 11)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-24, 9)
    ctx.lineTo(-11, -31)
    ctx.quadraticCurveTo(0, -46, 11, -31)
    ctx.lineTo(24, 9)
    ctx.lineTo(11, 9)
    ctx.lineTo(0, -29)
    ctx.lineTo(-11, 9)
    ctx.fill()
    ctx.font = "bold 29px Arial"
    ctx.fillText(code, 0, 55)
  }
  const map = new CanvasTexture(canvas)
  map.repeat.set(1 / 512, 1 / 128)
  map.offset.set(0.5 - (ridge ? 0 : 301) / 512, 0.5 + (ridge ? 320 : code === "W08" ? 296 : 279) / 128)
  map.anisotropy = 4
  return map
}

// Shade the marks on the steel itself. A second plate inside the 2 mm web
// competes for depth at normal viewing distances, especially on long spans.
function shadeBracketMark(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <alphamap_fragment>",
    "diffuseColor.rgb *= mix(vec3(0.04, 0.06, 0.08), vec3(1.0), texture2D(alphaMap, vAlphaMapUv).g);"
  )
}

function AtlasBracket({ width, ridge = false, mirrored = false, pitch, frames, x, y, material, zam }) {
  const code = "W" + String(width).padStart(2, "0")
  const { column, rafter } = ATLAS_PROFILES_BY_SPAN[width]
  const ratio = (ridge ? rafter.webMm : Math.max(column.webMm, rafter.webMm)) / 200
  const mm = SCENE_SCALE / 1000
  // Clear the paired W15 channels and the transverse W12 ridge member.
  const webOffset = width === 8 ? -W08_HALF_PLATE_MM : width === 15 ? 137 : ridge && width === 12 ? 63 : -rafter.flangeMm / 2 - 3
  // Bracket UVs are millimetres, whereas the channels use scene units.
  const surface = useMemo(() => {
    const scaled = (source) => {
      const texture = source.clone()
      texture.repeat.multiplyScalar(zam ? mm * 0.53 : mm)
      return texture
    }
    return { map: scaled(material.map), roughnessMap: scaled(material.roughnessMap), normalMap: scaled(material.normalMap) }
  }, [material.map, material.roughnessMap, material.normalMap, mm, zam])
  useEffect(() => () => Object.values(surface).forEach(texture => texture.dispose()), [surface])
  const stencil = useMemo(() => bracketStencil(ridge, mirrored, code), [ridge, mirrored, code])
  useEffect(() => () => stencil.dispose(), [stencil])
  const { web, folds, bolts, extrusion } = useMemo(() => {
    const profile = w08Profile(ridge, pitch)
    const shape = new Shape()
    profile.outline.forEach(([u, v], index) => index ? shape.lineTo(u, v) : shape.moveTo(u, v))
    shape.closePath()
    const web = [], folds = [], bolts = []
    for (const z of frames) {
      const base = new Matrix4().makeTranslation(x, y, z + webOffset * mm)
        .scale(new Vector3((mirrored ? -1 : 1) * mm * ratio, mm * ratio, mm))
      web.push(base)
      for (const [i, j, depth] of profile.folds) {
        const [u, v] = profile.outline[i]
        const [a, b] = profile.outline[j]
        folds.push(base.clone().multiply(new Matrix4().makeTranslation((u+a)/2, (v+b)/2, -depth/2))
          .multiply(new Matrix4().makeRotationZ(Math.atan2(b-v, a-u)))
          .scale(new Vector3(Math.hypot(a-u, b-v), 2, depth)))
      }
      for (const [u, v] of profile.bolts) {
        const onColumn = !ridge && v < -200
        bolts.push(base.clone().multiply(new Matrix4().makeTranslation(u, v, onColumn && webOffset < 0 ? 4 - webOffset : 9))
          .multiply(new Matrix4().makeRotationX(Math.PI/2)))
      }
    }
    return { web, folds, bolts, extrusion: [shape, { depth: 2, bevelEnabled: false }] }
  }, [ridge, pitch, frames, x, y, mirrored, mm, ratio, webOffset])
  const finish = { color: material.color, metalness: material.metalness, roughness: material.roughness, envMapIntensity: material.envMapIntensity }
  return (
    <>
      <FittingBatch matrices={web}>
        <extrudeGeometry args={extrusion} />
        <meshStandardMaterial
          key={width === 8 ? "cutout" : "marked"}
          {...finish}
          {...surface}
          alphaMap={stencil}
          side={DoubleSide}
          {...(width === 8 ? { alphaTest: 0.5 } : { onBeforeCompile: shadeBracketMark })}
        />
      </FittingBatch>
      <FittingBatch matrices={folds}>
        <boxGeometry />
        <meshStandardMaterial {...finish} side={DoubleSide} />
      </FittingBatch>
      <FittingBatch matrices={bolts}>
        <cylinderGeometry args={[10, 10, 9, 6]} />
        <meshStandardMaterial color={zam ? "#d5dadd" : "#8c969d"} metalness={zam ? 0.88 : 0.7} roughness={zam ? 0.24 : 0.32} side={DoubleSide} />
      </FittingBatch>
    </>
  )
}

function createSteelSurfaceMaps(finish) {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  const roughness = new Uint8Array(data.length)
  const normals = new Uint8Array(data.length)
  const galv = finish === "Galv"
  const satin = finish === "ZAM"
  const crystals = Array.from({ length: 54 }, (_, index) => {
    const seed = Math.sin((index + 1) * 91.731) * 43758.5453
    const nextSeed = Math.sin((index + 1) * 47.219) * 24634.6345
    return {
      x: (seed - Math.floor(seed)) * size,
      y: (nextSeed - Math.floor(nextSeed)) * size,
      tone: 112 + ((index * 37) % 48),
    }
  })

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4
      let nearestDistance = Infinity
      let secondDistance = Infinity
      let crystalTone = 128

      crystals.forEach((crystal) => {
        const dx = Math.min(Math.abs(x - crystal.x), size - Math.abs(x - crystal.x))
        const dy = Math.min(Math.abs(y - crystal.y), size - Math.abs(y - crystal.y))
        const distance = dx * dx + dy * dy
        if (distance < nearestDistance) {
          secondDistance = nearestDistance
          nearestDistance = distance
          crystalTone = crystal.tone
        } else if (distance < secondDistance) {
          secondDistance = distance
        }
      })

      const crystalEdge = Math.sqrt(secondDistance) - Math.sqrt(nearestDistance)
      const edgeHighlight = crystalEdge < 1.15 ? 18 : 0
      const fineVariation = Math.sin(x * 1.91 + y * 2.37) * 2.5
      const grain = Math.sin(x * 12.7 + y * 8.1) * 5 + fineVariation
      const spangle = crystalTone - 135 + edgeHighlight
      const value = Math.round(220 + grain * 0.45 + (galv ? spangle * 0.29 : satin ? spangle * 0.34 : 0))
      // Each zinc facet reflects in a slightly different direction. Keep the
      // colour much quieter than the specular variation, especially on ZAM.
      const angle = crystalTone * 2.4
      const tilt = galv ? 8 : satin ? 5 : 1
      const brush = Math.sin(x * Math.PI * 0.5)
      const r = 202 + (galv ? Math.sin(angle) * 24 : satin ? Math.sin(angle) * 15 + brush * 4 : brush * 7) + grain
      roughness.fill(r, index, index + 3)
      roughness[index + 3] = 255
      normals[index] = Math.round(127.5 + tilt * Math.cos(angle) + grain * 0.35)
      normals[index + 1] = Math.round(127.5 + tilt * Math.sin(angle) + brush * 2)
      normals[index + 2] = normals[index + 3] = 255
      data[index] = value
      data[index + 1] = value
      data[index + 2] = value
      data[index + 3] = 255
    }
  }

  const tile = (pixels) => {
    const texture = new DataTexture(pixels, size, size)
    texture.wrapS = texture.wrapT = RepeatWrapping
    const repeat = galv ? 55 : satin ? 63 : 79
    texture.repeat.set(repeat, repeat)
    texture.generateMipmaps = true
    texture.minFilter = LinearMipmapLinearFilter
    texture.anisotropy = 4
    texture.magFilter = LinearFilter
    texture.needsUpdate = true
    return texture
  }
  return { map: tile(data), roughnessMap: tile(roughness), normalMap: tile(normals) }
}

function StudioLighting() {
  const { gl, scene } = useThree()
  // Bind the reflection environment before the first visible WebGL frame.
  useLayoutEffect(() => {
    const room = new RoomEnvironment()
    // Reflection-only softboxes, baked once. Nothing is added to the visible scene.
    const strip = (x, y, z, w, h, d, power) => {
      const panel = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial())
      panel.material.color.setRGB(power * 0.94, power * 0.98, power)
      panel.position.set(x, y, z)
      room.add(panel)
    }
    strip(-9, 4, 1, 0.1, 1.6, 14, 5)
    strip(8, 3, -2, 0.1, 8, 1.5, 4)
    strip(0, 10, -6, 16, 0.1, 2, 4)
    const generator = new PMREMGenerator(gl)
    const reflection = generator.fromScene(room, 0.04, 0.1, 100, { size: 128 })
    room.dispose()
    generator.dispose()
    const previous = scene.environment
    const intensity = scene.environmentIntensity
    scene.environment = reflection.texture
    scene.environmentIntensity = 0.32
    return () => {
      scene.environment = previous
      scene.environmentIntensity = intensity
      reflection.dispose()
    }
  }, [gl, scene])
  return null
}

function createSheetingProfileMaps(profileName, roofLength) {
  const width = 256
  const height = 32
  const relief = new Uint8Array(width * height * 4)
  const bumpData = new Uint8Array(width * height * 4)
  const roughnessData = new Uint8Array(width * height * 4)
  const profile = profileName === "Corrugated" || profileName === "Concealed Fix" ? profileName : "IBR"

  const profileHeightAt = (x) => {
    if (profile === "Corrugated") {
      const period = width / 10
      return 128 + Math.sin((x / period) * Math.PI * 2) * 74
    }

    if (profile === "Concealed Fix") {
      const period = width / 3
      const local = x % period
      const seamDistance = Math.min(local, period - local)
      const seam = Math.max(0, 1 - seamDistance / 5) ** 1.35
      const stiffenerA = Math.max(0, 1 - Math.abs(local - period * 0.38) / 2.2)
      const stiffenerB = Math.max(0, 1 - Math.abs(local - period * 0.62) / 2.2)
      return 82 + seam * 158 + (stiffenerA + stiffenerB) * 25
    }

    const period = width / 4
    const local = x % period
    const ribDistance = Math.min(local, period - local)
    const rib = Math.max(0, 1 - ribDistance / 8)
    const shoulder = Math.max(0, 1 - ribDistance / 13) * 0.34
    const panStiffenerA = Math.max(0, 1 - Math.abs(local - period * 0.38) / 2.4)
    const panStiffenerB = Math.max(0, 1 - Math.abs(local - period * 0.62) / 2.4)
    return 76 + rib * 145 + shoulder * 45 + (panStiffenerA + panStiffenerB) * 18
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const heightValue = Math.max(0, Math.min(255, profileHeightAt(x)))
      const fineVariation = Math.sin(x * 0.71 + y * 1.37) * 3
      const roughnessValue = Math.max(92, Math.min(210, 176 - (heightValue - 128) * 0.18 + fineVariation))

      // Soft occlusion along the folds, still visible when the ribs are subpixel.
      const slope = profileHeightAt(x + 1) - profileHeightAt(x + width - 1)
      relief.fill(Math.max(120, 255 - Math.abs(slope) * 2.7), index, index + 3)
      relief[index + 3] = 255
      bumpData[index] = heightValue
      bumpData[index + 1] = heightValue
      bumpData[index + 2] = heightValue
      bumpData[index + 3] = 255
      roughnessData[index] = roughnessValue
      roughnessData[index + 1] = roughnessValue
      roughnessData[index + 2] = roughnessValue
      roughnessData[index + 3] = 255
    }
  }

  const configureTexture = (data, rotation = 0) => {
    const texture = new DataTexture(data, width, height)
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    // Shape UVs are in scene units. Roof box UVs span the entire building.
    texture.repeat.set((rotation ? roofLength : 1) / (SCENE_SCALE * 0.8), 1)
    texture.generateMipmaps = true
    texture.anisotropy = 4
    texture.center.set(0.5, 0.5)
    texture.rotation = rotation
    texture.minFilter = LinearMipmapLinearFilter
    texture.magFilter = LinearFilter
    texture.needsUpdate = true
    return texture
  }

  return {
    wallRelief: configureTexture(relief),
    roofRelief: configureTexture(relief, Math.PI / 2),
    wallBumpMap: configureTexture(bumpData),
    wallRoughnessMap: configureTexture(roughnessData),
    roofBumpMap: configureTexture(bumpData, Math.PI / 2),
    roofRoughnessMap: configureTexture(roughnessData, Math.PI / 2),
    bumpScale: profile === "Corrugated" ? 0.009 : profile === "Concealed Fix" ? 0.016 : 0.012,
  }
}

function getOpeningPositions(total, span, kind) {
  if (total <= 0) return []
  const usableSpan = span * (kind === "personnel" ? 0.76 : 0.68)
  if (total === 1) return [kind === "personnel" ? span * 0.32 : 0]
  return Array.from({ length: total }, (_, index) => -usableSpan / 2 + (index * usableSpan) / (total - 1))
}

function createWallShape({ span, height, garagePositions, pedestrianPositions, garageWidth, garageHeight }) {
  const shape = new Shape()
  shape.moveTo(-span / 2, 0)
  shape.lineTo(span / 2, 0)
  shape.lineTo(span / 2, height)
  shape.lineTo(-span / 2, height)
  shape.closePath()

  garagePositions.forEach((position) => {
    const hole = new Path()
    const halfWidth = Math.min(garageWidth, span * 0.72) / 2
    const openingHeight = Math.min(garageHeight || height * 0.72, height)
    hole.moveTo(position - halfWidth, 0)
    hole.lineTo(position + halfWidth, 0)
    hole.lineTo(position + halfWidth, openingHeight)
    hole.lineTo(position - halfWidth, openingHeight)
    hole.closePath()
    shape.holes.push(hole)
  })

  pedestrianPositions.forEach((position) => {
    const hole = new Path()
    const halfWidth = 0.18 / 2
    const openingHeight = height * 0.54
    hole.moveTo(position - halfWidth, 0)
    hole.lineTo(position + halfWidth, 0)
    hole.lineTo(position + halfWidth, openingHeight)
    hole.lineTo(position - halfWidth, openingHeight)
    hole.closePath()
    shape.holes.push(hole)
  })

  return shape
}

// One depth-aware pass, mounted only in the interactive architectural exterior. Sample the depth
// already produced by the colour render rather than drawing the frame twice.
function PresentationLens({ centre, bounds }) {
  const { gl, size, viewport } = useThree()
  const lens = useMemo(() => {
    if (!gl.extensions.has("EXT_color_buffer_float")) return null
    const target = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: Math.min(4, gl.capabilities.maxSamples),
      depthTexture: new DepthTexture(1, 1),
    })
    const material = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        photo: { value: target.texture },
        depths: { value: target.depthTexture },
        pixel: { value: new Vector2() },
        lensRange: { value: new Vector4() },
      },
      vertexShader: `
        varying vec2 coord;
        void main() {
          coord = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        uniform sampler2D photo, depths;
        uniform vec2 pixel;
        uniform vec4 lensRange;
        varying vec2 coord;
        void main() {
          float d = texture2D(depths, coord).x;
          float z = lensRange.x * lensRange.y / mix(lensRange.y, lensRange.x, d);
          float blur = smoothstep(lensRange.z, lensRange.w, z);
          vec3 col = texture2D(photo, coord).rgb;
          if (d < 1.0 && blur > 0.015) {
            vec2 r = pixel * blur;
            vec3 sum = col * 2.;
            for (int i = 0; i < 8; i++) {
              float a = float(i) * 0.78539816;
              sum += texture2D(photo, coord + vec2(cos(a),sin(a))*r).rgb;
            }
            col = sum * 0.1;
          }
          gl_FragColor = vec4(col, 1.);
          if (d < 1.0) {
            #include <tonemapping_fragment>
          }
          #include <colorspace_fragment>
        }`,
    })
    return { target, material, quad: new FullScreenQuad(material), direction: new Vector3() }
  }, [gl])
  useLayoutEffect(() => {
    if (!lens) return
    const ratio = Math.min(viewport.dpr, 1.5)
    lens.target.setSize(Math.max(1, Math.round(size.width * ratio)), Math.max(1, Math.round(size.height * ratio)))
    const radius = Math.min(1.2, size.width / 560)
    lens.material.uniforms.pixel.value.set(radius / size.width, radius / size.height)
  }, [lens, size.width, size.height, viewport.dpr])
  useEffect(() => () => {
    lens?.target.dispose()
    lens?.material.dispose()
    lens?.quad.dispose()
  }, [lens])
  useFrame(({ scene, camera }) => {
    if (!lens) return gl.render(scene, camera)
    const axis = camera.getWorldDirection(lens.direction)
    const { x, y, z } = axis
    const depth = Math.abs(x) * bounds[0] + Math.abs(y) * bounds[1] + Math.abs(z) * bounds[2]
    const middle = x * centre[0] + y * centre[1] + z * centre[2] - axis.dot(camera.position)
    lens.material.uniforms.lensRange.value.set(camera.near, camera.far, middle - depth * 0.22, middle + depth * 0.5)
    const previous = gl.getRenderTarget()
    gl.setRenderTarget(lens.target)
    gl.render(scene, camera)
    gl.setRenderTarget(previous)
    lens.quad.render(gl)
  }, 1)
  return null
}

// Measure depth along the viewing axis so zoom and pan do not wash out the
// whole frame. The first fifth stays clear, with a gentler falloff on short spans.
function AtmosphericPerspective({ centre, bounds }) {
  const fog = useRef(null)
  const direction = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => {
    if (!fog.current) return
    camera.getWorldDirection(direction)
    const { x, y, z } = direction
    const depth = Math.abs(x) * bounds[0] + Math.abs(y) * bounds[1] + Math.abs(z) * bounds[2]
    const middle = x * centre[0] + y * centre[1] + z * centre[2] - direction.dot(camera.position)
    const near = Math.max(0, middle - 0.3 * depth)
    const reach = Math.min(1, depth / (80 * SCENE_SCALE))
    fog.current.near = near
    fog.current.far = near + depth * (3.8 - 1.75 * reach)
  })
  return <fog ref={fog} attach="fog" args={["#edf3f8", 1, 100]} />
}

function CameraRig({ architecturalView, position, target, bounds, controlsRef, manualCameraRef, fitRequest }) {
  const { camera, size } = useThree()
  const movingRef = useRef(true)
  const firstFrame = useRef(true)
  const destination = useMemo(() => {
    const centre = new Vector3(...target)
    const direction = new Vector3(...position).sub(centre).normalize()
    const right = new Vector3().crossVectors(new Vector3(0, 1, 0), direction).normalize()
    const up = new Vector3().crossVectors(direction, right).normalize()
    const tanV = Math.tan(camera.fov * Math.PI / 360)
    const tanH = tanV * size.width / size.height
    let distance = 0
    // Fit every bounding-box corner with room for the view controls.
    for (const x of [-bounds[0] / 2, bounds[0] / 2])
      for (const y of [-bounds[1] / 2, bounds[1] / 2])
        for (const z of [-bounds[2] / 2, bounds[2] / 2]) {
          const corner = new Vector3(x, y, z)
          distance = Math.max(distance, corner.dot(direction) + Math.max(
            Math.abs(corner.dot(right)) / (tanH * (architecturalView && size.width > 600 ? 0.89 : 0.8)),
            Math.abs(corner.dot(up)) / (tanV * 0.72),
          ))
        }
    return centre.addScaledVector(direction, distance)
  }, [architecturalView, position, target, bounds, camera.fov, size.width, size.height])
  const targetDestination = useMemo(() => new Vector3(...target), [target])

  useEffect(() => {
    manualCameraRef.current = false
  }, [position, target, bounds, manualCameraRef, fitRequest])

  useEffect(() => {
    movingRef.current = !manualCameraRef.current
  }, [destination, targetDestination, manualCameraRef, fitRequest])

  useFrame(() => {
    // Start at the fitted view. Only animate subsequent changes.
    if (firstFrame.current) {
      firstFrame.current = false
      camera.position.copy(destination)
      camera.lookAt(targetDestination)
      controlsRef.current?.target.copy(targetDestination)
      controlsRef.current?.update()
      movingRef.current = false
      return
    }
    if (!movingRef.current || manualCameraRef.current) return
    camera.position.lerp(destination, 0.09)
    controlsRef.current?.target.lerp(targetDestination, 0.09)
    controlsRef.current?.update()

    if (camera.position.distanceTo(destination) < 0.015 && (!controlsRef.current || controlsRef.current.target.distanceTo(targetDestination) < 0.015)) {
      camera.position.copy(destination)
      controlsRef.current?.target.copy(targetDestination)
      controlsRef.current?.update()
      movingRef.current = false
    }
  })

  return null
}

// Illustrative fittings in mm, not fabrication or anchor setting-out dimensions.
// Batch each repeated part across the whole building, including long runs.
function FittingBatch({ matrices, children, shadow = false, lift = 0 }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, lift ? matrix.clone().multiply(new Matrix4().makeTranslation(0, lift, 0)) : matrix))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [matrices, lift])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, matrices.length]} castShadow={!shadow} receiveShadow={!shadow}>
      {children}
    </instancedMesh>
  )
}

const W08_HALF_PLATE_MM = 1
const BASE_MM = 6
const BRACE_INSET_MM = 170

function AtlasFootings({ frames, bracedBays, width, height, column }) {
  const mm = SCENE_SCALE / 1000
  const pc45 = column === ATLAS_W08_PROFILES.column
  const plateWidth = pc45 ? 250 : column.webMm + 20
  const plateDepth = pc45 ? 92 : column.flangeMm + 78
  const fittings = useMemo(() => {
    const uprights = [], fasteners = []
    const plates = [], anchors = [], contacts = [], tabs = [], heads = []
    const place = (x, y, z) => new Matrix4().makeTranslation(x, y, z)
    const sides = [-1, 1]
    for (const x of [-width / 2, width / 2]) {
      for (const z of frames) {
        contacts.push(place(x, mm * 0.4, z).multiply(new Matrix4().makeRotationX(-Math.PI / 2)))
        for (const side of sides) {
          plates.push(place(x, BASE_MM * mm / 2, z + side * plateDepth * mm / 2))
          if (pc45) {
            const face = W08_HALF_PLATE_MM + column.thicknessMm + BASE_MM
            uprights.push(place(x, (BASE_MM + 195 / 2) * mm, z + side * (face - BASE_MM / 2) * mm))
            for (const offset of [-45, 45]) {
              for (const rise of [55, 155]) {
                fasteners.push(place(x + offset * mm, (BASE_MM + rise) * mm, z + side * face * mm)
                  .multiply(new Matrix4().makeRotationX(side * Math.PI / 2)))
              }
            }
          }
          for (const sign of sides) {
            anchors.push(place(x + sign * (plateWidth / 2 - (pc45 ? 30 : 32)) * mm, BASE_MM * mm, z + side * (plateDepth - (pc45 ? 30 : 39)) * mm))
          }
        }
      }
      for (const bay of bracedBays) {
        for (const direction of sides) {
          const z = frames[direction === 1 ? bay : bay + 1]
          for (const end of sides) {
            const y = end === 1 ? height - BRACE_INSET_MM * mm : BRACE_INSET_MM * mm
            const face = direction * end
            const tabX = x + face * 3 * mm
            tabs.push(place(tabX, y, z + direction * (column.flangeMm + 136) * mm / 2))
            for (const offset of [24, 92]) {
              const rise = offset * (height - 2 * BRACE_INSET_MM * mm) / (frames[bay + 1] - frames[bay] - 2 * column.flangeMm * mm)
              heads.push(place(x + face * 11 * mm, y - end * rise * mm, z + direction * (column.flangeMm + offset) * mm).multiply(new Matrix4().makeRotationZ(Math.PI / 2)))
            }
          }
        }
      }
    }
    return { uprights, fasteners, plates, anchors, contacts, tabs, heads }
  }, [frames, bracedBays, width, height, column, pc45, mm, plateWidth, plateDepth])
  const shade = useMemo(() => {
    const pixels = new Uint8Array(64 * 64 * 4)
    for (let i = 0; i < 4096; i++) {
      // Tight edge at the plate with a wider, soft penumbra on the slab.
      const dx = Math.max(0, Math.abs(i % 64 - 31.5) - 10)
      const dy = Math.max(0, Math.abs(Math.floor(i / 64) - 31.5) - 10)
      const distance = Math.hypot(dx, dy)
      pixels[i * 4 + 3] = Math.round(85 * Math.exp(-distance / 2) + 62 * Math.exp(-distance * distance / 85))
    }
    const map = new DataTexture(pixels, 64, 64)
    map.magFilter = LinearFilter
    map.needsUpdate = true
    return map
  }, [])
  useEffect(() => () => shade.dispose(), [shade])
  const zinc = { color: "#c1c6c8", metalness: 0.71, roughness: 0.42, envMapIntensity: 1.2 }
  return (
    <>
      <FittingBatch matrices={fittings.contacts} shadow>
        <planeGeometry args={[plateWidth * mm * 3.2, plateDepth * mm * 6.4]} />
        <meshBasicMaterial map={shade} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </FittingBatch>
      <FittingBatch matrices={fittings.plates}>
        <boxGeometry args={[plateWidth * mm, BASE_MM * mm, plateDepth * mm]} />
        <meshStandardMaterial {...zinc} />
      </FittingBatch>
      {pc45 && <>
        <FittingBatch matrices={fittings.uprights}>
          <boxGeometry args={[180 * mm, 195 * mm, BASE_MM * mm]} />
          <meshStandardMaterial {...zinc} />
        </FittingBatch>
        <FittingBatch matrices={fittings.fasteners} lift={1.5 * mm}>
          <cylinderGeometry args={[13 * mm, 13 * mm, 3 * mm, 12]} />
          <meshStandardMaterial {...zinc} color="#929da5" />
        </FittingBatch>
        <FittingBatch matrices={fittings.fasteners} lift={7 * mm}>
          <cylinderGeometry args={[11 * mm, 11 * mm, 8 * mm, 6]} />
          <meshStandardMaterial {...zinc} color="#d9dcde" />
        </FittingBatch>
      </>}
      {/* Washer, hex nut and exposed M12 stud share one placement per anchor. */}
      {[[13, 3, 16, 1.5], [11, 10, 6, 8], [6, 7, 12, 16.5]].map(([radius, depth, segments, lift]) => (
        <FittingBatch key={radius} matrices={fittings.anchors} lift={lift * mm}>
          <cylinderGeometry args={[radius * mm, radius * mm, depth * mm, segments]} />
          <meshStandardMaterial {...zinc} color={segments === 6 ? "#d9dcde" : "#979da1"} />
        </FittingBatch>
      ))}
      <FittingBatch matrices={fittings.tabs}>
        <boxGeometry args={[6 * mm, 270 * mm, (column.flangeMm + 136) * mm]} />
        <meshStandardMaterial {...zinc} />
      </FittingBatch>
      <FittingBatch matrices={fittings.heads}>
        <cylinderGeometry args={[10 * mm, 10 * mm, 8 * mm, 6]} />
        <meshStandardMaterial {...zinc} />
      </FittingBatch>
    </>
  )
}

function WarehouseMesh({
  systemVariant = "lsf",
  width,
  length,
  wallHeight,
  roofPitch,
  cladding,
  enclosureType,
  rollerDoorCount,
  garageDoorOpeningType,
  pedestrianDoorCount,
  rollerDoorFace = "front",
  pedestrianDoorFace = "rear",
  sheetingColor = "kalahari-red",
  steelFinish,
  structureView = false,
}) {
  const scale = SCENE_SCALE
  const w = width * scale
  const l = length * scale
  const h = wallHeight * scale
  const ridgeRise = Math.tan((roofPitch * Math.PI) / 180) * (w / 2)
  const isAtlas = systemVariant === "atlas"
  const atlasProfiles = ATLAS_PROFILES_BY_SPAN[Number(width)] || ATLAS_W08_PROFILES
  const atlasRaftersBackToBack = Number(width) === 15
  const hasAtlasRidgeBrace = [12, 15].includes(Number(width))
  const w15RafterLengthM = (Number(width) / 2) / Math.cos((Number(roofPitch) * Math.PI) / 180)
  const w15PurlinInsetFraction = 0.15 / w15RafterLengthM
  const atlasPurlinFractions = Number(width) === 15
    ? Array.from({ length: 6 }, (_, index) => w15PurlinInsetFraction + index * ((1 - 2 * w15PurlinInsetFraction) / 5))
    : Number(width) === 8
      ? Array.from({ length: 4 }, (_, index) => 0.08 + index * (0.84 / 3))
    : [0.08, 0.5, 0.92]
  const atlasGirtRowCount = Math.ceil(Number(wallHeight) / 1.8)
  const atlasGirtFractions = Number(width) === 15
    ? Array.from({ length: atlasGirtRowCount }, (_, index) => (index + 1) / (atlasGirtRowCount + 1))
    : [0.08, 0.5, 0.92]
  const selectedSteelFinish = steelFinish || (isAtlas ? "ZAM" : "Mild")
  const isMildSteel = selectedSteelFinish === "Mild"
  const isZam = selectedSteelFinish === "ZAM"
  const isGalvanisedSteel = selectedSteelFinish === "Galv"
  const baySpacing = isAtlas ? 4 : 2.5
  const frameCount = Math.max(2, Math.round(length / baySpacing) + 1)

  const framePositions = useMemo(() => {
    const step = frameCount === 1 ? 0 : l / (frameCount - 1)
    return Array.from({ length: frameCount }, (_, index) => -l / 2 + index * step)
  }, [frameCount, l])
  const bracedBayIndices = useMemo(() => {
    const totalBays = Math.max(frameCount - 1, 1)

    if (isAtlas) {
      return Array.from({ length: totalBays }, (_, bayIndex) => bayIndex).filter((bayIndex) => bayIndex % 4 === 0)
    }

    if (totalBays <= 4) {
      return [Math.max(0, Math.floor(totalBays / 2) - 1 + (totalBays % 2 === 0 ? 0 : 1))]
    }

    const indices = []
    for (let bayIndex = 3; bayIndex < totalBays; bayIndex += 4) {
      indices.push(bayIndex)
    }

    return indices.length > 0 ? indices : [0]
  }, [frameCount, isAtlas])

  const garageDoorOpeningWidth =
    garageDoorOpeningType === "double" ? 5 * scale : garageDoorOpeningType === "custom" ? 4 * scale : 2.5 * scale
  const hasAtlasGableOpening = isAtlas && enclosureType === "fully_enclosed"
  const atlasGableOpeningWidth = Math.min(6, width) * scale
  const atlasGableOpeningHeight = Math.min(3, wallHeight) * scale
  const atlasEaveClosureHeight = isAtlas
    ? (((atlasProfiles.rafter.webMm / 2) + atlasProfiles.purlin.webMm) / 1000) * scale + 0.0015
    : 0
  const alignedSideWallOffset = isAtlas
    ? ((atlasProfiles.column.webMm / 1000) * scale) / 2 + 0.0015 + 0.0032 / 2
    : 0
  const alignedEndWallOffset = isAtlas
    ? ((Math.max(atlasProfiles.column.flangeMm, atlasProfiles.rafter.webMm) / 1000) * scale) / 2
      + (atlasProfiles.sideGirt.flangeMm / 1000) * scale
      + 0.0015
      + 0.0032 / 2
    : 0
  const roofEndExtension = alignedEndWallOffset * 2
  const enclosedGableWidth = w + alignedSideWallOffset * 2

  const gableShape = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(-enclosedGableWidth / 2, 0)
    shape.lineTo(-enclosedGableWidth / 2, atlasEaveClosureHeight)
    shape.lineTo(0, ridgeRise + atlasEaveClosureHeight)
    shape.lineTo(enclosedGableWidth / 2, atlasEaveClosureHeight)
    shape.lineTo(enclosedGableWidth / 2, 0)
    shape.closePath()
    return shape
  }, [atlasEaveClosureHeight, enclosedGableWidth, ridgeRise])
  const wallShapes = useMemo(() => {
    const build = (face, span, openingSpan = span) => createWallShape({
      span,
      height: h + (["left", "right"].includes(face) ? atlasEaveClosureHeight : 0),
      garagePositions: hasAtlasGableOpening && face === "rear"
        ? [0]
        : rollerDoorFace === face ? getOpeningPositions(rollerDoorCount, openingSpan, "garage") : [],
      pedestrianPositions: pedestrianDoorFace === face ? getOpeningPositions(pedestrianDoorCount, openingSpan, "personnel") : [],
      garageWidth: hasAtlasGableOpening && face === "rear" ? atlasGableOpeningWidth : garageDoorOpeningWidth,
      garageHeight: hasAtlasGableOpening && face === "rear" ? atlasGableOpeningHeight : undefined,
    })
    return {
      front: build("front", enclosedGableWidth, w),
      rear: build("rear", enclosedGableWidth, w),
      left: build("left", l + roofEndExtension, l),
      right: build("right", l + roofEndExtension, l),
    }
  }, [atlasEaveClosureHeight, atlasGableOpeningHeight, atlasGableOpeningWidth, enclosedGableWidth, garageDoorOpeningWidth, h, hasAtlasGableOpening, l, pedestrianDoorCount, pedestrianDoorFace, rollerDoorCount, rollerDoorFace, roofEndExtension, w])
  const selectedSheetingColor = WAREHOUSE_SHEETING_COLORS.find((option) => option.value === sheetingColor)
  const roofColor = selectedSheetingColor?.hex || (isAtlas ? "#6689a3" : "#b91c1c")
  const wallColor = roofColor
  const steelColor = isMildSteel ? "#626669" : isGalvanisedSteel ? "#c1c4c1" : isZam ? "#adbdca" : "#ced1d1"
  const roofHalfSpan = Math.sqrt((w / 2) ** 2 + ridgeRise ** 2)
  const detailed = isAtlas && Object.hasOwn(ATLAS_PROFILES_BY_SPAN, width)
  const halfWeb = atlasProfiles.rafter.webMm * scale / 2000
  const halfPost = atlasProfiles.column.webMm * scale / 2000
  const roofAngle = Math.atan2(ridgeRise, w / 2)
  // The Atlas rafter starts at the outer column face and stops at the apex bend.
  // W08: the 2 mm plate sits between post webs. The single rafter opens
  // opposite the return, with its web resting on the plate's positive face.
  const w08 = detailed && Number(width) === 8
  const rafterZ = w08 ? (atlasProfiles.rafter.flangeMm / 2 + W08_HALF_PLATE_MM) * scale / 1000 : 0
  const postBase = BASE_MM * scale / 1000
  const postLength = w08 ? h - 0.225 * scale : h - postBase
  const eaveExtension = detailed ? halfPost / Math.cos(roofAngle) : 0
  const apexTrim = detailed ? halfWeb * Math.tan(roofAngle) : 0
  const atlasRafterLength = detailed ? roofHalfSpan + eaveExtension - apexTrim : roofHalfSpan + 0.04
  const rafterShift = (eaveExtension + apexTrim) / 2
  const w15RoofTangent = Math.tan((Number(roofPitch) * Math.PI) / 180)
  const w15HaunchLengthM = 2.5
  const w15HaunchColumnDropM = 0.6
  const w15HaunchRunM = (
    -2 * w15HaunchColumnDropM * w15RoofTangent
    + Math.sqrt(
      (2 * w15HaunchColumnDropM * w15RoofTangent) ** 2
      - 4 * (1 + w15RoofTangent ** 2) * (w15HaunchColumnDropM ** 2 - w15HaunchLengthM ** 2)
    )
  ) / (2 * (1 + w15RoofTangent ** 2))
  const hasCladding = cladding !== "None" && !structureView
  const columnThickness = 0.042
  const rafterThickness = 0.028
  const atlasRafterDepth = (atlasProfiles.rafter.webMm / 1000) * scale
  const atlasPurlinDepth = (atlasProfiles.purlin.webMm / 1000) * scale
  const atlasColumnWallDepth = (atlasProfiles.column.webMm / 1000) * scale
  const atlasColumnEndDepth = (atlasProfiles.column.flangeMm / 1000) * scale
  const atlasGirtDepth = (atlasProfiles.sideGirt.flangeMm / 1000) * scale
  const roofSheetThickness = isAtlas ? 0.0032 : 0.018
  const ridgeThickness = isAtlas ? 0.004 : 0.022
  const wallSheetThickness = isAtlas ? roofSheetThickness : 0.022
  const braceThickness = 0.018
  const secondaryMemberThickness = 0.022
  const secondaryMemberDepth = 0.035
  const sheetingClearance = 0.018
  const roofSecondaryOffset = isAtlas ? atlasRafterDepth / 2 + atlasPurlinDepth / 2 : 0
  const wallSecondaryOffset = isAtlas ? atlasColumnWallDepth / 2 + atlasGirtDepth / 2 : 0
  const roofSheetOffset = isAtlas
    ? atlasRafterDepth / 2 + atlasPurlinDepth + 0.0015 + roofSheetThickness / 2
    : rafterThickness / 2 + sheetingClearance + roofSheetThickness / 2
  const sideWallSheetOffset = isAtlas
    ? atlasColumnWallDepth / 2 + atlasGirtDepth + 0.0015 + wallSheetThickness / 2
    : columnThickness / 2 + sheetingClearance + wallSheetThickness / 2
  const endWallSheetOffset = isAtlas
    ? Math.max(atlasColumnEndDepth, atlasRafterDepth) / 2 + atlasGirtDepth + 0.0015 + wallSheetThickness / 2
    : sideWallSheetOffset
  const flashingLeg = 0.2 * scale
  const flashingThickness = Math.max(wallSheetThickness * 0.75, 0.003)
  // Preserve the eave overhang but stop each sheet just short of the centreline.
  // The sheet offset is perpendicular to the pitch, not vertical.
  const ridgeInset = (roofSheetOffset - roofSheetThickness / 2) * Math.tan(roofAngle)
  const sheetLength = roofHalfSpan + 0.04 + ridgeInset
  const sheetShift = (0.04 - ridgeInset) / 2
  const roofSurfaceY = (roofSheetOffset + roofSheetThickness / 2) / Math.cos(roofAngle)
  const capLength = l + roofEndExtension + 2 * flashingThickness
  const capGeometry = useMemo(() => {
    const run = flashingLeg * Math.cos(roofAngle)
    const drop = flashingLeg * Math.sin(roofAngle)
    const depth = ridgeThickness / Math.cos(roofAngle)
    const fold = new Shape()
    fold.moveTo(-run, -drop)
    fold.lineTo(0, 0)
    fold.lineTo(run, -drop)
    fold.lineTo(run, depth - drop)
    fold.lineTo(0, depth)
    fold.lineTo(-run, depth - drop)
    fold.closePath()
    return [fold, { depth: capLength, bevelEnabled: false }]
  }, [capLength, flashingLeg, ridgeThickness, roofAngle])
  const cornerFlashingHeight = h + roofSheetOffset
  const steelMaps = useMemo(() => createSteelSurfaceMaps(selectedSteelFinish), [selectedSteelFinish])
  const sheetingSurfaceMaps = useMemo(() => createSheetingProfileMaps(cladding, l + roofEndExtension), [cladding, l, roofEndExtension])

  useEffect(() => () => Object.values(steelMaps).forEach(texture => texture.dispose()), [steelMaps])
  useEffect(() => () => {
    sheetingSurfaceMaps.wallRelief.dispose()
    sheetingSurfaceMaps.roofRelief.dispose()
    sheetingSurfaceMaps.wallBumpMap.dispose()
    sheetingSurfaceMaps.wallRoughnessMap.dispose()
    sheetingSurfaceMaps.roofBumpMap.dispose()
    sheetingSurfaceMaps.roofRoughnessMap.dispose()
  }, [sheetingSurfaceMaps])

  const slabMaterialProps = {
    color: "#bcbdbb",
    roughness: 0.9,
    metalness: 0.01,
  }

  const frameMaterialProps = {
    color: steelColor,
    ...steelMaps,
    envMapIntensity: isMildSteel ? 0.88 : 1.05,
    metalness: isMildSteel ? 0.56 : isGalvanisedSteel ? 0.84 : 0.79,
    roughness: isMildSteel ? 0.85 : isGalvanisedSteel ? 0.49 : isZam ? 0.61 : 0.56,
  }

  // The folded plate reads slightly deeper and coarser than the rolled channel.
  const bracketMaterial = isZam
    ? { ...frameMaterialProps, color: "#9eacb6", roughness: 0.66 }
    : frameMaterialProps

  // Box UVs span the whole brace, unlike the extruded channel faces.
  const braceMaterialProps = {
    color: steelColor,
    envMapIntensity: frameMaterialProps.envMapIntensity,
    metalness: frameMaterialProps.metalness,
    roughness: frameMaterialProps.roughness * 0.86,
  }

  const bareSheet = selectedSheetingColor?.finish === "galvanised"
  const roofMaterialProps = {
    color: roofColor,
    map: isAtlas ? sheetingSurfaceMaps.roofRelief : undefined,
    metalness: bareSheet ? 0.78 : 0.12,
    roughness: bareSheet ? 0.54 : 0.63,
    bumpMap: isAtlas ? sheetingSurfaceMaps.roofBumpMap : undefined,
    bumpScale: isAtlas ? sheetingSurfaceMaps.bumpScale : 0,
    roughnessMap: isAtlas ? sheetingSurfaceMaps.roofRoughnessMap : undefined,
    clearcoat: bareSheet ? 0 : 0.24,
    clearcoatRoughness: 0.4,
  }

  const wallMaterialProps = isAtlas
    ? {
        ...roofMaterialProps,
        color: wallColor,
        map: sheetingSurfaceMaps.wallRelief,
        bumpMap: sheetingSurfaceMaps.wallBumpMap,
        roughnessMap: sheetingSurfaceMaps.wallRoughnessMap,
      }
    : {
        color: wallColor,
        metalness: 0.22,
        roughness: 0.58,
        clearcoat: 0.08,
        clearcoatRoughness: 0.48,
      }

  const ridgeMaterialProps = {
    color: roofColor,
    metalness: roofMaterialProps.metalness,
    roughness: bareSheet ? 0.39 : 0.45,
    clearcoat: roofMaterialProps.clearcoat,
    clearcoatRoughness: 0.38,
  }

  return (
    <group position={[0, FLOOR_Y, 0]}>
      <mesh position={[0, -SLAB_DEPTH / 2, 0]} receiveShadow>
        <boxGeometry args={[w + 0.25, SLAB_DEPTH, l + 0.25]} />
        <meshPhysicalMaterial {...slabMaterialProps} />
      </mesh>

      {isAtlas && <AtlasFootings frames={framePositions} bracedBays={bracedBayIndices} width={w} height={h} column={atlasProfiles.column} />}
      {detailed && <>
        <AtlasBracket width={Number(width)} ridge pitch={roofAngle} frames={framePositions} x={0} y={h + ridgeRise + halfWeb / Math.cos(roofAngle)} material={bracketMaterial} zam={isZam} />
        {[-1, 1].map(side => (
          <AtlasBracket width={Number(width)} key={side} mirrored={side === 1} pitch={roofAngle} frames={framePositions}
            x={side * (w / 2 + halfPost + (w08 ? 0.001 * scale : 0))} y={h + (halfWeb - halfPost * Math.sin(roofAngle)) / Math.cos(roofAngle)} material={bracketMaterial} zam={isZam} />
        ))}
      </>}
      {framePositions.map((z) => (
        <group key={z} position={[0, 0, z]}>
          {isAtlas ? (
            <>
              {[-w / 2, w / 2].map((x) => (
                <group key={x} position={[x, postBase + postLength / 2, 0]}>
                  <LippedChannelMember profile={atlasProfiles.column} length={postLength} scale={scale} materialProps={frameMaterialProps} rotation={[-Math.PI / 2, 0, Math.PI / 2]} backToBack />
                </group>
              ))}
              {[-1, 1].map(side => (
                <group key={side} position={[side * (w / 4 + rafterShift * Math.cos(roofAngle)), h + ridgeRise / 2 - rafterShift * Math.sin(roofAngle), rafterZ]} rotation={[0, 0, -side * roofAngle]}>
                  <LippedChannelMember profile={atlasProfiles.rafter} length={atlasRafterLength} scale={scale} materialProps={frameMaterialProps} rotation={[0, detailed ? -Math.PI / 2 : Math.PI / 2, 0]} backToBack={atlasRaftersBackToBack} />
                </group>
              ))}
              {Number(width) === 15 ? (
                <>
                  <LippedChannelBetween
                    start={[-w / 2, h - w15HaunchColumnDropM * scale, 0.006]}
                    end={[-w / 2 + w15HaunchRunM * scale, h + w15HaunchRunM * w15RoofTangent * scale, 0.006]}
                    profile={atlasProfiles.apexHaunch}
                    scale={scale}
                    materialProps={frameMaterialProps}
                    backToBack
                  />
                  <LippedChannelBetween
                    start={[w / 2, h - w15HaunchColumnDropM * scale, 0.006]}
                    end={[w / 2 - w15HaunchRunM * scale, h + w15HaunchRunM * w15RoofTangent * scale, 0.006]}
                    profile={atlasProfiles.apexHaunch}
                    scale={scale}
                    materialProps={frameMaterialProps}
                    backToBack
                  />
                </>
              ) : null}
              {hasAtlasRidgeBrace ? (
                <LippedChannelBetween
                  start={[-1.5 * scale, h + ridgeRise - 1.5 * w15RoofTangent * scale, 0.006]}
                  end={[1.5 * scale, h + ridgeRise - 1.5 * w15RoofTangent * scale, 0.006]}
                  profile={atlasProfiles.apexHaunch}
                  scale={scale}
                  materialProps={frameMaterialProps}
                  backToBack={Number(width) === 15}
                />
              ) : null}
            </>
          ) : (
            <>
              <mesh position={[-w / 2, h / 2, 0]} castShadow>
                <boxGeometry args={[columnThickness, h, columnThickness]} />
                <meshPhysicalMaterial {...frameMaterialProps} />
              </mesh>
              <mesh position={[w / 2, h / 2, 0]} castShadow>
                <boxGeometry args={[columnThickness, h, columnThickness]} />
                <meshPhysicalMaterial {...frameMaterialProps} />
              </mesh>
              <mesh position={[-w / 4, h + ridgeRise / 2, 0]} rotation={[0, 0, roofAngle]} castShadow>
                <boxGeometry args={[roofHalfSpan, rafterThickness, rafterThickness]} />
                <meshPhysicalMaterial {...frameMaterialProps} />
              </mesh>
              <mesh position={[w / 4, h + ridgeRise / 2, 0]} rotation={[0, 0, -roofAngle]} castShadow>
                <boxGeometry args={[roofHalfSpan, rafterThickness, rafterThickness]} />
                <meshPhysicalMaterial {...frameMaterialProps} />
              </mesh>
            </>
          )}
          {!detailed && <mesh position={[0, h + ridgeRise, 0]} castShadow>
            <boxGeometry args={[rafterThickness * 1.1, rafterThickness * 1.1, rafterThickness * 1.1]} />
            <meshPhysicalMaterial {...frameMaterialProps} />
          </mesh>}
        </group>
      ))}

      {isAtlas ? framePositions.slice(0, -1).map((startZ, bayIndex) => {
        const endZ = framePositions[bayIndex + 1]
        const bayDepth = Math.abs(endZ - startZ)
        const bayCenterZ = (startZ + endZ) / 2

        return (
          <group key={`secondary-members-${bayIndex}`}>
            {atlasPurlinFractions.flatMap((fraction) => {
              const xDistanceFromRidge = (w / 2) * fraction
              const roofY = h + ridgeRise * (1 - fraction)

              return [-1, 1].map((side) => (
                <group
                  key={`purlin-${bayIndex}-${fraction}-${side}`}
                  position={[side * xDistanceFromRidge, roofY + roofSecondaryOffset, bayCenterZ]}
                >
                  <LippedChannelMember profile={atlasProfiles.purlin} length={bayDepth} scale={scale} materialProps={frameMaterialProps} />
                </group>
              ))
            })}

            {(enclosureType === "fully_enclosed" || enclosureType === "side_walls") ? atlasGirtFractions.flatMap((fraction) => [-1, 1].map((side) => (
              <group
                key={`girt-${bayIndex}-${fraction}-${side}`}
                position={[side * (w / 2 + wallSecondaryOffset), h * fraction, bayCenterZ]}
              >
                <LippedChannelMember profile={atlasProfiles.sideGirt} length={bayDepth} scale={scale} materialProps={frameMaterialProps} />
              </group>
            ))) : null}
          </group>
        )
      }) : null}

      {bracedBayIndices.map((bayIndex) => {
        const startZ = framePositions[bayIndex]
        const endZ = framePositions[Math.min(bayIndex + 1, framePositions.length - 1)]
        const bayCenterZ = (startZ + endZ) / 2
        const bayDepth = Math.abs(endZ - startZ)
        const rise = isAtlas ? h - 2 * BRACE_INSET_MM * scale / 1000 : h
        const run = isAtlas ? bayDepth - 2 * atlasColumnEndDepth : bayDepth
        const braceLength = Math.hypot(rise, run)
        const braceAngle = Math.atan2(rise, run)

        return (
          <group key={`brace-${bayIndex}`} position={[0, 0, bayCenterZ]}>
            {[-w / 2, w / 2].flatMap((x) => [-1, 1].map((face) => (
              isAtlas ? (
                <group key={`${x}-${face}`} position={[x + face * (6 + atlasProfiles.bracing.flangeMm / 2) * scale / 1000, h / 2, 0]}
                  rotation={[face * braceAngle, 0, 0]} scale={[face, 1, 1]}>
                  <LippedChannelMember profile={atlasProfiles.bracing} length={braceLength} scale={scale} materialProps={frameMaterialProps} />
                </group>
              ) : (
                <mesh key={`${x}-${face}`} position={[x, h / 2, 0]} rotation={[face * braceAngle, 0, 0]} castShadow>
                  <boxGeometry args={[braceThickness, braceThickness, braceLength]} />
                  <meshPhysicalMaterial {...braceMaterialProps} />
                </mesh>
              )
            )))}
            {isAtlas ? [-1, 1].flatMap((side) => {
              // Keep the Atlas roof braces clear of the exposed bracket faces.
              const braceHalfRun = bayDepth / 2 - (detailed ? Math.max(0.065 * scale, atlasColumnEndDepth + 0.01 * scale) : 0)
              // Follow the rafter centreline so the whole brace stays below the top flange.
              const eave = [side * w / 2, h, 0]
              const ridge = [0, h + ridgeRise, 0]

              return [
                <BraceBetween
                  key={`roof-brace-${bayIndex}-${side}-forward`}
                  start={[eave[0], eave[1], -braceHalfRun]}
                  end={[ridge[0], ridge[1], braceHalfRun]}
                  thickness={braceThickness}
                  materialProps={braceMaterialProps}
                />,
                <BraceBetween
                  key={`roof-brace-${bayIndex}-${side}-reverse`}
                  start={[ridge[0], ridge[1], -braceHalfRun]}
                  end={[eave[0], eave[1], braceHalfRun]}
                  thickness={braceThickness}
                  materialProps={braceMaterialProps}
                />,
              ]
            }) : null}
          </group>
        )
      })}

      {hasAtlasGableOpening ? (
        <group position={[0, 0, l / 2]}>
          {[-1, 1].map((side) => (
            <mesh key={`gable-opening-jamb-${side}`} position={[side * atlasGableOpeningWidth / 2, atlasGableOpeningHeight / 2, 0]} castShadow>
              <boxGeometry args={[secondaryMemberThickness, atlasGableOpeningHeight, secondaryMemberDepth]} />
              <meshPhysicalMaterial {...frameMaterialProps} />
            </mesh>
          ))}
          <mesh position={[0, atlasGableOpeningHeight, 0]} castShadow>
            <boxGeometry args={[atlasGableOpeningWidth + secondaryMemberThickness, secondaryMemberThickness, secondaryMemberDepth]} />
            <meshPhysicalMaterial {...frameMaterialProps} />
          </mesh>
        </group>
      ) : null}

      {hasCladding ? (
        <>
          <group position={[-w / 4, h + ridgeRise / 2, 0]} rotation={[0, 0, roofAngle]}>
            <mesh position={[-sheetShift, roofSheetOffset, 0]} castShadow receiveShadow>
              <boxGeometry args={[sheetLength, roofSheetThickness, l + roofEndExtension]} />
              <meshPhysicalMaterial {...roofMaterialProps} />
            </mesh>
          </group>
          <group position={[w / 4, h + ridgeRise / 2, 0]} rotation={[0, 0, -roofAngle]}>
            <mesh position={[sheetShift, roofSheetOffset, 0]} castShadow receiveShadow>
              <boxGeometry args={[sheetLength, roofSheetThickness, l + roofEndExtension]} />
              <meshPhysicalMaterial {...roofMaterialProps} />
            </mesh>
          </group>
          <mesh position={[0, h + ridgeRise + roofSurfaceY + flashingThickness + 0.0005, -capLength / 2]} castShadow receiveShadow>
            <extrudeGeometry args={capGeometry} />
            <meshPhysicalMaterial {...ridgeMaterialProps} />
          </mesh>
        </>
      ) : null}

      {hasCladding && enclosureType === "fully_enclosed" ? (
        <>
          <mesh position={[0, 0, -l / 2 - endWallSheetOffset]} castShadow receiveShadow>
            <shapeGeometry args={[wallShapes.front]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          <mesh position={[0, 0, l / 2 + endWallSheetOffset]} castShadow receiveShadow>
            <shapeGeometry args={[wallShapes.rear]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          <mesh position={[-w / 2 - sideWallSheetOffset, 0, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
            <shapeGeometry args={[wallShapes.left]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          <mesh position={[w / 2 + sideWallSheetOffset, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
            <shapeGeometry args={[wallShapes.right]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          <mesh position={[0, h, -l / 2 - endWallSheetOffset]} castShadow receiveShadow>
            <shapeGeometry args={[gableShape]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          <mesh
            position={[0, h, l / 2 + endWallSheetOffset]}
            rotation={[0, Math.PI, 0]}
            castShadow receiveShadow
          >
            <shapeGeometry args={[gableShape]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          {[-1, 1].flatMap((end) => [-1, 1].map((side) => (
            <group key={`corner-flashing-${end}-${side}`}>
              <mesh position={[side * (w / 2 + sideWallSheetOffset - flashingLeg / 2), cornerFlashingHeight / 2, end * (l / 2 + endWallSheetOffset + flashingThickness / 2)]}>
                <boxGeometry args={[flashingLeg, cornerFlashingHeight, flashingThickness]} />
                <meshPhysicalMaterial {...wallMaterialProps} />
              </mesh>
              <mesh position={[side * (w / 2 + sideWallSheetOffset + flashingThickness / 2), cornerFlashingHeight / 2, end * (l / 2 + endWallSheetOffset - flashingLeg / 2)]}>
                <boxGeometry args={[flashingThickness, cornerFlashingHeight, flashingLeg]} />
                <meshPhysicalMaterial {...wallMaterialProps} />
              </mesh>
            </group>
          )))}
          {[-1, 1].flatMap((end) => [-1, 1].map((side) => (
            <group
              key={`barge-flashing-${end}-${side}`}
              position={[side * w / 4, h + ridgeRise / 2 + roofSurfaceY + flashingThickness / 2, end * (l / 2 + endWallSheetOffset)]}
              rotation={[0, 0, side < 0 ? roofAngle : -roofAngle]}
            >
              <mesh position={[0, 0, -end * flashingLeg / 2]}>
                <boxGeometry args={[roofHalfSpan, flashingThickness, flashingLeg]} />
                <meshPhysicalMaterial {...ridgeMaterialProps} />
              </mesh>
              <mesh position={[0, -flashingLeg / 2, end * flashingThickness / 2]}>
                <boxGeometry args={[roofHalfSpan, flashingLeg, flashingThickness]} />
                <meshPhysicalMaterial {...ridgeMaterialProps} />
              </mesh>
            </group>
          )))}
        </>
      ) : null}

      {hasCladding && (enclosureType === "open_sides" || enclosureType === "side_walls") ? (
        <>
          <mesh position={[-w / 2 - sideWallSheetOffset, 0, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
            <shapeGeometry args={[wallShapes.left]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
          <mesh position={[w / 2 + sideWallSheetOffset, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
            <shapeGeometry args={[wallShapes.right]} />
            <meshPhysicalMaterial {...wallMaterialProps} side={DoubleSide} />
          </mesh>
        </>
      ) : null}

    </group>
  )
}

export default function WarehouseBuilderScene(props) {
  const { width, length, wallHeight, className = "", printReady = false } = props
  const architecturalView = props.architecturalView && !printReady
  const reduceMotion = useReducedMotion()
  const [hasInteracted, setHasInteracted] = useState(false)
  const [fitRequest, setFitRequest] = useState(0)
  const [cameraView, setCameraView] = useState("exterior")
  const [sceneVisible, setSceneVisible] = useState(true)
  const plan = props.systemVariant === "atlas" ? getAtlasWarehousePlan(props) : null
  const planView = cameraView === "plan" && Boolean(plan)
  const controlsRef = useRef(null)
  const manualCameraRef = useRef(false)
  const previousSystemRef = useRef(props.systemVariant)
  const scale = SCENE_SCALE
  const w = width * scale
  const l = length * scale
  const h = wallHeight * scale
  const ground = useMemo(() => getGroundDimensions(width, length), [length, width])
  const shadowExtent = Math.max(3, Math.hypot(w, l) * 0.65 + 1)
  const cameraPositions = useMemo(() => {
    const diagonal = Math.sqrt(w ** 2 + l ** 2)
    const distance = Math.max(4.4, diagonal * 1.18)
    return {
      exterior: architecturalView ? [distance * 0.84, h / 2 + distance * 0.115, distance * 0.79] : [distance * 0.7, Math.max(2.6, h * 2.15), distance * 0.84],
      structure: [-distance * 0.62, Math.max(2.25, h * 1.8), distance * 0.72],
      front: [0, Math.max(1.7, h * 1.35), distance],
    }
  }, [h, l, w, architecturalView])
  const modelHeight = h + Math.tan((Number(props.roofPitch) || 0) * Math.PI / 180) * w / 2 + 0.12
  const orbitTarget = useMemo(() => [0, FLOOR_Y + modelHeight / 2, 0], [modelHeight])
  const modelBounds = useMemo(() => [w + 0.6, modelHeight + 0.1, l + 0.6], [w, modelHeight, l])
  const frontPosition = useMemo(() => [0, orbitTarget[1], Math.max(4.4, l)], [orbitTarget, l])
  const cameraPosition = cameraView === "front" ? frontPosition : cameraPositions[cameraView]
  const cameraOptions = useMemo(() => ({ position: cameraPosition, near: 0.1, fov: architecturalView ? 29 : 40 }), [cameraPosition, architecturalView])
  // Keep the nearest view at frame scale, including on longer buildings.
  const minDistance = Math.max(3.5, Math.hypot(w, l) * 0.65)
  const maxDistance = Math.max(8.5, Math.sqrt(w ** 2 + l ** 2) * 8)

  useEffect(() => {
    if (previousSystemRef.current === props.systemVariant) return
    previousSystemRef.current = props.systemVariant
    setSceneVisible(false)
    setCameraView("exterior")
    const timeoutId = window.setTimeout(() => setSceneVisible(true), 90)
    return () => window.clearTimeout(timeoutId)
  }, [props.systemVariant])

  return (
    <div className={`relative h-[min(46vh,320px)] w-full touch-none overflow-hidden rounded-[2rem] border border-slate-200 ${planView ? "bg-[#edf3f7]" : "bg-[radial-gradient(circle_at_top,_#ffffff_0%,_#edf3f8_58%,_#d8e2eb_100%)]"} shadow-inner sm:h-[460px] lg:h-[640px] ${className}`}>
      {!planView ? <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(255,255,255,0))]" /> : null}
      {!printReady && !planView ? <div
        className={`pointer-events-none absolute bottom-4 left-4 z-10 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/85 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600 shadow-sm backdrop-blur transition-all duration-500 ${
          hasInteracted ? "translate-y-[-0.5rem] opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <RotateCw className="h-3.5 w-3.5" />
        Drag to rotate
      </div> : null}
      {!printReady ? <div className="absolute left-3 top-3 z-20 flex overflow-hidden rounded-full border border-white/70 bg-white/88 p-1 shadow-sm backdrop-blur sm:left-4 sm:top-4">
        {[
          ["exterior", "Exterior"],
          ...(plan ? [["plan", "Plan"]] : []),
          ["structure", "Structure"],
          ["front", "Front"],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={cameraView === value}
            type="button"
            onClick={() => {
              setFitRequest((count) => count + 1)
              setCameraView(value)
              setHasInteracted(true)
            }}
            className={`rounded-full px-2.5 py-1.5 text-[10px] font-semibold transition sm:px-3 sm:text-[11px] ${cameraView === value ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-white"}`}
          >
            {label}
          </button>
        ))}
      </div> : null}
      {!printReady && !planView && hasInteracted ? (
        <button type="button" onClick={() => setFitRequest((count) => count + 1)}
          className="absolute bottom-4 left-4 z-10 flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 text-xs font-semibold text-slate-800 shadow-sm">
          <RotateCw aria-hidden="true" className="size-4" /> Reset view
        </button>
      ) : null}
      {planView ? <AtlasWarehousePlanViewer key={`${plan.familyCode}-${plan.lengthM}-${props.gableMode}`} plan={plan} /> : <Canvas
        camera={cameraOptions}
        gl={printReady ? { preserveDrawingBuffer: true } : undefined}
        dpr={printReady ? 1.5 : [1, 1.5]}
        performance={{ min: 0.55 }}
        shadows
        style={{ touchAction: "none", opacity: sceneVisible ? 1 : 0.12, transition: "opacity 280ms ease" }}
        onPointerDown={() => setHasInteracted(true)}
      >
        <color attach="background" args={["#edf3f8"]} />
        <StudioLighting />
        <hemisphereLight args={["#e6f1ff", "#d1c7b9", 0.48]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y - SLAB_DEPTH - 0.002, 0]} receiveShadow>
          <planeGeometry args={[shadowExtent * 4, shadowExtent * 4]} />
          <shadowMaterial transparent opacity={0.16} color="#233952" depthWrite={false} />
        </mesh>
        <directionalLight
          position={[-shadowExtent * 0.85, shadowExtent * 1.6, shadowExtent * 0.9]}
          color="#fff7ed"
          intensity={2.08}
          shadow-normalBias={0.003}
          shadow-bias={-0.00005}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-shadowExtent}
          shadow-camera-right={shadowExtent}
          shadow-camera-top={shadowExtent}
          shadow-camera-bottom={-shadowExtent}
          shadow-camera-near={0.1}
          shadow-camera-far={Math.max(40, shadowExtent * 4)}
        />
        <directionalLight position={[4.5, 2.2, -4.8]} color="#cce3ff" intensity={1.1} />

        <CameraRig architecturalView={architecturalView} fitRequest={fitRequest} position={cameraPosition} target={orbitTarget} bounds={modelBounds} controlsRef={controlsRef} manualCameraRef={manualCameraRef} />
        {!printReady && <AtmosphericPerspective centre={orbitTarget} bounds={modelBounds} />}
        {architecturalView && cameraView === "exterior" && <PresentationLens centre={orbitTarget} bounds={modelBounds} />}
        <WarehouseMesh {...props} structureView={cameraView === "structure"} />
        <ContactShadows
          position={[0, FLOOR_Y + 0.0005, 0]}
          opacity={0.42}
          scale={[ground.width, ground.length]}
          blur={1.6}
          far={Math.min(0.42, h * 0.65)}
          resolution={printReady ? 1024 : 512}
          color="#56677a"
        />
        <OrbitControls
          ref={controlsRef}
          enableDamping={!printReady && !reduceMotion}
          enablePan={!printReady}
          onStart={() => {
            manualCameraRef.current = true
            setHasInteracted(true)
          }}
          zoomToCursor={!printReady}
          minDistance={minDistance}
          maxDistance={maxDistance}
          minPolarAngle={Math.PI / 5}
          maxPolarAngle={Math.PI / 2}
        />
      </Canvas>}
    </div>
  )
}
