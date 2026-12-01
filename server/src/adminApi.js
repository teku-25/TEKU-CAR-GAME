import { findTrack, findWeather } from '../../shared/trackCatalog.mjs'

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff' }
const REPORT_STATUSES = new Set(['open', 'reviewing', 'resolved', 'dismissed'])
const TOURNAMENT_STATUSES = new Set(['open', 'in_progress', 'completed', 'cancelled'])
const TRACK_ENVIRONMENTS = new Set(['circuit', 'city', 'desert', 'mountain'])
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const CAR_ID_PATTERN = /^[a-z0-9-]{1,48}$/

function respond(response, status, payload) {
  response.writeHead(status, JSON_HEADERS)
  response.end(JSON.stringify(payload))
}

function requestError(status, message) {
  return Object.assign(new Error(message), { status })
}

async function readJsonBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 16_384) throw requestError(413, 'Request body is too large.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Expected an object.')
    return body
  } catch {
    throw requestError(400, 'Send a valid JSON object.')
  }
}

function checkQuery(result) {
  if (result.error) throw result.error
  return result.data
}

async function runTournamentAction(supabase, functionName, args) {
  const { data, error } = await supabase.rpc(functionName, args)
  if (error?.code === 'P0001') throw requestError(409, error.message)
  if (error) throw error
  return data
}

function validateId(value, pattern = UUID_PATTERN) {
  if (!pattern.test(value)) throw requestError(400, 'Invalid resource ID.')
}

async function getOverview(supabase, role) {
  const requests = [
    supabase.from('tournaments').select('id,name,status,track_id,weather,max_players,starts_at,created_at,winner_id').order('created_at', { ascending: false }).limit(50),
    supabase.from('track_catalog').select('id,display_name,environment,unlocked_by_default').order('display_name'),
    supabase.from('car_catalog').select('id,display_name,specs,unlocked_by_default').order('display_name'),
    supabase.from('player_reports').select('id,reporter_id,reported_player_id,category,details,status,created_at').order('created_at', { ascending: false }).limit(100),
  ]
  if (role === 'admin') {
    requests.push(
      supabase.from('profiles').select('id,display_name,wins,losses,points,rank,created_at').order('created_at', { ascending: false }).limit(100),
    )
  }
  const results = await Promise.all(requests)
  for (const result of results) if (result.error) throw result.error
  return {
    role,
    tournaments: results[0].data,
    tracks: results[1].data,
    cars: results[2].data,
    reports: results[3].data,
    players: role === 'admin' ? results[4].data : [],
  }
}

async function getTournamentBracket(supabase, tournamentId) {
  const [tournamentResult, roundResult, matchResult, entryResult] = await Promise.all([
    supabase.from('tournaments').select('id,name,status,winner_id').eq('id', tournamentId).maybeSingle(),
    supabase.from('tournament_rounds').select('round_number,status')
      .eq('tournament_id', tournamentId).order('round_number'),
    supabase.from('tournament_matches')
      .select('id,round_number,match_number,player_one_id,player_two_id,winner_id,status')
      .eq('tournament_id', tournamentId).order('round_number').order('match_number'),
    supabase.from('tournament_entries').select('player_id')
      .eq('tournament_id', tournamentId).order('joined_at'),
  ])
  for (const result of [tournamentResult, roundResult, matchResult, entryResult]) {
    if (result.error) throw result.error
  }
  if (!tournamentResult.data) throw requestError(404, 'Tournament not found.')
  const playerIds = [...new Set([
    ...entryResult.data.map((entry) => entry.player_id),
    ...matchResult.data.flatMap((match) => [match.player_one_id, match.player_two_id, match.winner_id]).filter(Boolean),
  ])]
  const players = playerIds.length
    ? checkQuery(await supabase.from('profiles').select('id,display_name').in('id', playerIds))
    : []
  return {
    tournament: tournamentResult.data,
    rounds: roundResult.data,
    matches: matchResult.data,
    entries: entryResult.data,
    players,
  }
}

export function createAdminApi({
  supabase,
  verifyAccessToken,
  onCarCatalogChange,
  origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((origin) => origin.trim()),
}) {
  return async function handleAdminRequest(request, response) {
    const origin = request.headers.origin
    if (origin && !origins.includes(origin)) {
      respond(response, 403, { error: 'Origin is not allowed.' })
      return
    }
    if (origin) {
      response.setHeader('access-control-allow-origin', origin)
      response.setHeader('access-control-allow-methods', 'GET, POST, PATCH, OPTIONS')
      response.setHeader('access-control-allow-headers', 'authorization, content-type')
      response.setHeader('vary', 'Origin')
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204)
      response.end()
      return
    }
    if (!supabase || !verifyAccessToken) {
      respond(response, 503, { error: 'The admin API requires server-side Supabase configuration.' })
      return
    }

    try {
      const url = new URL(request.url, 'http://localhost')
      const tokenMatch = /^Bearer\s+(.+)$/i.exec(request.headers.authorization || '')
      if (!tokenMatch || tokenMatch[1].length > 4096) throw requestError(401, 'Sign in with a valid account first.')
      let user
      try {
        user = await verifyAccessToken(tokenMatch[1])
      } catch {
        throw requestError(401, 'Your sign-in session could not be verified.')
      }
      if (!user?.id) throw requestError(401, 'Your sign-in session is invalid.')

      const roleResult = await supabase
        .from('admin_users')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()
      if (roleResult.error) throw roleResult.error
      const role = roleResult.data?.role
      if (!role || !['admin', 'moderator'].includes(role)) throw requestError(403, 'This account does not have admin access.')

      if (request.method === 'GET' && url.pathname === '/api/admin/me') {
        respond(response, 200, { role })
        return
      }
      if (request.method === 'GET' && url.pathname === '/api/admin/overview') {
        respond(response, 200, await getOverview(supabase, role))
        return
      }

      const tournamentBracketMatch = /^\/api\/admin\/tournaments\/([^/]+)\/bracket$/.exec(url.pathname)
      if (request.method === 'GET' && tournamentBracketMatch) {
        validateId(tournamentBracketMatch[1])
        respond(response, 200, await getTournamentBracket(supabase, tournamentBracketMatch[1]))
        return
      }

      if (request.method === 'POST' && url.pathname === '/api/admin/tournaments') {
        if (role !== 'admin') throw requestError(403, 'Only admins can create tournaments.')
        const body = await readJsonBody(request)
        const name = typeof body.name === 'string' ? body.name.trim() : ''
        if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) {
          throw requestError(400, 'Tournament name must be between 1 and 80 printable characters.')
        }
        if (!findTrack(body.track_id)) {
          throw requestError(400, 'Choose a supported playable track.')
        }
        const weather = body.weather === undefined ? 'clear' : body.weather
        if (!findWeather(weather)) {
          throw requestError(400, 'Choose a supported weather condition.')
        }
        const maxPlayers = Number(body.max_players)
        if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 128) {
          throw requestError(400, 'Tournament size must be between 2 and 128 players.')
        }
        let startsAt = null
        if (body.starts_at) {
          const date = new Date(body.starts_at)
          if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
            throw requestError(400, 'Choose a valid future start time.')
          }
          startsAt = date.toISOString()
        }
        const tournament = checkQuery(await supabase.from('tournaments').insert({
          name,
          track_id: body.track_id,
          weather,
          max_players: maxPlayers,
          starts_at: startsAt,
          created_by: user.id,
        }).select('id,name,status,track_id,weather,max_players,starts_at,created_at').single())
        respond(response, 201, { tournament })
        return
      }

      const startTournamentMatch = /^\/api\/admin\/tournaments\/([^/]+)\/start$/.exec(url.pathname)
      if (request.method === 'POST' && startTournamentMatch) {
        if (role !== 'admin') throw requestError(403, 'Only admins can start tournaments.')
        validateId(startTournamentMatch[1])
        await runTournamentAction(supabase, 'start_tournament', {
          _tournament_id: startTournamentMatch[1],
        })
        respond(response, 200, { ok: true })
        return
      }

      const tournamentWinnerMatch = /^\/api\/admin\/tournaments\/([^/]+)\/matches\/([^/]+)$/.exec(url.pathname)
      if (request.method === 'PATCH' && tournamentWinnerMatch) {
        if (role !== 'admin') throw requestError(403, 'Only admins can record tournament winners.')
        validateId(tournamentWinnerMatch[1])
        validateId(tournamentWinnerMatch[2])
        const body = await readJsonBody(request)
        validateId(body.winner_id)
        const match = checkQuery(await supabase.from('tournament_matches').select('status')
          .eq('id', tournamentWinnerMatch[2]).eq('tournament_id', tournamentWinnerMatch[1]).maybeSingle())
        if (!match) throw requestError(404, 'Tournament match not found.')
        if (match.status !== 'pending') {
          throw requestError(409, 'This match is being raced or has already been completed; only pending matches can be recorded manually.')
        }
        await runTournamentAction(supabase, 'record_tournament_match_winner', {
          _tournament_id: tournamentWinnerMatch[1],
          _match_id: tournamentWinnerMatch[2],
          _winner_id: body.winner_id,
        })
        respond(response, 200, { ok: true })
        return
      }

      const tournamentMatch = /^\/api\/admin\/tournaments\/([^/]+)$/.exec(url.pathname)
      if (request.method === 'PATCH' && tournamentMatch) {
        if (role !== 'admin') throw requestError(403, 'Only admins can manage tournaments.')
        validateId(tournamentMatch[1])
        const body = await readJsonBody(request)
        if (!TOURNAMENT_STATUSES.has(body.status) || body.status !== 'cancelled') {
          throw requestError(400, 'Tournament status can only be cancelled here; use the bracket controls to start and finish it.')
        }
        const existing = checkQuery(await supabase.from('tournaments')
          .select('status').eq('id', tournamentMatch[1]).maybeSingle())
        if (!existing) throw requestError(404, 'Tournament not found.')
        if (!['open', 'in_progress'].includes(existing.status)) throw requestError(409, 'This tournament can no longer be cancelled.')
        const tournament = checkQuery(await supabase.from('tournaments').update({ status: 'cancelled' })
          .eq('id', tournamentMatch[1]).eq('status', existing.status).select('id,name,status').single())
        respond(response, 200, { tournament })
        return
      }

      const reportMatch = /^\/api\/admin\/reports\/([^/]+)$/.exec(url.pathname)
      if (request.method === 'PATCH' && reportMatch) {
        validateId(reportMatch[1])
        const body = await readJsonBody(request)
        if (!REPORT_STATUSES.has(body.status)) throw requestError(400, 'Choose a valid report status.')
        const report = checkQuery(await supabase.from('player_reports').update({ status: body.status })
          .eq('id', reportMatch[1]).select('id,status').single())
        respond(response, 200, { report })
        return
      }

      const playerMatch = /^\/api\/admin\/players\/([^/]+)$/.exec(url.pathname)
      if (request.method === 'PATCH' && playerMatch) {
        if (role !== 'admin') throw requestError(403, 'Only admins can manage player profiles.')
        validateId(playerMatch[1])
        const body = await readJsonBody(request)
        const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : ''
        if (!displayName || displayName.length > 18 || /[\u0000-\u001f\u007f]/.test(displayName)) {
          throw requestError(400, 'Display names must be between 1 and 18 printable characters.')
        }
        const player = checkQuery(await supabase.from('profiles').update({ display_name: displayName })
          .eq('id', playerMatch[1]).select('id,display_name').single())
        respond(response, 200, { player })
        return
      }

      const carMatch = /^\/api\/admin\/cars\/([^/]+)$/.exec(url.pathname)
      if (request.method === 'PATCH' && carMatch) {
        if (role !== 'admin') throw requestError(403, 'Only admins can manage car settings.')
        if (!CAR_ID_PATTERN.test(carMatch[1])) throw requestError(400, 'Invalid car ID.')
        const body = await readJsonBody(request)
        const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : ''
        const specs = body.specs
        if (!displayName || displayName.length > 40 || !specs || ['speed', 'acceleration', 'handling', 'braking']
          .some((key) => !Number.isInteger(specs[key]) || specs[key] < 1 || specs[key] > 100)) {
          throw requestError(400, 'Provide a car name and four performance ratings from 1 to 100.')
        }
        const safeSpecs = Object.fromEntries(['speed', 'acceleration', 'handling', 'braking'].map((key) => [key, specs[key]]))
        const car = checkQuery(await supabase.from('car_catalog').update({ display_name: displayName, specs: safeSpecs })
          .eq('id', carMatch[1]).select('id,display_name,specs').single())
        if (onCarCatalogChange) {
          const catalog = checkQuery(await supabase.from('car_catalog').select('id,display_name,specs'))
          await onCarCatalogChange(catalog)
        }
        respond(response, 200, { car })
        return
      }

      const trackMatch = /^\/api\/admin\/tracks\/([^/]+)$/.exec(url.pathname)
      if (request.method === 'PATCH' && trackMatch) {
        if (role !== 'admin') throw requestError(403, 'Only admins can manage track settings.')
        if (!CAR_ID_PATTERN.test(trackMatch[1])) throw requestError(400, 'Invalid track ID.')
        const body = await readJsonBody(request)
        const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : ''
        if (!displayName || displayName.length > 60 || !TRACK_ENVIRONMENTS.has(body.environment)) {
          throw requestError(400, 'Provide a track name and a valid environment.')
        }
        const track = checkQuery(await supabase.from('track_catalog').update({
          display_name: displayName,
          environment: body.environment,
        }).eq('id', trackMatch[1]).select('id,display_name,environment').single())
        respond(response, 200, { track })
        return
      }

      respond(response, 404, { error: 'Admin endpoint not found.' })
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 500
      if (status >= 500) console.error('Admin API request failed:', error)
      respond(response, status, {
        error: status >= 500 ? 'Admin request failed. Check the server logs.' : error.message,
      })
    }
  }
}
