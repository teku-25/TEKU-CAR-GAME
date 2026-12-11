export const TRACKS = [
  {
    id: 'teku-grand-circuit',
    name: 'TEKU GRAND CIRCUIT',
    environment: 'circuit',
    radiusX: 82,
    radiusZ: 54,
    width: 28,
    laps: 3,
    groundColor: '#465748',
    skyColor: '#9faeaa',
  },
  {
    id: 'neon-city-loop',
    name: 'NEON CITY RUN',
    environment: 'city',
    shape: 'straight',
    straightLength: 2400,
    radiusX: 76,
    radiusZ: 48,
    width: 28,
    laps: 1,
    groundColor: '#29312f',
    skyColor: '#7d9290',
  },
  {
    id: 'red-dune-run',
    name: 'RED DUNE RUN',
    environment: 'desert',
    shape: 'straight',
    straightLength: 3000,
    radiusX: 88,
    radiusZ: 52,
    width: 28,
    laps: 1,
    groundColor: '#a86d3f',
    skyColor: '#d2a16f',
  },
  {
    id: 'highland-pass',
    name: 'HIGHLAND PASS',
    environment: 'mountain',
    shape: 'straight',
    straightLength: 2800,
    radiusX: 70,
    radiusZ: 58,
    width: 28,
    laps: 1,
    groundColor: '#608349',
    skyColor: '#95a7aa',
  },
  {
    id: 'horizon-highway',
    name: 'HORIZON STRAIGHT - 3 KM',
    environment: 'circuit',
    shape: 'straight',
    straightLength: 3000,
    width: 28,
    laps: 1,
    groundColor: '#465748',
    skyColor: '#9faeaa',
  },
]

export const WEATHER = [
  { id: 'clear', name: 'Clear' },
  { id: 'rain', name: 'Rain' },
  { id: 'sunset', name: 'Sunset' },
  { id: 'night', name: 'Night' },
]

export function findTrack(id) {
  return TRACKS.find((track) => track.id === id) || null
}

export function getTrack(id) {
  return findTrack(id) || TRACKS[0]
}

export function findWeather(id) {
  return WEATHER.find((weather) => weather.id === id) || null
}

export function getWeather(id) {
  return findWeather(id) || WEATHER[0]
}

export function measureTrackLength(track, samples = 720) {
  if (track.shape === 'straight') return track.straightLength

  let length = 0
  let previousX
  let previousZ
  for (let index = 0; index <= samples; index += 1) {
    const theta = -Math.PI / 2 + (index / samples) * Math.PI * 2
    const x = track.radiusX * Math.cos(theta)
    const z = track.radiusZ * Math.sin(theta)
    if (previousX !== undefined) length += Math.hypot(x - previousX, z - previousZ)
    previousX = x
    previousZ = z
  }
  return length
}
