import './style.css'
import { CARS, WHEEL_STYLES, getWheelStyle, mergeCarCatalog } from '../../shared/carCatalog.mjs'
import { TRACKS, WEATHER } from '../../shared/trackCatalog.mjs'

document.querySelector('#app').innerHTML = `
  <header class="site-header">
    <a class="brand" href="#home" aria-label="Teku Racing Championship home">
      <span class="brand-mark" aria-hidden="true">T<span>R</span></span>
      <span class="brand-name">TEKU <b>RACING</b><small>CHAMPIONSHIP</small></span>
    </a>

    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">
      <span class="sr-only">Toggle navigation</span>
      <span></span><span></span>
    </button>

    <nav class="primary-nav" id="primary-nav" aria-label="Main navigation">
      <a class="nav-link active" href="#home">Home</a>
      <a class="nav-link" href="#modes">Race modes</a>
      <a class="nav-link" href="#garage">Garage</a>
      <a class="nav-link" href="#leaderboard">Leaderboard</a>
      <a class="nav-link" href="#tournaments">Tournaments</a>
      <a class="nav-link" href="#admin" id="admin-nav-link" hidden>Admin</a>
      <a class="nav-link" href="#roadmap">Roadmap</a>
    </nav>

    <button class="header-action account-button" type="button">Driver profile <span aria-hidden="true">↗</span></button>
  </header>

  <main>
    <section class="hero section-wrap" id="home" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="eyebrow"><span class="live-dot"></span> THE GRID IS FORMING</p>
        <h1 id="hero-title">Own the<br /><span>apex.</span></h1>
        <p class="hero-description">
          Every corner is a choice. Every straight is a chance.
          Get ready to race your way to the top.
        </p>
        <div class="hero-actions">
          <button class="button button-primary" type="button" data-start-race>
            Start a race <span aria-hidden="true">▶</span>
          </button>
          <a class="button button-quiet" href="#roadmap">
            <span class="play-icon" aria-hidden="true">▶</span> See what we're building
          </a>
        </div>
        <div class="hero-proof" aria-label="Championship features">
          <div class="proof-item"><strong>12</strong><span>AI rivals to beat</span></div>
          <span class="proof-divider" aria-hidden="true"></span>
          <div class="proof-item"><strong>08</strong><span>drivers in online rooms</span></div>
          <span class="proof-divider" aria-hidden="true"></span>
          <div class="proof-item"><strong>01</strong><span>champion to beat</span></div>
        </div>
      </div>

      <div class="hero-art" role="img" aria-label="Illustration of a racing car on a neon-lit circuit">
        <div class="art-glow"></div>
        <div class="art-label art-label-top"><span>01 / 04</span><span>THE CIRCUIT</span></div>
        <div class="track track-back"></div>
        <div class="track track-front"></div>
        <div class="track-line"></div>
        <div class="speed-line speed-line-one"></div>
        <div class="speed-line speed-line-two"></div>
        <div class="speed-line speed-line-three"></div>
        <svg class="race-car" viewBox="0 0 640 330" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="carBody" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stop-color="#f8faf8" />
              <stop offset=".48" stop-color="#aeb6b0" />
              <stop offset="1" stop-color="#56615a" />
            </linearGradient>
            <linearGradient id="carGlass" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stop-color="#243b36" />
              <stop offset="1" stop-color="#0b1210" />
            </linearGradient>
            <filter id="carShadow" x="-30%" y="-30%" width="160%" height="180%">
              <feGaussianBlur stdDeviation="13" />
            </filter>
          </defs>
          <ellipse cx="327" cy="271" rx="206" ry="27" fill="#050706" opacity=".8" filter="url(#carShadow)" />
          <g transform="translate(52 27)">
            <path d="M92 166 143 112q16-15 38-20l104-17q35-6 63 13l72 49 68 23q18 6 22 24l6 36-32 19-33-4H118l-35-16 1-39q1-10 8-14Z" fill="#121716" stroke="#718079" stroke-width="3" />
            <path d="m155 114 37-36 93-15-9 68-124 11Z" fill="url(#carGlass)" stroke="#8a9990" stroke-width="3" />
            <path d="m288 62 52-9q27-4 49 11l50 39-126 22-34-11Z" fill="url(#carGlass)" stroke="#8a9990" stroke-width="3" />
            <path d="m105 164 84-17 153 1 101-26 72 26q18 6 22 24l-69 15-83 13-174-2-111 11-27-15 13-22Z" fill="url(#carBody)" stroke="#f3f5f2" stroke-width="2" />
            <path d="m105 164 84-17 153 1 101-26 72 26-75 7-99 22-158 1-89 16-15-8Z" fill="#f3f5f1" />
            <path d="m262 149 14 67" stroke="#97ff43" stroke-width="11" />
            <path d="m170 166 96-5m30 7 59 1m53-14 40-12" stroke="#68736c" stroke-width="3" />
            <path d="m113 188 57-9 13 13-60 12-15-7Z" fill="#ff4848" />
            <path d="m452 150 56-3 17 10-54 8Z" fill="#f6fff7" />
            <path d="m155 235 348-1-23 27H168Z" fill="#101513" />
            <path d="m210 239 34 0-5 17h-38Zm220-1 35-1-3 18h-37Z" fill="#080b09" stroke="#515b55" stroke-width="5" />
            <path d="m85 211 38 6 17 15-53-5Zm441-23 40-8 7 17-44 10Z" fill="#141a17" />
            <path d="m120 220 22 2m374-29 26-5" stroke="#97ff43" stroke-width="4" />
            <path d="m322 144 36-6" stroke="#28312b" stroke-width="4" />
          </g>
        </svg>
        <div class="art-label art-label-bottom"><span class="status-chip">PLAYABLE CIRCUIT</span><span>SOLO RACE — 3 LAPS</span></div>
        <div class="floating-stat"><span class="stat-icon" aria-hidden="true">↗</span><span><b>Built for the bold</b><small>Your next grid starts here</small></span></div>
      </div>

      <a class="scroll-cue" href="#modes"><span></span> SCROLL TO EXPLORE</a>
    </section>

    <section class="mode-section section-wrap" id="modes" aria-labelledby="modes-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow">CHOOSE YOUR LINE</p>
          <h2 id="modes-title">Two ways to race.<br /><span>One way to win.</span></h2>
        </div>
        <p class="section-intro">Solo races and guest multiplayer rooms are playable. Online profiles and saved competition results still need Supabase setup.</p>
      </div>

      <div class="race-settings" aria-label="Race environment and weather">
        <label for="track-select">TRACK
          <select id="track-select"></select>
        </label>
        <label for="weather-select">WEATHER
          <select id="weather-select"></select>
        </label>
      </div>

      <div class="mode-grid">
        <article class="mode-card mode-solo">
          <div class="mode-card-top"><span class="mode-index">01</span><span class="status-chip">PLAY NOW</span></div>
          <div class="mode-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M7 31h34l-3-11a4 4 0 0 0-4-3H14a4 4 0 0 0-4 3L7 31Zm2 0v7h6v-4h18v4h6v-7M15 17l3-7h12l3 7M14 25h5m10 0h5" /></svg></div>
          <h3>Solo championship</h3>
          <p>Choose an environment and weather, then race three laps against 12 drivers.</p>
          <label class="difficulty-picker">RACE DIFFICULTY
            <select id="difficulty-select" aria-label="Choose race difficulty">
              <option value="beginner">Beginner</option>
              <option value="easy">Easy</option>
              <option value="normal" selected>Normal</option>
              <option value="hard">Hard</option>
              <option value="expert">Expert</option>
              <option value="champion">Champion</option>
              <option value="legend">Legend</option>
            </select>
          </label>
          <div class="mode-meta"><span>12 AI opponents</span><span>3 laps</span></div>
          <button class="mode-card-action" type="button" data-start-race>Start solo race <span aria-hidden="true">→</span></button>
        </article>

        <article class="mode-card mode-online">
          <div class="mode-card-top"><span class="mode-index">02</span><span class="status-chip">PLAY NOW · 2–8</span></div>
          <div class="mode-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="18" cy="16" r="6" /><circle cx="34" cy="19" r="5" /><path d="M6 39v-4a12 12 0 0 1 24 0v4Zm24-12a9 9 0 0 1 12 8v4h-8" /></svg></div>
          <h3>Race together</h3>
          <p>Create a private room, invite friends with a code, or find a public race. Every room needs at least two ready drivers.</p>
          <div class="mode-meta"><span>Up to 8 drivers</span><span>Start the race server</span></div>
          <button class="mode-card-action" type="button" data-coming-soon>Open online lobby <span aria-hidden="true">→</span></button>
        </article>
      </div>
    </section>

    <section class="garage-section section-wrap" id="garage" aria-labelledby="garage-title">
      <div class="garage-heading">
        <p class="eyebrow">BUILT TO BE YOURS</p>
        <h2 id="garage-title">Your garage.<br /><span>Your edge.</span></h2>
        <p>Choose from ten balanced racers, dial in the setup, and take your build to the grid.</p>
      </div>
      <div class="garage-layout">
        <fieldset class="garage-picker">
          <legend>SELECT YOUR CAR</legend>
          <div class="garage-car-grid" id="garage-car-grid"></div>
        </fieldset>
        <div class="garage-build">
          <div class="garage-selected-car">
            <div class="garage-car-icon" id="garage-car-icon" aria-hidden="true"><span></span></div>
            <div><p class="eyebrow" id="garage-car-class"></p><h3 id="garage-car-name"></h3></div>
          </div>
          <div class="garage-stats" id="garage-stats" aria-label="Vehicle performance ratings"></div>
          <div class="garage-tuning">
            <fieldset>
              <legend>PAINT</legend>
              <div class="garage-paint-options" aria-label="Choose car paint">
                <button class="color-swatch" type="button" data-color="#a7ff43" aria-label="Electric green paint" aria-pressed="true"></button>
                <button class="color-swatch" type="button" data-color="#e8443d" aria-label="Racing red paint" aria-pressed="false"></button>
                <button class="color-swatch" type="button" data-color="#2487d8" aria-label="Racing blue paint" aria-pressed="false"></button>
                <button class="color-swatch" type="button" data-color="#eeeeea" aria-label="Racing white paint" aria-pressed="false"></button>
              </div>
            </fieldset>
            <label for="wheel-style">WHEEL FINISH
              <select id="wheel-style"></select>
            </label>
            <label for="engine-level">ENGINE UPGRADE <output id="engine-level-value">0</output>
              <input id="engine-level" type="range" min="0" max="3" step="1" value="0" />
              <small>Level 3 adds acceleration and a little top speed.</small>
            </label>
            <label for="handling-setting">HANDLING SETUP <output id="handling-setting-value">50%</output>
              <input id="handling-setting" type="range" min="0" max="100" step="5" value="50" />
              <small>Trade a little straight-line stability for sharper turns.</small>
            </label>
            <button class="button button-primary garage-save-button" type="button" id="save-garage">Save garage setup <span aria-hidden="true">→</span></button>
            <p id="garage-status" role="status">Your setup is saved on this device.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="leaderboard-section section-wrap" id="leaderboard" aria-labelledby="leaderboard-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow">CHASE THE CHECKERED FLAG</p>
          <h2 id="leaderboard-title">Global <span>standings.</span></h2>
        </div>
        <p class="section-intro">Verified online race points from signed-in drivers. Connect a Supabase project to load live standings.</p>
      </div>
      <div id="leaderboard-content" class="leaderboard-content" role="status" aria-live="polite">
        <p class="data-message">Leaderboard is waiting for Supabase configuration.</p>
      </div>
    </section>

    <section class="tournament-section section-wrap" id="tournaments" aria-labelledby="tournaments-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow">RACE FOR THE TITLE</p>
          <h2 id="tournaments-title">Championship <span>events.</span></h2>
        </div>
        <button class="button button-quiet" id="refresh-tournaments" type="button">Refresh events <span aria-hidden="true">↻</span></button>
      </div>
      <div id="tournament-list" class="tournament-list" role="status" aria-live="polite">
        <p class="data-message">Configure Supabase to browse and enter tournaments.</p>
      </div>
    </section>

    <section class="admin-section section-wrap" id="admin" aria-labelledby="admin-title" hidden>
      <div class="section-heading">
        <div>
          <p class="eyebrow">SERVER-AUTHORIZED TOOLS</p>
          <h2 id="admin-title">Race <span>control.</span></h2>
        </div>
      </div>
      <p class="admin-status" id="admin-status" role="status">Admin access is verified by the race server.</p>
      <div class="admin-stats" id="admin-stats"></div>
      <form class="admin-tournament-form" id="admin-tournament-form">
        <h3>CREATE TOURNAMENT</h3>
        <label>TITLE<input name="name" maxlength="80" required /></label>
        <label>TRACK<select name="track_id" required></select></label>
        <label>MAX DRIVERS<input name="max_players" type="number" min="2" max="128" value="8" required /></label>
        <label>WEATHER<select name="weather" required>
          <option value="clear">Clear</option><option value="rain">Rain</option>
          <option value="sunset">Sunset</option><option value="night">Night</option>
        </select></label>
        <label>START TIME<input name="starts_at" type="datetime-local" /></label>
        <button class="button button-primary" type="submit">Create event <span aria-hidden="true">→</span></button>
      </form>
      <div class="admin-columns">
        <section><h3>TOURNAMENTS</h3><div id="admin-tournaments"></div></section>
        <section><h3>PLAYER DIRECTORY</h3><div id="admin-players"></div></section>
        <section><h3>PLAYER REPORTS</h3><div id="admin-reports"></div></section>
        <section><h3>CAR & TRACK CATALOG</h3><div id="admin-catalog"></div></section>
      </div>
    </section>

    <section class="roadmap-section section-wrap" id="roadmap" aria-labelledby="roadmap-title">
      <div class="roadmap-heading">
        <p class="eyebrow">BUILT ONE LAP AT A TIME</p>
        <h2 id="roadmap-title">The road to <span>race day.</span></h2>
        <p>Each milestone will be implemented and tested before the next one begins.</p>
      </div>
      <ol class="roadmap-list">
        <li class="roadmap-item is-complete"><span class="roadmap-dot"></span><span class="roadmap-number">01</span><div><h3>Project setup & homepage</h3><p>Responsive championship landing page and Vite frontend foundation.</p></div><span class="roadmap-state">COMPLETE</span></li>
        <li class="roadmap-item is-complete"><span class="roadmap-dot"></span><span class="roadmap-number">02</span><div><h3>3D world & track</h3><p>Three.js circuit and driveable single-player race.</p></div><span class="roadmap-state">PLAYABLE</span></li>
        <li class="roadmap-item is-complete"><span class="roadmap-dot"></span><span class="roadmap-number">03—06</span><div><h3>Driving, AI & race rules</h3><p>Playable controls, 12 AI rivals, laps, collisions, pickups and results.</p></div><span class="roadmap-state">PLAYABLE</span></li>
        <li class="roadmap-item is-complete"><span class="roadmap-dot"></span><span class="roadmap-number">07</span><div><h3>Online rooms & race sync</h3><p>Private and public Socket.IO rooms, ready checks, reconnects and server-driven movement.</p></div><span class="roadmap-state">PLAYABLE</span></li>
        <li class="roadmap-item"><span class="roadmap-dot"></span><span class="roadmap-number">08—10</span><div><h3>Accounts, competition & launch</h3>        <p>Profiles, saved history, ten-car garage, four tracks, changing weather, verified tournament races, protected admin tools and installable app are in place. Solo races are live on GitHub Pages; multiplayer-server hosting and physical-device testing remain.</p></div><span class="roadmap-state">IN PROGRESS</span></li>
      </ol>
    </section>
  </main>

  <footer class="site-footer">
    <a class="brand footer-brand" href="#home" aria-label="Teku Racing Championship home">
      <span class="brand-mark" aria-hidden="true">T<span>R</span></span>
      <span class="brand-name">TEKU <b>RACING</b><small>CHAMPIONSHIP</small></span>
    </a>
    <p>MADE FOR THE MOMENT BEFORE THE LIGHTS GO OUT.</p>
    <button class="install-app-button" id="install-app" type="button" hidden>Install game</button>
    <span class="footer-note">© 2026 TEKU RACING CHAMPIONSHIP</span>
  </footer>
  <div id="game-root"></div>
  <dialog class="local-dialog" id="account-dialog">
    <form id="driver-form">
      <p class="eyebrow">DRIVER ACCOUNT</p>
      <h2>NAME ON THE GRID</h2>
      <p id="auth-status" role="status">Your name is stored in this browser. Add Supabase settings to enable secure online accounts.</p>
      <section id="driver-records" class="driver-records" aria-label="Player profile and recent races" hidden>
        <div id="driver-stats" class="driver-stats"></div>
        <h3>ACHIEVEMENTS</h3>
        <ul id="driver-achievements" class="driver-achievements"></ul>
        <h3>RECENT VERIFIED RACES</h3>
        <ol id="driver-history" class="driver-history"></ol>
      </section>
      <label for="driver-name">DISPLAY NAME</label>
      <input id="driver-name" name="driverName" maxlength="18" autocomplete="nickname" />
      <label for="driver-email">EMAIL</label>
      <input id="driver-email" name="email" type="email" maxlength="254" autocomplete="email" />
      <label for="driver-password">PASSWORD</label>
      <input id="driver-password" name="password" type="password" minlength="8" autocomplete="current-password" />
      <div class="local-dialog-actions">
        <button class="button button-primary" id="sign-in-button" type="button">Sign in <span>→</span></button>
        <button class="button button-quiet" id="sign-up-button" type="button">Create account</button>
        <button class="button button-quiet" id="save-local-profile" type="button">Use local profile</button>
        <button class="button button-quiet" id="sign-out-button" type="button" hidden>Sign out</button>
        <button class="button button-quiet" type="button" data-close-dialog>Cancel</button>
      </div>
    </form>
  </dialog>
  <div class="toast-message" role="status" hidden></div>
`

const menuToggle = document.querySelector('.menu-toggle')
const navigation = document.querySelector('.primary-nav')

menuToggle.addEventListener('click', () => {
  const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true'
  menuToggle.setAttribute('aria-expanded', String(!isExpanded))
  navigation.classList.toggle('is-open', !isExpanded)
})

navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) {
    menuToggle.setAttribute('aria-expanded', 'false')
    navigation.classList.remove('is-open')
  }
})

const accountDialog = document.querySelector('#account-dialog')
const driverNameInput = document.querySelector('#driver-name')
const driverEmailInput = document.querySelector('#driver-email')
const driverPasswordInput = document.querySelector('#driver-password')
const authStatus = document.querySelector('#auth-status')
const driverRecords = document.querySelector('#driver-records')
const driverStats = document.querySelector('#driver-stats')
const driverAchievements = document.querySelector('#driver-achievements')
const driverHistory = document.querySelector('#driver-history')
const leaderboardContent = document.querySelector('#leaderboard-content')
const toast = document.querySelector('.toast-message')
const selectedPaint = { value: localStorage.getItem('teku-car-paint') || '#a7ff43' }
let carCatalog = CARS
const selectedCar = { value: carCatalog.find((car) => car.id === localStorage.getItem('teku-car-id')) || carCatalog[0] }
const selectedWheel = { value: getWheelStyle(localStorage.getItem('teku-wheel-style')) }
const engineLevel = { value: Math.max(0, Math.min(3, Number(localStorage.getItem('teku-engine-level')) || 0)) }
const storedHandlingRaw = localStorage.getItem('teku-handling-setting')
const storedHandlingSetting = storedHandlingRaw === null ? 50 : Number(storedHandlingRaw)
const handlingSetting = { value: Math.max(0, Math.min(100, Number.isFinite(storedHandlingSetting) ? storedHandlingSetting : 50)) }
const difficultySelect = document.querySelector('#difficulty-select')
const trackSelect = document.querySelector('#track-select')
const weatherSelect = document.querySelector('#weather-select')
const storedTrackId = localStorage.getItem('teku-track-id')
const selectedTrack = { value: TRACKS.some((track) => track.id === storedTrackId) ? storedTrackId : TRACKS[0].id }
const storedWeatherId = localStorage.getItem('teku-weather-id')
const selectedWeather = { value: WEATHER.some((weather) => weather.id === storedWeatherId) ? storedWeatherId : WEATHER[0].id }
const garageCarGrid = document.querySelector('#garage-car-grid')
const garageStats = document.querySelector('#garage-stats')
const garageWheelSelect = document.querySelector('#wheel-style')
const garageEngineInput = document.querySelector('#engine-level')
const garageHandlingInput = document.querySelector('#handling-setting')
const garageStatus = document.querySelector('#garage-status')
const garageSaveButton = document.querySelector('#save-garage')
const tournamentList = document.querySelector('#tournament-list')
const adminNavLink = document.querySelector('#admin-nav-link')
const adminSection = document.querySelector('#admin')
const adminStatus = document.querySelector('#admin-status')
const adminStats = document.querySelector('#admin-stats')
let adminRole = null
let currentGame
let startingRace = false
let toastTimer
let multiplayerLobby
let supabaseClient
let authStateSubscription

function getDriverName() {
  return localStorage.getItem('teku-driver-name') || 'Driver'
}

function initializeRaceSettings() {
  for (const track of TRACKS) {
    const option = document.createElement('option')
    option.value = track.id
    option.textContent = `${track.name} · ${track.environment.toUpperCase()}`
    trackSelect.append(option)
  }
  for (const weather of WEATHER) {
    const option = document.createElement('option')
    option.value = weather.id
    option.textContent = weather.name
    weatherSelect.append(option)
  }
  trackSelect.value = selectedTrack.value
  weatherSelect.value = selectedWeather.value
  trackSelect.addEventListener('change', () => {
    selectedTrack.value = trackSelect.value
    localStorage.setItem('teku-track-id', selectedTrack.value)
  })
  weatherSelect.addEventListener('change', () => {
    selectedWeather.value = weatherSelect.value
    localStorage.setItem('teku-weather-id', selectedWeather.value)
  })
}

function updateGarageView() {
  const car = selectedCar.value
  garageCarGrid.replaceChildren()
  for (const option of carCatalog) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `garage-car-choice shape-${option.shape} size-${option.size || 'medium'}`
    button.setAttribute('aria-pressed', String(option.id === car.id))
    button.setAttribute('aria-label', `${option.name}, ${option.className}`)
    const icon = document.createElement('span')
    icon.className = `garage-car-icon shape-${option.shape} size-${option.size || 'medium'}`
    icon.style.setProperty('--car-paint', selectedPaint.value)
    icon.style.setProperty('--wheel-finish', selectedWheel.value.color)
    icon.setAttribute('aria-hidden', 'true')
    icon.append(document.createElement('span'))
    const name = document.createElement('strong')
    name.textContent = option.name
    const category = document.createElement('small')
    category.textContent = option.className
    button.append(icon, name, category)
    button.addEventListener('click', () => {
      selectedCar.value = option
      storeGarageLocally()
      updateGarageView()
      garageStatus.textContent = `${option.name} selected. Save to sync this garage to your signed-in profile.`
    })
    garageCarGrid.append(button)
  }

  document.querySelector('#garage-car-name').textContent = car.name
  document.querySelector('#garage-car-class').textContent = car.className
  document.querySelector('#garage-car-icon').className = `garage-car-icon shape-${car.shape} size-${car.size || 'medium'}`
  document.querySelector('#garage-car-icon').style.setProperty('--car-paint', selectedPaint.value)
  garageStats.replaceChildren()
  const stats = [
    ['TOP SPEED', car.speed],
    ['ACCELERATION', car.acceleration],
    ['HANDLING', car.handling],
    ['BRAKING', car.braking],
  ]
  for (const [label, value] of stats) {
    const row = document.createElement('div')
    row.className = 'garage-stat'
    const caption = document.createElement('span')
    caption.textContent = label
    const score = document.createElement('strong')
    score.textContent = String(value)
    const bar = document.createElement('span')
    bar.className = 'garage-stat-bar'
    const fill = document.createElement('span')
    fill.style.width = `${value}%`
    bar.append(fill)
    row.append(caption, score, bar)
    garageStats.append(row)
  }

  for (const button of document.querySelectorAll('.color-swatch')) {
    button.setAttribute('aria-pressed', String(button.dataset.color === selectedPaint.value))
  }
  document.querySelector('#garage-car-icon').style.setProperty('--wheel-finish', selectedWheel.value.color)
  garageWheelSelect.value = selectedWheel.value.id
  garageEngineInput.value = String(engineLevel.value)
  garageHandlingInput.value = String(handlingSetting.value)
  document.querySelector('#engine-level-value').value = String(engineLevel.value)
  document.querySelector('#handling-setting-value').value = `${handlingSetting.value}%`
}

async function loadCarCatalog() {
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import('./auth/supabaseClient.js')
    if (!isSupabaseConfigured()) return
    const client = await getSupabaseClient()
    const { data, error } = await client.from('car_catalog').select('id,display_name,specs')
    if (error) throw error
    carCatalog = mergeCarCatalog(data)
    selectedCar.value = carCatalog.find((car) => car.id === selectedCar.value.id) || carCatalog[0]
    updateGarageView()
  } catch (error) {
    console.error('Unable to load the car catalog:', error)
    garageStatus.textContent = 'Using the built-in garage catalog. Could not load the latest catalog from Supabase.'
  }
}

function getGarageSetup() {
  return {
    carId: selectedCar.value.id,
    wheelStyle: selectedWheel.value.id,
    engineLevel: engineLevel.value,
    handlingSetting: handlingSetting.value,
  }
}

function storeGarageLocally() {
  localStorage.setItem('teku-car-id', selectedCar.value.id)
  localStorage.setItem('teku-wheel-style', selectedWheel.value.id)
  localStorage.setItem('teku-engine-level', String(engineLevel.value))
  localStorage.setItem('teku-handling-setting', String(handlingSetting.value))
  localStorage.setItem('teku-car-paint', selectedPaint.value)
}

async function saveGarageSetup() {
  garageSaveButton.disabled = true
  storeGarageLocally()
  garageStatus.textContent = 'Saving garage setup…'
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import('./auth/supabaseClient.js')
    if (!isSupabaseConfigured()) {
      garageStatus.textContent = 'Garage saved on this device. Configure Supabase and sign in to sync it online.'
      return
    }
    supabaseClient = await getSupabaseClient()
    const { data, error: sessionError } = await supabaseClient.auth.getSession()
    if (sessionError) throw sessionError
    if (!data.session) {
      garageStatus.textContent = 'Garage saved on this device. Sign in to sync it to your profile.'
      return
    }
    const { data: savedProfile, error } = await supabaseClient.from('profiles').update({
      selected_car: selectedCar.value.id,
      paint_color: selectedPaint.value,
      wheel_style: selectedWheel.value.id,
      engine_level: engineLevel.value,
      handling_setting: handlingSetting.value,
    }).eq('id', data.session.user.id).select('id').maybeSingle()
    if (error) throw error
    if (!savedProfile) throw new Error('No matching driver profile was updated.')
    garageStatus.textContent = 'Garage setup saved to your online profile.'
  } catch (error) {
    console.error('Unable to save garage setup:', error)
    garageStatus.textContent = 'Saved locally, but could not sync. Check Supabase settings and row-level security.'
  } finally {
    garageSaveButton.disabled = false
  }
}

function showToast(message) {
  toast.textContent = message
  toast.hidden = false
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.hidden = true
  }, 3500)
}

function getRaceSettings() {
  return { trackId: selectedTrack.value, weather: selectedWeather.value }
}

async function ensureMultiplayerLobby() {
  if (multiplayerLobby) return multiplayerLobby
  const { createMultiplayerLobby } = await import('./multiplayer/MultiplayerLobby.js')
  multiplayerLobby = createMultiplayerLobby({
    playerName: getDriverName,
    getColor: () => selectedPaint.value,
    getCarSetup,
    getRaceSettings,
    getAccessToken: async () => {
      const { getAccessToken } = await import('./auth/supabaseClient.js')
      return getAccessToken()
    },
    onRaceStart: (networkSession) => {
      void launchRace(networkSession)
    },
  })
  return multiplayerLobby
}

async function joinTournamentMatch(tournamentId, matchId) {
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import('./auth/supabaseClient.js')
    if (!isSupabaseConfigured()) {
      showToast('Configure Supabase and sign in to race in tournaments.')
      return
    }
    const client = await getSupabaseClient()
    const { data, error } = await client.auth.getSession()
    if (error) throw error
    if (!data.session) {
      showToast('Sign in with the account that entered this tournament to race your match.')
      await openDriverProfile()
      return
    }
    const lobby = await ensureMultiplayerLobby()
    await lobby.joinTournamentMatch({ tournamentId, matchId })
  } catch (error) {
    console.error('Unable to join tournament race:', error)
    showToast('Could not open the tournament race. Check your account and race server.')
  }
}

async function launchRace(networkSession = null) {
  if (currentGame || startingRace) return
  startingRace = true
  try {
    const { createRaceGame } = await import('./game/RaceGame.js')
    currentGame = createRaceGame({
      root: document.querySelector('#game-root'),
      playerName: getDriverName(),
      carColor: selectedPaint.value,
      carId: selectedCar.value.id,
      carCatalog,
      wheelStyle: selectedWheel.value.id,
      engineLevel: engineLevel.value,
      handlingSetting: handlingSetting.value,
      difficulty: difficultySelect.value,
      trackId: selectedTrack.value,
      weatherId: selectedWeather.value,
      networkSession,
      onExit: (startAgain) => {
        currentGame = undefined
        if (networkSession) void multiplayerLobby?.onGameExit()
        else if (startAgain) void launchRace()
      },
    })
  } catch (error) {
    console.error('Unable to start the 3D race:', error)
    showToast('The 3D race could not start. Try a browser with WebGL enabled.')
  } finally {
    startingRace = false
  }
}

function addTableCell(row, value, heading = false) {
  const cell = document.createElement(heading ? 'th' : 'td')
  if (heading) cell.scope = 'col'
  cell.textContent = String(value)
  row.append(cell)
}

function createDataTable(headers, rows, className) {
  const table = document.createElement('table')
  table.className = className
  const head = document.createElement('thead')
  const headerRow = document.createElement('tr')
  for (const header of headers) addTableCell(headerRow, header, true)
  head.append(headerRow)
  const body = document.createElement('tbody')
  for (const values of rows) {
    const row = document.createElement('tr')
    for (const value of values) addTableCell(row, value)
    body.append(row)
  }
  table.append(head, body)
  return table
}

async function loadLeaderboard() {
  const { isSupabaseConfigured, getSupabaseClient } = await import('./auth/supabaseClient.js')
  if (!isSupabaseConfigured()) {
    const message = document.createElement('p')
    message.className = 'data-message'
    message.textContent = 'Copy client/.env.example to client/.env and add your Supabase project URL and public anon key to load live standings.'
    leaderboardContent.replaceChildren(message)
    return
  }

  const message = document.createElement('p')
  message.className = 'data-message'
  message.textContent = 'Loading verified driver standings…'
  leaderboardContent.replaceChildren(message)
  try {
    const client = await getSupabaseClient()
    const { data, error } = await client
      .from('global_leaderboard')
      .select('player_id, display_name, wins, losses, points, rank, leaderboard_position')
      .order('leaderboard_position', { ascending: true })
      .limit(10)
    if (error) throw error

    if (!data.length) {
      message.textContent = 'No verified online race results yet. Sign in and finish a multiplayer race to claim the first spot.'
      return
    }
    const rows = data.map((driver) => [
      `#${driver.leaderboard_position}`,
      driver.display_name,
      driver.rank,
      driver.wins,
      driver.losses,
      driver.points.toLocaleString(),
    ])
    leaderboardContent.replaceChildren(createDataTable(
      ['POS', 'DRIVER', 'RANK', 'WINS', 'LOSSES', 'POINTS'],
      rows,
      'data-table leaderboard-table',
    ))
  } catch (error) {
    console.error('Unable to load the leaderboard:', error)
    message.textContent = 'Could not load standings. Check the Supabase schema and connection, then retry.'
  }
}

async function loadDriverRecords(user) {
  driverHistory.replaceChildren()
  driverStats.replaceChildren()
  driverAchievements.replaceChildren()
  driverRecords.hidden = !user
  if (!user || !supabaseClient) return

  const loading = document.createElement('p')
  loading.className = 'data-message'
  loading.textContent = 'Loading profile and recent races…'
  driverHistory.append(loading)
  try {
    const [profileResult, historyResult, achievementResult] = await Promise.all([
      supabaseClient
        .from('profiles')
        .select('display_name, wins, losses, points, rank, selected_car, paint_color, wheel_style, engine_level, handling_setting')
        .eq('id', user.id)
        .single(),
      supabaseClient
        .from('race_results')
        .select('finish_position, race_time_ms, laps_completed, score, created_at')
        .eq('player_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5),
      supabaseClient
        .from('player_achievements')
        .select('achievement_id, awarded_at, achievements(display_name, description)')
        .eq('player_id', user.id)
        .order('awarded_at', { ascending: false }),
    ])
    if (profileResult.error) throw profileResult.error
    if (historyResult.error) throw historyResult.error
    if (achievementResult.error) throw achievementResult.error

    const profile = profileResult.data
    driverNameInput.value = profile.display_name
    localStorage.setItem('teku-driver-name', profile.display_name)
    selectedCar.value = carCatalog.find((car) => car.id === profile.selected_car) || carCatalog[0]
    selectedPaint.value = profile.paint_color || '#a7ff43'
    selectedWheel.value = getWheelStyle(profile.wheel_style)
    engineLevel.value = Math.max(0, Math.min(3, profile.engine_level || 0))
    handlingSetting.value = Math.max(0, Math.min(100, profile.handling_setting ?? 50))
    storeGarageLocally()
    updateGarageView()
    const stats = [
      ['RANK', profile.rank],
      ['POINTS', profile.points.toLocaleString()],
      ['WINS', profile.wins],
      ['LOSSES', profile.losses],
    ]
    driverStats.replaceChildren(...stats.map(([label, value]) => {
      const item = document.createElement('div')
      item.className = 'driver-stat'
      const caption = document.createElement('span')
      caption.textContent = label
      const amount = document.createElement('strong')
      amount.textContent = String(value)
      item.append(caption, amount)
      return item
    }))
    if (achievementResult.data.length) {
      for (const achievement of achievementResult.data) {
        const item = document.createElement('li')
        const details = achievement.achievements
        item.textContent = details?.display_name || achievement.achievement_id
        if (details?.description) item.title = details.description
        driverAchievements.append(item)
      }
    } else {
      const emptyAchievement = document.createElement('li')
      emptyAchievement.textContent = 'No achievements earned yet.'
      driverAchievements.append(emptyAchievement)
    }

    if (!historyResult.data.length) {
      loading.textContent = 'Your verified online race history will appear here.'
      return
    }
    const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
    for (const result of historyResult.data) {
      const item = document.createElement('li')
      const remainder = result.finish_position % 100
      const suffix = remainder >= 11 && remainder <= 13
        ? 'TH'
        : ({ 1: 'ST', 2: 'ND', 3: 'RD' }[result.finish_position % 10] || 'TH')
      const position = `${result.finish_position}${suffix}`
      const date = formatter.format(new Date(result.created_at))
      const time = result.race_time_ms === null ? 'DNF' : `${(result.race_time_ms / 1000).toFixed(1)}s`
      item.textContent = `${date} · ${position} · ${result.laps_completed}/3 laps · ${time} · ${result.score} pts`
      driverHistory.append(item)
    }
  } catch (error) {
    console.error('Unable to load the player profile:', error)
    loading.textContent = 'Could not load profile records. Check your connection and Supabase row-level security policies.'
  }
}

function showTournamentMessage(message, isError = false) {
  let feedback = tournamentList.querySelector('.tournament-feedback')
  if (!feedback) {
    feedback = document.createElement('p')
    feedback.className = 'tournament-feedback'
    tournamentList.prepend(feedback)
  }
  feedback.textContent = message
  feedback.classList.toggle('has-error', isError)
}

function renderTournamentBracket(container, bracket, { admin = false, currentUserId, onJoinMatch } = {}) {
  container.replaceChildren()
  const playerNames = new Map(bracket.players.map((player) => [player.id, player.display_name]))

  if (admin) {
    const entrants = document.createElement('p')
    entrants.className = 'tournament-bracket-summary'
    entrants.textContent = `${bracket.entries.length} registered driver${bracket.entries.length === 1 ? '' : 's'}`
    container.append(entrants)
    if (bracket.entries.length) {
      const entrantList = document.createElement('ul')
      entrantList.className = 'tournament-entrant-list'
      for (const entry of bracket.entries) {
        const entrant = document.createElement('li')
        entrant.textContent = playerNames.get(entry.player_id) || 'Driver'
        entrantList.append(entrant)
      }
      container.append(entrantList)
    }
  }

  if (admin && bracket.tournament.status === 'open') {
    const start = document.createElement('button')
    start.type = 'button'
    start.className = 'button button-primary tournament-start-button'
    start.textContent = 'Start single-elimination bracket'
    start.disabled = adminRole !== 'admin' || bracket.entries.length < 2
    start.addEventListener('click', async () => {
      try {
        await adminRequest(`/tournaments/${encodeURIComponent(bracket.tournament.id)}/start`, { method: 'POST' })
        adminStatus.textContent = 'Bracket seeded; tournament is now in progress.'
        await loadAdminDashboard()
        await loadTournaments()
      } catch (error) {
        adminStatus.textContent = error.message
      }
    })
    container.append(start)
  }

  if (!bracket.matches.length) {
    const message = document.createElement('p')
    message.className = 'tournament-bracket-summary'
    message.textContent = bracket.tournament.status === 'open'
      ? 'The bracket is created when an admin starts the event.'
      : 'No bracket rounds have been recorded for this event.'
    container.append(message)
    return
  }

  for (const round of bracket.rounds) {
    const roundMatches = bracket.matches.filter((match) => match.round_number === round.round_number)
    const section = document.createElement('section')
    section.className = 'tournament-round'
    const heading = document.createElement('h4')
    heading.textContent = `ROUND ${round.round_number} · ${round.status.replace('_', ' ').toUpperCase()}`
    section.append(heading)

    for (const match of roundMatches) {
      const item = document.createElement('div')
      item.className = 'tournament-match'
      const matchup = document.createElement('p')
      const first = playerNames.get(match.player_one_id) || (match.status === 'completed' && match.winner_id ? 'BYE' : 'TBD')
      const second = playerNames.get(match.player_two_id) || (match.status === 'completed' && match.winner_id ? 'BYE' : 'TBD')
      matchup.textContent = `Match ${match.match_number}: ${first} vs ${second}`
      item.append(matchup)

      if (match.winner_id) {
        const winner = document.createElement('strong')
        winner.className = 'tournament-match-winner'
        winner.textContent = `Winner: ${playerNames.get(match.winner_id) || 'Driver'}`
        item.append(winner)
      } else if (match.status === 'racing') {
        const state = document.createElement('span')
        state.className = 'tournament-match-state'
        state.textContent = 'Race in progress'
        item.append(state)
        if (!admin && currentUserId && [match.player_one_id, match.player_two_id].includes(currentUserId)) {
          const enter = document.createElement('button')
          enter.type = 'button'
          enter.className = 'button button-primary tournament-play-button'
          enter.textContent = 'Enter match room'
          enter.addEventListener('click', () => void onJoinMatch?.(bracket.tournament.id, match.id))
          item.append(enter)
        }
      } else if (match.status !== 'pending' || !match.player_one_id || !match.player_two_id) {
        const state = document.createElement('span')
        state.className = 'tournament-match-state'
        state.textContent = match.status === 'completed' ? 'No contest' : 'Waiting for earlier matches'
        item.append(state)
      } else if (admin) {
        const winnerSelect = document.createElement('select')
        winnerSelect.setAttribute('aria-label', `Choose winner for round ${match.round_number} match ${match.match_number}`)
        for (const playerId of [match.player_one_id, match.player_two_id]) {
          const option = document.createElement('option')
          option.value = playerId
          option.textContent = playerNames.get(playerId) || 'Driver'
          winnerSelect.append(option)
        }
        const record = document.createElement('button')
        record.type = 'button'
        record.textContent = 'Record winner'
        record.disabled = adminRole !== 'admin'
        record.addEventListener('click', async () => {
          try {
            await adminRequest(`/tournaments/${encodeURIComponent(bracket.tournament.id)}/matches/${encodeURIComponent(match.id)}`, {
              method: 'PATCH',
              body: { winner_id: winnerSelect.value },
            })
            adminStatus.textContent = 'Match winner recorded.'
            await loadAdminDashboard()
            await loadTournaments()
          } catch (error) {
            adminStatus.textContent = error.message
          }
        })
        item.append(winnerSelect, record)
      } else if (currentUserId && [match.player_one_id, match.player_two_id].includes(currentUserId)) {
        const play = document.createElement('button')
        play.type = 'button'
        play.className = 'button button-primary tournament-play-button'
        play.textContent = 'Race this match'
        play.addEventListener('click', () => void onJoinMatch?.(bracket.tournament.id, match.id))
        item.append(play)
      } else {
        const state = document.createElement('span')
        state.className = 'tournament-match-state'
        state.textContent = 'Match not yet complete'
        item.append(state)
      }
      section.append(item)
    }
    container.append(section)
  }

  if (bracket.tournament.winner_id) {
    const champion = document.createElement('p')
    champion.className = 'tournament-champion'
    champion.textContent = `CHAMPION · ${playerNames.get(bracket.tournament.winner_id) || 'Driver'}`
    container.append(champion)
  }
}

async function loadTournamentBracket(client, tournament, container, currentUserId) {
  container.replaceChildren()
  const loading = document.createElement('p')
  loading.className = 'tournament-bracket-summary'
  loading.textContent = 'Loading bracket…'
  container.append(loading)
  try {
    const [roundResult, matchResult] = await Promise.all([
      client.from('tournament_rounds').select('round_number,status')
        .eq('tournament_id', tournament.id).order('round_number'),
      client.from('tournament_matches')
        .select('id,round_number,match_number,player_one_id,player_two_id,winner_id,status')
        .eq('tournament_id', tournament.id).order('round_number').order('match_number'),
    ])
    if (roundResult.error) throw roundResult.error
    if (matchResult.error) throw matchResult.error
    const playerIds = [...new Set(matchResult.data.flatMap((match) => [
      match.player_one_id,
      match.player_two_id,
      match.winner_id,
    ]).filter(Boolean))]
    const players = playerIds.length
      ? await client.from('profiles').select('id,display_name').in('id', playerIds)
      : { data: [], error: null }
    if (players.error) throw players.error
    renderTournamentBracket(container, {
      tournament,
      rounds: roundResult.data,
      matches: matchResult.data,
      players: players.data,
      entries: [],
    }, {
      currentUserId,
      onJoinMatch: joinTournamentMatch,
    })
    container.dataset.loaded = 'true'
  } catch (error) {
    console.error('Unable to load tournament bracket:', error)
    const message = document.createElement('p')
    message.className = 'tournament-bracket-summary has-error'
    message.textContent = 'Could not load bracket data. Check the tournament schema and row-level security.'
    container.replaceChildren(message)
  }
}

async function loadTournaments() {
  const { getSupabaseClient, isSupabaseConfigured } = await import('./auth/supabaseClient.js')
  if (!isSupabaseConfigured()) {
    const message = document.createElement('p')
    message.className = 'data-message'
    message.textContent = 'Copy client/.env.example to client/.env and configure Supabase to browse tournaments.'
    tournamentList.replaceChildren(message)
    return
  }

  tournamentList.replaceChildren()
  const loading = document.createElement('p')
  loading.className = 'data-message'
  loading.textContent = 'Loading championship events…'
  tournamentList.append(loading)
  try {
    const client = await getSupabaseClient()
    const { data: sessionData, error: sessionError } = await client.auth.getSession()
    if (sessionError) throw sessionError
    const [tournamentResult, trackResult, joinedResult] = await Promise.all([
      client.from('tournaments')
        .select('id,name,status,track_id,weather,max_players,starts_at,winner_id')
        .order('created_at', { ascending: false })
        .limit(40),
      client.from('track_catalog').select('id,display_name'),
      sessionData.session
        ? client.from('tournament_entries').select('tournament_id').eq('player_id', sessionData.session.user.id)
        : Promise.resolve({ data: [], error: null }),
    ])
    if (tournamentResult.error) throw tournamentResult.error
    if (trackResult.error) throw trackResult.error
    if (joinedResult.error) throw joinedResult.error

    const tracks = new Map(trackResult.data.map((track) => [track.id, track.display_name]))
    const joined = new Set((joinedResult.data || []).map((entry) => entry.tournament_id))
    tournamentList.replaceChildren()
    if (!tournamentResult.data.length) {
      const empty = document.createElement('p')
      empty.className = 'data-message'
      empty.textContent = 'No tournament events yet. An administrator can create the first event from Race control.'
      tournamentList.append(empty)
      return
    }

    for (const tournament of tournamentResult.data) {
      const card = document.createElement('article')
      card.className = 'tournament-card'
      const header = document.createElement('div')
      header.className = 'tournament-card-heading'
      const title = document.createElement('h3')
      title.textContent = tournament.name
      const status = document.createElement('span')
      status.className = `tournament-status status-${tournament.status}`
      status.textContent = tournament.status.replace('_', ' ')
      header.append(title, status)
      const track = document.createElement('p')
      const selectedTrackName = tracks.get(tournament.track_id) || 'Unknown track'
      const selectedWeatherName = WEATHER.find((weather) => weather.id === tournament.weather)?.name || 'Clear'
      track.textContent = `${selectedTrackName} · ${selectedWeatherName}`
      const date = document.createElement('p')
      date.textContent = tournament.starts_at
        ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(tournament.starts_at))
        : 'Start time to be announced'
      const capacity = document.createElement('p')
      capacity.textContent = `Up to ${tournament.max_players} drivers`
      const join = document.createElement('button')
      join.type = 'button'
      join.className = 'button button-primary'
      const alreadyJoined = joined.has(tournament.id)
      const closedByTime = tournament.starts_at && new Date(tournament.starts_at).getTime() <= Date.now()
      join.textContent = alreadyJoined
        ? 'Entry confirmed'
        : closedByTime || tournament.status !== 'open'
          ? 'Entries closed'
          : sessionData.session
            ? 'Join tournament'
            : 'Sign in to enter'
      join.disabled = alreadyJoined || Boolean(closedByTime) || tournament.status !== 'open'
      if (!join.disabled) {
        join.addEventListener('click', () => {
          if (!sessionData.session) {
            void openDriverProfile()
            return
          }
          void joinTournament(tournament.id, sessionData.session.user.id)
        })
      }
      card.append(header, track, date, capacity, join)
      if (tournament.status !== 'open') {
        const bracketButton = document.createElement('button')
        bracketButton.type = 'button'
        bracketButton.className = 'tournament-bracket-toggle'
        bracketButton.textContent = 'View bracket'
        bracketButton.setAttribute('aria-expanded', 'false')
        const bracketDetails = document.createElement('div')
        bracketDetails.className = 'tournament-bracket'
        bracketDetails.hidden = true
        bracketButton.addEventListener('click', () => {
          const isOpening = bracketDetails.hidden
          bracketDetails.hidden = !isOpening
          bracketButton.setAttribute('aria-expanded', String(isOpening))
          bracketButton.textContent = isOpening ? 'Hide bracket' : 'View bracket'
          if (isOpening && bracketDetails.dataset.loaded !== 'true') {
            void loadTournamentBracket(client, tournament, bracketDetails, sessionData.session?.user.id)
          }
        })
        card.append(bracketButton, bracketDetails)
      }
      tournamentList.append(card)
    }
  } catch (error) {
    console.error('Unable to load tournaments:', error)
    tournamentList.replaceChildren()
    showTournamentMessage('Could not load tournaments. Check Supabase configuration and row-level security.', true)
  }
}

async function joinTournament(tournamentId, playerId) {
  try {
    const client = await (await import('./auth/supabaseClient.js')).getSupabaseClient()
    const { error } = await client.from('tournament_entries').insert({
      tournament_id: tournamentId,
      player_id: playerId,
    })
    if (error) throw error
    await loadTournaments()
    showTournamentMessage('Tournament entry confirmed.')
  } catch (error) {
    console.error('Unable to join tournament:', error)
    showTournamentMessage(error.message || 'Could not join this tournament. Check whether entries are still open.', true)
  }
}

async function adminRequest(path, { method = 'GET', body } = {}) {
  if (!supabaseClient) throw new Error('Sign in before using admin tools.')
  const { data, error } = await supabaseClient.auth.getSession()
  if (error) throw error
  const token = data.session?.access_token
  if (!token) throw new Error('Sign in before using admin tools.')
  const response = await fetch(`/api/admin${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const result = await response.json()
  if (!response.ok) throw Object.assign(new Error(result.error || 'Admin request failed.'), { status: response.status })
  return result
}

async function checkAdminAccess(user) {
  adminNavLink.hidden = true
  adminSection.hidden = true
  adminRole = null
  if (!user || !supabaseClient) return
  try {
    const result = await adminRequest('/me')
    adminRole = result.role
    adminNavLink.hidden = false
    adminSection.hidden = false
    adminStatus.textContent = `Server verified ${result.role} access.`
  } catch (error) {
    if (error.status !== 403) {
      console.error('Unable to verify admin access:', error)
      adminStatus.textContent = 'Admin tools are unavailable until the authenticated race server is configured.'
    }
  }
}

function makeAdminSelect(values, selected) {
  const select = document.createElement('select')
  for (const value of values) {
    const option = document.createElement('option')
    option.value = value
    option.textContent = value.replace('_', ' ')
    select.append(option)
  }
  select.value = selected
  return select
}

function renderAdminOverview(overview) {
  adminStats.replaceChildren()
  for (const [label, value] of [
    ['PLAYERS', overview.players.length],
    ['TOURNAMENTS', overview.tournaments.length],
    ['OPEN REPORTS', overview.reports.filter((report) => report.status === 'open').length],
    ['CARS / TRACKS', `${overview.cars.length} / ${overview.tracks.length}`],
  ]) {
    const card = document.createElement('div')
    card.className = 'admin-stat'
    const title = document.createElement('span')
    title.textContent = label
    const amount = document.createElement('strong')
    amount.textContent = String(value)
    card.append(title, amount)
    adminStats.append(card)
  }

  const trackSelect = document.querySelector('#admin-tournament-form [name="track_id"]')
  trackSelect.replaceChildren()
  const playableTracks = overview.tracks.filter((track) => TRACKS.some((supported) => supported.id === track.id))
  for (const track of playableTracks) {
    const option = document.createElement('option')
    option.value = track.id
    option.textContent = track.display_name
    trackSelect.append(option)
  }
  if (!playableTracks.length) {
    const option = document.createElement('option')
    option.value = ''
    option.textContent = 'No playable tournament track available'
    option.disabled = true
    option.selected = true
    trackSelect.append(option)
  }
  document.querySelector('#admin-tournament-form button[type="submit"]').disabled = adminRole !== 'admin'

  const tournaments = document.querySelector('#admin-tournaments')
  tournaments.replaceChildren()
  for (const tournament of overview.tournaments) {
    const item = document.createElement('div')
    item.className = 'admin-tournament'
    const header = document.createElement('div')
    header.className = 'admin-tournament-heading'
    const name = document.createElement('strong')
    const tournamentWeather = WEATHER.find((weather) => weather.id === tournament.weather)?.name || 'Clear'
    name.textContent = `${tournament.name} · ${tournamentWeather}`
    const status = document.createElement('span')
    status.className = `tournament-status status-${tournament.status}`
    status.textContent = tournament.status.replace('_', ' ')
    header.append(name, status)
    const actions = document.createElement('div')
    actions.className = 'admin-tournament-actions'
    const manage = document.createElement('button')
    manage.type = 'button'
    manage.textContent = 'Manage bracket'
    manage.setAttribute('aria-expanded', 'false')
    const bracket = document.createElement('div')
    bracket.className = 'tournament-bracket admin-bracket'
    bracket.hidden = true
    manage.addEventListener('click', async () => {
      const isOpening = bracket.hidden
      bracket.hidden = !isOpening
      manage.setAttribute('aria-expanded', String(isOpening))
      if (!isOpening) return
      bracket.replaceChildren()
      const loading = document.createElement('p')
      loading.className = 'tournament-bracket-summary'
      loading.textContent = 'Loading tournament entries and bracket…'
      bracket.append(loading)
      try {
        const data = await adminRequest(`/tournaments/${encodeURIComponent(tournament.id)}/bracket`)
        renderTournamentBracket(bracket, data, { admin: true })
      } catch (error) {
        adminStatus.textContent = error.message
        loading.textContent = error.message
      }
    })
    actions.append(manage)
    if (['open', 'in_progress'].includes(tournament.status)) {
      const cancel = document.createElement('button')
      cancel.type = 'button'
      cancel.textContent = 'Cancel event'
      cancel.disabled = adminRole !== 'admin'
      cancel.addEventListener('click', async () => {
        if (!window.confirm(`Cancel "${tournament.name}"?`)) return
        try {
          await adminRequest(`/tournaments/${encodeURIComponent(tournament.id)}`, {
            method: 'PATCH',
            body: { status: 'cancelled' },
          })
          await loadAdminDashboard()
          await loadTournaments()
        } catch (error) {
          adminStatus.textContent = error.message
        }
      })
      actions.append(cancel)
    }
    item.append(header, actions, bracket)
    tournaments.append(item)
  }

  const players = document.querySelector('#admin-players')
  players.replaceChildren()
  for (const player of overview.players) {
    const form = document.createElement('form')
    form.className = 'admin-row'
    const name = document.createElement('input')
    name.name = 'display_name'
    name.maxLength = 18
    name.value = player.display_name
    name.setAttribute('aria-label', `Display name for ${player.display_name}`)
    const points = document.createElement('span')
    points.textContent = `${player.points.toLocaleString()} pts · ${player.wins} wins`
    const save = document.createElement('button')
    save.type = 'submit'
    save.textContent = 'Save name'
    save.disabled = adminRole !== 'admin'
    form.append(name, points, save)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      try {
        await adminRequest(`/players/${encodeURIComponent(player.id)}`, { method: 'PATCH', body: { display_name: name.value } })
        adminStatus.textContent = `Updated ${name.value.trim()}.`
        await loadAdminDashboard()
      } catch (error) {
        adminStatus.textContent = error.message
      }
    })
    players.append(form)
  }

  const reports = document.querySelector('#admin-reports')
  reports.replaceChildren()
  for (const report of overview.reports) {
    const item = document.createElement('article')
    item.className = 'admin-report'
    const details = document.createElement('p')
    details.textContent = `${report.category}: ${report.details}`
    const state = makeAdminSelect(['open', 'reviewing', 'resolved', 'dismissed'], report.status)
    const save = document.createElement('button')
    save.type = 'button'
    save.textContent = 'Update report'
    save.addEventListener('click', async () => {
      try {
        await adminRequest(`/reports/${encodeURIComponent(report.id)}`, { method: 'PATCH', body: { status: state.value } })
        await loadAdminDashboard()
      } catch (error) {
        adminStatus.textContent = error.message
      }
    })
    item.append(details, state, save)
    reports.append(item)
  }

  const catalog = document.querySelector('#admin-catalog')
  catalog.replaceChildren()
  for (const car of overview.cars) {
    const form = document.createElement('form')
    form.className = 'admin-catalog-row'
    const name = document.createElement('input')
    name.name = 'display_name'
    name.maxLength = 40
    name.value = car.display_name
    name.setAttribute('aria-label', `Name for car ${car.id}`)
    const specInputs = {}
    for (const key of ['speed', 'acceleration', 'handling', 'braking']) {
      const input = document.createElement('input')
      input.type = 'number'
      input.min = '1'
      input.max = '100'
      input.value = String(car.specs[key])
      input.setAttribute('aria-label', `${key} rating for ${car.display_name}`)
      input.disabled = adminRole !== 'admin'
      specInputs[key] = input
      form.append(input)
    }
    const save = document.createElement('button')
    save.type = 'submit'
    save.textContent = car.id
    form.prepend(name)
    form.append(save)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const specs = Object.fromEntries(Object.entries(specInputs).map(([key, input]) => [key, Number(input.value)]))
      try {
        await adminRequest(`/cars/${encodeURIComponent(car.id)}`, {
          method: 'PATCH',
          body: { display_name: name.value, specs },
        })
        adminStatus.textContent = `Updated ${name.value.trim()}.`
        await loadCarCatalog()
        await loadAdminDashboard()
      } catch (error) {
        adminStatus.textContent = error.message
      }
    })
    catalog.append(form)
  }
  for (const track of overview.tracks.filter((candidate) => TRACKS.some((supported) => supported.id === candidate.id))) {
    const form = document.createElement('form')
    form.className = 'admin-row'
    const name = document.createElement('input')
    name.maxLength = 60
    name.value = track.display_name
    name.setAttribute('aria-label', `Name for track ${track.id}`)
    const environment = makeAdminSelect(['circuit', 'city', 'desert', 'mountain'], track.environment)
    const save = document.createElement('button')
    save.type = 'submit'
    save.textContent = 'Update track'
    save.disabled = adminRole !== 'admin'
    form.append(name, environment, save)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      try {
        await adminRequest(`/tracks/${encodeURIComponent(track.id)}`, {
          method: 'PATCH',
          body: { display_name: name.value, environment: environment.value },
        })
        await loadAdminDashboard()
      } catch (error) {
        adminStatus.textContent = error.message
      }
    })
    catalog.append(form)
  }
}

async function loadAdminDashboard() {
  if (!adminRole) {
    adminStatus.textContent = 'Admin access is required.'
    return
  }
  adminStatus.textContent = 'Loading server-verified admin data…'
  try {
    const overview = await adminRequest('/overview')
    renderAdminOverview(overview)
    adminStatus.textContent = `Loaded admin tools for the ${overview.role} role.`
  } catch (error) {
    console.error('Unable to load admin dashboard:', error)
    adminStatus.textContent = error.message
  }
}

function startSoloRace() {
  void launchRace()
}

document.querySelectorAll('[data-start-race]').forEach((button) => {
  button.addEventListener('click', startSoloRace)
})

document.querySelectorAll('[data-coming-soon]').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await (await ensureMultiplayerLobby()).open()
    } catch (error) {
      console.error('Unable to open the multiplayer lobby:', error)
      showToast('The multiplayer lobby could not be opened.')
    }
  })
})

document.querySelectorAll('.color-swatch').forEach((button) => {
  button.setAttribute('aria-pressed', String(button.dataset.color === selectedPaint.value))
  button.addEventListener('click', () => {
    selectedPaint.value = button.dataset.color
    storeGarageLocally()
    updateGarageView()
    void loadCarCatalog()
    garageStatus.textContent = 'Paint selected. Save to sync your setup to your signed-in profile.'
  })
})

for (const wheel of WHEEL_STYLES) {
  const option = document.createElement('option')
  option.value = wheel.id
  option.textContent = wheel.name
  garageWheelSelect.append(option)
}
garageWheelSelect.addEventListener('change', () => {
  selectedWheel.value = getWheelStyle(garageWheelSelect.value)
  storeGarageLocally()
  updateGarageView()
  garageStatus.textContent = 'Wheel finish updated. Save to sync your setup to your signed-in profile.'
})
garageEngineInput.addEventListener('input', () => {
  engineLevel.value = Number(garageEngineInput.value)
  storeGarageLocally()
  updateGarageView()
  garageStatus.textContent = 'Engine tune updated. Save to sync your setup to your signed-in profile.'
})
garageHandlingInput.addEventListener('input', () => {
  handlingSetting.value = Number(garageHandlingInput.value)
  storeGarageLocally()
  updateGarageView()
  garageStatus.textContent = 'Handling setup updated. Save to sync your setup to your signed-in profile.'
})
garageSaveButton.addEventListener('click', () => void saveGarageSetup())
initializeRaceSettings()
updateGarageView()

document.querySelector('.nav-link[href="#leaderboard"]').addEventListener('click', () => {
  void loadLeaderboard()
})
document.querySelector('.nav-link[href="#tournaments"]').addEventListener('click', () => {
  void loadTournaments()
})
document.querySelector('#refresh-tournaments').addEventListener('click', () => void loadTournaments())
void loadTournaments()
void loadLeaderboard()

document.querySelector('.nav-link[href="#admin"]').addEventListener('click', () => void loadAdminDashboard())
document.querySelector('#admin-tournament-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const form = event.currentTarget
  const formData = new FormData(form)
  const startsAtValue = formData.get('starts_at')
  const payload = {
    name: String(formData.get('name') || ''),
    track_id: String(formData.get('track_id') || ''),
    weather: String(formData.get('weather') || 'clear'),
    max_players: Number(formData.get('max_players')),
    starts_at: startsAtValue ? new Date(String(startsAtValue)).toISOString() : null,
  }
  try {
    await adminRequest('/tournaments', { method: 'POST', body: payload })
    form.reset()
    form.elements.max_players.value = '8'
    adminStatus.textContent = 'Tournament created.'
    await loadAdminDashboard()
    await loadTournaments()
  } catch (error) {
    adminStatus.textContent = error.message
  }
})

async function openDriverProfile() {
  driverNameInput.value = getDriverName() === 'Driver' ? '' : getDriverName()
  driverEmailInput.value = ''
  driverPasswordInput.value = ''
  accountDialog.showModal()
  driverNameInput.focus()
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import('./auth/supabaseClient.js')
    if (!isSupabaseConfigured()) {
      authStatus.textContent = 'Local profile works now. Copy client/.env.example to client/.env and add your Supabase project URL and public anon key to enable online accounts.'
      document.querySelector('#sign-in-button').disabled = true
      document.querySelector('#sign-up-button').disabled = true
      document.querySelector('#sign-out-button').hidden = true
      return
    }

    supabaseClient = await getSupabaseClient()
    const { data, error } = await supabaseClient.auth.getSession()
    if (error) throw error
    const session = data.session
    authStatus.textContent = session
      ? `Signed in as ${session.user.email}. Your verified race results can be saved.`
      : 'Create an account or sign in to use online player profiles.'
    await loadDriverRecords(session?.user)
    await checkAdminAccess(session?.user)
    document.querySelector('#sign-in-button').disabled = Boolean(session)
    document.querySelector('#sign-up-button').disabled = Boolean(session)
    document.querySelector('#sign-out-button').hidden = !session
    if (session?.user.user_metadata?.display_name) {
      driverNameInput.value = session.user.user_metadata.display_name
    }

    if (!authStateSubscription) {
      const { data: subscription } = supabaseClient.auth.onAuthStateChange((_event, changedSession) => {
        if (changedSession?.user.user_metadata?.display_name) {
          localStorage.setItem('teku-driver-name', changedSession.user.user_metadata.display_name)
        }
      })
      authStateSubscription = subscription.subscription
    }
  } catch (error) {
    console.error('Unable to load the driver account:', error)
    authStatus.textContent = 'Could not load the account session. Check your Supabase project settings and try again.'
  }
}

document.querySelector('.account-button').addEventListener('click', () => {
  void openDriverProfile()
})

async function authenticateDriver(mode) {
  const name = driverNameInput.value.trim()
  const email = driverEmailInput.value.trim()
  const password = driverPasswordInput.value
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import('./auth/supabaseClient.js')
    if (!isSupabaseConfigured()) {
      authStatus.textContent = 'Supabase is not configured yet. Use a local profile or follow the setup steps in README.md.'
      return
    }
    if (mode === 'signup' && !name) {
      authStatus.textContent = 'Choose a display name before creating your account.'
      driverNameInput.focus()
      return
    }
    if (!email || password.length < 8) {
      authStatus.textContent = 'Enter a valid email address and a password of at least 8 characters.'
      return
    }

    supabaseClient = await getSupabaseClient()
    const result = mode === 'signup'
      ? await supabaseClient.auth.signUp({
          email,
          password,
          options: { data: { display_name: name.slice(0, 18) } },
        })
      : await supabaseClient.auth.signInWithPassword({ email, password })

    if (result.error) {
      authStatus.textContent = result.error.message
      return
    }
    if (name) localStorage.setItem('teku-driver-name', name.slice(0, 18))
    if (result.data.session) {
      authStatus.textContent = `Welcome to the grid, ${result.data.user.user_metadata?.display_name || name || email}!`
      document.querySelector('#sign-in-button').disabled = true
      document.querySelector('#sign-up-button').disabled = true
      document.querySelector('#sign-out-button').hidden = false
      showToast('Driver account signed in. Multiplayer connections will verify this session.')
      await loadDriverRecords(result.data.user)
      await checkAdminAccess(result.data.user)
    } else {
      authStatus.textContent = 'Account created. Check your email to confirm the address, then sign in.'
    }
  } catch (error) {
    console.error('Driver authentication request failed:', error)
    authStatus.textContent = 'Authentication failed. Check your connection and Supabase project settings.'
  }
}

document.querySelector('#sign-in-button').addEventListener('click', () => {
  void authenticateDriver('signin')
})
document.querySelector('#sign-up-button').addEventListener('click', () => {
  void authenticateDriver('signup')
})
document.querySelector('#save-local-profile').addEventListener('click', () => {
  const name = driverNameInput.value.trim()
  if (!name) {
    authStatus.textContent = 'Enter a display name first.'
    driverNameInput.focus()
    return
  }
  localStorage.setItem('teku-driver-name', name.slice(0, 18))
  accountDialog.close()
  showToast(`Welcome to the grid, ${name}! This local profile is not an online account.`)
})
document.querySelector('#sign-out-button').addEventListener('click', async () => {
  try {
    if (!supabaseClient) return
    const { error } = await supabaseClient.auth.signOut()
    if (error) throw error
    document.querySelector('#sign-in-button').disabled = false
    document.querySelector('#sign-up-button').disabled = false
    document.querySelector('#sign-out-button').hidden = true
    await loadDriverRecords(null)
    adminNavLink.hidden = true
    adminSection.hidden = true
    adminRole = null
    driverPasswordInput.value = ''
    authStatus.textContent = 'Signed out. Your local driver name remains saved in this browser.'
  } catch (error) {
    console.error('Unable to sign out:', error)
    authStatus.textContent = 'Could not sign out. Please try again.'
  }
})

document.querySelector('[data-close-dialog]').addEventListener('click', () => accountDialog.close())

let installPrompt
const installAppButton = document.querySelector('#install-app')
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event
  installAppButton.hidden = false
})
window.addEventListener('appinstalled', () => {
  installPrompt = null
  installAppButton.hidden = true
  showToast('TEKU Racing Championship is installed.')
})
installAppButton.addEventListener('click', async () => {
  if (!installPrompt) return
  await installPrompt.prompt()
  const choice = await installPrompt.userChoice
  if (choice.outcome === 'accepted') installAppButton.hidden = true
  installPrompt = null
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
    scope: import.meta.env.BASE_URL,
  }).catch((error) => {
    console.error('Unable to register the offline app shell:', error)
  })
}
