import * as THREE from 'three'
import { CARS, WHEEL_STYLES, getWheelStyle, performanceFor } from '../../../shared/carCatalog.mjs'
import { getTrack, getWeather } from '../../../shared/trackCatalog.mjs'

const TRACK_SAMPLES = 720
const DRIVERS = ['Teku', 'Sefa', 'Jano', 'Israel', 'Kenesa', 'Belay', 'Yenu', 'Idosa', 'Miki', 'Liya', 'Nati', 'Dawit', 'Hana', 'Sami', 'Rami', 'Kalu', 'Amanuel', 'Nuru', 'Selam', 'Robel']
const DIFFICULTIES = {
  beginner: 0.92,
  easy: 0.96,
  normal: 1.08,
  hard: 1.15,
  expert: 1.22,
  champion: 1.3,
  legend: 1.38,
}
const REQUIRED_PICKUPS = {
  beginner: 0,
  easy: 2,
  normal: 5,
  hard: 7,
  expert: 8,
  champion: 9,
  legend: 10,
}

function makeTrackPath(track) {
  const points = []
  if (track.shape === 'straight') {
    const length = track.straightLength
    for (let index = 0; index <= TRACK_SAMPLES; index += 1) {
      const distance = (index / TRACK_SAMPLES) * length
      points.push({
        point: new THREE.Vector3(0, 0.12 + trackElevation(track.environment, distance), -length / 2 + distance),
        tangent: new THREE.Vector3(0, 0, 1),
        length: distance,
      })
    }
    return { points, length, closed: false }
  }

  if (track.shape === 'stadium') {
    const straightLength = track.straightLength
    const turnRadius = track.turnRadius
    const length = straightLength * 2 + Math.PI * turnRadius * 2

    for (let index = 0; index <= TRACK_SAMPLES; index += 1) {
      const distance = (index / TRACK_SAMPLES) * length
      let x
      let z
      let tangent

      if (distance < straightLength) {
        x = -straightLength / 2 + distance
        z = turnRadius
        tangent = new THREE.Vector3(1, 0, 0)
      } else if (distance < straightLength + Math.PI * turnRadius) {
        const angle = Math.PI / 2 - (distance - straightLength) / turnRadius
        x = straightLength / 2 + turnRadius * Math.cos(angle)
        z = turnRadius * Math.sin(angle)
        tangent = new THREE.Vector3(Math.sin(angle), 0, -Math.cos(angle))
      } else if (distance < straightLength * 2 + Math.PI * turnRadius) {
        const segmentDistance = distance - straightLength - Math.PI * turnRadius
        x = straightLength / 2 - segmentDistance
        z = -turnRadius
        tangent = new THREE.Vector3(-1, 0, 0)
      } else {
        const angle = -Math.PI / 2 - (distance - straightLength * 2 - Math.PI * turnRadius) / turnRadius
        x = -straightLength / 2 + turnRadius * Math.cos(angle)
        z = turnRadius * Math.sin(angle)
        tangent = new THREE.Vector3(Math.sin(angle), 0, -Math.cos(angle))
      }

      points.push({
        point: new THREE.Vector3(x, 0.12, z),
        tangent: tangent.normalize(),
        length: distance,
      })
    }

    return { points, length, closed: true }
  }

  let length = 0

  for (let i = 0; i <= TRACK_SAMPLES; i += 1) {
    const theta = -Math.PI / 2 + (i / TRACK_SAMPLES) * Math.PI * 2
    const point = new THREE.Vector3(track.radiusX * Math.cos(theta), 0.12, track.radiusZ * Math.sin(theta))
    const tangent = new THREE.Vector3(-track.radiusX * Math.sin(theta), 0, track.radiusZ * Math.cos(theta)).normalize()

    if (i > 0) length += point.distanceTo(points[i - 1].point)
    points.push({ point, tangent, length })
  }

  return { points, length, closed: true }
}

function trackElevation(environment, distance) {
  if (environment === 'mountain') return Math.sin(distance / 105) * 5 + Math.sin(distance / 37) * 1.6
  if (environment === 'desert') return Math.sin(distance / 93) * 0.85 + Math.sin(distance / 29) * 0.28
  return 0
}

function pointOnTrack(path, distance, lane = 0) {
  const wrapped = path.closed
    ? ((distance % path.length) + path.length) % path.length
    : THREE.MathUtils.clamp(distance, 0, path.length)
  let low = 0
  let high = path.points.length - 1

  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (path.points[middle].length < wrapped) low = middle + 1
    else high = middle
  }

  const end = path.points[Math.max(1, low)]
  const start = path.points[Math.max(0, low - 1)]
  const span = end.length - start.length || 1
  const amount = THREE.MathUtils.clamp((wrapped - start.length) / span, 0, 1)
  const center = start.point.clone().lerp(end.point, amount)
  const tangent = start.tangent.clone().lerp(end.tangent, amount).normalize()
  if (!path.closed && distance < 0) center.addScaledVector(path.points[0].tangent, distance)
  if (!path.closed && distance > path.length) center.addScaledVector(path.points.at(-1).tangent, distance - path.length)
  const side = new THREE.Vector3(tangent.z, 0, -tangent.x)

  return {
    position: center.addScaledVector(side, lane),
    tangent,
    heading: Math.atan2(tangent.x, tangent.z),
  }
}

function makeCar(color, isPlayer = false, carSpec = CARS[0], wheelStyle = 'slick') {
  const car = new THREE.Group()
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5 })
  const dark = new THREE.MeshStandardMaterial({ color: '#131916', roughness: 0.52, metalness: 0.18 })
  const glass = new THREE.MeshStandardMaterial({
    color: '#192a25',
    roughness: 0.16,
    metalness: 0.38,
    transparent: true,
    opacity: 0.9,
  })
  const tire = new THREE.MeshStandardMaterial({ color: '#080a09', roughness: 0.9 })
  const wheelFinish = new THREE.MeshStandardMaterial({ color: getWheelStyle(wheelStyle).color, roughness: 0.28, metalness: 0.82 })
  const headlight = new THREE.MeshStandardMaterial({
    color: '#eaffcf',
    emissive: '#a7ff43',
    emissiveIntensity: 1.8,
  })

  const bodyDimensions = {
    truck: [2.7, 0.82, 4.4], suv: [2.5, 0.86, 4.25], compact: [1.82, 0.64, 3.35],
    formula: [1.85, 0.5, 4.25],
  }[carSpec.shape] || [2.15, 0.72, 4.1]
  const isTruck = carSpec.shape === 'truck'
  const isFormula = carSpec.shape === 'formula'
  const body = new THREE.Mesh(new THREE.BoxGeometry(...bodyDimensions), paint)
  body.position.y = isFormula ? 0.66 : 0.8
  body.castShadow = true
  car.add(body)

  const hood = new THREE.Mesh(new THREE.BoxGeometry(bodyDimensions[0] * (isFormula ? 0.68 : 0.86), 0.26, 1.25), paint)
  hood.position.set(0, isFormula ? 0.86 : 1.05, 1.18)
  hood.castShadow = true
  car.add(hood)

  const cabinDimensions = {
    truck: [1.82, 0.82, 1.7], suv: [1.72, 0.86, 1.9], compact: [1.28, 0.62, 1.45],
    formula: [0.86, 0.43, 1.05],
  }[carSpec.shape] || [1.45, 0.68, 1.72]
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(...cabinDimensions), glass)
  cabin.position.set(0, isFormula ? 1.04 : isTruck || carSpec.shape === 'suv' ? 1.55 : 1.42, isTruck ? -0.25 : -0.22)
  cabin.castShadow = true
  car.add(cabin)

  const roof = new THREE.Mesh(new THREE.BoxGeometry(cabinDimensions[0] * 0.84, 0.12, cabinDimensions[2] * 0.72), dark)
  roof.position.set(0, cabin.position.y + cabinDimensions[1] / 2 + 0.06, -0.32)
  car.add(roof)

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(bodyDimensions[0] * 1.06, 0.2, 0.32), dark)
  bumper.position.set(0, 0.52, 2.03)
  car.add(bumper)

  if (isTruck) {
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 1.55), dark)
    bedFloor.position.set(0, 1.17, -1.35)
    car.add(bedFloor)
    for (const x of [-1.18, 1.18]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.7), paint)
      side.position.set(x, 1.42, -1.35)
      car.add(side)
    }
  }

  if (isFormula || ['long', 'low', 'wide'].includes(carSpec.shape)) {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(bodyDimensions[0] * 1.22, 0.14, 0.32), dark)
    spoiler.position.set(0, isFormula ? 1.24 : 1.47, -1.98)
    car.add(spoiler)
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(bodyDimensions[0] * 1.2, 0.1, 0.55), dark)
    splitter.position.set(0, 0.48, 2.22)
    car.add(splitter)
  }

  const wheelX = (bodyDimensions[0] / 2) + (isFormula ? 0.18 : 0.04)
  const wheelZ = isFormula ? [-1.3, 1.45] : [-1.33, 1.35]
  for (const x of [-wheelX, wheelX]) {
    for (const z of wheelZ) {
      const wheelRadius = isFormula ? 0.46 : carSpec.shape === 'suv' || isTruck ? 0.48 : 0.42
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 12), tire)
      wheel.rotation.z = Math.PI / 2
      wheel.position.set(x, 0.52, z)
      wheel.castShadow = true
      car.add(wheel)
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.55, wheelRadius * 0.55, 0.3, 12), wheelFinish)
      rim.rotation.z = Math.PI / 2
      rim.position.copy(wheel.position)
      car.add(rim)
    }

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.07), headlight)
    lamp.position.set(x * 0.68, 0.94, 2.08)
    car.add(lamp)
  }

  if (isPlayer) {
    if (!isFormula && !isTruck && !['long', 'low', 'wide'].includes(carSpec.shape)) {
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 0.28), dark)
      spoiler.position.set(0, 1.47, -1.92)
      car.add(spoiler)
    }
  }

  const shapeScale = {
    sport: [1, 1, 1],
    long: [0.98, 1, 1.09],
    low: [0.96, 0.88, 1.04],
    wide: [1.08, 1.03, 0.98],
    truck: [1, 1, 1],
    suv: [1, 1, 1],
    compact: [1, 1, 1],
    formula: [1, 1, 1],
  }[carSpec.shape] || [1, 1, 1]
  const sizeScale = { small: 0.84, medium: 1, large: 1.16 }[carSpec.size] || 1
  car.scale.set(shapeScale[0] * sizeScale, shapeScale[1] * sizeScale, shapeScale[2] * sizeScale)
  car.userData.vehicleWidth = bodyDimensions[0] * shapeScale[0] * sizeScale
  car.userData.vehicleLength = bodyDimensions[2] * shapeScale[2] * sizeScale
  car.traverse((object) => {
    if (object.isMesh) {
      object.receiveShadow = true
    }
  })

  return car
}

function makeRibbon(path, halfWidth, y, color, scene, opacity = 1) {
  const vertices = []
  const indices = []
  const samples = path.points.length - 1

  for (let i = 0; i <= samples; i += 1) {
    const sample = path.points[i]
    const side = new THREE.Vector3(sample.tangent.z, 0, -sample.tangent.x)
    const left = sample.point.clone().addScaledVector(side, -halfWidth)
    const right = sample.point.clone().addScaledVector(side, halfWidth)
    vertices.push(left.x, y + sample.point.y - 0.12, left.z, right.x, y + sample.point.y - 0.12, right.z)
    if (i < samples) {
      const offset = i * 2
      indices.push(offset, offset + 1, offset + 2, offset + 1, offset + 3, offset + 2)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.9,
    transparent: opacity < 1,
    opacity,
    side: THREE.DoubleSide,
  })
  const ribbon = new THREE.Mesh(geometry, material)
  ribbon.receiveShadow = true
  scene.add(ribbon)
}

function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function createRaceGame({
  root,
  playerName,
  carColor,
  carCatalog = CARS,
  carId = 'tek-racer',
  wheelStyle = 'slick',
  engineLevel = 0,
  handlingSetting = 50,
  difficulty = 'normal',
  trackId = 'teku-grand-circuit',
  weatherId = 'clear',
  networkSession = null,
  onExit,
}) {
  const isOnline = Boolean(networkSession)
  const tournamentRace = networkSession?.room?.tournament || null
  const track = getTrack(networkSession?.room?.trackId || trackId)
  const weather = getWeather(networkSession?.room?.weather || weatherId)
  const raceCars = Array.isArray(carCatalog) && carCatalog.length ? carCatalog : CARS
  const getRaceCar = (id) => raceCars.find((car) => car.id === id) || raceCars[0]
  const screen = document.createElement('section')
  screen.className = 'race-screen'
  screen.setAttribute('aria-label', isOnline ? 'Online multiplayer race' : 'Single player race')
  screen.innerHTML = `
    <div class="race-view"></div>
    <header class="race-topbar">
      <a class="brand race-brand" href="#home" aria-label="Teku Racing Championship">
        <span class="brand-mark" aria-hidden="true">T<span>R</span></span>
        <span class="brand-name">TEKU <b>RACING</b><small>CHAMPIONSHIP</small></span>
      </a>
      <div class="race-track-title"><span>${track.name}</span><small>${tournamentRace ? 'OFFICIAL TOURNAMENT MATCH' : `${weather.name.toUpperCase()} · ${isOnline ? 'ONLINE RACE' : 'RACE'} · ${track.laps} ${track.laps === 1 ? 'LAP' : 'LAPS'}`}</small></div>
      <div class="race-top-actions">
        <button class="race-icon-button pause-button" type="button" aria-label="Pause race">Ⅱ</button>
        <button class="race-icon-button exit-button" type="button" aria-label="Exit race">✕</button>
      </div>
    </header>

    <div class="race-hud-top">
      <div class="hud-card hud-rank"><span>POSITION</span><strong><b id="race-rank">13</b><small>/ 13</small></strong></div>
      <div class="hud-card hud-lap"><span>LAP</span><strong><b id="race-lap">1</b><small>/ ${track.laps}</small></strong></div>
      <div class="hud-card hud-timer"><span>TIME</span><strong id="race-timer">00:00.0</strong></div>
    </div>

    <div class="race-map-wrap"><span>TRACK MAP</span><canvas class="race-map" width="160" height="120" aria-label="Race position map"></canvas></div>
    <div class="race-message" aria-live="polite"></div>
    <div class="race-countdown" aria-live="assertive"></div>
    <div class="race-camera-controls" aria-label="Camera view">
      <button type="button" data-camera="chase" class="selected">CHASE</button>
      <button type="button" data-camera="hood">HOOD</button>
      <button type="button" data-camera="cockpit">COCKPIT</button>
      <button type="button" data-camera="top">TOP</button>
    </div>

    <div class="race-bottom-hud">
      <div class="race-energy"><div><span>ENERGY <small class="energy-pickup-count">CELLS <b id="race-pickup-count">0/10</b></small></span><b id="race-energy-label">100%</b></div><div class="energy-track"><span id="race-energy-bar"></span></div></div>
      <div class="race-speed"><strong id="race-speed">000</strong><span>KM/H</span></div>
      <div class="race-nitro"><div><span>NITRO</span><b id="race-nitro-label">AUTO</b></div><div class="nitro-track"><span id="race-nitro-bar"></span></div></div>
    </div>

    <div class="race-instructions"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / ARROWS <span>·</span> DRIVE</div>
    <div class="touch-controls" aria-label="Touch driving controls">
      <div class="touch-steering">
        <button type="button" data-control="left" aria-label="Steer left">←</button>
        <button type="button" data-control="right" aria-label="Steer right">→</button>
      </div>
      <div class="touch-pedals">
        <button type="button" data-control="brake" aria-label="Brake">BRAKE</button>
        <button type="button" data-control="accelerate" aria-label="Accelerate">GO</button>
      </div>
    </div>

    <div class="race-overlay pause-overlay" hidden>
      <div class="race-dialog">
        <p class="eyebrow">TAKE A BREATHER</p><h2>RACE PAUSED</h2>
        <p>Your race is waiting. Jump back in when you are ready.</p>
        <button class="button button-primary resume-button" type="button">Back to the race <span>→</span></button>
      </div>
    </div>
    <div class="race-overlay finish-overlay" hidden>
      <div class="race-dialog finish-dialog">
        <p class="eyebrow">CHECKERED FLAG</p><h2>RACE COMPLETE</h2>
        <p class="finish-summary"></p>
        <p class="finish-persistence" role="status" hidden></p>
        <div class="finish-stats"></div>
        <div class="finish-actions">
          <button class="button button-primary replay-button" type="button" ${isOnline ? 'hidden' : ''}>Race again <span>↻</span></button>
          <button class="button button-quiet return-button" type="button">Back to championship</button>
        </div>
      </div>
    </div>
    <div class="race-overlay exit-overlay" hidden>
      <div class="race-dialog">
        <p class="eyebrow">LEAVE THE GRID?</p><h2>END THIS RACE?</h2>
        <p>Your current race progress will not be saved.</p>
        <div class="finish-actions">
          <button class="button button-primary confirm-exit-button" type="button">Exit race</button>
          <button class="button button-quiet cancel-exit-button" type="button">Keep racing</button>
        </div>
      </div>
    </div>
  `
  if (tournamentRace) {
    screen.querySelector('.race-track-title small').textContent =
      `${tournamentRace.tournamentName} · R${tournamentRace.roundNumber} M${tournamentRace.matchNumber}`
  }
  root.append(screen)

  const view = screen.querySelector('.race-view')
  const mapCanvas = screen.querySelector('.race-map')
  const mapContext = mapCanvas.getContext('2d')
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch (error) {
    screen.remove()
    throw error
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.setSize(view.clientWidth, view.clientHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  view.append(renderer.domElement)

  const scene = new THREE.Scene()
  const isStraightCourse = track.shape === 'straight'
  const weatherPalette = {
    clear: { sky: track.skyColor, fog: track.skyColor, fogNear: 150, fogFar: 410, ambient: 2.1, sunlight: '#fff2d6', sunIntensity: 3.3 },
    rain: { sky: '#52666a', fog: '#66787b', fogNear: 75, fogFar: 270, ambient: 1.45, sunlight: '#c4d2d3', sunIntensity: 1.35 },
    sunset: { sky: '#c27d58', fog: '#bd8065', fogNear: 130, fogFar: 360, ambient: 1.55, sunlight: '#ff9b62', sunIntensity: 2.7 },
    night: { sky: '#101a2d', fog: '#1b2938', fogNear: 100, fogFar: 310, ambient: 0.8, sunlight: '#9cb8ff', sunIntensity: 1.15 },
  }[weather.id]
  scene.background = new THREE.Color(weatherPalette.sky)
  const visibility = isStraightCourse ? track.straightLength : weatherPalette.fogFar
  const fogColor = track.environment === 'desert' ? '#c79568' : weatherPalette.fog
  scene.fog = new THREE.Fog(fogColor, weatherPalette.fogNear, track.environment === 'desert' ? 440 : visibility)

  const cameraFar = isStraightCourse ? track.straightLength + 500 : 850
  const camera = new THREE.PerspectiveCamera(61, view.clientWidth / view.clientHeight, 0.1, cameraFar)
  const hemisphere = new THREE.HemisphereLight(weather.id === 'night' ? '#6d82b3' : '#e4f0e2', '#364037', weatherPalette.ambient)
  scene.add(hemisphere)

  const sunlight = new THREE.DirectionalLight(weatherPalette.sunlight, weatherPalette.sunIntensity)
  sunlight.position.set(-80, 120, 45)
  sunlight.castShadow = !isStraightCourse
  sunlight.shadow.mapSize.set(1024, 1024)
  const shadowWidth = track.straightLength ? track.straightLength / 2 + (track.turnRadius || 0) + 100 : 150
  const shadowDepth = track.straightLength ? (track.turnRadius || 0) + 100 : 150
  sunlight.shadow.camera.left = -shadowWidth
  sunlight.shadow.camera.right = shadowWidth
  sunlight.shadow.camera.top = shadowDepth
  sunlight.shadow.camera.bottom = -shadowDepth
  scene.add(sunlight)

  const groundWidth = track.shape === 'straight' ? 900 : track.straightLength ? track.straightLength + (track.turnRadius || 0) * 2 + 400 : 1100
  const groundDepth = track.shape === 'straight' ? track.straightLength + 400 : track.straightLength ? track.turnRadius * 2 + 400 : 900
  const roughTerrain = track.environment === 'mountain' || track.environment === 'desert'
  const groundGeometry = new THREE.PlaneGeometry(groundWidth, groundDepth, 48, roughTerrain ? 260 : 1)
  if (roughTerrain) {
    const positions = groundGeometry.attributes.position
    for (let index = 0; index < positions.count; index += 1) {
      const distance = track.straightLength / 2 - positions.getY(index)
      positions.setZ(index, trackElevation(track.environment, distance))
    }
    positions.needsUpdate = true
    groundGeometry.computeVertexNormals()
  }
  const ground = new THREE.Mesh(
    groundGeometry,
    new THREE.MeshStandardMaterial({ color: track.groundColor, roughness: 1 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.32
  ground.receiveShadow = true
  scene.add(ground)

  const path = makeTrackPath(track)
  const cityChallenges = []
  const cityChallengeHits = new WeakMap()
  const roughCourse = track.environment === 'desert' || track.environment === 'mountain'
  const roadColor = track.environment === 'desert' ? '#c9965f' : track.environment === 'mountain' ? '#9a8966' : '#343938'
  if (!roughCourse) makeRibbon(path, track.width / 2 + 5.5, 0.05, '#e8e7d8', scene)
  if (!roughCourse) makeRibbon(path, track.width / 2 + 2.4, 0.075, '#dd3136', scene)
  makeRibbon(path, track.width / 2, 0.105, roadColor, scene)
  if (!roughCourse) makeRibbon(path, track.width / 2 - 0.45, 0.115, '#3e4341', scene)

  const lineMaterial = new THREE.LineDashedMaterial({ color: '#e9e9d8', dashSize: 2.2, gapSize: 2.2, transparent: true, opacity: 0.7 })
  const centerLinePoints = []
  for (let i = 0; i < TRACK_SAMPLES; i += 1) {
    if (!roughCourse && i % 8 < 4) centerLinePoints.push(path.points[i].point.clone().setY(0.16))
  }
  const centerLineGeometry = new THREE.BufferGeometry().setFromPoints(centerLinePoints)
  const centerLine = new THREE.LineSegments(centerLineGeometry, lineMaterial)
  centerLine.computeLineDistances()
  scene.add(centerLine)

  for (let i = 0; i < (roughCourse ? 0 : 80); i += 1) {
    const distance = (i / 80) * path.length
    const outer = pointOnTrack(path, distance, track.width / 2 + 6.5)
    const inner = pointOnTrack(path, distance, -track.width / 2 - 6.5)
    const isRed = i % 2 === 0
    const barrierMaterial = new THREE.MeshStandardMaterial({ color: isRed ? '#d83b40' : '#f1f0e7', roughness: 0.68 })
    for (const sample of [outer, inner]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 0.7), barrierMaterial)
      barrier.position.copy(sample.position).setY(0.55)
      barrier.rotation.y = sample.heading
      barrier.castShadow = true
      barrier.receiveShadow = true
      scene.add(barrier)
    }
  }

  const treeMaterials = [
    new THREE.MeshStandardMaterial({ color: '#24432f', roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: '#315b39', roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: '#617b48', roughness: 1 }),
  ]
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#584533', roughness: 1 })
  const treeCount = track.environment === 'city' || track.environment === 'desert' ? 0 : 54
  for (let i = 0; i < treeCount; i += 1) {
    const distance = ((i + 0.45) / treeCount) * path.length
    const treePoint = pointOnTrack(path, distance, track.width / 2 + 15 + Math.random() * 18)
    const size = 2.4 + Math.random() * 2
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, size * 1.35, 7), trunkMaterial)
    trunk.position.copy(treePoint.position).setY((size * 1.35) / 2)
    trunk.castShadow = true
    scene.add(trunk)

    const crown = new THREE.Mesh(new THREE.ConeGeometry(size, size * 1.8, 8), treeMaterials[i % treeMaterials.length])
    crown.position.copy(treePoint.position).setY(size * 1.55)
    crown.castShadow = true
    scene.add(crown)
  }

  if (track.environment === 'city') {
    const buildingMaterials = ['#253137', '#354046', '#4b5155', '#1d2931'].map((color) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.8,
        emissive: weather.id === 'night' ? '#e5a84c' : '#000000',
        emissiveIntensity: weather.id === 'night' ? 0.55 : 0,
      }),
    )
    for (let index = 0; index < 36; index += 1) {
      const sample = pointOnTrack(path, (index / 36) * path.length, track.width / 2 + 35 + (index % 3) * 7)
      const width = 8 + (index % 4) * 2
      const height = 14 + (index * 17 % 31)
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, 9 + (index % 3) * 2),
        buildingMaterials[index % buildingMaterials.length],
      )
      building.position.copy(sample.position).setY(height / 2 - 0.25)
      building.rotation.y = -sample.heading
      building.castShadow = true
      building.receiveShadow = true
      scene.add(building)
    }
    const blockMaterial = new THREE.MeshStandardMaterial({ color: '#e3a52b', roughness: 0.76, emissive: '#6b3510', emissiveIntensity: 0.3 })
    const bollardMaterial = new THREE.MeshStandardMaterial({ color: '#f05b45', roughness: 0.72 })
    for (let index = 0; index < 18; index += 1) {
      const distance = 95 + index * 122
      const lane = index % 2 ? -8 : 8
      cityChallenges.push({ distance, lane })
      const point = pointOnTrack(path, distance, lane)
      const obstacle = new THREE.Mesh(new THREE.BoxGeometry(5, 1.1, 2.2), blockMaterial)
      obstacle.position.copy(point.position).setY(point.position.y + 0.65)
      obstacle.rotation.y = point.heading
      obstacle.castShadow = true
      scene.add(obstacle)
      for (const offset of [-3, 3]) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 1.25, 8), bollardMaterial)
        const bollardPoint = pointOnTrack(path, distance, lane + offset)
        bollard.position.copy(bollardPoint.position).setY(bollardPoint.position.y + 0.65)
        scene.add(bollard)
      }
    }
  }

  if (track.environment === 'desert') {
    const rockMaterial = new THREE.MeshStandardMaterial({ color: '#95603e', roughness: 1 })
    for (let index = 0; index < 38; index += 1) {
      const sample = pointOnTrack(path, (index / 38) * path.length, track.width / 2 + 25 + (index % 4) * 10)
      const size = 2 + (index % 4) * 0.8
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), rockMaterial)
      rock.position.copy(sample.position).setY(sample.position.y + size * 0.52)
      rock.scale.y = 0.55
      rock.rotation.y = index * 0.71
      scene.add(rock)
    }
  }

  if (track.environment === 'mountain') {
    const peakMaterial = new THREE.MeshStandardMaterial({ color: '#59666a', roughness: 1 })
    for (let index = 0; index < 18; index += 1) {
      const sample = pointOnTrack(path, (index / 18) * path.length, track.width / 2 + 90 + (index % 3) * 24)
      const height = 48 + (index % 4) * 14
      const peak = new THREE.Mesh(new THREE.ConeGeometry(34 + (index % 3) * 8, height, 7), peakMaterial)
      peak.position.copy(sample.position).setY(height / 2 - 0.3)
      peak.rotation.y = index * 0.57
      scene.add(peak)
    }
    const grassMaterial = new THREE.MeshStandardMaterial({ color: '#678c49', roughness: 1 })
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.9, 3), grassMaterial, 1500)
    const grassBlade = new THREE.Object3D()
    for (let index = 0; index < 1500; index += 1) {
      const distance = Math.random() * path.length
      const side = Math.random() < 0.5 ? -1 : 1
      const lane = side * (track.width / 2 + 4 + Math.random() * 170)
      const point = pointOnTrack(path, distance, lane)
      grassBlade.position.set(point.position.x, point.position.y + 0.38, point.position.z)
      grassBlade.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.22)
      const scale = 0.55 + Math.random() * 1.2
      grassBlade.scale.set(scale, scale, scale)
      grassBlade.updateMatrix()
      grass.setMatrixAt(index, grassBlade.matrix)
    }
    grass.instanceMatrix.needsUpdate = true
    grass.castShadow = true
    scene.add(grass)
  }

  const desertDustZones = track.environment === 'desert'
    ? Array.from({ length: 5 }, (_, index) => 360 + index * 470)
    : []
  for (const [zoneIndex, distance] of desertDustZones.entries()) {
    const dustPositions = new Float32Array(240 * 3)
    for (let index = 0; index < 240; index += 1) {
      const sample = pointOnTrack(path, distance + (Math.random() - 0.5) * 100, (Math.random() - 0.5) * track.width * 1.8)
      const offset = index * 3
      dustPositions[offset] = sample.position.x + (Math.random() - 0.5) * 5
      dustPositions[offset + 1] = sample.position.y + 0.7 + Math.random() * 8
      dustPositions[offset + 2] = sample.position.z + (Math.random() - 0.5) * 8
    }
    const dustGeometry = new THREE.BufferGeometry()
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
    scene.add(new THREE.Points(dustGeometry, new THREE.PointsMaterial({
      color: '#d1a074', size: 3.8, transparent: true, opacity: 0.28, depthWrite: false,
    })))

    const lane = zoneIndex % 2 === 0 ? 8 : -8
    cityChallenges.push({ distance: distance + 28, lane })
    const hazardPoint = pointOnTrack(path, distance + 28, lane)
    const hazard = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), new THREE.MeshStandardMaterial({ color: '#79513a', roughness: 1 }))
    hazard.position.copy(hazardPoint.position).setY(hazardPoint.position.y + 1.5)
    hazard.scale.y = 0.62
    scene.add(hazard)
  }

  let rainLines
  if (weather.id === 'rain') {
    const rainPositions = new Float32Array(240 * 6)
    for (let index = 0; index < 240; index += 1) {
      const offset = index * 6
      rainPositions[offset] = (Math.random() - 0.5) * 220
      rainPositions[offset + 1] = Math.random() * 90 + 8
      rainPositions[offset + 2] = (Math.random() - 0.5) * 220
      rainPositions[offset + 3] = rainPositions[offset] - 0.55
      rainPositions[offset + 4] = rainPositions[offset + 1] - 3.4
      rainPositions[offset + 5] = rainPositions[offset + 2] + 0.7
    }
    const rainGeometry = new THREE.BufferGeometry()
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3))
    rainLines = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({
      color: '#d8e9ed',
      transparent: true,
      opacity: 0.34,
    }))
    scene.add(rainLines)
  }

  const startLine = new THREE.Group()
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: '#f5f4e9', roughness: 0.7 })
  const blackStripeMaterial = new THREE.MeshStandardMaterial({ color: '#111412', roughness: 0.7 })
  const startFrame = pointOnTrack(path, 0)
  for (let i = 0; i < 14; i += 1) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(track.width / 14 + 0.03, 0.035, 2.2), i % 2 ? stripeMaterial : blackStripeMaterial)
    stripe.position.set((i - 6.5) * (track.width / 14), 0.19, 0)
    startLine.add(stripe)
  }
  startLine.position.copy(startFrame.position).setY(0.18)
  startLine.rotation.y = startFrame.heading
  scene.add(startLine)
  if (!path.closed) {
    const finishLine = startLine.clone(true)
    const finishFrame = pointOnTrack(path, path.length)
    finishLine.position.copy(finishFrame.position).setY(0.18)
    finishLine.rotation.y = finishFrame.heading
    scene.add(finishLine)
  }

  const selectedCar = getRaceCar(carId)
  const playerPerformance = performanceFor(selectedCar, engineLevel, handlingSetting)
  const playerCar = makeCar(carColor, true, selectedCar, wheelStyle)
  const player = {
    mesh: playerCar,
    distance: 0,
    lane: -5.2,
    speed: 0,
    lateralSpeed: 0,
    energy: 100,
    nitro: 100,
    coins: 0,
    pickupsCollected: 0,
    controlLoss: 0,
    performance: playerPerformance,
  }
  cityChallengeHits.set(player, new Set())
  scene.add(playerCar)

  const difficultyScale = DIFFICULTIES[difficulty] || DIFFICULTIES.normal
  const playerNameKey = playerName.trim().toLocaleLowerCase()
  const aiNames = shuffle(DRIVERS.filter((name) => name.toLocaleLowerCase() !== playerNameKey)).slice(0, 12)
  const aiCars = isOnline ? [] : aiNames.map((name, index) => {
    const palette = ['#e8443d', '#2487d8', '#ebbc3b', '#a84ed0', '#f0f0e8', '#ed7e32', '#35aaa2', '#db5e91', '#9cbd39', '#5594df', '#c5cbd0', '#b44f42']
    const aiCar = raceCars[(index + 1) % raceCars.length]
    const aiWheel = WHEEL_STYLES[index % WHEEL_STYLES.length].id
    const mesh = makeCar(palette[index], false, aiCar, aiWheel)
    const aiPerformance = performanceFor(aiCar)
    const pace = playerPerformance.maxSpeed * difficultyScale * (aiPerformance.maxSpeed / 36)
    const lane = index % 2 ? 5.2 : -5.2
    const driver = {
      name,
      mesh,
      distance: -(index + 1) * 8.5,
      lane,
      homeLane: lane,
      targetLane: lane,
      speed: pace * 0.88,
      pace,
    }
    scene.add(mesh)
    return driver
  })
  for (const car of aiCars) cityChallengeHits.set(car, new Set())
  const remoteCars = new Map()

  function wrappedTrackGap(firstDistance, secondDistance) {
    if (!path.closed) return secondDistance - firstDistance
    const wrapped = (secondDistance - firstDistance + path.length / 2) % path.length
    return ((wrapped + path.length) % path.length) - path.length / 2
  }

  function preventTrafficOverlap(delta) {
    const vehicles = [player, ...aiCars]
    const minLongitudinalGap = 5.2
    const minLateralGap = 2.4

    for (const car of aiCars) {
      const nearbyTraffic = vehicles.some((other) => other !== car
        && Math.abs(wrappedTrackGap(car.distance, other.distance)) < 14)
      const upcomingObstacle = cityChallenges.find((obstacle) => {
        const distanceAhead = obstacle.distance - car.distance
        return distanceAhead >= 0 && distanceAhead < 38 && Math.abs(car.lane - obstacle.lane) < 7
      })
      if (upcomingObstacle) {
        const passingLane = upcomingObstacle.lane > 0 ? -8 : 8
        const laneBlocked = vehicles.some((other) => other !== car
          && Math.abs(wrappedTrackGap(car.distance, other.distance)) < 11
          && Math.abs(other.lane - passingLane) < minLateralGap)
        car.targetLane = laneBlocked ? car.homeLane : passingLane
      } else if (!nearbyTraffic) car.targetLane = car.homeLane
      car.lane = THREE.MathUtils.damp(car.lane, car.targetLane, 2.2, delta)
    }

    for (let firstIndex = 0; firstIndex < vehicles.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < vehicles.length; secondIndex += 1) {
        const first = vehicles[firstIndex]
        const second = vehicles[secondIndex]
        const gap = wrappedTrackGap(first.distance, second.distance)
        if (Math.abs(gap) >= minLongitudinalGap || Math.abs(first.lane - second.lane) >= minLateralGap) continue

        const trailing = gap >= 0 ? first : second
        const leading = gap >= 0 ? second : first
        if (trailing !== player) {
          if (trailing.targetLane === trailing.homeLane) {
            trailing.targetLane = trailing.homeLane <= 0 ? 8.5 : -8.5
          }
          const passingLane = trailing.targetLane
          const laneBlocked = vehicles.some((other) => other !== trailing
            && Math.abs(wrappedTrackGap(trailing.distance, other.distance)) < 12
            && Math.abs(other.lane - passingLane) < minLateralGap)
          if (laneBlocked) trailing.targetLane = trailing.homeLane
        }

        if (Math.abs(trailing.lane - leading.lane) < minLateralGap) {
          const overlap = minLongitudinalGap - Math.abs(gap)
          trailing.distance -= overlap
          trailing.speed = Math.min(trailing.speed, leading.speed)
          if (trailing === player) {
            player.energy = Math.max(0, player.energy - 4 * delta)
            player.controlLoss = Math.min(1, player.controlLoss + delta * 1.2)
          }
        }
      }
    }
  }

  function resolveCourseHazards() {
    for (const vehicle of [player, ...aiCars]) {
      const vehicleHits = cityChallengeHits.get(vehicle)
      for (const [index, obstacle] of cityChallenges.entries()) {
        const isCityBlocker = track.environment === 'city'
        const halfLength = (vehicle.mesh.userData.vehicleLength || 4.1) / 2
        const halfWidth = (vehicle.mesh.userData.vehicleWidth || 2.15) / 2
        const longitudinalReach = isCityBlocker ? halfLength + 1.1 : 4
        const lateralReach = isCityBlocker ? halfWidth + 3.5 : 4
        if (Math.abs(vehicle.distance - obstacle.distance) > longitudinalReach
          || Math.abs(vehicle.lane - obstacle.lane) > lateralReach) continue

        if (isCityBlocker) {
          vehicle.distance = obstacle.distance - longitudinalReach
          vehicle.speed = 0
          if (vehicle === player && !vehicleHits.has(index)) {
            player.energy = Math.max(0, player.energy - 8)
            showMessage('BLOCKED · STEER AROUND')
          }
        } else if (!vehicleHits.has(index)) {
          vehicle.speed *= 0.58
          if (vehicle === player) {
            player.lateralSpeed += obstacle.lane > player.lane ? -5 : 5
            showMessage('OBSTACLE HIT · SPEED LOST')
          }
        }

        vehicleHits.add(index)
        if (vehicle !== player && isCityBlocker) {
          vehicle.targetLane = obstacle.lane > vehicle.lane ? -8 : 8
        }
      }
    }
  }

  const pickups = [0.08, 0.17, 0.26, 0.35, 0.44, 0.53, 0.62, 0.71, 0.8, 0.89].map((fraction, index) => {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1, 0),
      new THREE.MeshStandardMaterial({ color: index % 2 ? '#f5c84b' : '#a7ff43', emissive: index % 2 ? '#775110' : '#356411', emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.25 }),
    )
    const distance = fraction * path.length
    const point = pointOnTrack(path, distance, index % 2 ? 5 : -5)
    mesh.position.copy(point.position).setY(1.6)
    scene.add(mesh)
    return { mesh, distance, lane: index % 2 ? 5 : -5, collectedAt: -1 }
  })

  const controls = { left: false, right: false, accelerate: false, brake: false }
  const race = {
    state: isOnline ? 'online-countdown' : 'countdown',
    countdown: 3,
    elapsed: 0,
    lastTime: performance.now(),
    frame: 0,
    animationFrame: 0,
    disposed: false,
    camera: 'chase',
    pausedFrom: 'running',
    networkState: null,
    lastInputSentAt: 0,
    currentPlace: 1,
  }
  let resizeObserver
  let effectsTimeout

  const byId = (id) => screen.querySelector(`#${id}`)
  const showMessage = (message) => {
    const target = screen.querySelector('.race-message')
    target.textContent = message
    target.classList.add('visible')
    window.clearTimeout(effectsTimeout)
    effectsTimeout = window.setTimeout(() => target.classList.remove('visible'), 1500)
  }

  function receiveNetworkState(snapshot) {
    race.networkState = snapshot
  }

  function receivePersistenceStatus(result) {
    const status = screen.querySelector('.finish-persistence')
    if (!status || !['saving', 'saved', 'failed', 'not_saved'].includes(result?.state)) return
    status.hidden = false
    status.textContent = result.state === 'saving'
      ? 'Saving your verified online result…'
      : result.state === 'saved'
        ? networkSession.room.tournament
          ? 'Official tournament result saved to the bracket and driver profile.'
          : 'Verified result saved to your driver profile.'
        : result.state === 'not_saved'
          ? 'Guest race results are not saved. Sign in with a connected Supabase project to save verified results.'
        : 'Race finished, but the result could not be saved. Check the server logs.'
    status.classList.toggle('has-error', result.state === 'failed')
  }

  function handleNetworkDisconnect() {
    showMessage('CONNECTION LOST · RECONNECTING')
  }

  function handleNetworkConnect() {
    showMessage('CONNECTION RESTORED')
  }

  if (isOnline) {
    networkSession.socket.on('race:state', receiveNetworkState)
    networkSession.socket.on('race:persistence', receivePersistenceStatus)
    networkSession.socket.on('disconnect', handleNetworkDisconnect)
    networkSession.socket.on('connect', handleNetworkConnect)
  }

  function placeCar(car) {
    const point = pointOnTrack(path, car.distance, car.lane)
    car.mesh.position.copy(point.position)
    car.mesh.position.y = point.position.y + 0.04
    const steeringYaw = THREE.MathUtils.clamp((car.lateralSpeed || 0) * 0.035, -0.28, 0.28)
    car.mesh.rotation.y = point.heading + steeringYaw + (car.speed < -0.5 ? Math.PI : 0)
  }

  const mapBounds = path.points.reduce((result, sample) => ({
    minX: Math.min(result.minX, sample.point.x),
    maxX: Math.max(result.maxX, sample.point.x),
    minZ: Math.min(result.minZ, sample.point.z),
    maxZ: Math.max(result.maxZ, sample.point.z),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity })
  const mapCenterX = (mapBounds.minX + mapBounds.maxX) / 2
  const mapCenterZ = (mapBounds.minZ + mapBounds.maxZ) / 2
  const mapScale = Math.min(
    (mapCanvas.width - 18) / (mapBounds.maxX - mapBounds.minX + track.width),
    (mapCanvas.height - 18) / (mapBounds.maxZ - mapBounds.minZ + track.width),
  )

  function updateMap() {
    const width = mapCanvas.width
    const height = mapCanvas.height
    mapContext.clearRect(0, 0, width, height)
    mapContext.save()
    mapContext.translate(width / 2 - mapCenterX * mapScale, height / 2 - mapCenterZ * mapScale)
    mapContext.scale(mapScale, mapScale)
    mapContext.beginPath()
    path.points.forEach((sample, index) => {
      if (index === 0) mapContext.moveTo(sample.point.x, sample.point.z)
      else mapContext.lineTo(sample.point.x, sample.point.z)
    })
    if (path.closed) mapContext.closePath()
    mapContext.strokeStyle = '#64716a'
    mapContext.lineWidth = Math.max(track.width, 7 / mapScale)
    mapContext.lineJoin = 'round'
    mapContext.lineCap = 'round'
    mapContext.stroke()
    mapContext.beginPath()
    path.points.forEach((sample, index) => {
      if (index === 0) mapContext.moveTo(sample.point.x, sample.point.z)
      else mapContext.lineTo(sample.point.x, sample.point.z)
    })
    if (path.closed) mapContext.closePath()
    mapContext.strokeStyle = '#a4ff43'
    mapContext.lineWidth = 1 / mapScale
    mapContext.setLineDash([6 / mapScale, 9 / mapScale])
    mapContext.stroke()
    mapContext.setLineDash([])

    for (const car of aiCars) drawMapCar(car, '#f07168')
    for (const car of remoteCars.values()) drawMapCar(car, car.color)
    drawMapCar(player, '#a7ff43')
    mapContext.restore()
  }

  function drawMapCar(car, color) {
    const point = pointOnTrack(path, car.distance)
    const x = point.position.x
    const y = point.position.z
    mapContext.beginPath()
    mapContext.arc(x, y, (color === '#a7ff43' ? 4.3 : 2.5) / mapScale, 0, Math.PI * 2)
    mapContext.fillStyle = color
    mapContext.fill()
  }

  function updateHud() {
    const completedLaps = Math.floor(player.distance / path.length)
    const place = isOnline
      ? race.currentPlace
      : 1 + aiCars.filter((car) => car.distance > player.distance).length
    byId('race-rank').textContent = String(place).padStart(2, '0')
    byId('race-rank').nextElementSibling.textContent = `/ ${isOnline ? Math.max(race.networkState?.players.length || 2, 2) : 13}`
    byId('race-lap').textContent = String(Math.max(1, Math.min(completedLaps + 1, track.laps)))
    byId('race-timer').textContent = formatTime(race.elapsed)
    byId('race-speed').textContent = String(Math.round(player.speed * 5.1)).padStart(3, '0')
    byId('race-energy-label').textContent = `${Math.round(player.energy)}%`
    byId('race-energy-bar').style.width = `${player.energy}%`
    byId('race-pickup-count').textContent = `${player.pickupsCollected}/${pickups.length * track.laps}`
    byId('race-nitro-label').textContent = player.nitro > 0 ? 'AUTO' : 'EMPTY'
    byId('race-nitro-bar').style.width = `${player.nitro}%`
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60)
    const remaining = seconds % 60
    return `${String(minutes).padStart(2, '0')}:${remaining.toFixed(1).padStart(4, '0')}`
  }

  function setCameraMode(mode) {
    race.camera = mode
    screen.querySelectorAll('[data-camera]').forEach((button) => {
      button.classList.toggle('selected', button.dataset.camera === mode)
    })
  }

  function updateCamera(delta) {
    const frame = pointOnTrack(path, player.distance, player.lane)
    const target = player.mesh.position.clone()
    target.y += 1.1
    let desired

    if (race.camera === 'top') {
      const topTarget = player.mesh.position.clone()
      const topHeight = THREE.MathUtils.clamp(view.clientWidth * 0.23, 75, 130)
      desired = topTarget.clone().add(new THREE.Vector3(0, topHeight, 0))
      camera.position.lerp(desired, 1 - Math.exp(-delta * 1.8))
      camera.up.set(0, 0, 1)
      camera.lookAt(topTarget)
      return
    }

    camera.up.set(0, 1, 0)
    const forward = frame.tangent
    if (race.camera === 'hood') {
      desired = target.clone().addScaledVector(forward, 1.3)
      desired.y += 1.75
    } else if (race.camera === 'cockpit') {
      desired = target.clone().addScaledVector(forward, -0.38)
      desired.y += 2
    } else {
      desired = target.clone().addScaledVector(forward, -15)
      desired.y += 8
    }

    camera.position.lerp(desired, 1 - Math.exp(-delta * 4.5))
    const look = target.clone().addScaledVector(forward, race.camera === 'chase' ? 9 : 18)
    camera.lookAt(look)
  }

  function showFinish() {
    race.state = 'finished'
    const actualPlace = isOnline
      ? race.currentPlace
      : 1 + aiCars.filter((car) => car.distance > player.distance).length
    const pickupRequirement = REQUIRED_PICKUPS[difficulty] ?? REQUIRED_PICKUPS.normal
    const totalPickups = pickups.length * track.laps
    const missedPickups = Math.max(0, totalPickups - player.pickupsCollected)
    const pickupShortfall = Math.max(0, pickupRequirement - player.pickupsCollected)
    const pickupPlace = difficulty === 'legend'
      ? missedPickups + 1
      : player.pickupsCollected < pickupRequirement ? 2 : 1
    const place = isOnline ? actualPlace : Math.min(13, Math.max(actualPlace, pickupPlace))
    const totalDrivers = isOnline ? Math.max(race.networkState?.results?.length || 2, 2) : 13
    const summary = !isOnline && pickupShortfall > 0
      ? `Collected ${player.pickupsCollected}/${totalPickups} energy cells. ${difficulty} requires ${pickupRequirement} to win.`
      : place === 1
      ? 'A brilliant drive. You took the top step.'
      : `You crossed the line in P${place}. There is always another race.`
    screen.querySelector('.finish-summary').textContent = summary
    screen.querySelector('.finish-stats').innerHTML = `
      <div><span>FINISH</span><b>P${place} <small>/ ${totalDrivers}</small></b></div>
      <div><span>RACE TIME</span><b>${formatTime(race.elapsed)}</b></div>
      <div><span>LAPS</span><b>${track.laps} / ${track.laps}</b></div>
      <div><span>COINS</span><b>+${player.coins}</b></div>
      <div><span>ENERGY CELLS</span><b>${player.pickupsCollected} <small>/ ${totalPickups}</small></b></div>
    `
    screen.querySelector('.finish-overlay').hidden = false
    screen.querySelector('.race-instructions').hidden = true
    screen.querySelector('.touch-controls').hidden = true
  }

  function updateNetworkRace(now) {
    const snapshot = race.networkState
    if (!snapshot) {
      screen.querySelector('.race-countdown').textContent = 'WAITING'
      return
    }

    if (snapshot.state === 'countdown') {
      race.state = 'online-countdown'
      const secondsLeft = Math.ceil((snapshot.countdownEndsAt - Date.now()) / 1000)
      screen.querySelector('.race-countdown').textContent = secondsLeft > 0 ? String(secondsLeft) : 'GO!'
      return
    }

    if (snapshot.state === 'racing') {
      race.state = 'running'
      screen.querySelector('.race-countdown').textContent = ''
      race.elapsed = snapshot.elapsed
      const localState = snapshot.players.find((entry) => entry.id === networkSession.playerId)
      if (localState) {
        player.distance = localState.distance
        player.lane = localState.lane
        player.speed = localState.speed
        player.energy = localState.energy
        player.nitro = localState.nitro
        race.currentPlace = localState.position
      }

      const activeIds = new Set()
      for (const entry of snapshot.players) {
        if (entry.id === networkSession.playerId) continue
        activeIds.add(entry.id)
        let opponent = remoteCars.get(entry.id)
        if (!opponent) {
          opponent = {
            id: entry.id,
            name: entry.name,
            color: entry.color,
            mesh: makeCar(entry.color, false, getRaceCar(entry.carId), entry.wheelStyle),
            distance: entry.distance,
            lane: entry.lane,
            speed: entry.speed,
          }
          remoteCars.set(entry.id, opponent)
          scene.add(opponent.mesh)
        }
        opponent.distance = entry.distance
        opponent.lane = entry.lane
        opponent.speed = entry.speed
        opponent.name = entry.name
        placeCar(opponent)
      }
      for (const [id, opponent] of remoteCars) {
        if (activeIds.has(id)) continue
        scene.remove(opponent.mesh)
        remoteCars.delete(id)
      }

      placeCar(player)
      updateHud()
      if (now - race.lastInputSentAt >= 50) {
        networkSession.socket.emit('race:input', controls)
        race.lastInputSentAt = now
      }
      return
    }

    if (snapshot.state === 'finished') {
      const localResult = snapshot.results.find((result) => result.id === networkSession.playerId)
      if (localResult) race.currentPlace = localResult.position
      race.elapsed = localResult?.finishTime ?? snapshot.elapsed
      updateHud()
      if (race.state !== 'finished') showFinish()
    }
  }

  function updateRace(delta) {
    if (isOnline) {
      if (race.state === 'paused') return
      updateNetworkRace(performance.now())
      return
    }

    if (race.state === 'countdown') {
      race.countdown -= delta
      const number = Math.ceil(race.countdown)
      screen.querySelector('.race-countdown').textContent = number > 0 ? String(number) : 'GO!'
      if (race.countdown <= 0) {
        race.state = 'running'
        race.elapsed = 0
        Object.keys(controls).forEach((control) => { controls[control] = false })
        showMessage('GO! GOOD LUCK, ' + playerName.toUpperCase())
        window.setTimeout(() => {
          if (!race.disposed) screen.querySelector('.race-countdown').textContent = ''
        }, 650)
      }
      return
    }

    if (race.state !== 'running') return

    race.elapsed += delta
    const steeringInput = (controls.left ? 1 : 0) - (controls.right ? 1 : 0)
    const steering = steeringInput + player.controlLoss * Math.sin(race.elapsed * 16) * 0.65
    const throttle = controls.accelerate ? 1 : 0
    const braking = controls.brake ? 1 : 0
    const inDust = desertDustZones.some((distance) => Math.abs(player.distance - distance) < 72)
    if (track.environment === 'desert') {
      scene.fog.near = inDust ? 22 : weatherPalette.fogNear
      scene.fog.far = inDust ? 125 : 440
    }
    const surfaceGrip = (weather.id === 'rain' ? 0.88 : 1) * (inDust ? 0.72 : 1)
    const usingNitro = player.nitro > 0 && !braking
    const maxSpeed = player.performance.maxSpeed + (usingNitro ? 13 : 0)
    const rollingResistance = player.speed > 0 && !throttle ? 1.8 : 0
    const nitroAcceleration = usingNitro ? 12 * player.performance.acceleration * surfaceGrip : 0
    player.speed += (throttle * 18 * player.performance.acceleration * surfaceGrip + nitroAcceleration - braking * 31 * player.performance.braking - rollingResistance - (inDust ? 3.5 : 0)) * delta
    player.speed = THREE.MathUtils.clamp(player.speed, 0, maxSpeed)
    player.controlLoss = Math.max(0, player.controlLoss - delta * 0.45)
    if (usingNitro) player.nitro = Math.max(0, player.nitro - 35 * delta)
    player.distance += player.speed * (usingNitro ? 1.3 : 1) * delta

    const steeringStrength = Math.max(5, Math.min(14, Math.abs(player.speed) * 0.55)) * player.performance.handling * surfaceGrip
    player.lateralSpeed = THREE.MathUtils.damp(player.lateralSpeed, steering * steeringStrength, steeringInput ? 14 : 7, delta)
    player.lane += player.lateralSpeed * delta
    if (Math.abs(player.lane) > track.width / 2 - 1) {
      player.lane = THREE.MathUtils.clamp(player.lane, -track.width / 2 - 3, track.width / 2 + 3)
      player.speed = Math.max(0, player.speed - 12 * delta)
      player.energy = Math.max(0, player.energy - 4 * delta)
      player.controlLoss = Math.min(1, player.controlLoss + delta * 1.2)
    }

    for (const car of aiCars) {
      const paceRamp = 0.88 + Math.min(race.elapsed / 12, 1) * 0.12
      const targetSpeed = car.pace * (weather.id === 'rain' ? 0.9 : 1)
        * paceRamp * (0.97 + Math.sin(race.elapsed * 0.22 + car.distance) * 0.035)
      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, 0.65, delta)
      car.distance += car.speed * delta
    }

    preventTrafficOverlap(delta)
    resolveCourseHazards()

    for (const pickup of pickups) {
      pickup.mesh.rotation.y += delta * 1.5
      pickup.mesh.position.y = 1.6 + Math.sin(race.elapsed * 3 + pickup.distance) * 0.25
      if (player.distance >= pickup.distance + path.length * (pickup.collectedAt + 1) && player.distance < pickup.distance + path.length * (pickup.collectedAt + 1) + 3.3 && Math.abs(player.lane - pickup.lane) < 3.5) {
        pickup.collectedAt += 1
        player.pickupsCollected += 1
        player.nitro = 100
        player.energy = Math.min(100, player.energy + 30)
        player.coins += 10
        showMessage('PICKUP +10 · NITRO CHARGED')
      }
    }

    placeCar(player)
    aiCars.forEach(placeCar)
    updateHud()
    if (player.distance >= path.length * track.laps) showFinish()
  }

  function updateWeather(delta) {
    if (!rainLines) return
    const positions = rainLines.geometry.attributes.position
    const center = player.mesh.position
    for (let index = 0; index < positions.count; index += 2) {
      let x = positions.getX(index)
      let y = positions.getY(index) - 48 * delta
      let z = positions.getZ(index) + 10 * delta
      if (y < 0 || Math.abs(x - center.x) > 115 || Math.abs(z - center.z) > 115) {
        x = center.x + (Math.random() - 0.5) * 210
        y = 55 + Math.random() * 45
        z = center.z + (Math.random() - 0.5) * 210
      }
      positions.setXYZ(index, x, y, z)
      positions.setXYZ(index + 1, x - 0.55, y - 3.4, z + 0.7)
    }
    positions.needsUpdate = true
  }

  function frame(now) {
    if (race.disposed) return
    const delta = Math.min((now - race.lastTime) / 1000, 0.05)
    race.lastTime = now
    updateRace(delta)
    updateCamera(delta)
    updateWeather(delta)
    race.frame += 1
    if (race.frame % 6 === 0) updateMap()
    renderer.render(scene, camera)
    race.animationFrame = requestAnimationFrame(frame)
  }

  function resize() {
    const width = view.clientWidth
    const height = view.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  function setControl(control, enabled) {
    if (control in controls) controls[control] = enabled
  }

  function keyDown(event) {
    const key = event.key.toLowerCase()
    const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'accelerate', w: 'accelerate', arrowdown: 'brake', s: 'brake' }
    if (map[key]) {
      event.preventDefault()
      setControl(map[key], true)
    }
    if ((key === 'p' || key === 'escape') && ['running', 'countdown', 'online-countdown'].includes(race.state)) togglePause()
  }

  function keyUp(event) {
    const key = event.key.toLowerCase()
    const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'accelerate', w: 'accelerate', arrowdown: 'brake', s: 'brake' }
    if (map[key]) setControl(map[key], false)
  }

  function pointerControl(event) {
    const button = event.target.closest('[data-control]')
    if (!button) return
    event.preventDefault()
    const control = button.dataset.control
    if (control in controls) controls[control] = true
    if (button.setPointerCapture && event.pointerId !== undefined) button.setPointerCapture(event.pointerId)
  }

  function releaseControl(event) {
    const button = event.target.closest('[data-control]')
    if (!button) return
    const control = button.dataset.control
    if (control in controls) controls[control] = false
  }

  function togglePause(force) {
    if (race.state === 'finished') return
    const pause = force === undefined ? race.state !== 'paused' : force
    if (pause) {
      race.pausedFrom = race.state
      race.state = 'paused'
    } else {
      race.state = race.pausedFrom
      race.lastTime = performance.now()
    }
    screen.querySelector('.pause-overlay').hidden = !pause
    screen.querySelector('.pause-button').textContent = pause ? '▶' : 'Ⅱ'
    Object.keys(controls).forEach((control) => { controls[control] = false })
  }

  function exitRace(replay = false) {
    race.disposed = true
    window.cancelAnimationFrame(race.animationFrame)
    window.clearTimeout(effectsTimeout)
    resizeObserver?.disconnect()
    window.removeEventListener('keydown', keyDown)
    window.removeEventListener('keyup', keyUp)
    screen.removeEventListener('pointerdown', pointerControl)
    screen.removeEventListener('pointerup', releaseControl)
    screen.removeEventListener('pointercancel', releaseControl)
    if (isOnline) {
      networkSession.socket.off('race:state', receiveNetworkState)
      networkSession.socket.off('race:persistence', receivePersistenceStatus)
      networkSession.socket.off('disconnect', handleNetworkDisconnect)
      networkSession.socket.off('connect', handleNetworkConnect)
    }
    renderer.dispose()
    scene.traverse((object) => {
      object.geometry?.dispose()
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose())
      else object.material?.dispose()
    })
    screen.remove()
    onExit?.(replay)
  }

  screen.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.matches('.pause-button')) togglePause()
    if (button.matches('.resume-button')) togglePause(false)
    if (button.matches('.exit-button')) screen.querySelector('.exit-overlay').hidden = false
    if (button.matches('.cancel-exit-button')) screen.querySelector('.exit-overlay').hidden = true
    if (button.matches('.confirm-exit-button, .return-button')) exitRace()
    if (button.matches('.replay-button')) exitRace(true)
    if (button.dataset.camera) setCameraMode(button.dataset.camera)
  })

  screen.addEventListener('pointerdown', pointerControl)
  screen.addEventListener('pointerup', releaseControl)
  screen.addEventListener('pointercancel', releaseControl)
  window.addEventListener('keydown', keyDown, { passive: false })
  window.addEventListener('keyup', keyUp)
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(view)

  placeCar(player)
  aiCars.forEach(placeCar)
  updateHud()
  updateMap()
  updateCamera(1)
  race.animationFrame = requestAnimationFrame(frame)

  return { dispose: exitRace }
}
