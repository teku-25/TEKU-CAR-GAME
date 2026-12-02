import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { io as createClient } from 'socket.io-client'
import { createAdminApi } from '../src/adminApi.js'
import { createRacingServer } from '../src/gameServer.js'

const servers = []
const clients = []

afterEach(async () => {
  for (const client of clients.splice(0)) client.disconnect()
  for (const server of servers.splice(0)) await server.close()
})

async function setup({
  verifyAccessToken,
  onRaceComplete,
  adminApi,
  getTournamentMatch,
  claimTournamentMatch,
  carCatalog,
  gameOptions = {},
} = {}) {
  const server = createRacingServer({
    port: 0,
    verifyAccessToken,
    onRaceComplete,
    getTournamentMatch,
    claimTournamentMatch,
    adminApi,
    carCatalog,
    gameOptions: {
      tickRateMs: 10,
      broadcastRateMs: 20,
      countdownMs: 80,
      reconnectGraceMs: 500,
      ...gameOptions,
    },
  })
  servers.push(server)
  await new Promise((resolve) => server.httpServer.listen(0, resolve))
  const address = server.httpServer.address()
  return `http://127.0.0.1:${address.port}`
}

async function connect(url, auth = {}) {
  const client = createClient(url, { transports: ['websocket'], reconnection: false, auth })
  clients.push(client)
  await new Promise((resolve, reject) => {
    client.once('connect', resolve)
    client.once('connect_error', reject)
  })
  return client
}

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    if (payload === undefined) socket.emit(event, resolve)
    else socket.emit(event, payload, resolve)
  })
}

function waitForEvent(socket, event, predicate, timeout = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener)
      reject(new Error(`Timed out waiting for ${event}.`))
    }, timeout)
    function listener(data) {
      if (!predicate(data)) return
      clearTimeout(timer)
      socket.off(event, listener)
      resolve(data)
    }
    socket.on(event, listener)
  })
}

test('private rooms validate membership, readiness, host permissions and server-driven movement', async () => {
  const url = await setup()
  const host = await connect(url)
  const guest = await connect(url)

  const invalid = await emitAck(host, 'room:create', { name: '   ' })
  assert.equal(invalid.ok, false)

  const created = await emitAck(host, 'room:create', {
    name: 'Teku',
    color: '#a7ff43',
    carId: 'nitro-xr',
    wheelStyle: 'bronze',
    engineLevel: 3,
    handlingSetting: 65,
  })
  assert.equal(created.ok, true)
  assert.match(created.room.code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(created.room.players[0].carId, 'nitro-xr')
  assert.equal(created.room.players[0].wheelStyle, 'bronze')

  const deniedJoin = await emitAck(guest, 'room:join', { code: 'NOPE', name: 'Guest' })
  assert.equal(deniedJoin.ok, false)

  const joined = await emitAck(guest, 'room:join', {
    code: created.room.code,
    name: 'Guest',
    color: '#e8443d',
    carId: 'not-a-car',
    wheelStyle: 'unknown',
    engineLevel: 99,
    handlingSetting: -99,
  })
  assert.equal(joined.ok, true)
  assert.equal(joined.room.players.length, 2)
  assert.equal(joined.room.players[1].carId, 'tek-racer')
  assert.equal(joined.room.players[1].wheelStyle, 'slick')

  const guestStart = await emitAck(guest, 'room:start')
  assert.equal(guestStart.ok, false)
  await emitAck(host, 'room:ready', { ready: true })
  const hostStartBeforeGuestReady = await emitAck(host, 'room:start')
  assert.equal(hostStartBeforeGuestReady.ok, false)
  await emitAck(guest, 'room:ready', { ready: true })

  const racingState = waitForEvent(guest, 'race:state', (state) => state.state === 'racing')
  const started = await emitAck(host, 'room:start')
  assert.equal(started.ok, true)
  const initial = await racingState
  assert.equal(initial.players.length, 2)

  host.emit('race:input', { accelerate: true })
  host.emit('race:input', { distance: 999999, speed: 5000, position: 1 })
  await new Promise((resolve) => setTimeout(resolve, 120))
  const nextState = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('No race snapshot received.')), 1000)
    guest.once('race:state', (state) => {
      clearTimeout(timer)
      resolve(state)
    })
  })
  const hostState = nextState.players.find((player) => player.id === created.playerId)
  assert.ok(hostState.distance > 0)
  assert.ok(hostState.distance < 500)
  assert.ok(hostState.nitro < 100)
})

test('room reconnect token restores a disconnected player during the grace period', async () => {
  const url = await setup()
  const host = await connect(url)
  const created = await emitAck(host, 'room:create', { name: 'Sefa' })
  host.disconnect()

  const reconnected = await connect(url)
  const result = await emitAck(reconnected, 'room:reconnect', {
    code: created.room.code,
    reconnectToken: created.reconnectToken,
  })
  assert.equal(result.ok, true)
  assert.equal(result.playerId, created.playerId)
  assert.equal(result.room.players[0].connected, true)

  const invalid = await emitAck(reconnected, 'room:reconnect', {
    code: created.room.code,
    reconnectToken: 'invalid-token',
  })
  assert.equal(invalid.ok, false)
})

test('rooms cap at eight players and public matchmaking reuses an open room', async () => {
  const url = await setup()
  const clientsForRoom = await Promise.all(Array.from({ length: 9 }, () => connect(url)))
  const created = await emitAck(clientsForRoom[0], 'room:create', { name: 'Driver 1' })

  for (let index = 1; index < 8; index += 1) {
    const joined = await emitAck(clientsForRoom[index], 'room:join', {
      code: created.room.code,
      name: `Driver ${index + 1}`,
    })
    assert.equal(joined.ok, true)
  }
  const fullRoomJoin = await emitAck(clientsForRoom[8], 'room:join', {
    code: created.room.code,
    name: 'Driver 9',
  })
  assert.equal(fullRoomJoin.ok, false)

  for (const client of clientsForRoom.slice(0, 8)) await emitAck(client, 'room:leave')
  const firstMatch = await emitAck(clientsForRoom[0], 'matchmaking:join', { name: 'Public 1' })
  const secondMatch = await emitAck(clientsForRoom[1], 'matchmaking:join', { name: 'Public 2' })
  assert.equal(firstMatch.ok, true)
  assert.equal(secondMatch.ok, true)
  assert.equal(firstMatch.room.code, secondMatch.room.code)
  assert.equal(secondMatch.room.visibility, 'public')
})

test('public matchmaking keeps drivers on the selected track and weather', async () => {
  const url = await setup()
  const [first, differentConditions, sameConditions] = await Promise.all([
    connect(url),
    connect(url),
    connect(url),
  ])
  const settings = { trackId: 'red-dune-run', weather: 'night' }
  const firstRoom = await emitAck(first, 'matchmaking:join', { name: 'Driver One', ...settings })
  const otherRoom = await emitAck(differentConditions, 'matchmaking:join', {
    name: 'Driver Two',
    trackId: 'neon-city-loop',
    weather: 'rain',
  })
  const matchedRoom = await emitAck(sameConditions, 'matchmaking:join', { name: 'Driver Three', ...settings })

  assert.equal(firstRoom.ok, true)
  assert.equal(firstRoom.room.trackId, settings.trackId)
  assert.equal(firstRoom.room.weather, settings.weather)
  assert.notEqual(otherRoom.room.code, firstRoom.room.code)
  assert.equal(matchedRoom.room.code, firstRoom.room.code)
})

test('database car catalog updates apply to newly created rooms', async () => {
  const url = await setup({
    carCatalog: [{ id: 'tek-racer', display_name: 'TEKU CUSTOM', specs: { speed: 90 } }],
  })
  const driver = await connect(url)
  const room = await emitAck(driver, 'room:create', { name: 'Catalog test', carId: 'tek-racer' })
  assert.equal(room.room.players[0].carName, 'TEKU CUSTOM')

  const server = servers[servers.length - 1]
  server.game.setCarCatalog([{ id: 'tek-racer', display_name: 'TEKU UPDATED', specs: { speed: 95 } }])
  await emitAck(driver, 'room:leave')
  const updatedRoom = await emitAck(driver, 'room:create', { name: 'Updated catalog', carId: 'tek-racer' })
  assert.equal(updatedRoom.room.players[0].carName, 'TEKU UPDATED')
})

test('race connections verify account tokens before assigning authenticated room membership', async () => {
  const url = await setup({
    verifyAccessToken: async (token) => token === 'valid-token' ? { id: 'account-1' } : null,
  })
  const host = await connect(url, { accessToken: 'valid-token' })
  const created = await emitAck(host, 'room:create', { name: 'Teku' })
  const duplicate = await connect(url, { accessToken: 'valid-token' })
  const duplicateJoin = await emitAck(duplicate, 'room:join', {
    code: created.room.code,
    name: 'Second driver',
  })
  assert.equal(duplicateJoin.ok, false)

  await assert.rejects(connect(url, { accessToken: 'invalid-token' }), /Authentication token is invalid/)
})

test('finished races save only verified drivers and report guest results as unsaved', async () => {
  let timestamp = Date.now()
  const savedRaces = []
  const url = await setup({
    verifyAccessToken: async (token) => token === 'valid-token' ? { id: 'account-1' } : null,
    onRaceComplete: async (race) => savedRaces.push(race),
    gameOptions: { tickRateMs: 5, broadcastRateMs: 10, countdownMs: 0, now: () => (timestamp += 100) },
  })
  const host = await connect(url, { accessToken: 'valid-token' })
  const guest = await connect(url)
  const created = await emitAck(host, 'room:create', { name: 'Verified driver' })
  await emitAck(guest, 'room:join', { code: created.room.code, name: 'Guest driver' })
  await emitAck(host, 'room:ready', { ready: true })
  await emitAck(guest, 'room:ready', { ready: true })

  const verifiedStatus = waitForEvent(host, 'race:persistence', (result) => result.state === 'saved', 8000)
  const guestStatus = waitForEvent(guest, 'race:persistence', (result) => result.state === 'not_saved', 8000)
  assert.equal((await emitAck(host, 'room:start')).ok, true)
  const [verifiedResult, guestResult] = await Promise.all([verifiedStatus, guestStatus])

  assert.equal(verifiedResult.state, 'saved')
  assert.equal(guestResult.state, 'not_saved')
  assert.equal(savedRaces.length, 1)
  assert.equal(savedRaces[0].results.length, 1)
  assert.equal(savedRaces[0].results[0].playerId, 'account-1')
})

test('tournament races pair only assigned accounts and submit server results for bracket advancement', async () => {
  let timestamp = Date.now()
  const tournamentId = '11111111-1111-4111-8111-111111111111'
  const matchId = '22222222-2222-4222-8222-222222222222'
  const players = [
    { id: 'player-1', displayName: 'Teku' },
    { id: 'player-2', displayName: 'Sefa' },
  ]
  let matchStatus = 'pending'
  let claims = 0
  const savedRaces = []
  const url = await setup({
    verifyAccessToken: async (token) => ({
      id: { 'token-1': 'player-1', 'token-2': 'player-2', 'token-3': 'player-3' }[token],
    }),
    getTournamentMatch: async ({ tournamentId: requestedTournament, matchId: requestedMatch }) => (
      requestedTournament === tournamentId && requestedMatch === matchId
        ? {
            tournamentId,
            tournamentName: 'Test Cup',
            matchId,
            trackId: 'teku-grand-circuit',
            weather: 'clear',
            status: matchStatus,
            roundNumber: 1,
            matchNumber: 1,
            players,
          }
        : null
    ),
    claimTournamentMatch: async () => {
      claims += 1
      matchStatus = 'racing'
    },
    onRaceComplete: async (race) => savedRaces.push(race),
    gameOptions: { tickRateMs: 5, broadcastRateMs: 10, countdownMs: 0, now: () => (timestamp += 1000) },
  })
  const first = await connect(url, { accessToken: 'token-1' })
  const second = await connect(url, { accessToken: 'token-2' })
  const other = await connect(url, { accessToken: 'token-3' })
  const payload = { tournamentId, matchId, name: 'spoofed name' }

  const denied = await emitAck(other, 'tournament:join', payload)
  assert.equal(denied.ok, false)
  assert.match(denied.error, /not assigned/)

  const [created, joined] = await Promise.all([
    emitAck(first, 'tournament:join', payload),
    emitAck(second, 'tournament:join', payload),
  ])
  assert.equal(created.ok, true)
  assert.equal(joined.ok, true)
  assert.equal(created.room.maxPlayers, 2)
  assert.equal(created.room.tournament.tournamentName, 'Test Cup')
  assert.equal(joined.room.code, created.room.code)
  assert.deepEqual(new Set([...created.room.players, ...joined.room.players].map((player) => player.name)), new Set(['Teku', 'Sefa']))
  assert.ok(claims >= 1 && claims <= 2)
  const hostSocket = created.room.hostId === created.playerId ? first : second
  const guestSocket = hostSocket === first ? second : first
  await emitAck(hostSocket, 'room:ready', { ready: true })
  await emitAck(guestSocket, 'room:ready', { ready: true })
  const started = await emitAck(hostSocket, 'room:start')
  assert.equal(started.ok, true)

  const racing = await waitForEvent(hostSocket, 'race:state', (state) => state.state === 'racing')
  assert.equal(racing.players.length, 2)
  first.emit('race:input', { accelerate: true, nitro: true })
  second.emit('race:input', { accelerate: true, nitro: true })
  const saved = await waitForEvent(hostSocket, 'race:persistence', (result) => result.state === 'saved', 10000)
  assert.equal(saved.state, 'saved')
  assert.equal(savedRaces.length, 1)
  assert.equal(savedRaces[0].tournament.matchId, matchId)
  assert.equal(savedRaces[0].results.length, 2)
  assert.deepEqual(new Set(savedRaces[0].results.map((result) => result.playerId)), new Set(['player-1', 'player-2']))
})

test('admin endpoints require a verified account and an assigned server-side role', async () => {
  let databaseQueries = 0
  const supabase = {
    from(table) {
      databaseQueries += 1
      assert.equal(table, 'admin_users')
      return {
        select() { return this },
        eq(_column, userId) {
          this.userId = userId
          return this
        },
        async maybeSingle() {
          return { data: this.userId === 'admin-1' ? { role: 'admin' } : null, error: null }
        },
      }
    },
  }
  const verifyAccessToken = async (token) => token === 'valid-token' ? { id: 'admin-1' } : null
  const adminApi = createAdminApi({ supabase, verifyAccessToken })
  const url = await setup({ adminApi })

  const missingToken = await fetch(`${url}/api/admin/me`)
  assert.equal(missingToken.status, 401)
  assert.equal(databaseQueries, 0)

  const invalidToken = await fetch(`${url}/api/admin/me`, {
    headers: { authorization: 'Bearer invalid-token' },
  })
  assert.equal(invalidToken.status, 401)
  assert.equal(databaseQueries, 0)

  const authorized = await fetch(`${url}/api/admin/me`, {
    headers: { authorization: 'Bearer valid-token' },
  })
  assert.equal(authorized.status, 200)
  assert.deepEqual(await authorized.json(), { role: 'admin' })
  assert.equal(databaseQueries, 1)
})

test('only admins may start tournament brackets and record valid match winners', async () => {
  const rpcCalls = []
  const tooFewEntrantsTournament = '55555555-5555-4555-8555-555555555555'
  let matchStatus = 'pending'
  const supabase = {
    from(table) {
      return {
        select() { return this },
        eq(column, value) {
          this.filters ||= {}
          this.filters[column] = value
          return this
        },
        async maybeSingle() {
          if (table === 'admin_users') {
            const userId = this.filters.user_id
            const role = userId === 'admin-1' ? 'admin' : userId === 'moderator-1' ? 'moderator' : null
            return { data: role ? { role } : null, error: null }
          }
          if (table === 'tournament_matches') return { data: { status: matchStatus }, error: null }
          assert.fail(`Unexpected table lookup: ${table}`)
        },
      }
    },
    async rpc(functionName, args) {
      rpcCalls.push({ functionName, args })
      if (args._tournament_id === tooFewEntrantsTournament) {
        return { data: null, error: { code: 'P0001', message: 'At least two entrants are required to start a tournament.' } }
      }
      return { data: null, error: null }
    },
  }
  const verifyAccessToken = async (token) => ({
    id: token === 'admin-token' ? 'admin-1' : token === 'moderator-token' ? 'moderator-1' : null,
  })
  const url = await setup({ adminApi: createAdminApi({ supabase, verifyAccessToken }) })
  const tournamentId = '11111111-1111-4111-8111-111111111111'
  const matchId = '22222222-2222-4222-8222-222222222222'
  const winnerId = '33333333-3333-4333-8333-333333333333'

  const denied = await fetch(`${url}/api/admin/tournaments/${tournamentId}/start`, {
    method: 'POST',
    headers: { authorization: 'Bearer moderator-token' },
  })
  assert.equal(denied.status, 403)
  assert.equal(rpcCalls.length, 0)

  const started = await fetch(`${url}/api/admin/tournaments/${tournamentId}/start`, {
    method: 'POST',
    headers: { authorization: 'Bearer admin-token' },
  })
  assert.equal(started.status, 200)
  assert.deepEqual(rpcCalls[0], {
    functionName: 'start_tournament',
    args: { _tournament_id: tournamentId },
  })

  const tooFewEntrants = await fetch(`${url}/api/admin/tournaments/${tooFewEntrantsTournament}/start`, {
    method: 'POST',
    headers: { authorization: 'Bearer admin-token' },
  })
  assert.equal(tooFewEntrants.status, 409)
  assert.match((await tooFewEntrants.json()).error, /At least two entrants/)

  const recorded = await fetch(`${url}/api/admin/tournaments/${tournamentId}/matches/${matchId}`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer admin-token', 'content-type': 'application/json' },
    body: JSON.stringify({ winner_id: winnerId }),
  })
  assert.equal(recorded.status, 200)
  assert.deepEqual(rpcCalls[2], {
    functionName: 'record_tournament_match_winner',
    args: { _tournament_id: tournamentId, _match_id: matchId, _winner_id: winnerId },
  })
  matchStatus = 'racing'
  const manualDuringRace = await fetch(`${url}/api/admin/tournaments/${tournamentId}/matches/${matchId}`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer admin-token', 'content-type': 'application/json' },
    body: JSON.stringify({ winner_id: winnerId }),
  })
  assert.equal(manualDuringRace.status, 409)
  assert.match((await manualDuringRace.json()).error, /being raced/)
  assert.equal(rpcCalls.length, 3)

  const invalidWinner = await fetch(`${url}/api/admin/tournaments/${tournamentId}/matches/${matchId}`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer admin-token', 'content-type': 'application/json' },
    body: JSON.stringify({ winner_id: 'not-a-uuid' }),
  })
  assert.equal(invalidWinner.status, 400)
  assert.equal(rpcCalls.length, 3)
})
