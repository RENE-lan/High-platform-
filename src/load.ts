import { useCallback, useEffect, useState } from 'react'
import { api, useApp } from './api'

export type Name = 'exams' | 'progress' | 'subjects' | 'planner' | 'practice' | 'achievements' | 'timetable' | 'live' | 'activities' | 'announcements' | 'feedback' | 'account' | 'calendar' | 'notifications' | 'downloaded' | 'week' | 'behaviour'
export type Route = { to: 'lesson' | 'assignment' | 'attempt' | 'report'; id: string } | { to: 'subject'; name: string } | { to: 'rene'; ask?: string; subject?: string } | { to: 'practice'; subject: string } | { to: 'notice'; id: string } | { to: 'page'; page: Name; at?: string } | { to: 'tab'; tab: 'home' | 'study' | 'rene' | 'work' }
export type Go = (r: Route) => void
const NAMES: Name[] = ['exams', 'progress', 'subjects', 'planner', 'practice', 'achievements', 'timetable', 'live', 'activities', 'announcements', 'feedback', 'account', 'calendar']

/** The platform names its pages with addresses. This finds the screen of the app for one. */
export function screenFor(link: string | null): Route | null {
  const [, first = '', id = ''] = (link ?? '').split('?')[0].split('/')
  if (!link || link === '/') return { to: 'tab', tab: 'home' }
  const about = /[?&]subject=([^&]+)/.exec(link)
  if (first === 'practice' && about) return { to: 'practice', subject: decodeURIComponent(about[1]) }
  if (id && first === 'lessons') return { to: 'lesson', id }
  if (id && first === 'assignments') return { to: 'assignment', id }
  if (id && first === 'attempts') return { to: 'attempt', id }
  if (id && first === 'report') return { to: 'report', id }
  if (id && first === 'subjects') return { to: 'subject', name: decodeURIComponent(id) }
  if (first === 'lessons') return { to: 'tab', tab: 'study' }
  if (first === 'assignments') return { to: 'tab', tab: 'work' }
  if (first === 'rene') return { to: 'tab', tab: 'rene' }
  const asked = (k: string) => new RegExp(`[?&]${k}=([\\w-]+)`).exec(link)?.[1]
  if (first === 'announcements' && asked('id')) return { to: 'notice', id: asked('id')! }
  if (first === 'certificates') return { to: 'page', page: 'achievements' }
  return NAMES.includes(first as Name) ? { to: 'page', page: first as Name, at: asked('week') ?? asked('day') } : null
}

/** Reads one address of the platform, again when the connection returns, and every few seconds if asked. */
export function useLoad<T>(path: string, every = 0) {
  const { offline, session } = useApp(), [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path })
  const again = useCallback(async () => {
    if (!path) return
    try { const data = await api<T>(path); setState({ path, data }) } catch (e) { setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: (e as Error).message })) }
  }, [path])
  useEffect(() => { void again() }, [again, offline, session?.user?.id])
  useEffect(() => { if (!every) return; const t = setInterval(() => void again(), every); return () => clearInterval(t) }, [every, again])
  return { data: state.path === path ? state.data : undefined, error: state.path === path && !state.data ? state.error : undefined, again }
}

/** Sends something, and remembers whether it is busy and what went wrong. */
export function useAct() {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const run = useCallback(async (what: () => Promise<unknown>) => {
    setBusy(true); setError('')
    try { await what(); return true } catch (e) { setError((e as Error).message); return false } finally { setBusy(false) }
  }, [])
  return { busy, error, run, setError }
}
