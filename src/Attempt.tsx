import { SubjectPic } from './Pic'
import { getDocumentAsync } from 'expo-document-picker'
import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker'
import { useKeepAwake } from 'expo-keep-awake'
import { usePreventScreenCapture } from 'expo-screen-capture'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, Image, Keyboard, Pressable, ScrollView, TextInput, View , type ScrollViewInstance } from 'react-native'
import { api, ApiError, day, setWriting, useApp, when, type LessonFile, type Page as List } from './api'
import { fetched, openFile, read, upload, write } from './files'
import { maths } from './maths'
import { useAct, useLoad, type Go } from './load'
import { Badge, Bar, Box, Button, C, Choice, Field, Icon, Note, Page, sure, T, Wait, Wrap, Wrong } from './ui'

type Exam = { id: string; title: string; subject: string; opens_at: string; closes_at: string; minutes: number; released_at: string | null; question_count: number; total_marks: number; attempt: { id: string; open: boolean; needs_pin?: boolean } | null; uses_pin: boolean; lock: '' | 'page' | 'seb'; on_paper: boolean; files: LessonFile[] }
type Item = { kind?: 'choice' | 'text' | 'short' | 'file'; image?: string | null; flag?: boolean; accept?: string[]; files?: LessonFile[]; id: string; prompt: string; options: string[]; marks: number; choice: number | null; text: string; correct?: number | null; awarded?: string | number | null; feedback?: string; topic?: string; explanation?: string }
type Data = { id: string; title: string; subject: string; instructions: string; open: boolean; released: boolean; submitted_at: string | null; seconds_left: number; minutes: number; questions: Item[]; secure: boolean; lock: '' | 'page' | 'seb'; leaves: number; locked: boolean; on_paper: boolean; files: LessonFile[] }
type Reply = { question: string; choice?: number; text?: string; flag?: boolean }
const isPicture = (f: LessonFile) => /\.(png|jpe?g)$/i.test(f.name), minutes = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`

// ---------- the list ----------

const TABS = [['open', 'In progress', 'No test is open now.'], ['upcoming', 'Upcoming', 'No tests are planned yet.'], ['done', 'Completed', 'Tests you handed in wait here until your teacher releases the marks.'], ['results', 'Results', 'Your results appear here when your teacher releases them.']] as const

export function Exams({ go }: { go: Go }) {
  const [page, setPage] = useState(1), [tab, setTab] = useState(''), counts = useLoad<Record<string, number>>('exams/counts/', 30_000), show = tab || TABS.find(([k]) => counts.data?.[k])?.[0] || 'open'
  const q = useLoad<List<Exam>>(`exams/?page=${page}&show=${show}`, 30_000), [asking, setAsking] = useState('')
  const tabs = <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>{TABS.map(([k, t]) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: show === k }} onPress={() => { setTab(k); setPage(1) }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: show === k ? C.ink : C.canvas }}><T bold style={{ color: show === k ? '#fff' : C.ink }}>{t}{counts.data?.[k] ? ` (${counts.data[k]})` : ''}</T></Pressable>)}</View>
  return <Page q={q}>{(d) => d.count === 0 ? <>{tabs}<T muted>{TABS.find(([k]) => k === show)![2]}</T></> : <>{tabs}{d.results.map((e) => <Row key={e.id} e={e} go={go} open={asking === e.id} ask={() => setAsking(asking === e.id ? '' : e.id)} />)}{(page > 1 || !!d.next) && <Wrap><Button kind="light" title="Newer" disabled={page === 1} onPress={() => setPage(page - 1)} /><Button kind="light" title="Older" disabled={!d.next} onPress={() => setPage(page + 1)} /></Wrap>}</>}</Page>
}

function Row({ e, go, open, ask }: { e: Exam; go: Go; open: boolean; ask: () => void }) {
  const [pin, setPin] = useState(''), act = useAct(), time = Date.now(), soon = time < Date.parse(e.opens_at), over = time >= Date.parse(e.closes_at), live = !soon && !over && !e.on_paper, again = !!e.attempt?.needs_pin
  const computer = e.lock === 'seb' ? 'This test is written in Safe Exam Browser on a computer.' : e.uses_pin && e.files.some((f) => !isPicture(f)) ? 'This test has a paper as a document. Write it on a computer.' : ''
  const start = () => void act.run(async () => { const a = await api<{ id: string }>(`exams/${e.id}/start/`, 'POST', { pin }); if (again) write(`exam-${a.id}`, {}); Keyboard.dismiss(); go({ to: 'attempt', id: a.id }) })
  return <Box><View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><SubjectPic subject={e.subject} size={46} radius={12} /><T bold style={{ flex: 1, fontSize: 18 }}>{e.title}</T><Badge text={e.released_at ? 'results out' : soon ? 'not open yet' : live ? 'open' : 'closed'} tone={e.released_at || live ? 'good' : 'plain'} /></View>
    <T small muted>{e.subject}. {e.on_paper ? `On paper, ${e.total_marks} marks` : `${e.question_count} ${e.question_count === 1 ? 'question' : 'questions'}, ${e.total_marks} marks, ${minutes(e.minutes)}`}</T><T small muted style={{ marginBottom: 10 }}>{e.on_paper ? day(e.opens_at) : `${when(e.opens_at)} to ${when(e.closes_at)}`}</T>
    {again || (!e.attempt && live) ? computer ? <Note>{computer}</Note> : !open ? <Button title={again ? 'Enter new PIN' : 'Start'} onPress={ask} /> : <View style={{ gap: 8 }}>
      <T>You have {minutes(e.minutes)}, or until the closing time if that is sooner. The clock keeps running if you close the app. Your answers are saved as you go.</T>
      {e.uses_pin && <T>Your PIN works on one phone or computer only. Lessons and Ask Rene are closed until you hand in. {e.lock === 'page' ? 'If you leave the test twice, it locks.' : 'Your teacher can see if you leave the test.'}</T>}<T>When the time is up, the test closes and is handed in.</T>
      {e.uses_pin && <Field label="Your exam PIN" value={pin} onChangeText={setPin} keyboardType="number-pad" maxLength={8} autoComplete="off" placeholder="6 digits from your teacher" />}<Wrong text={act.error} /><Button kind="violet" title="Start now" busy={act.busy} disabled={e.uses_pin && pin.trim().length < 6} onPress={start} /><Button kind="light" title="Not now" onPress={ask} /></View>
      : e.attempt?.open ? <Button kind="violet" title="Continue" onPress={() => go({ to: 'attempt', id: e.attempt!.id })} /> : e.attempt ? e.released_at ? <Button kind="light" title="See results" onPress={() => go({ to: 'attempt', id: e.attempt!.id })} /> : <T muted>Handed in</T> : null}</Box>
}

// ---------- writing ----------

const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export function Attempt({ id, go, leave }: { id: string; go: Go; leave: () => void }) {
  const q = useLoad<Data>(`attempts/${id}/`, 10_000), d = q.data, [timeUp, setTimeUp] = useState(false)
  useEffect(() => { if (d) setWriting(d.open && d.secure ? d.id : '', d.seconds_left) }, [d])
  const done = useCallback((late?: boolean) => { if (late) setTimeUp(true); void q.again() }, [q.again])
  if (!d) return q.error ? <View style={{ padding: 16, gap: 10 }}><Note>{q.error}</Note><Button title="Try again" onPress={() => void q.again()} /><Button kind="light" title="Back to tests" onPress={leave} /></View> : <Wait />
  if (d.open) return d.locked ? <Stop icon="lock-closed" title="Your test is locked"><T style={{ textAlign: 'center' }}>You left the test a second time. <T bold>Raise your hand.</T> Your teacher can open it again. Your answers are safe.</T><T muted style={{ textAlign: 'center' }}>The time keeps running: about {minutes(Math.max(1, Math.ceil(d.seconds_left / 60)))} left.</T></Stop>
    : d.lock === 'page' ? <Guard d={d} onLocked={done}><Paper key={d.id} d={d} onDone={done} onSaved={() => void q.again()} leave={leave} /></Guard> : <><Watch d={d} /><Paper key={d.id} d={d} onDone={done} onSaved={() => void q.again()} leave={leave} /></>
  if (!d.released) return <Stop icon="checkmark" good title={timeUp || !d.submitted_at ? 'The time is up. Your test is closed' : 'Your test is closed'}><T style={{ textAlign: 'center' }}>Your answers were handed in. You will see your marks here once your teacher releases them.</T><Button title="Back to tests and exams" onPress={leave} /></Stop>
  const got = d.questions.reduce((n, x) => n + Number(x.awarded), 0), all = d.questions.reduce((n, x) => n + x.marks, 0)
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6 }}><T bold style={{ fontSize: 24, lineHeight: 30 }}>{d.title}</T><T style={{ marginBottom: 14 }}>You scored <T bold>{got} out of {all}</T>.</T>
    {d.on_paper ? <Box><T>You wrote this test on paper. Ask your teacher to see your answers.</T>{!!d.questions[0]?.feedback && <T style={{ marginTop: 8 }}><T bold>Comment from your teacher: </T>{d.questions[0].feedback}</T>}</Box> : d.questions.map((x, i) => <Box key={x.id}><View style={{ flexDirection: 'row', gap: 10 }}><T bold style={{ flex: 1 }}>{i + 1}. {maths(x.prompt)}</T><T bold>{Number(x.awarded)} / {x.marks}</T></View>{!!x.topic && <T small muted>Topic: {x.topic}</T>}
      {x.options.length ? <View style={{ marginTop: 6 }}>{x.options.map((o, k) => <T key={k} bold={k === x.correct} style={{ paddingVertical: 3, color: k === x.correct ? C.good : k === x.choice ? C.bad : C.ink }}>{maths(o)}{k === x.correct && ' (correct)'}{k === x.choice && ' (your answer)'}</T>)}{x.choice === null && <T muted>Not answered</T>}</View> : <T style={{ marginTop: 6 }}>{x.text ? maths(x.text) : 'Not answered'}</T>}{!!x.accept?.length && Number(x.awarded) < x.marks && <T bold style={{ marginTop: 6, color: C.good }}>Right answer: {maths(x.accept[0])}</T>}
      {!!x.explanation && <View style={{ backgroundColor: C.blue, borderRadius: 14, padding: 12, marginTop: 10 }}><T><T bold>Why: </T>{maths(x.explanation)}</T></View>}{!!x.feedback && <T style={{ marginTop: 8 }}><T bold>Feedback: </T>{x.feedback}</T>}
      {x.options.length > 0 && x.choice !== x.correct && <View style={{ marginTop: 10 }}><Button kind="light" icon="chatbubble-ellipses-outline" title="Ask Rene to explain" onPress={() => go({ to: 'rene', ask: `I got this wrong and do not understand why: ${x.prompt}` })} /></View>}</Box>)}</ScrollView>
}

const Stop = ({ icon, title, good, children }: { icon: 'lock-closed' | 'warning' | 'checkmark' | 'expand'; title: string; good?: boolean; children: ReactNode }) => <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 26, gap: 14 }}><View style={{ alignSelf: 'center', width: 70, height: 70, borderRadius: 35, backgroundColor: good ? C.ink : C.bad, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={32} color={C.white} /></View><T bold accessibilityRole="header" accessibilityLiveRegion="assertive" style={{ fontSize: 24, lineHeight: 31, textAlign: 'center' }}>{title}</T>{children}</ScrollView>

/** For a test with a PIN but without a lock: leaving is only counted. */
function Watch({ d }: { d: Data }) {
  useEffect(() => { if (!d.secure) return; const h = AppState.addEventListener('change', (s) => { if (s === 'background' && !picking) void api(`attempts/${d.id}/left/`, 'POST', {}).catch(() => {}) }); return () => h.remove() }, [d.id, d.secure])
  return null
}

/**
 * The lock. Going to another app counts as leaving: the first time is a warning, the second locks the test.
 * The questions stay in place but hidden, so answers are still saved and the clock still hands the test in.
 */
function Guard({ d, onLocked, children }: { d: Data; onLocked: () => void; children: ReactNode }) {
  usePreventScreenCapture()
  const note = `lock-${d.id}`, [state, setState] = useState<'' | 'ready' | 'writing' | 'left'>(''), now = useRef(state), unsent = useRef(0), sending = useRef(false)
  now.current = state
  const tell = useCallback(async () => {
    if (sending.current) return
    sending.current = true
    try { while (unsent.current) { const r = await api<{ locked: boolean }>(`attempts/${d.id}/left/`, 'POST', {}); unsent.current--; if (r.locked) { unsent.current = 0; write(note, ''); onLocked() } } } catch { /* tried again below */ }
    sending.current = false
  }, [d.id, note, onLocked])
  useEffect(() => { void read<string>(note).then((was) => { if (was === 'writing') { unsent.current++; write(note, 'left'); void tell() } setState(was ? 'left' : 'ready') }) }, [note])  // eslint-disable-line react-hooks/exhaustive-deps -- closing the app in the middle of a test also counts
  useEffect(() => {
    const h = AppState.addEventListener('change', (s) => { if (s === 'background' && now.current === 'writing') { now.current = 'left'; write(note, 'left'); unsent.current++; setState('left'); void tell() } else if (s === 'active') void tell() }), t = setInterval(() => void tell(), 5000)
    return () => { h.remove(); clearInterval(t) }
  }, [note, tell])
  const go = () => { write(note, 'writing'); setState('writing') }
  return <>{state === 'ready' && <Stop icon="expand" good title="This is a locked test">{['Stay in this app until you hand in.', d.leaves ? 'You have already left once. If you leave again, the test locks.' : 'If you leave or close the app once, you get a warning. The second time, the test locks until your teacher opens it.', 'Screenshots are switched off.', 'When the time is up, the test closes and is handed in.'].map((t) => <T key={t}>{'\u2022'}  {t}</T>)}<Button kind="violet" title="I am ready" onPress={go} /><T small muted style={{ textAlign: 'center' }}>The time is already running.</T></Stop>}
    {state === 'left' && <Stop icon="warning" title="You left the test"><T style={{ textAlign: 'center' }}>Your teacher can see this. <T bold>If you leave again, the test locks.</T></T><T muted style={{ textAlign: 'center' }}>The time is still running.</T><Button title="Go back to the test" onPress={go} /></Stop>}
    <View style={{ flex: 1, display: state === 'writing' ? 'flex' : 'none' }}>{children}</View></>
}

function Sheet({ f }: { f: LessonFile }) {
  const [uri, setUri] = useState(''), [shape, setShape] = useState(0.7), act = useAct()
  useEffect(() => { if (isPicture(f)) void act.run(async () => setUri(await fetched(f.url!, f.name))) }, [f.id])  // eslint-disable-line react-hooks/exhaustive-deps
  return <Box title={f.name}>{isPicture(f) ? uri ? <Image source={{ uri }} accessibilityLabel={`Exam paper: ${f.name}`} resizeMode="contain" onLoad={(e) => { const i = e.nativeEvent.source; if (i?.width && i.height) setShape(i.width / i.height) }} style={{ width: '100%', aspectRatio: shape }} /> : !act.error && <Wait /> : <Button kind="light" title="Open the paper" busy={act.busy} onPress={() => void act.run(() => openFile(f.url!, f.name))} />}<Wrong text={act.error} /></Box>
}

export const Option = ({ text, index, on, mark, disabled, onPress }: { text: string; index: number; on: boolean; mark?: 'right' | 'wrong'; disabled?: boolean; onPress: () => void }) => {
  const color = mark === 'right' ? C.good : mark === 'wrong' ? C.bad : on ? C.violet : C.line
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} accessibilityLabel={`${'ABCDEFGH'[index]}: ${text}${mark === 'right' ? ', right answer' : mark === 'wrong' ? ', not right' : ''}`} disabled={disabled} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 58, borderWidth: 2, borderColor: color, borderRadius: 16, padding: 8, marginBottom: 10, backgroundColor: on && !mark ? C.violet : C.white }}><View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: mark ? color : on ? C.white : C.canvas }}>{mark ? <Icon name={mark === 'right' ? 'checkmark' : 'close'} color={C.white} /> : <T bold style={{ color: on ? C.violet : C.ink }}>{'ABCDEFGH'[index]}</T>}</View><T style={{ flex: 1, color: on && !mark ? C.white : C.ink }}>{maths(text)}</T></Pressable>
}

/** A picture inside a question, in its own shape. */
function Picture({ url, name, label }: { url: string; name: string; label: string }) {
  const [uri, setUri] = useState(''), [shape, setShape] = useState(1.4), act = useAct()
  useEffect(() => { void act.run(async () => setUri(await fetched(url, name))) }, [name])  // eslint-disable-line react-hooks/exhaustive-deps
  return <View style={{ marginBottom: 15 }}>{uri ? <Image source={{ uri }} accessibilityLabel={label} resizeMode="contain" onLoad={(e) => { const i = e.nativeEvent.source; if (i?.width && i.height) setShape(i.width / i.height) }} style={{ width: '100%', aspectRatio: shape, borderRadius: 12 }} /> : !act.error && <Wait />}<Wrong text={act.error} /></View>
}

let picking = false  // the camera or the files of the phone are open for a question: that is not leaving the test
/** The answer is a photo or a document. */
function FileAnswer({ attempt, q, again }: { attempt: string; q: Item; again: () => void }) {
  const act = useAct(), [job, setJob] = useState<{ name: string; part: number } | null>(null), files = q.files ?? []
  const send = (uri: string, name: string) => act.run(async () => { try { setJob({ name, part: 0 }); await upload(`attempts/${attempt}`, uri, name, (part) => setJob({ name, part }), { question: q.id }) } finally { setJob(null) } again() })
  const pick = async () => { picking = true; try { const r = await getDocumentAsync({ copyToCacheDirectory: true }); if (!r.canceled && r.assets[0]) await send(r.assets[0].uri, r.assets[0].name) } finally { picking = false } }
  const photo = async () => { picking = true
    try { if (!(await requestCameraPermissionsAsync()).granted) return act.setError('The app may not use the camera. Allow it in the settings of your phone, or choose a file.')
      const r = await launchCameraAsync({ quality: 0.6 }); if (!r.canceled && r.assets[0]) await send(r.assets[0].uri, `Photo ${files.length + 1}.jpg`) } finally { picking = false } }
  return <View style={{ gap: 10 }}>{files.map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Icon name="document-text-outline" /><T style={{ flex: 1 }} numberOfLines={1}>{f.name}</T><Button kind="bad" title="Remove" label={`Remove ${f.name}`} onPress={() => void act.run(async () => { await api(`attempts/${attempt}/remove_file/`, 'POST', { question: q.id, file: f.id }); again() })} /></View>)}
    {job ? <View style={{ gap: 5 }}><T small numberOfLines={1}>{job.name}</T><Bar value={job.part * 100} /></View> : files.length < 5 && <Wrap><Button kind="light" icon="camera-outline" title="Take a photo" disabled={act.busy} onPress={() => void photo()} /><Button kind="light" icon="attach-outline" title="Add a file" disabled={act.busy} onPress={() => void pick()} /></Wrap>}<T small muted>Up to 5 files. Wait until each file is in the list before you hand in.</T><Wrong text={act.error} /></View>
}

function Paper({ d, onDone, onSaved, leave }: { d: Data; onDone: (late?: boolean) => void; onSaved: () => void; leave: () => void }) {
  useKeepAwake()
  const { offline } = useApp(), note = `exam-${d.id}`, [replies, setReplies] = useState<Record<string, Reply>>(() => Object.fromEntries(d.questions.filter((q) => q.kind !== 'file' && (q.choice !== null || q.text)).map((q) => [q.id, q.options.length ? { question: q.id, choice: q.choice! } : { question: q.id, text: q.text }])))
  const [files] = useState(d.files), [at, setAt] = useState(0), [flags, setFlags] = useState<string[]>(() => d.questions.filter((q) => q.flag).map((q) => q.id)), [left, setLeft] = useState(d.seconds_left), [status, setStatus] = useState<'saved' | 'saving' | 'offline'>('saved'), [check, setCheck] = useState(false), [error, setError] = useState('')
  const unsaved = useRef<Record<string, Reply>>({}), finishing = useRef(false), end = useRef(0), list = useRef<ScrollViewInstance>(null)
  useEffect(() => { end.current = performance.now() + d.seconds_left * 1000 }, [d])  // also picks up extra time from the teacher
  useEffect(() => { void read<Record<string, Reply>>(note).then((kept) => { const mine = Object.fromEntries(Object.entries(kept ?? {}).filter(([k]) => d.questions.some((q) => q.id === k))); if (Object.keys(mine).length) { unsaved.current = { ...mine, ...unsaved.current }; setReplies((r) => { const all = { ...r }; for (const [k, v] of Object.entries(unsaved.current)) all[k] = { ...all[k], ...v }; return all }) } }) }, [note])  // eslint-disable-line react-hooks/exhaustive-deps -- answers that could not be sent before
  const save = useCallback(async () => {
    const batch = { ...unsaved.current }
    if (!Object.keys(batch).length || finishing.current) return
    setStatus('saving')
    try {
      await api(`attempts/${d.id}/answers/`, 'POST', { answers: Object.values(batch) })
      for (const [k, v] of Object.entries(batch)) if (unsaved.current[k] === v) delete unsaved.current[k]
      write(note, unsaved.current)
      setStatus(Object.keys(unsaved.current).length ? 'saving' : 'saved')
    } catch (e) { setStatus('offline'); if (e instanceof ApiError && (e.status === 400 || e.status === 403)) { write(note, {}); onDone() } }
  }, [d.id, note, onDone])
  const submit = useCallback(async (late?: boolean) => {
    if (finishing.current) return
    finishing.current = true; setError('')
    try { await api(`attempts/${d.id}/submit/`, 'POST', { answers: Object.values(unsaved.current) }); unsaved.current = {}; write(note, {}); write(`lock-${d.id}`, ''); onDone(late) } catch (e) { setError((e as Error).message); finishing.current = false }
  }, [d.id, note, onDone])
  useEffect(() => {
    const a = setInterval(() => void save(), 1500), b = setInterval(() => { if (!end.current) return; const s = Math.max(0, Math.ceil((end.current - performance.now()) / 1000)); setLeft(s); if (s === 0) void submit(true) }, 1000)
    return () => { clearInterval(a); clearInterval(b); void save() }
  }, [save, submit])
  const queue = (r: Reply) => { unsaved.current[r.question] = { ...unsaved.current[r.question], ...r }; write(note, unsaved.current); setStatus('saving') }
  const set = (r: Reply) => { queue(r); setReplies((o) => ({ ...o, [r.question]: r })) }
  const has = (x: Item) => x.kind === 'file' ? !!x.files?.length : !!replies[x.id] && (replies[x.id].choice !== undefined || !!replies[x.id].text?.trim()), total = d.questions.length, answered = d.questions.filter(has).length, q = d.questions[at], hurry = left <= 60
  const move = (n: number) => { Keyboard.dismiss(); setCheck(false); setAt(Math.max(0, Math.min(total - 1, n))); list.current?.scrollTo({ y: 0, animated: false }) }
  if (!q) return <Note>This test has no questions yet.</Note>
  return <View style={{ flex: 1 }}>
    <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, gap: 7 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><T bold numberOfLines={1}>{d.title}</T><T small accessibilityLiveRegion="polite" style={{ color: status === 'offline' ? C.bad : C.muted }}>{status === 'saved' ? 'All answers saved' : status === 'saving' ? 'Saving' : 'No connection. Keep going: your answers are kept.'}</T></View>
      <View accessibilityRole="timer" accessibilityLabel={`${clock(left)} left`} style={{ backgroundColor: hurry ? C.bad : C.ink, borderRadius: 15, paddingHorizontal: 13, paddingVertical: 8 }}><T bold style={{ color: C.white, fontSize: 19, fontVariant: ['tabular-nums'] }}>{clock(left)}</T></View></View><Bar value={(100 * answered) / total} /><T small muted>{answered} of {total} answered</T></View>
    <ScrollView ref={list} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4 }}>
      {check ? <Box title="Hand in your test?"><T style={{ marginBottom: 12 }}>{answered === total ? 'You answered every question.' : `${total - answered} of ${total} ${total - answered === 1 ? 'question is' : 'questions are'} not answered.`}{flags.length ? ` You wanted to come back to ${flags.length}.` : ''} After you hand in, you cannot change your answers.</T><View style={{ gap: 9 }}><Button kind="violet" title="Hand in now" onPress={() => void submit()} /><Button kind="light" title="Keep checking" onPress={() => move(Math.max(0, d.questions.findIndex((x) => !has(x))))} /></View></Box> : <>
        {!!d.instructions && at === 0 && <View style={{ backgroundColor: C.blue, borderRadius: 16, padding: 14, marginBottom: 13 }}><T>{d.instructions}</T></View>}{files.map((f) => <Sheet key={f.id} f={f} />)}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}><Badge text={`Question ${at + 1} of ${total}`} /><T small muted>{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</T></View><T bold style={{ fontSize: 20, lineHeight: 27, marginBottom: 15 }}>{maths(q.prompt)}</T>{!!q.image && <Picture key={q.image} url={q.image} name={`question-${q.id}.png`} label={`Picture for question ${at + 1}`} />}
        {q.options.length ? <View accessibilityRole="radiogroup">{q.options.map((o, k) => <Option key={`${q.id}${k}`} index={k} text={o} on={replies[q.id]?.choice === k} onPress={() => set({ question: q.id, choice: k })} />)}</View>
          : q.kind === 'file' ? <FileAnswer key={q.id} attempt={d.id} q={q} again={onSaved} /> : q.kind === 'short' ? <TextInput key={q.id} accessibilityLabel={q.prompt} placeholder="Your answer" placeholderTextColor="#6b7280" maxLength={200} autoCorrect={false} autoCapitalize="none" autoComplete="off" value={replies[q.id]?.text ?? ''} onChangeText={(text) => set({ question: q.id, text })} style={{ minHeight: 54, borderWidth: 1, borderColor: C.ink, borderRadius: 15, padding: 14, fontSize: 19, color: C.ink }} />
          : <TextInput key={q.id} multiline accessibilityLabel={q.prompt} placeholder="Type your answer here" placeholderTextColor="#6b7280" maxLength={20000} autoCorrect={!d.lock} spellCheck={!d.lock} autoComplete="off" contextMenuHidden={!!d.lock} value={replies[q.id]?.text ?? ''} onChangeText={(text) => set({ question: q.id, text })} style={{ minHeight: 170, textAlignVertical: 'top', borderWidth: 1, borderColor: C.ink, borderRadius: 15, padding: 14, fontSize: 17, color: C.ink }} />}
        <View style={{ marginTop: 13, marginBottom: 16 }}><Choice title={flags.includes(q.id) ? 'Marked: come back to this' : 'Come back to this question'} on={flags.includes(q.id)} onPress={() => { const on = !flags.includes(q.id); setFlags(on ? [...flags, q.id] : flags.filter((x) => x !== q.id)); queue({ question: q.id, flag: on }) }} /></View>
        <Wrap>{d.questions.map((x, i) => <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Question ${i + 1}, ${has(x) ? 'answered' : 'not answered'}${flags.includes(x.id) ? ', come back to it' : ''}`} onPress={() => move(i)} style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: i === at ? C.ink : has(x) ? C.violet : C.line, backgroundColor: has(x) ? C.violet : flags.includes(x.id) ? C.pink : C.white }}><T bold style={{ color: has(x) ? C.white : C.ink }}>{i + 1}</T></Pressable>)}</Wrap></>}<Wrong text={error} /></ScrollView>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderTopWidth: 1, borderColor: C.line }}>{at > 0 && !check ? <Button kind="light" icon="chevron-back" title="Back" onPress={() => move(at - 1)} /> : !d.secure && !check ? <Button kind="light" title="Leave" onPress={() => offline ? leave() : sure('Leave the test?', 'The time keeps running. You can continue from Tests and exams.', 'Leave', leave)} /> : <View />}{!check && (at < total - 1 ? <View style={{ flexDirection: 'row', gap: 8 }}><Button kind="light" title="Hand in" onPress={() => setCheck(true)} /><Button title="Next" onPress={() => move(at + 1)} /></View> : <Button kind="violet" title="Check and hand in" onPress={() => setCheck(true)} />)}</View>
  </View>
}
