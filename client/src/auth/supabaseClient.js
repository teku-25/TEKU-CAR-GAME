const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

let clientPromise

export function isSupabaseConfigured() {
  return Boolean(projectUrl && publicKey)
}

export async function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(projectUrl, publicKey, {
        auth: {
          autoRefreshToken: true,
          detectSessionInUrl: true,
          persistSession: true,
        },
      }),
    )
  }
  return clientPromise
}

export async function getAccessToken() {
  const client = await getSupabaseClient()
  if (!client) return null
  const { data, error } = await client.auth.getSession()
  if (error) throw error
  return data.session?.access_token || null
}
