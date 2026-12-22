import { File, Paths } from 'expo-file-system'

/** Small things the app remembers, as JSON files in its own private folder. */
const note = (name: string) => new File(Paths.document, `${name}.json`)
export async function read<T>(name: string): Promise<T | null> {
  try { const f = note(name); return f.exists ? JSON.parse(await f.text()) as T : null } catch { return null }
}
export function write(name: string, data: unknown) {
  try { const f = note(name); if (!f.exists) f.create(); f.writeSync(JSON.stringify(data)) } catch { /* not remembered, the app still works */ }
}
