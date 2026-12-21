import * as SecureStore from 'expo-secure-store'
import Constants from 'expo-constants'
import { Platform } from 'react-native'

// Expo's development host is often the computer's LAN address on a physical phone.
export function suggestedServer() {
  if (__DEV__) {
    const host = (Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost || '').split(':')[0]
    const privateHost = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/
    if (privateHost.test(host)) return 'http://' + host + ':8000'
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000'
}
let base = process.env.EXPO_PUBLIC_DANCERA_API_URL || suggestedServer()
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
function normalizeServer(url: string) {
  const clean = url.trim().replace(/\/+$/, '')
  if (!/^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?$/i.test(clean)) throw new Error('Enter a valid server URL, such as http://192.168.1.10:8000')
  return clean
}
export async function testConnection(url: string) {
  const clean = normalizeServer(url)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(clean + '/api/health', { signal: controller.signal })
    const data = await response.json()
    if (!response.ok || data.service !== 'dancera' || data.status !== 'ok') throw new Error()
  } catch {
    throw new Error('Cannot connect to DANCERA. Check the address, start the server, and use the same Wi-Fi.')
  } finally { clearTimeout(timer) }
  return clean
}
export async function saveConnection(url: string, session = '') {
  const clean = normalizeServer(url)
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
