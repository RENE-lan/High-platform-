import { Directory, File, FileMode, Paths } from 'expo-file-system'
import { shareAsync } from 'expo-sharing'
import { Linking, Platform } from 'react-native'
import { api, ApiError, now, fromSite } from './api'

export { read, write } from './store'

const folder = (key: string) => new Directory(Paths.document, 'lessons', key)
export const fileAt = (key: string, name: string) => new File(folder(key), name)
export function makeFolder(key: string) { const d = folder(key); if (!d.exists) d.create({ intermediates: true }) }
export function dropFolder(key: string) { const d = folder(key); if (d.exists) d.delete() }
export function dropAll() { const d = new Directory(Paths.document, 'lessons'); if (d.exists) d.delete() }
export const freeSpace = () => Paths.availableDiskSpace
export const sizeNow = (f: File) => f.exists ? f.size ?? 0 : 0
export function append(f: File, bytes: Uint8Array) {
  if (!f.exists) f.create()
  const h = f.open(FileMode.ReadWrite)
  try { h.offset = h.size ?? 0; h.writeBytesSync(bytes) } finally { h.close() }
}

// ---------- files that belong to work or a test ----------

/** Fetches a file with the student's sign-in and keeps it in the temporary folder. */
export async function fetched(url: string, name: string) {
  const res = await fetch(`${now().server}${url}`, { credentials: 'include' }).catch(() => null)
  if (!res?.ok) throw new Error('This file could not be opened. Check your connection and try again.')
  if (Platform.OS === 'web') return URL.createObjectURL(await res.blob())
  const to = new File(Paths.cache, `${url.length}-${url.slice(-9).replace(/\W/g, '')}-${name.replace(/[^\w.-]/g, '_')}`)
  if (to.exists) to.delete()
  to.create()
  to.writeSync(new Uint8Array(await res.arrayBuffer()))
  return to.uri
}
export async function openFile(url: string, name: string) {
  if (Platform.OS === 'web') { await Linking.openURL(await fetched(url, name)); return }
  await shareAsync(await fetched(url, name), { dialogTitle: name })
}

/** Sends a file in pieces. After a dropped connection it asks the platform where to continue. */
export async function upload(parent: string, uri: string, name: string, onProgress: (part: number) => void, more: object = {}) {
  const web = Platform.OS === 'web' ? new Uint8Array(await (await fetch(uri)).arrayBuffer()) : null  // a picked file in a browser
  const file = new File(uri), size = web ? web.length : file.size ?? 0
  if (!size) throw new Error('This file is empty or could not be read.')
  const { id, chunk } = await api<{ id: string; chunk: number }>(`${parent}/files/`, 'POST', { name, size, ...more }), piece = Math.min(chunk, 1024 * 1024), h = web ? { offset: 0, readBytesSync(n: number) { return web.slice(this.offset, this.offset + n) }, close() {} } : file.open(FileMode.ReadOnly)
  try {
    for (let sent = 0, failed = 0; sent < size;) {
      try {
        h.offset = sent
        const s = now(), res = await fetch(`${s.server}/api/uploads/${id}/`, { method: 'PUT', credentials: 'include', body: h.readBytesSync(Math.min(piece, size - sent)), headers: { ...fromSite(s.server), 'Content-Type': 'application/octet-stream', 'Upload-Offset': String(sent), 'X-CSRFToken': s.session?.csrf ?? '', 'X-School-ID': s.session?.schools?.find((x) => x.role === 'student')?.id ?? '', 'X-User-ID': String(s.session?.user?.id ?? '') } })
        const data = await res.json() as { received: number; detail?: string }
        if (!res.ok && res.status !== 409) throw res.status < 500 ? new ApiError(data.detail ?? 'The file was refused.', res.status) : new Error('server')
        sent = data.received; failed = 0; onProgress(sent / size)
      } catch (e) {
        if (e instanceof ApiError || ++failed > 5) throw e instanceof ApiError ? e : new Error('The connection was lost for too long. Please add the file again.')
        await new Promise((r) => setTimeout(r, 1000 * 2 ** failed))
        sent = await api<{ received: number }>(`uploads/${id}/`).then((r) => r.received, () => sent)
      }
    }
  } finally { h.close() }
}
