export const CARS = [
  { id: 'tek-racer', name: 'TEKU RACER', className: 'GT SPORT', speed: 82, acceleration: 82, handling: 82, braking: 82, shape: 'sport' },
  { id: 'nitro-xr', name: 'NITRO XR', className: 'SPRINT GT', speed: 94, acceleration: 84, handling: 68, braking: 72, shape: 'long' },
  { id: 'vortex-s', name: 'VORTEX S', className: 'TRACK SPEC', speed: 77, acceleration: 78, handling: 95, braking: 88, shape: 'low' },
  { id: 'atlas-r', name: 'ATLAS R', className: 'GRAND TOURER', speed: 86, acceleration: 74, handling: 80, braking: 92, shape: 'wide' },
  { id: 'mirage-x', name: 'MIRAGE X', className: 'AERO SPORT', speed: 85, acceleration: 92, handling: 77, braking: 72, shape: 'long' },
  { id: 'stormhawk', name: 'STORMHAWK', className: 'RACE COUPE', speed: 91, acceleration: 78, handling: 75, braking: 82, shape: 'wide' },
  { id: 'eclipse-r', name: 'ECLIPSE R', className: 'CIRCUIT GT', speed: 74, acceleration: 76, handling: 91, braking: 91, shape: 'low' },
  { id: 'kestrel-gt', name: 'KESTREL GT', className: 'LIGHTWEIGHT', speed: 78, acceleration: 86, handling: 92, braking: 75, shape: 'sport' },
  { id: 'dune-wolf', name: 'DUNE WOLF', className: 'RALLY SPORT', speed: 80, acceleration: 90, handling: 72, braking: 88, shape: 'wide' },
  { id: 'nova-gt', name: 'NOVA GT', className: 'ENDURANCE', speed: 87, acceleration: 84, handling: 84, braking: 83, shape: 'sport' },
]

export const WHEEL_STYLES = [
  { id: 'slick', name: 'Slick', color: '#b8c2bb' },
  { id: 'bronze', name: 'Bronze', color: '#c48b51' },
  { id: 'neon', name: 'Neon', color: '#a7ff43' },
  { id: 'redline', name: 'Redline', color: '#e8443d' },
]

export function getCar(id) {
  return CARS.find((car) => car.id === id) || CARS[0]
}

export function getWheelStyle(id) {
  return WHEEL_STYLES.find((wheel) => wheel.id === id) || WHEEL_STYLES[0]
}

export function mergeCarCatalog(rows = []) {
  const records = new Map((Array.isArray(rows) ? rows : []).map((row) => [row?.id, row]))
  return CARS.map((base) => {
    const record = records.get(base.id)
    if (!record) return { ...base }
    const specs = record.specs || {}
    const car = { ...base }
    if (typeof record.display_name === 'string' && record.display_name.trim().length > 0 && record.display_name.trim().length <= 40) {
      car.name = record.display_name.trim()
    }
    for (const key of ['speed', 'acceleration', 'handling', 'braking']) {
      if (Number.isInteger(specs[key]) && specs[key] >= 1 && specs[key] <= 100) car[key] = specs[key]
    }
    return car
  })
}

export function performanceFor(car, engineLevel = 0, handlingSetting = 50) {
  const engine = Math.max(0, Math.min(3, Number(engineLevel) || 0))
  const handling = Math.max(0, Math.min(100, Number(handlingSetting) || 0))
  return {
    maxSpeed: 29 + car.speed * 0.085 + engine * 0.65,
    acceleration: 0.78 + car.acceleration * 0.004 + engine * 0.055,
    handling: (0.78 + car.handling * 0.004) * (0.86 + handling * 0.0028),
    braking: 0.8 + car.braking * 0.004,
  }
}
