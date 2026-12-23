/** Lessons kept on this phone. They belong to one person, and signing out deletes them. */
import { useSyncExternalStore } from 'react'
import { Platform } from 'react-native'
import { api, ApiError, now, type Lesson, type LessonFile } from './api'
import { append, dropAll, dropFolder, fileAt, freeSpace, makeFolder, read, sizeNow, write } from './files'

export type Saved = { id: string; user: number; at: number; ready: boolean; bytes: number; lesson: Lesson; stale?: boolean }
type State = { list: Saved[]; jobs: Record<string, number>; problems: Record<string, string>; gone: string[] }
const PIECE = 1024 * 1024
let state: State = { list: [], jobs: {}, problems: {}, gone: [] }, all: Saved[] = []
const listeners = new Set<() => void>(), stopped = new Set<string>()
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()) }
export const useDownloads = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => state, () => state)
const me = () => now().session?.user?.id ?? 0
const without = <T,>(from: Record<string, T>, id: string) => Object.fromEntries(Object.entries(from).filter(([k]) => k !== id)) as Record<string, T>

export const filesOf = (l: Lesson) => l.files.filter((f) => f.ready)
export const sizeOf = (l: Lesson) => filesOf(l).reduce((n, f) => n + f.size, 0)
export const sizeText = (b: number) => b >= 1e9 ? `${(b / 1e9).toFixed(1)}\u00a0GB` : b >= 1e6 ? `${Math.round(b / 1e6)}\u00a0MB` : `${Math.max(1, Math.ceil(b / 1e3))}\u00a0KB`
export const extOf = (name: string) => (name.split('.').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
export const saved = (lessonId: string, f: LessonFile) => fileAt(`${me()}-${lessonId}`, `${f.id}.${extOf(f.name)}`)

const show = () => set({ list: all.filter((s) => s.user === me()).sort((a, b) => b.at - a.at) })
function put(s: Saved) { all = [...all.filter((x) => !(x.id === s.id && x.user === s.user)), s]; write('downloads', all); show() }
export async function loadSaved() { if (!all.length) all = await read<Saved[]>('downloads') ?? []; show() }

export async function save(id: string) {
  if (id in state.jobs) return
  if (Platform.OS === 'web') { set({ problems: { ...state.problems, [id]: 'Downloads work in the phone app only.' } }); return }
  stopped.delete(id)
  set({ jobs: { ...state.jobs, [id]: 0 }, problems: without(state.problems, id) })
  try {
    const lesson = await api<Lesson>(`lessons/${id}/`), files = filesOf(lesson), total = sizeOf(lesson), user = me(), key = `${user}-${id}`
    if (lesson.downloadable === false) throw new ApiError('Your school lets you read this only while you are connected.', 403)
    if (freeSpace() < total + 50e6) throw new ApiError(`Not enough space on this phone. This lesson needs ${sizeText(total)}.`, -1)
    makeFolder(key)
    const old = all.find((s) => s.id === id && s.user === user)
    for (const f of old?.lesson.files ?? []) if (!files.some((x) => x.id === f.id)) { const gone = saved(id, f); if (gone.exists) gone.delete() }  // replaced by the teacher
    const record: Saved = { id, user, at: Date.now(), ready: false, bytes: total, lesson: { ...lesson, files: files.map((f) => ({ ...f, url: null })) } }
    put(record)
    let before = 0
    for (const f of files) {
      const to = saved(id, f)
      if (sizeNow(to) > f.size) to.delete()
      for (let have = sizeNow(to), failed = 0; have < f.size;) {
        if (stopped.has(id) || me() !== user) return
        try {
          const last = Math.min(have + PIECE, f.size) - 1
          const res = await fetch(`${now().server}${f.url}`, { credentials: 'include', headers: { Range: `bytes=${have}-${last}` } })
          if (res.status !== 206 && !(res.status === 200 && have === 0)) throw new ApiError(res.status >= 500 ? 'The platform is not answering. Try again later.' : 'This file cannot be downloaded now.', res.status)
          const bytes = new Uint8Array(await res.arrayBuffer())
          if (bytes.length !== (res.status === 200 ? f.size : last - have + 1)) throw new Error('incomplete')
          append(to, bytes)
          have += bytes.length
          failed = 0
          set({ jobs: { ...state.jobs, [id]: (before + have) / Math.max(1, total) } })
        } catch (e) {
          if (e instanceof ApiError || ++failed > 3) throw e
          await new Promise((r) => setTimeout(r, 1000 * 2 ** failed))
          have = sizeNow(to)
        }
      }
      before += f.size
    }
    if (!stopped.has(id)) put({ ...record, ready: true })
  } catch (e) {
    set({ problems: { ...state.problems, [id]: e instanceof ApiError ? e.message : 'The download stopped. Press Continue when you have a connection.' } })
  } finally { set({ jobs: without(state.jobs, id) }) }
}
/** Keeps what has arrived, so it can continue later. */
export const pause = (id: string) => { stopped.add(id) }
export function remove(id: string) {
  stopped.add(id)
  try { dropFolder(`${me()}-${id}`) } catch { /* already gone */ }
  all = all.filter((s) => !(s.id === id && s.user === me()))
  write('downloads', all)
  set({ problems: without(state.problems, id) })
  show()
}
export function removeAll() {
  Object.keys(state.jobs).forEach(pause)
  try { dropAll() } catch { /* already gone */ }
  all = []
  write('downloads', all)
  set({ list: [], problems: {}, gone: [] })
}

/** With a connection: new notes are taken over, changed files are marked, and lessons that are no longer shared are deleted. */
export async function check() {
  await loadSaved()
  for (const s of state.list) {
    if (!s.ready || s.id in state.jobs) continue
    try {
      const fresh = await api<Lesson>(`lessons/${s.id}/`), ids = (l: Lesson) => filesOf(l).map((f) => f.id).sort().join()
      if (fresh.downloadable === false) { remove(s.id); set({ gone: [...state.gone, s.lesson.title] }); continue }
      if (all.some((x) => x.id === s.id && x.at === s.at)) put({ ...s, stale: ids(fresh) !== ids(s.lesson), lesson: { ...fresh, files: s.lesson.files } })
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 404) return
      remove(s.id)
      set({ gone: [...state.gone, s.lesson.title] })
    }
  }
}
