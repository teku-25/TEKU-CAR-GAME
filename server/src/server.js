import { pathToFileURL } from 'node:url'
import { createAdminApi } from './adminApi.js'
import { createRacingServer } from './gameServer.js'
import { createSupabaseService } from './supabase.js'
import { CARS } from '../../shared/carCatalog.mjs'

async function loadTournamentMatch(supabase, { tournamentId, matchId }) {
  const [tournamentResult, matchResult] = await Promise.all([
    supabase.from('tournaments').select('id,name,status,track_id,weather').eq('id', tournamentId).maybeSingle(),
    supabase.from('tournament_matches')
      .select('id,tournament_id,round_number,match_number,player_one_id,player_two_id,status')
      .eq('id', matchId).eq('tournament_id', tournamentId).maybeSingle(),
  ])
  for (const result of [tournamentResult, matchResult]) {
    if (result.error) throw result.error
  }
  const tournament = tournamentResult.data
  const match = matchResult.data
  if (!tournament || tournament.status !== 'in_progress' || !match
    || !['pending', 'racing'].includes(match.status)
    || !match.player_one_id || !match.player_two_id) return null

  const playerIds = [match.player_one_id, match.player_two_id]
  const { data: profiles, error } = await supabase.from('profiles')
    .select('id,display_name').in('id', playerIds)
  if (error) throw error
  const names = new Map(profiles.map((profile) => [profile.id, profile.display_name]))
  return {
    tournamentId: tournament.id,
    tournamentName: tournament.name,
    matchId: match.id,
    trackId: tournament.track_id,
    weather: tournament.weather,
    status: match.status,
    roundNumber: match.round_number,
    matchNumber: match.match_number,
    players: playerIds.map((id) => ({ id, displayName: names.get(id) || 'Driver' })),
  }
}

export async function startServer() {
  const supabase = createSupabaseService()
  let carCatalog = CARS
  if (supabase) {
    const { data: resetMatches, error: recoveryError } = await supabase.rpc('reset_abandoned_tournament_matches')
    if (recoveryError) {
      console.error('Unable to recover unfinished tournament matches; apply the latest database schema:', recoveryError.message)
    } else if (resetMatches > 0) {
      console.log(`Returned ${resetMatches} abandoned tournament match(es) to the grid.`)
    }
    const { data, error } = await supabase.from('car_catalog').select('id,display_name,specs')
    if (error) console.error('Unable to load the Supabase car catalog; using built-in car ratings:', error.message)
    else carCatalog = data
  }
  const verifyAccessToken = supabase
    ? async (token) => {
        const { data, error } = await supabase.auth.getUser(token)
        if (error) throw error
        return data.user
      }
    : undefined
  let racingServer
  const adminApi = supabase
    ? createAdminApi({
        supabase,
        verifyAccessToken,
        onCarCatalogChange: (rows) => racingServer?.game.setCarCatalog(rows),
      })
    : undefined
  racingServer = createRacingServer({
    carCatalog,
    verifyAccessToken,
    adminApi,
    getTournamentMatch: supabase
      ? (match) => loadTournamentMatch(supabase, match)
      : undefined,
    claimTournamentMatch: supabase
      ? async ({ tournamentId, matchId, playerId }) => {
          const { error } = await supabase.rpc('claim_tournament_match', {
            _tournament_id: tournamentId,
            _match_id: matchId,
            _player_id: playerId,
          })
          if (error) throw error
        }
      : undefined,
    onRaceComplete: supabase
      ? async ({ raceId, trackId, laps, results, tournament }) => {
          const { error } = tournament
            ? await supabase.rpc('record_verified_tournament_race', {
                _race_id: raceId,
                _track_id: trackId,
                _laps: laps,
                _results: results,
                _tournament_id: tournament.tournamentId,
                _match_id: tournament.matchId,
              })
            : await supabase.rpc('record_verified_race', {
                _race_id: raceId,
                _track_id: trackId,
                _laps: laps,
                _results: results,
              })
          if (error) throw error
        }
      : undefined,
  })
  await new Promise((resolve, reject) => {
    racingServer.httpServer.once('error', reject)
    racingServer.httpServer.listen(racingServer.port, resolve)
  })
  console.log(`TEKU racing server listening on http://localhost:${racingServer.port}`)
  return racingServer
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch((error) => {
    console.error('Unable to start the racing server:', error)
    process.exitCode = 1
  })
}
