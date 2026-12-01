import { io } from 'socket.io-client'
import { getCar } from '../../../shared/carCatalog.mjs'

const SESSION_KEY = 'teku-room-session'

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

function saveSession(value) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(value))
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY)
}

export function createMultiplayerLobby({ playerName, getColor, getCarSetup, getRaceSettings, getAccessToken, onRaceStart }) {
  const dialog = document.createElement('dialog')
  dialog.className = 'local-dialog multiplayer-dialog'
  dialog.setAttribute('aria-labelledby', 'multiplayer-title')
  dialog.innerHTML = `
    <div class="multiplayer-heading">
      <div><p class="eyebrow">ONLINE GRID</p><h2 id="multiplayer-title">RACE TOGETHER</h2></div>
      <button class="lobby-close" type="button" aria-label="Close multiplayer lobby">×</button>
    </div>
    <p class="multiplayer-status" role="status">Connect to the race server to find drivers.</p>
    <div class="lobby-setup">
      <label for="lobby-name">DRIVER NAME</label>
      <input id="lobby-name" maxlength="18" autocomplete="nickname" />
      <div class="lobby-join-row">
        <label class="sr-only" for="lobby-code">Private room code</label>
        <input id="lobby-code" maxlength="6" placeholder="ROOM CODE" autocomplete="off" />
        <button type="button" class="button button-quiet join-room-button">Join room</button>
      </div>
      <div class="lobby-actions">
        <button class="button button-primary quick-match-button" type="button">Find public race <span>→</span></button>
        <button class="button button-quiet create-room-button" type="button">Create private room</button>
      </div>
    </div>
    <div class="lobby-room" hidden>
      <div class="lobby-room-code"><span>INVITE CODE</span><strong></strong><button class="copy-code-button" type="button">COPY</button></div>
      <p class="lobby-room-hint">Share this code with friends so they can join your room.</p>
      <ul class="lobby-player-list" aria-label="Players in room"></ul>
      <div class="lobby-actions">
        <button class="button button-primary ready-button" type="button">Ready up <span>✓</span></button>
        <button class="button button-quiet start-online-button" type="button" disabled>Start race</button>
        <button class="button button-quiet leave-room-button" type="button">Leave room</button>
      </div>
      <p class="lobby-room-hint lobby-start-hint">A race needs at least two players. Everyone must be ready before the host can start.</p>
    </div>
  `
  document.body.append(dialog)

  const status = dialog.querySelector('.multiplayer-status')
  const setupPanel = dialog.querySelector('.lobby-setup')
  const roomPanel = dialog.querySelector('.lobby-room')
  const nameInput = dialog.querySelector('#lobby-name')
  const codeInput = dialog.querySelector('#lobby-code')
  const playerList = dialog.querySelector('.lobby-player-list')
  const readyButton = dialog.querySelector('.ready-button')
  const startButton = dialog.querySelector('.start-online-button')
  const roomCodePanel = dialog.querySelector('.lobby-room-code')
  const roomHint = dialog.querySelector('.lobby-room-hint')
  const startHint = dialog.querySelector('.lobby-start-hint')
  let socket
  let currentRoom
  let currentPlayerId
  let inRace = false
  let connectionPromise
  let reconnectPromise

  nameInput.value = playerName() || ''

  function setStatus(message, isError = false) {
    status.textContent = message
    status.classList.toggle('has-error', isError)
  }

  function emitAck(event, payload) {
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve({ ok: false, error: 'The race server did not respond.' }), 6000)
      const done = (result) => {
        window.clearTimeout(timer)
        resolve(result)
      }
      if (payload === undefined) socket.emit(event, done)
      else socket.emit(event, payload, done)
    })
  }

  function ensureSocket() {
    if (socket) {
      if (socket.connected) return Promise.resolve(true)
      if (connectionPromise) return connectionPromise
    } else {
      socket = io({
        autoConnect: false,
        reconnection: true,
        reconnectionAttempts: 8,
        timeout: 5000,
        auth(callback) {
          Promise.resolve(getAccessToken?.())
            .then((accessToken) => callback(accessToken ? { accessToken } : {}))
            .catch((error) => {
              console.error('Unable to read the multiplayer auth token:', error)
              callback(new Error('Could not read the account session.'))
            })
        },
      })
      socket.on('connect', () => {
        setStatus('Connected to the race server.')
        const saved = readSession()
        if (saved) {
          reconnectPromise = new Promise((resolve) => {
            socket.emit('room:reconnect', saved, (result) => {
              if (!result?.ok) {
                clearSession()
                currentRoom = undefined
                setStatus('The saved room is no longer available. Create or join another room.', true)
                resolve(false)
                return
              }
              currentPlayerId = result.playerId
              currentRoom = result.room
              renderRoom(result.room)
              resolve(true)
            })
          })
        } else {
          reconnectPromise = Promise.resolve(false)
        }
      })
      socket.on('disconnect', () => {
        if (!inRace) setStatus('Connection interrupted. Reconnecting…', true)
      })
      socket.on('connect_error', (error) => {
        if (error.message.includes('account session')) {
          setStatus('Could not read the account session. Check your sign-in and retry.', true)
          return
        }
        if (error.message.toLowerCase().includes('auth')) {
          setStatus('The race server could not verify your account. Sign in again or contact the server owner.', true)
          return
        }
        setStatus('Race server is offline. Start it with npm run dev:server, then retry.', true)
      })
      socket.on('room:state', (room) => {
        currentRoom = room
        renderRoom(room)
        if (['countdown', 'racing'].includes(room.state) && !inRace && currentPlayerId) beginOnlineRace(room)
      })
      socket.on('race:state', (snapshot) => {
        if (['countdown', 'racing'].includes(snapshot.state) && !inRace && currentPlayerId) beginOnlineRace(currentRoom)
      })
    }

    connectionPromise = new Promise((resolve) => {
      if (socket.connected) {
        resolve(true)
        return
      }
      const timeout = window.setTimeout(() => {
        socket.off('connect', handleConnect)
        connectionPromise = undefined
        resolve(false)
      }, 5500)
      const handleConnect = () => {
        window.clearTimeout(timeout)
        connectionPromise = undefined
        resolve(true)
      }
      socket.once('connect', handleConnect)
      socket.connect()
    })
    return connectionPromise
  }

  function renderRoom(room) {
    if (!room) return
    setupPanel.hidden = true
    roomPanel.hidden = false
    roomCodePanel.hidden = Boolean(room.tournament)
    roomHint.hidden = Boolean(room.tournament)
    startHint.textContent = room.tournament
      ? 'Both assigned drivers must be ready. The host starts the official tournament race.'
      : 'A race needs at least two players. Everyone must be ready before the host can start.'
    dialog.querySelector('.lobby-room-code strong').textContent = room.code
    playerList.replaceChildren()

    for (const player of room.players) {
      const item = document.createElement('li')
      item.className = 'lobby-player'
      const color = document.createElement('span')
      color.className = 'lobby-player-color'
      color.style.backgroundColor = player.color
      const name = document.createElement('span')
      name.className = 'lobby-player-name'
      name.textContent = player.name
      const car = document.createElement('span')
      car.className = 'lobby-player-car'
      car.textContent = player.carName || getCar(player.carId).name
      const badge = document.createElement('span')
      badge.className = 'lobby-player-badge'
      if (player.id === room.hostId) badge.textContent = 'HOST'
      else if (!player.connected) badge.textContent = 'RECONNECTING'
      else badge.textContent = player.ready ? 'READY' : 'WAITING'
      item.append(color, name, car, badge)
      playerList.append(item)
    }

    const self = room.players.find((player) => player.id === currentPlayerId)
    readyButton.disabled = room.state !== 'waiting' || !self
    readyButton.innerHTML = self?.ready ? 'Cancel ready <span>↶</span>' : 'Ready up <span>✓</span>'
    const isHost = currentPlayerId === room.hostId
    const canStart = room.players.length >= 2 && room.players.every((player) => player.connected && player.ready)
    startButton.hidden = !isHost
    startButton.disabled = !isHost || room.state !== 'waiting' || !canStart
    startButton.textContent = room.state === 'waiting' ? 'Start race' : room.state === 'countdown' ? 'Starting…' : 'Race started'
    if (room.state === 'waiting') {
      const type = room.visibility === 'public' ? 'Public matchmaking' : 'Private room'
      setStatus(`${type} · ${room.players.length}/${room.maxPlayers} drivers`)
    }
    if (room.state === 'countdown') setStatus('Drivers ready. The race is starting…')
    if (room.state === 'racing') setStatus('Race in progress.')
    if (room.state === 'finished') setStatus('Race finished. Return to the championship to leave the room.')
    if (room.tournament && room.state === 'waiting') {
      setStatus(`${room.tournament.tournamentName} · Round ${room.tournament.roundNumber}, match ${room.tournament.matchNumber}`)
    }
  }

  function beginOnlineRace(room) {
    if (inRace || !room) return
    inRace = true
    dialog.close()
    onRaceStart({ socket, playerId: currentPlayerId, room })
  }

  async function createOrJoin(eventName, payload) {
    const name = nameInput.value.trim()
    if (!name) {
      setStatus('Enter your display name first.', true)
      nameInput.focus()
      return
    }
    setStatus('Connecting to the race server…')
    const connected = await ensureSocket()
    if (!connected) return
    const result = await emitAck(eventName, {
      ...payload,
      name,
      color: getColor(),
      ...getCarSetup?.(),
      ...getRaceSettings?.(),
    })
    if (!result?.ok) {
      setStatus(result?.error || 'Could not join that race.', true)
      return
    }
    currentPlayerId = result.playerId
    currentRoom = result.room
    saveSession({
      code: result.room.code,
      reconnectToken: result.reconnectToken,
      playerId: result.playerId,
      name,
      color: getColor(),
    })
    renderRoom(result.room)
  }

  async function joinTournamentMatch({ tournamentId, matchId }) {
    if (!dialog.open) dialog.showModal()
    nameInput.value = playerName() || nameInput.value
    const name = nameInput.value.trim()
    if (!name) {
      setStatus('Enter your display name first.', true)
      nameInput.focus()
      return
    }
    setStatus('Verifying your tournament entry…')
    const connected = await ensureSocket()
    if (!connected) return
    if (reconnectPromise) await reconnectPromise
    if (currentRoom) {
      if (currentRoom.tournament?.matchId === matchId) {
        renderRoom(currentRoom)
        return
      }
      setStatus('Leave your current room before joining the tournament match.', true)
      return
    }
    const result = await emitAck('tournament:join', {
      tournamentId,
      matchId,
      name,
      color: getColor(),
      ...getCarSetup?.(),
    })
    if (!result?.ok) {
      setStatus(result?.error || 'Could not join this tournament match.', true)
      return
    }
    currentPlayerId = result.playerId
    currentRoom = result.room
    saveSession({
      code: result.room.code,
      reconnectToken: result.reconnectToken,
      playerId: result.playerId,
      name,
      color: getColor(),
    })
    renderRoom(result.room)
  }

  async function leaveRoom() {
    if (socket?.connected && currentRoom) await emitAck('room:leave')
    currentRoom = undefined
    currentPlayerId = undefined
    inRace = false
    clearSession()
    roomPanel.hidden = true
    setupPanel.hidden = false
    setStatus(socket?.connected ? 'You left the room.' : 'Connect to the race server to find drivers.')
    socket?.disconnect()
  }

  dialog.querySelector('.quick-match-button').addEventListener('click', () => {
    void createOrJoin('matchmaking:join', {})
  })
  dialog.querySelector('.create-room-button').addEventListener('click', () => {
    void createOrJoin('room:create', {})
  })
  dialog.querySelector('.join-room-button').addEventListener('click', () => {
    void createOrJoin('room:join', { code: codeInput.value.trim().toUpperCase() })
  })
  codeInput.addEventListener('input', () => {
    codeInput.value = codeInput.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 6)
  })
  readyButton.addEventListener('click', async () => {
    const self = currentRoom?.players.find((player) => player.id === currentPlayerId)
    if (!self) return
    const result = await emitAck('room:ready', { ready: !self.ready })
    if (!result?.ok) setStatus(result.error, true)
  })
  startButton.addEventListener('click', async () => {
    const result = await emitAck('room:start')
    if (!result?.ok) setStatus(result.error, true)
  })
  dialog.querySelector('.leave-room-button').addEventListener('click', () => {
    void leaveRoom()
  })
  dialog.querySelector('.copy-code-button').addEventListener('click', async () => {
    const code = currentRoom?.code
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setStatus('Invite code copied. Send it to your friend.')
    } catch {
      codeInput.value = code
      codeInput.focus()
      codeInput.select()
      setStatus('Copy the selected room code and send it to your friend.')
    }
  })
  dialog.querySelector('.lobby-close').addEventListener('click', () => {
    if (currentRoom && !inRace) void leaveRoom()
    else if (!inRace) socket?.disconnect()
    dialog.close()
  })
  dialog.addEventListener('cancel', (event) => {
    if (currentRoom && !inRace) {
      event.preventDefault()
      void leaveRoom()
      dialog.close()
    }
  })

  return {
    async open() {
      if (!dialog.open) dialog.showModal()
      if (currentRoom && !inRace) {
        renderRoom(currentRoom)
        return
      }
      const saved = readSession()
      if (saved) {
        currentPlayerId = saved.playerId
        setStatus('Reconnecting to your room…')
      }
      await ensureSocket()
    },
    joinTournamentMatch,
    async onGameExit() {
      inRace = false
      await leaveRoom()
      socket?.disconnect()
    },
  }
}
