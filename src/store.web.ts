/** In a browser the app remembers small things in the browser's own storage. */
export async function read<T>(name: string): Promise<T | null> {
  try { const v = window.localStorage.getItem(`school.${name}`); return v === null ? null : JSON.parse(v) as T } catch { return null }
}
export function write(name: string, data: unknown) {
  try { window.localStorage.setItem(`school.${name}`, JSON.stringify(data)) } catch { /* not remembered, the app still works */ }
}
