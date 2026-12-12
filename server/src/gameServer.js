import { createServer } from 'node:http'
import { randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { Server } from 'socket.io'
import { CARS, getWheelStyle, mergeCarCatalog, performanceFor } from '../../shared/carCatalog.mjs'
import { findTrack, findWeather, getTrack, measureTrackLength } from '../../shared/trackCatalog.mjs'

const MAX_PLAYERS = 8
const PICKUP_MARKERS = [0.08, 0.17, 0.26, 0.35, 0.44, 0.53, 0.62, 0.71, 0.8, 0.89]
const DEFAULT_TRACK = getTrack('teku-grand-circuit')
const DEFAULT_WEATHER = 'clear'
const ALLOWED_COLORS = new Set(['#a7ff43', '#e8443d', '#2487d8', '#eeeeea'])
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function createRoomCode() {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
}

function normalizeName(value) {
  if (typeof value !== 'string') return null
  const name = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18)
  return name.length ? name : null
}

function normalizeColor(value) {
  if (typeof value !== 'string') return '#a7ff43'
  const color = value.toLowerCase()
  return ALLOWED_COLORS.has(color) ? color : '#a7ff43'
}

function isValidCode(value) {
  return typeof value === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(value.toUpperCase())
}

function equalToken(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}

function createMember(payload, socket, carsById) {
  const name = normalizeName(payload?.name)
  if (!name) return { error: 'Enter a display name between 1 and 18 characters.' }
  const car = carsById.get(payload?.carId) || carsById.get(CARS[0].id)
  const engineLevel = Math.max(0, Math.min(3, Number.isInteger(payload?.engineLevel) ? payload.engineLevel : 0))
  const handlingSetting = Math.max(0, Math.min(100, Number.isInteger(payload?.handlingSetting) ? payload.handlingSetting : 50))
  return {
    id: randomUUID(),
    reconnectToken: randomBytes(24).toString('base64url'),
    socketId: socket.id,
    userId: socket.data.userId || null,
    name,
    color: normalizeColor(payload?.color),
    carId: car.id,
    carName: car.name,
    wheelStyle: getWheelStyle(payload?.wheelStyle).id,
    engineLevel,
    handlingSetting,
    performance: performanceFor(car, engineLevel, handlingSetting),
    ready: false,
    connected: true,
    distance: 0,
    lane: 0,
    speed: 0,
    energy: 100,
    nitro: 100,
    controls: { left: false, right: false, accelerate: false, brake: false, nitro: false },
    lastInputAt: 0,
    pickupLaps: PICKUP_MARKERS.map(() => -1),
    cityObstacleHits: new Set(),
    finishAt: null,
    disconnectTimer: null,
  }
}

function cityObstaclesFor(track) {
  if (track.environment !== 'city') return []
  return Array.from({ length: 18 }, (_, index) => ({
    distance: 95 + index * 122,
    lane: index % 2 ? -8 : 8,
  }))
}

function roomSummary(room) {
  return {
    code: room.code,
    visibility: room.visibility,
    state: room.state,
    hostId: room.hostId,
    maxPlayers: room.tournament ? 2 : MAX_PLAYERS,
    trackId: room.trackId,
    weather: room.weather,
    tournament: room.tournament ? { ...room.tournament } : null,
    players: [...room.players.values()].map(({ id, name, color, carId, carName, wheelStyle, ready, connected }) => ({
      id,
      name,
      color,
      carId,
      carName,
      wheelStyle,
      ready,
      connected,
    })),
    countdownEndsAt: room.countdownEndsAt,
  }
}

function raceSnapshot(room, now) {
  const players = [...room.players.values()]
  const ranked = [...players].sort((a, b) => b.distance - a.distance)
  const finishTimes = new Map((room.results || []).map((result) => [result.id, result.finishTime]))

  return {
    code: room.code,
    state: room.state,
    trackId: room.trackId,
    weather: room.weather,
    countdownEndsAt: room.countdownEndsAt,
    elapsed: room.startedAt ? Math.max(0, (now - room.startedAt) / 1000) : 0,
    laps: room.laps,
    players: ranked.map((player, index) => ({
      id: player.id,
      name: player.name,
      color: player.color,
      carId: player.carId,
      carName: player.carName,
      wheelStyle: player.wheelStyle,
      ready: player.ready,
      connected: player.connected,
      distance: player.distance,
      lane: player.lane,
      speed: player.speed,
      energy: player.energy,
      nitro: player.nitro,
      lap: Math.max(1, Math.min(Math.floor(player.distance / room.trackLength) + 1, room.laps)),
      position: index + 1,
      finishTime: finishTimes.get(player.id) ?? null,
    })),
    results: room.results || [],
  }
}

export function attachGameServer(io, {
  tickRateMs = 50,
  broadcastRateMs = 100,
  countdownMs = 3000,
  reconnectGraceMs = 15000,
  now = Date.now,
  onRaceComplete,
  getTournamentMatch,
  claimTournamentMatch,
  carCatalog = CARS,
} = {}) {
  const rooms = new Map()
  const tournamentRooms = new Map()
  let carsById = new Map(mergeCarCatalog(carCatalog).map((car) => [car.id, car]))
  let lastBroadcast = 0
  let disposed = false

  function sendAck(ack, value) {
    if (typeof ack === 'function') ack(value)
  }

  function emitRoom(room) {
    io.to(room.code).emit('room:state', roomSummary(room))
  }

  function getMember(socket, roomCode = socket.data.roomCode) {
    if (typeof roomCode !== 'string') return null
    const room = rooms.get(roomCode)
    if (!room) return null
    const member = [...room.players.values()].find((player) => player.socketId === socket.id)
    return member ? { room, member } : null
  }

  function addToRoom(room, member, socket) {
    const slot = room.players.size
    member.lane = slot % 2 === 0 ? -5.2 : 5.2
    member.distance = -Math.floor(slot / 2) * 7
    room.players.set(member.id, member)
    socket.data.roomCode = room.code
    socket.data.playerId = member.id
    socket.join(room.code)
    emitRoom(room)
    return {
      ok: true,
      playerId: member.id,
      reconnectToken: member.reconnectToken,
      room: roomSummary(room),
    }
  }

  function createRoom(socket, payload, visibility) {
    if (socket.data.roomCode) return { ok: false, error: 'Leave your current room first.' }
    const track = findTrack(payload?.trackId ?? DEFAULT_TRACK.id)
    const weather = findWeather(payload?.weather ?? DEFAULT_WEATHER)
    if (!track || !weather) return { ok: false, error: 'Choose a valid track and weather condition.' }
    const member = createMember(payload, socket, carsById)
    if (member.error) return { ok: false, error: member.error }

    let code = createRoomCode()
    while (rooms.has(code)) code = createRoomCode()
    const room = {
      code,
      visibility,
      hostId: member.id,
      state: 'waiting',
      players: new Map(),
      countdownEndsAt: null,
      startedAt: null,
      results: null,
      lastTickAt: now(),
      tournament: null,
      trackId: track.id,
      track,
      trackLength: measureTrackLength(track),
      laps: track.laps,
      cityObstacles: cityObstaclesFor(track),
      weather: weather.id,
    }
    rooms.set(code, room)
    return addToRoom(room, member, socket)
  }

  function joinRoom(socket, codeValue, payload) {
    if (socket.data.roomCode) return { ok: false, error: 'Leave your current room first.' }
    if (!isValidCode(codeValue)) return { ok: false, error: 'Enter a valid six-character room code.' }
    const code = codeValue.toUpperCase()
    const room = rooms.get(code)
    if (!room || room.state !== 'waiting') return { ok: false, error: 'That room is unavailable.' }
    if (room.players.size >= MAX_PLAYERS) return { ok: false, error: 'That room is full.' }
    if (socket.data.userId && [...room.players.values()].some((player) => player.userId === socket.data.userId)) {
      return { ok: false, error: 'This account is already in the room.' }
    }
    const member = createMember(payload, socket, carsById)
    if (member.error) return { ok: false, error: member.error }
    return addToRoom(room, member, socket)
  }

  function removeMember(room, member, socket) {
    if (member.disconnectTimer) clearTimeout(member.disconnectTimer)
    room.players.delete(member.id)
    if (socket) {
      socket.leave(room.code)
      delete socket.data.roomCode
      delete socket.data.playerId
    }
    if (room.hostId === member.id) {
      const nextHost = room.players.values().next().value
      room.hostId = nextHost?.id || null
    }
    if (room.players.size === 0) {
      rooms.delete(room.code)
      if (room.tournament) tournamentRooms.delete(room.tournament.matchId)
      return
    }

    if (room.state === 'countdown' && room.players.size < 2) {
      room.state = 'waiting'
      room.countdownEndsAt = null
    }
    emitRoom(room)
  }

  async function joinTournamentMatch(socket, payload) {
    if (socket.data.roomCode) return { ok: false, error: 'Leave your current room before joining a tournament match.' }
    if (!socket.data.userId) return { ok: false, error: 'Sign in with a verified driver account to race in tournaments.' }
    if (typeof getTournamentMatch !== 'function' || typeof claimTournamentMatch !== 'function') {
      return { ok: false, error: 'Tournament racing is unavailable because Supabase is not configured on the server.' }
    }

    const tournamentId = payload?.tournamentId
    const matchId = payload?.matchId
    if (typeof tournamentId !== 'string' || !UUID_PATTERN.test(tournamentId)
      || typeof matchId !== 'string' || !UUID_PATTERN.test(matchId)) {
      return { ok: false, error: 'Choose a valid tournament match.' }
    }

    const assignment = await getTournamentMatch({ tournamentId, matchId })
    if (!assignment
      || assignment.tournamentId !== tournamentId
      || assignment.matchId !== matchId
      || !findTrack(assignment.trackId)
      || !findWeather(assignment.weather)
      || !['pending', 'racing'].includes(assignment.status)
      || !Array.isArray(assignment.players)
      || assignment.players.length !== 2
      || assignment.players.some((player) => !player?.id)
      || assignment.players[0].id === assignment.players[1].id) {
      return { ok: false, error: 'This tournament match is not available to race.' }
    }
    const assignedPlayer = assignment.players.find((player) => player.id === socket.data.userId)
    if (!assignedPlayer) return { ok: false, error: 'Your account is not assigned to this tournament match.' }

    for (const room of rooms.values()) {
      if ([...room.players.values()].some((player) => player.userId === socket.data.userId)) {
        if (room.tournament?.matchId === matchId) {
          return { ok: false, error: 'Your account is already in this tournament match. Reconnect to your room.' }
        }
        return { ok: false, error: 'Your account is already racing in another room.' }
      }
    }

    const member = createMember(payload, socket, carsById)
    if (member.error) return { ok: false, error: member.error }
    member.name = assignedPlayer.displayName || member.name

    let room = rooms.get(tournamentRooms.get(matchId))
    if (room && room.state !== 'waiting') {
      return { ok: false, error: 'This tournament race has already started. Reconnect to your assigned room.' }
    }
    if (!room) {
      if (assignment.status === 'pending') {
        await claimTournamentMatch({ tournamentId, matchId, playerId: socket.data.userId })
        room = rooms.get(tournamentRooms.get(matchId))
      }
      if (!room) {
        let code = createRoomCode()
        while (rooms.has(code)) code = createRoomCode()
        room = {
          code,
          visibility: 'tournament',
          hostId: null,
          state: 'waiting',
          players: new Map(),
          countdownEndsAt: null,
          startedAt: null,
          results: null,
          lastTickAt: now(),
          tournament: {
            tournamentId,
            tournamentName: assignment.tournamentName,
            matchId,
            roundNumber: assignment.roundNumber,
            matchNumber: assignment.matchNumber,
            trackId: assignment.trackId,
            weather: assignment.weather,
            players: assignment.players.map(({ id, displayName }) => ({ id, displayName })),
          },
          trackId: assignment.trackId,
          track: findTrack(assignment.trackId),
          trackLength: measureTrackLength(findTrack(assignment.trackId)),
          laps: findTrack(assignment.trackId).laps,
          cityObstacles: cityObstaclesFor(findTrack(assignment.trackId)),
          weather: assignment.weather,
        }
        rooms.set(code, room)
        tournamentRooms.set(matchId, code)
      }
    }

    if (room.tournament?.tournamentId !== tournamentId || room.players.size >= 2) {
      return { ok: false, error: 'This tournament room is not available.' }
    }
    room.hostId ||= member.id
    return addToRoom(room, member, socket)
  }

  function beginRace(room, member) {
    if (member.id !== room.hostId) return { ok: false, error: 'Only the room host can start the race.' }
    if (room.state !== 'waiting') return { ok: false, error: 'This race has already started.' }
    const players = [...room.players.values()]
    if (players.length < 2) return { ok: false, error: 'At least two players are needed to start.' }
    if (players.some((player) => !player.connected || !player.ready)) {
      return { ok: false, error: 'Every connected player must be ready.' }
    }

    room.state = 'countdown'
    room.countdownEndsAt = now() + countdownMs
    room.results = null
    room.raceId = randomUUID()
    for (const player of players) {
      player.distance = 0
      player.speed = 0
      player.energy = 100
      player.nitro = 100
      player.finishAt = null
      player.pickupLaps = PICKUP_MARKERS.map(() => -1)
      player.controls = { left: false, right: false, accelerate: false, brake: false, nitro: false }
    }
    emitRoom(room)
    return { ok: true }
  }

  function applyInput(member, payload, timestamp) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return
    const keys = ['left', 'right', 'accelerate', 'brake', 'nitro']
    if (Object.keys(payload).some((key) => !keys.includes(key))) return
    for (const key of keys) {
      if (key in payload && typeof payload[key] !== 'boolean') return
    }
    if (timestamp - member.lastInputAt < 25) return
    member.lastInputAt = timestamp
    for (const key of keys) member.controls[key] = payload[key] === true
  }

  function updatePlayer(player, delta, timestamp, room) {
    if (!player.connected || player.finishAt !== null) return
    const controls = timestamp - player.lastInputAt > 500
      ? { left: false, right: false, accelerate: false, brake: false, nitro: false }
      : player.controls
    const surfaceGrip = room.weather === 'rain' ? 0.88 : 1
    const usingNitro = player.nitro > 0 && !controls.brake
    const throttle = controls.accelerate ? 1 : 0.72
    const braking = controls.brake ? 1 : 0
    const nitroAcceleration = usingNitro ? 12 * player.performance.acceleration * surfaceGrip : 0
    player.speed += (throttle * 18 * player.performance.acceleration * surfaceGrip + nitroAcceleration - braking * 31 * player.performance.braking - 1.8) * delta
    player.speed = Math.max(-7, Math.min(player.speed, player.performance.maxSpeed + (usingNitro ? 13 : 0)))
    if (usingNitro) player.nitro = Math.max(0, player.nitro - 35 * delta)
    player.distance += player.speed * (usingNitro ? 1.3 : 1) * delta

    const steering = (controls.left ? 1 : 0) - (controls.right ? 1 : 0)
    player.laneVelocity = (player.laneVelocity || 0) + steering * Math.max(0.28, Math.min(1, Math.abs(player.speed) / 14))
      * 24 * player.performance.handling * surfaceGrip * delta
    player.laneVelocity *= Math.max(0, 1 - delta * 3.5)
    player.lane += player.laneVelocity * delta
    for (const [index, obstacle] of room.cityObstacles.entries()) {
      const overlapsLength = Math.abs(player.distance - obstacle.distance) < 3.2
      const overlapsWidth = Math.abs(player.lane - obstacle.lane) < 5.2
      if (!overlapsLength || !overlapsWidth) continue
      player.distance = obstacle.distance - 3.2
      player.speed = 0
      if (!player.cityObstacleHits.has(index)) {
        player.cityObstacleHits.add(index)
        player.energy = Math.max(0, player.energy - 8)
      }
    }
    if (Math.abs(player.lane) > room.track.width / 2 - 1) {
      player.lane = Math.max(-room.track.width / 2 - 3, Math.min(player.lane, room.track.width / 2 + 3))
      player.speed = Math.max(0, player.speed - 12 * delta)
      player.energy = Math.max(0, player.energy - 4 * delta)
    }

    for (const other of room.players.values()) {
      if (other.id === player.id || !other.connected) continue
      if (Math.abs(other.distance - player.distance) < 3.2 && Math.abs(other.lane - player.lane) < 3.2) {
        player.speed = Math.max(0, player.speed - 8 * delta)
        player.energy = Math.max(0, player.energy - 7 * delta)
      }
    }

    for (let index = 0; index < PICKUP_MARKERS.length; index += 1) {
      const target = PICKUP_MARKERS[index] * room.trackLength + (player.pickupLaps[index] + 1) * room.trackLength
      if (player.distance >= target && player.distance < target + 3.3 && Math.abs(player.lane - (index % 2 ? 5 : -5)) < 3.5) {
        player.pickupLaps[index] += 1
        player.energy = Math.min(100, player.energy + 30)
        player.nitro = 100
      }
    }

    if (player.distance >= room.trackLength * room.laps) {
      player.finishAt = timestamp
    }
  }

  function updateRoom(room, timestamp) {
    if (room.state === 'countdown' && timestamp >= room.countdownEndsAt) {
      room.state = 'racing'
      room.startedAt = timestamp
      room.lastTickAt = timestamp
      emitRoom(room)
    }
    if (room.state !== 'racing') return

    const delta = Math.min(Math.max((timestamp - room.lastTickAt) / 1000, 0), 0.1)
    room.lastTickAt = timestamp
    for (const player of room.players.values()) updatePlayer(player, delta, timestamp, room)

    const racers = [...room.players.values()]
    const allFinished = racers.length > 0 && racers.every((player) => player.finishAt !== null)
    const timedOut = timestamp - room.startedAt > 5 * 60 * 1000
    if (allFinished || timedOut) {
      room.state = 'finished'
      const sorted = [...racers].sort((a, b) => {
        if (a.finishAt !== null && b.finishAt !== null) return a.finishAt - b.finishAt
        if (a.finishAt !== null) return -1
        if (b.finishAt !== null) return 1
        return b.distance - a.distance
      })
      room.results = sorted.map((player, index) => ({
        id: player.id,
        name: player.name,
        position: index + 1,
        distance: player.distance,
        finishTime: player.finishAt === null ? null : (player.finishAt - room.startedAt) / 1000,
        score: player.finishAt === null ? 0 : Math.max(100, 1000 - index * 100),
        lapsCompleted: Math.min(room.laps, Math.max(0, Math.floor(player.distance / room.trackLength))),
      }))
      const verifiedResults = sorted
        .filter((player) => player.userId)
        .map((player) => ({
          playerId: player.userId,
          position: room.results.find((result) => result.id === player.id).position,
          raceTimeMs: player.finishAt === null ? null : player.finishAt - room.startedAt,
          score: room.results.find((result) => result.id === player.id).score,
          lapsCompleted: Math.min(room.laps, Math.max(0, Math.floor(player.distance / room.trackLength))),
        }))
      for (const player of sorted) {
        io.to(player.socketId).emit('race:persistence', {
          state: player.userId ? (onRaceComplete ? 'saving' : 'failed') : 'not_saved',
        })
      }
      if (verifiedResults.length && onRaceComplete) {
        Promise.resolve(onRaceComplete({
          raceId: room.raceId,
          trackId: room.trackId,
          laps: room.laps,
          results: verifiedResults,
          tournament: room.tournament,
        })).then(() => {
          for (const player of sorted) {
            if (player.userId) io.to(player.socketId).emit('race:persistence', { state: 'saved' })
          }
        }).catch((error) => {
          console.error('Unable to persist server-verified race results:', error)
          for (const player of sorted) {
            if (player.userId) io.to(player.socketId).emit('race:persistence', { state: 'failed' })
          }
        })
      }
      emitRoom(room)
    }
  }

  const ticker = setInterval(() => {
    if (disposed) return
    const timestamp = now()
    for (const room of rooms.values()) updateRoom(room, timestamp)
    if (timestamp - lastBroadcast >= broadcastRateMs) {
      lastBroadcast = timestamp
      for (const room of rooms.values()) {
        if (room.state === 'countdown' || room.state === 'racing' || room.state === 'finished') {
          io.to(room.code).emit('race:state', raceSnapshot(room, timestamp))
        }
      }
    }
  }, tickRateMs)

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      sendAck(ack, createRoom(socket, payload, 'private'))
    })

    socket.on('room:join', (payload, ack) => {
      sendAck(ack, joinRoom(socket, payload?.code, payload))
    })

    socket.on('matchmaking:join', (payload, ack) => {
      if (socket.data.roomCode) {
        sendAck(ack, { ok: false, error: 'Leave your current room first.' })
        return
      }
      const track = findTrack(payload?.trackId ?? DEFAULT_TRACK.id)
      const weather = findWeather(payload?.weather ?? DEFAULT_WEATHER)
      if (!track || !weather) {
        sendAck(ack, { ok: false, error: 'Choose a valid track and weather condition.' })
        return
      }
      let room = [...rooms.values()].find((candidate) =>
        candidate.visibility === 'public' &&
        candidate.state === 'waiting' &&
        candidate.trackId === track.id &&
        candidate.weather === weather.id &&
        candidate.players.size < MAX_PLAYERS,
      )
      if (!room) {
        sendAck(ack, createRoom(socket, payload, 'public'))
        return
      }
      const result = joinRoom(socket, room.code, payload)
      sendAck(ack, result)
    })

    socket.on('tournament:join', async (payload, ack) => {
      try {
        sendAck(ack, await joinTournamentMatch(socket, payload))
      } catch (error) {
        console.error('Unable to verify tournament match entry:', error)
        sendAck(ack, { ok: false, error: 'Could not verify this tournament match. Try again shortly.' })
      }
    })

    socket.on('room:reconnect', (payload, ack) => {
      const code = typeof payload?.code === 'string' ? payload.code.toUpperCase() : ''
      const room = rooms.get(code)
      const member = room && [...room.players.values()].find((player) => equalToken(player.reconnectToken, payload?.reconnectToken))
      if (!room || !member || member.connected || (member.userId && member.userId !== socket.data.userId)) {
        sendAck(ack, { ok: false, error: 'Your room session expired. Join the room again.' })
        return
      }
      if (member.disconnectTimer) clearTimeout(member.disconnectTimer)
      member.disconnectTimer = null
      member.socketId = socket.id
      member.connected = true
      member.controls = { left: false, right: false, accelerate: false, brake: false, nitro: false }
      socket.data.roomCode = room.code
      socket.data.playerId = member.id
      socket.join(room.code)
      emitRoom(room)
      sendAck(ack, { ok: true, playerId: member.id, room: roomSummary(room) })
    })

    socket.on('room:ready', (payload, ack) => {
      const result = getMember(socket)
      if (!result || result.room.state !== 'waiting' || typeof payload?.ready !== 'boolean') {
        sendAck(ack, { ok: false, error: 'You cannot change readiness right now.' })
        return
      }
      result.member.ready = payload.ready
      emitRoom(result.room)
      sendAck(ack, { ok: true })
    })

    socket.on('room:start', (ack) => {
      const result = getMember(socket)
      if (!result) {
        sendAck(ack, { ok: false, error: 'Join a room before starting a race.' })
        return
      }
      sendAck(ack, beginRace(result.room, result.member))
    })

    socket.on('race:input', (payload) => {
      const result = getMember(socket)
      if (!result || result.room.state !== 'racing') return
      applyInput(result.member, payload, now())
    })

    socket.on('room:leave', (ack) => {
      const result = getMember(socket)
      if (!result) {
        sendAck(ack, { ok: true })
        return
      }
      if (result.room.tournament && result.room.state === 'racing') {
        result.member.connected = false
        result.member.controls = { left: false, right: false, accelerate: false, brake: false, nitro: false }
        socket.leave(result.room.code)
        delete socket.data.roomCode
        delete socket.data.playerId
        emitRoom(result.room)
        sendAck(ack, { ok: true })
        return
      }
      removeMember(result.room, result.member, socket)
      sendAck(ack, { ok: true })
    })

    socket.on('disconnect', () => {
      const result = getMember(socket)
      if (!result) return
      result.member.connected = false
      result.member.controls = { left: false, right: false, accelerate: false, brake: false, nitro: false }
      result.member.disconnectTimer = setTimeout(() => {
        const currentRoom = rooms.get(result.room.code)
        const currentMember = currentRoom?.players.get(result.member.id)
        if (currentRoom && currentMember && !currentMember.connected) {
          if (currentRoom.tournament && currentRoom.state === 'racing') {
            currentMember.disconnectTimer = null
            emitRoom(currentRoom)
            return
          }
          removeMember(currentRoom, currentMember)
        }
      }, reconnectGraceMs)
      result.member.disconnectTimer.unref?.()
      emitRoom(result.room)
    })
  })

  return {
    rooms,
    setCarCatalog(rows) {
      carsById = new Map(mergeCarCatalog(rows).map((car) => [car.id, car]))
    },
    dispose() {
      disposed = true
      clearInterval(ticker)
      for (const room of rooms.values()) {
        for (const member of room.players.values()) {
          if (member.disconnectTimer) clearTimeout(member.disconnectTimer)
        }
      }
      rooms.clear()
    },
  }
}

export function createRacingServer({
  port = Number(process.env.PORT) || 3001,
  origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((origin) => origin.trim()),
  gameOptions = {},
  verifyAccessToken,
  onRaceComplete,
  getTournamentMatch,
  claimTournamentMatch,
  adminApi,
  carCatalog = CARS,
} = {}) {
  const httpServer = createServer((request, response) => {
    if (request.url === '/health') {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ ok: true, service: 'teku-racing-server' }))
      return
    }
    if (request.url?.startsWith('/api/admin/')) {
      if (!adminApi) {
        response.writeHead(503, { 'content-type': 'application/json' })
        response.end(JSON.stringify({ error: 'Admin API is not configured on this server.' }))
        return
      }
      void adminApi(request, response).catch((error) => {
        console.error('Unhandled admin API error:', error)
        if (!response.headersSent) {
          response.writeHead(500, { 'content-type': 'application/json' })
          response.end(JSON.stringify({ error: 'Admin request failed. Check the server logs.' }))
        }
      })
      return
    }
    response.writeHead(404, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ error: 'Not found' }))
  })

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || origins.includes(origin)) {
          callback(null, true)
          return
        }
        callback(new Error('Origin is not allowed.'))
      },
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 10_000,
    pingInterval: 25_000,
    pingTimeout: 20_000,
  })

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.accessToken
    if (!token) {
      next()
      return
    }
    if (typeof token !== 'string' || token.length > 4096 || !verifyAccessToken) {
      next(new Error('Supabase authentication is not configured on the race server.'))
      return
    }
    try {
      const user = await verifyAccessToken(token)
      if (!user?.id) {
        next(new Error('Authentication token is invalid.'))
        return
      }
      socket.data.userId = user.id
      next()
    } catch (error) {
      console.error('Unable to verify a multiplayer access token:', error.message)
      next(new Error('Authentication token could not be verified.'))
    }
  })

  const game = attachGameServer(io, {
    ...gameOptions,
    onRaceComplete,
    getTournamentMatch,
    claimTournamentMatch,
    carCatalog,
  })
  return {
    httpServer,
    io,
    game,
    port,
    async close() {
      game.dispose()
      await new Promise((resolve) => io.close(resolve))
    },
  }
}
