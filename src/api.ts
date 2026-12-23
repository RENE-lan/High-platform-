import { Platform } from 'react-native'
import Constants from 'expo-constants'
import { useSyncExternalStore } from 'react'
import { read, write } from './store'

export type School = { id: string; name: string; currency?: string; role: string; student_id: string | null }
export type Session = { csrf: string; user?: { id: number; name: string; must_change_password: boolean } | null; schools?: School[]; student_schools?: { id: string; name: string }[]; sms_sign_up?: boolean; sign_up_channels?: string[] }
export type LessonFile = { id: string; name: string; size: number; ready: boolean; kind: 'video' | 'audio' | 'note'; url: string | null }
export type Lesson = { id: string; subject: string; title: string; notes: string; teacher_name: string; class_name: string; files: LessonFile[]; done: boolean; kind?: 'lesson' | 'textbook'; author?: string; downloadable?: boolean; shelf?: { starred: boolean; percent: number | null } | null }
export type Page<T> = { count: number; next: string | null; results: T[] }
export type Me = {
  name: string; class_name: string; average: number | null; attendance: number | null; to_do_count: number; to_do?: { id: string; title: string; subject: string; due_at: string }[]; missing: number
  student_id: string; photo: string | null; photo_waiting: string | null; card: string; feedback_due: number; period: { name: string; days: number; present: number }
  subjects: Subject[]; next_action?: { title: string; text: string; minutes: number; label: string; link: string } | null; next_exam: { id: string; title: string; subject: string; opens_at: string; closes_at: string } | null
}
export type Next = { kind: 'test' | 'assignment'; id: string; title: string; subject: string; at: string; open?: boolean }
export type Subject = { name: string; teachers: string[]; average: number | null; pass_mark: number; status: string; reason: string; history: number[]; next: Next | null; weak_topic: { topic: string } | null }

/** The computer that showed the QR code also runs the platform, so the address is known. It can be changed on the sign-in page. */
/** A platform on the internet (https) checks where a change comes from, like a browser would; the app says it is the platform itself. */
export const fromSite = (server: string): Record<string, string> => /^https:\/\//i.test(server) ? { Origin: server, Referer: `${server}/` } : {}
export const guess = () => {
  if (Platform.OS === 'web') return window.location.origin  // the browser version: Render sends /api on to the platform
  const host = Constants.expoConfig?.hostUri?.split(':')[0]; return host ? `http://${host}:8082` : '' }

type State = { ready: boolean; server: string; session: Session | null; offline: boolean; ended: boolean; writing: string }
let state: State = { ready: false, server: '', session: null, offline: false, ended: false, writing: '' }
const listeners = new Set<() => void>()
export const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()) }
export const now = () => state
export const useApp = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => state, () => state)
export const schoolOf = (s: Session | null) => s?.schools?.find((x) => x.role === 'student') ?? s?.schools?.[0]

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code = '', readonly fields: Record<string, string> = {}) { super(message) }
}

const NO_ANSWER = 'The app cannot reach the platform. Check the Wi-Fi, and check that Docker Desktop is running on the computer.'
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15_000), s = state.session
  let res: Response, data: Record<string, unknown>
  try {
    res = await fetch(`${state.server}/api/${path}`, {
      method, credentials: 'include', signal: stop.signal, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...fromSite(state.server), Accept: 'application/json', 'X-CSRFToken': s?.csrf ?? '', 'X-School-ID': schoolOf(s)?.id ?? '', ...(s?.user ? { 'X-User-ID': String(s.user.id) } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    })
    if (res.status >= 502) throw new Error('down')
    data = res.status === 204 ? {} : await res.json()
  } catch {
    set({ offline: true })
    throw new ApiError(NO_ANSWER, 0)
  } finally { clearTimeout(timer) }
  if (state.offline) set({ offline: false })
  if (res.ok) return data as T
  if (res.status === 401) set({ ended: true })
  if (data.code === 'exam_open') setWriting(String(data.attempt ?? ''))
  const fields: Record<string, string> = {}
  for (const [k, v] of Object.entries(data)) if (k !== 'detail' && k !== 'code' && k !== 'attempt') fields[k] = String(Array.isArray(v) ? v[0] : v)
  const detail = Array.isArray(data.detail) ? data.detail[0] : data.detail
  throw new ApiError(String(detail ?? Object.values(fields)[0] ?? 'Something went wrong. Please try again.'), res.status, String(data.code ?? ''), fields)
}

/** The protected test that is running. Until it is handed in, only that test opens on this phone, also without a connection. */
export function setWriting(writing: string, seconds = 6 * 3600) { if (state.writing !== writing) { set({ writing }); write('writing', writing ? `${writing}|${Date.now() + seconds * 1000}` : '') } }

const keep = (session: Session) => { set({ session, ended: false }); write('session', { ...session, csrf: '' }) }
export async function start() {
  const [server, session, writing] = await Promise.all([read<string>('server'), read<Session>('session'), read<string>('writing')])
  // The computer often gets a new address from the router, so the one in the QR code wins over an old automatic one.
  set({ server: server || guess(), session, writing: Number(String(writing ?? '').split('|')[1]) > Date.now() ? String(writing).split('|')[0] : '' })
  try { const fresh = await api<Session>('session/'); if (fresh.user || !session?.user) keep(fresh); else set({ ended: true, session: { ...session, csrf: fresh.csrf } }) } catch { /* opens with what is saved */ }
  set({ ready: true })
}
export function useServer(text: string) {
  const typed = text.trim().replace(/\/+$/, ''), server = !typed ? guess() : /^https?:\/\//i.test(typed) ? typed : `http://${typed}`
  write('server', server === guess() ? '' : server)
  set({ server, session: state.session?.user ? state.session : null })
}
export async function signIn(body: Record<string, string>, path = 'login/') {
  const old = state.session, fresh = await api<Session>('session/')  // a security token that is still valid
  set({ session: { ...fresh, user: null } })
  try { keep(await api<Session>(path, 'POST', body)) } catch (e) { set({ session: old?.user ? old : fresh }); throw e }
}
export type Joined = Session & { student_id: string }
/** A new student. The answer is a signed-in session; enter() opens the app with it, after the student has seen the ID. */
export async function joinNew(body: Record<string, string>) {
  const old = state.session, fresh = await api<Session>('session/')
  set({ session: { ...fresh, user: null } })
  try { return await api<Joined>('register/phone/', 'POST', body) } catch (e) { set({ session: old?.user ? { ...old, csrf: fresh.csrf, student_schools: fresh.student_schools } : fresh }); throw e }
}
export const enter = ({ student_id: _, ...session }: Joined) => keep(session)
export async function signOut() {
  await api('session/', 'DELETE')
  write('session', null)
  set({ session: null, ended: false })
  setWriting('')
  keep(await api<Session>('session/').catch(() => ({ csrf: '' })))
}

export const when = (v: string) => new Date(v).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const day = (v: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('en-ZA', o)
/** "in 3 days", "in 5 hours", "2 days ago" */
export function fromNow(v: string) {
  const mins = Math.round((Date.parse(v) - Date.now()) / 60_000), far = Math.abs(mins), [n, unit] = far < 60 ? [far, 'minute'] : far < 2880 ? [Math.round(far / 60), 'hour'] : [Math.round(far / 1440), 'day'], text = `${n} ${unit}${n === 1 ? '' : 's'}`
  return mins >= 0 ? `in ${text}` : `${text} ago`
}
