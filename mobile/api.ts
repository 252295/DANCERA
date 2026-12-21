import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

let base = process.env.EXPO_PUBLIC_DANCERA_API_URL || (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000')
let token = ''
export const connection = () => ({ base, token })
export const mediaUrl = (path: string) => base + path
export const authHeaders = (): Record<string, string> => token ? { Authorization: 'Bearer ' + token } : {}
export async function restore() {
  const saved = await SecureStore.getItemAsync('dancera_connection')
  if (saved) {
    const c = JSON.parse(saved) as { base: string; token: string }
    base = c.base; token = c.token
  }
}
export async function saveConnection(url: string, session = '') {
  const clean = url.trim().replace(/\/+$/, '')
  if (!/^https?:\/\/[^/\s]+(?::\d+)?$/i.test(clean)) throw new Error('Enter a valid server URL, such as http://192.168.1.10:8000')
  await SecureStore.setItemAsync('dancera_connection', JSON.stringify({ base: clean, token: session }))
  base = clean; token = session
}
export async function saveToken(session: string) { await saveConnection(base, session) }
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(base + '/api' + path, {
      method, headers: { ...authHeaders(), 'X-Dancera-Client': 'mobile', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch { throw new Error('Cannot reach the DANCERA server. Check the server address and network.') }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed. Please check your details.')
  return data as T
}
