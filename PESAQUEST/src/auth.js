import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env
export const cloudEnabled = Boolean(url && key)
export const cloudProject = url
const storageKey = cloudEnabled ? 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token' : null
let signInPreference

const storage = {
  getItem(key) {
    const temporary = sessionStorage.getItem(key)
    if (temporary !== null) return temporary
    return localStorage.getItem(key)
  },
  setItem(key, value) {
    const temporary = sessionStorage.getItem(key) !== null
    const useLocal = key === storageKey && signInPreference !== undefined
      ? signInPreference : !temporary
    const target = useLocal ? localStorage : sessionStorage
    const other = useLocal ? sessionStorage : localStorage
    target.setItem(key, value)
    other.removeItem(key)
  },
  removeItem(key) {
    sessionStorage.removeItem(key)
    localStorage.removeItem(key)
  },
}

export const client = cloudEnabled ? createClient(url, key, { auth: { storage, storageKey } }) : null

export function storedWorkspaceUser() {
  try {
    const user = JSON.parse(storage.getItem(storageKey))?.user
    if (user?.id) return { id: user.id, email: user.email, is_anonymous: user.is_anonymous }
  } catch {
    return null
  }
  return null
}

export async function signIn(email, password, keepSignedIn) {
  signInPreference = keepSignedIn
  try {
    const { error } = await client.auth.signInWithPassword({ email, password })
    if (error) throw error
  } finally {
    signInPreference = undefined
  }
}

export function authRedirect(recovery = false) {
  const redirect = new URL(location.pathname, location.origin)
  if (recovery) redirect.searchParams.set('reset-password', '1')
  return redirect.href
}
