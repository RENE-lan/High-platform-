import { getDocumentAsync } from 'expo-document-picker'
import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TextInput, View } from 'react-native'
import { api, fromNow, when, type LessonFile, type Page as List } from './api'
import { openFile, upload } from './files'
import { useAct, useLoad, type Go } from './load'
import { Badge, Bar, Box, Button, C, H, Icon, Line, Page, sure, T, Wrap, Wrong } from './ui'

type Mine = { id: string; text: string; submitted_at: string | null; awarded: string | null; feedback: string; late: boolean; files: LessonFile[] }
type Assignment = { id: string; subject: string; title: string; instructions: string; lesson: string | null; lesson_title: string; due_at: string; marks: number; allow_late: boolean; teacher_name: string; mine: Mine | null }
const past = (a: Assignment) => Date.parse(a.due_at) < Date.now(), group = (a: Assignment) => a.mine?.submitted_at ? 'Done' : past(a) ? 'Missing' : 'To do', percent = (a: Assignment) => Math.round((100 * Number(a.mine!.awarded)) / a.marks)

export function Assignments({ go }: { go: Go }) {
  const [page, setPage] = useState(1), q = useLoad<List<Assignment>>(`assignments/?page=${page}`)
  return <Page q={q}>{(d) => d.count === 0 ? <T muted>Your teachers have not set any assignments yet.</T> : <>{(['Missing', 'To do', 'Done'] as const).map((g) => { const rows = d.results.filter((a) => group(a) === g); return rows.length > 0 && <View key={g}><H>{g}</H><Box pad={14}>{rows.map((a, i) => <Line key={a.id} first={i === 0} title={a.title} sub={`${a.subject}. Due ${when(a.due_at)}, ${fromNow(a.due_at)}`} onPress={() => go({ to: 'assignment', id: a.id })}
    right={a.mine?.awarded != null ? <T bold style={{ fontSize: 18 }}>{percent(a)}%</T> : <Badge text={a.mine?.submitted_at ? a.mine.late ? 'handed in late' : 'handed in' : g === 'Missing' ? 'missing' : a.mine ? 'started' : 'to do'} tone={a.mine?.submitted_at ? a.mine.late ? 'warn' : 'good' : g === 'Missing' ? 'bad' : 'plain'} />} />)}</Box></View> })}
    {(page > 1 || !!d.next) && <Wrap><Button kind="light" title="Newer" disabled={page === 1} onPress={() => setPage(page - 1)} /><Button kind="light" title="Older" disabled={!d.next} onPress={() => setPage(page + 1)} /></Wrap>}</>}</Page>
}

export function AssignmentPage({ id, go }: { id: string; go: Go }) {
  const q = useLoad<Assignment>(`assignments/${id}/`)
  return <Page q={q}>{(a) => <><T bold accessibilityRole="header" style={{ fontSize: 25, lineHeight: 31 }}>{a.title}</T><T muted style={{ marginBottom: 14 }}>{a.subject}, {a.marks} marks. Due {when(a.due_at)}, {fromNow(a.due_at)}. Set by {a.teacher_name}</T>
    {(!!a.instructions || !!a.lesson) && <Box title="What to do" color={C.blue}>{!!a.instructions && <T>{a.instructions}</T>}{!!a.lesson && <View style={{ marginTop: 10 }}><Button kind="light" icon="book-outline" title={`Lesson: ${a.lesson_title}`} onPress={() => go({ to: 'lesson', id: a.lesson! })} /></View>}</Box>}
    <MyWork key={a.mine?.submitted_at ?? 'draft'} a={a} again={q.again} /></>}</Page>
}

function Files({ files, onDelete }: { files: LessonFile[]; onDelete?: (f: LessonFile) => void }) {
  const act = useAct()
  return <>{files.filter((f) => f.ready).map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6 }}><Icon name="document-text-outline" /><T style={{ flex: 1 }} numberOfLines={1}>{f.name}</T><Button kind="light" title="Open" label={`Open ${f.name}`} busy={act.busy} onPress={() => void act.run(() => openFile(f.url!, f.name))} />{onDelete && <Button kind="bad" title="Remove" label={`Remove ${f.name}`} onPress={() => onDelete(f)} />}</View>)}<Wrong text={act.error} /></>
}

function MyWork({ a, again }: { a: Assignment; again: () => Promise<void> }) {
  const path = `assignments/${a.id}`, w = a.mine, [text, setText] = useState(w?.text ?? ''), [state, setState] = useState<'' | 'saving' | 'saved' | 'offline'>(''), [job, setJob] = useState<{ name: string; part: number } | null>(null), act = useAct(), latest = useRef(text), stored = useRef(text), closing = useRef(false)
  const save = useCallback(async () => {
    const now = latest.current
    if (now === stored.current || closing.current) return
    try { await api(`${path}/work/`, 'POST', { text: now }); stored.current = now; setState(latest.current === now ? 'saved' : 'saving') } catch { setState('offline') }
  }, [path])
  useEffect(() => { const t = setInterval(() => void save(), 1500); return () => { clearInterval(t); void save() } }, [save])
  const send = (uri: string, name: string) => act.run(async () => { try { setJob({ name, part: 0 }); await upload(path, uri, name, (part) => setJob({ name, part })) } finally { setJob(null) } await again() })
  const pick = async () => { const r = await getDocumentAsync({ copyToCacheDirectory: true }); if (!r.canceled && r.assets[0]) await send(r.assets[0].uri, r.assets[0].name) }
  const photo = async () => {
    if (!(await requestCameraPermissionsAsync()).granted) return act.setError('The app may not use the camera. Allow it in the settings of your phone, or choose a file.')
    const r = await launchCameraAsync({ quality: 0.6 }); if (!r.canceled && r.assets[0]) await send(r.assets[0].uri, `Photo ${(w?.files.length ?? 0) + 1}.jpg`)
  }
  const hand = () => act.run(async () => { closing.current = true; try { await api(`${path}/hand_in/`, 'POST', { text: latest.current }); await again() } finally { closing.current = false } })
  if (w?.submitted_at) return <Box title="Your work"><T muted>Handed in {when(w.submitted_at)}{w.late && ', after the due date'}</T>{w.awarded !== null && <View style={{ backgroundColor: '#e3f5ec', borderRadius: 14, padding: 13, marginTop: 10 }}><T bold style={{ fontSize: 21 }}>{percent(a)}% <T>({Number(w.awarded)} / {a.marks})</T></T>{!!w.feedback && <T style={{ marginTop: 4 }}>{w.feedback}</T>}</View>}
    {!!w.text && <View style={{ backgroundColor: C.canvas, borderRadius: 14, padding: 13, marginTop: 10 }}><T>{w.text}</T></View>}<Files files={w.files} /><Wrong text={act.error} />{w.awarded === null && !past(a) && <View style={{ marginTop: 12 }}><Button kind="light" title="Take back to change it" busy={act.busy} onPress={() => void act.run(async () => { await api(`${path}/take_back/`, 'POST'); await again() })} /></View>}</Box>
  if (past(a) && !a.allow_late) return <Box title="Your work"><T>The due date has passed and late work is not accepted. Please speak to your teacher.</T></Box>
  return <Box title="Your work"><TextInput multiline accessibilityLabel="Your answer" placeholder="Write your answer here, or add a photo of your work" placeholderTextColor="#6b7280" maxLength={20000} value={text} onChangeText={(t) => { latest.current = t; setText(t); setState('saving') }} style={{ minHeight: 170, textAlignVertical: 'top', borderWidth: 1, borderColor: C.ink, borderRadius: 14, padding: 13, fontSize: 16, color: C.ink }} />
    <T small accessibilityLiveRegion="polite" style={{ minHeight: 22, marginVertical: 5, color: state === 'offline' ? C.bad : C.muted }}>{state === 'saving' ? 'Saving' : state === 'saved' ? 'Draft saved. Only you can see it.' : state === 'offline' ? 'Not saved yet. Keep this page open; the app keeps trying.' : ''}</T>
    <Files files={w?.files ?? []} onDelete={(f) => sure('Remove this file?', f.name, 'Remove', () => void act.run(async () => { await api(`${path}/files/${f.id}/`, 'DELETE'); await again() }))} />
    {job ? <View style={{ gap: 5 }}><T small numberOfLines={1}>{job.name}</T><Bar value={job.part * 100} /></View> : <View style={{ gap: 10, marginTop: 4 }}><Wrap><Button kind="light" icon="camera-outline" title="Take a photo" disabled={act.busy} onPress={() => void photo()} /><Button kind="light" icon="attach-outline" title="Add a file" disabled={act.busy} onPress={() => void pick()} /></Wrap><Button title={past(a) ? 'Hand in late' : 'Hand in'} busy={act.busy} onPress={() => sure('Hand in your work?', 'Your teacher can read it after this.', 'Hand in', () => void hand())} /></View>}<Wrong text={act.error} /></Box>
}
