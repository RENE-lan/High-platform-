import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, Line as Stroke, Polyline } from 'react-native-svg'
import { api, day, fromNow, when, type Me, type Next, type Subject } from './api'
import { screenFor, useAct, useLoad, type Go } from './load'
import { Option } from './Attempt'
import { Badge, band, Bar, Box, Button, C, Choice, Field, Icon, Line, Note, Page, subjectIcon, sure, T, Wait, Wrap, Wrong, type IconName } from './ui'

const openNext = (go: Go, n: Next) => go(n.kind === 'test' ? { to: 'page', page: 'exams' } : { to: 'assignment', id: n.id })

// ---------- subjects ----------

function Marks({ marks, pass }: { marks: number[]; pass: number }) {
  if (marks.length < 2) return null
  const w = 300, h = 110, low = Math.max(0, Math.min(pass, ...marks) - 8), high = Math.min(100, Math.max(pass, ...marks) + 8), x = (i: number) => 10 + (i * (w - 20)) / (marks.length - 1), y = (v: number) => h - 10 - ((v - low) / (high - low)) * (h - 20)
  return <View accessible accessibilityRole="image" accessibilityLabel={`Your marks in order: ${marks.map((m) => `${Math.round(m)}%`).join(', ')}. Pass mark ${pass}%.`}><Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}><Stroke x1={0} x2={w} y1={y(pass)} y2={y(pass)} stroke={C.muted} strokeDasharray="4 4" /><Polyline points={marks.map((m, i) => `${x(i)},${y(m)}`).join(' ')} fill="none" stroke={C.violet} strokeWidth={3} strokeLinejoin="round" />{marks.map((m, i) => <Circle key={i} cx={x(i)} cy={y(m)} r={5} fill={band(m, pass)} stroke="#fff" strokeWidth={2} />)}</Svg><T small muted>{marks.map((m) => `${Math.round(m)}%`).join('  ')}   (dashed line: pass mark {pass}%)</T></View>
}

export function Subjects({ go }: { go: Go }) {
  const q = useLoad<Me>('me/')
  return <Page q={q}>{(d) => d.subjects.length === 0 ? <T muted>Your subjects appear here when your teachers add work.</T> : [...d.subjects].sort((a, b) => Number(b.status === 'attention') - Number(a.status === 'attention') || (a.average ?? 101) - (b.average ?? 101)).map((s) => <Box key={s.name}><Line first icon={subjectIcon(s.name)} title={s.name} sub={s.teachers.join(', ')} right={<T bold style={{ fontSize: 22, color: s.average === null ? C.muted : band(s.average, s.pass_mark) }}>{s.average === null ? 'No marks' : `${s.average}%`}</T>} onPress={() => go({ to: 'subject', name: s.name })} />
    {s.average !== null && <Bar value={s.average} color={band(s.average, s.pass_mark)} />}<T small style={{ marginTop: 8 }}>{s.reason}</T>{s.next && <T small muted style={{ marginTop: 4 }}>{s.next.kind === 'test' ? s.next.open ? 'Test closes' : 'Test opens' : 'Due'} {fromNow(s.next.at)}: {s.next.title}</T>}</Box>)}</Page>
}

type Part = { kind: 'test' | 'exam' | 'assignment'; weight: number; count: number; average: number | null }
type Detail = Subject & { topics: { topic: string; percent: number; questions: number }[]; split: Part[]; results: { attempt: string; title: string; kind: string; date: string; percent: number }[]; coming: Next[]; lesson_list: { id: string; title: string }[] }

/** The new average if the next pieces of one kind are all `mark`. Kinds without marks are left out, as on the platform. */
function after(split: Part[], next: Part['kind'], left: number, mark: number) {
  const used = split.filter((p) => p.count > 0 || p.kind === next), total = used.reduce((n, p) => n + p.weight, 0)
  return used.reduce((n, p) => n + p.weight * (p.kind === next ? ((p.average ?? 0) * p.count + mark * left) / (p.count + left) : p.average!), 0) / total
}
function Calculator({ average, tests, pass, split }: { average: number; tests: number; pass: number; split: Part[] }) {
  const [goal, setGoal] = useState(average >= pass ? Math.min(100, Math.ceil((average + 1) / 5) * 5) : pass), [left, setLeft] = useState(2), [next, setNext] = useState<Part['kind']>(split[0]?.kind ?? 'test')
  const low = split.length ? after(split, next, left, 0) : (average * tests) / (tests + left), high = split.length ? after(split, next, left, 100) : (average * tests + 100 * left) / (tests + left), need = Math.ceil(((100 * (goal - low)) / (high - low)) * 10) / 10, many = left === 1 ? `the next ${next}` : `the next ${left} ${next}s`
  return <Box color={C.ink}><T bold style={{ color: C.white, fontSize: 18.5, marginBottom: 10 }}>What do I need?</T><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}><T style={{ color: C.white, flex: 1 }}>My goal: <T bold style={{ color: C.white }}>{goal}%</T></T><Button kind="light" title="−5" label="Lower goal" disabled={goal <= pass} onPress={() => setGoal(Math.max(pass, goal - 5))} /><Button kind="light" title="+5" label="Higher goal" disabled={goal >= 100} onPress={() => setGoal(Math.min(100, goal + 5))} /></View>
    {split.length > 1 && <View style={{ marginBottom: 10 }}><Wrap>{split.map((p) => <Choice key={p.kind} title={`${p.kind}s`} on={next === p.kind} onPress={() => setNext(p.kind)} />)}</Wrap></View>}<T style={{ color: C.white, marginBottom: 7 }}>{next[0].toUpperCase() + next.slice(1)}s still to come</T><Wrap>{[1, 2, 3, 4].map((n) => <Choice key={n} title={String(n)} on={left === n} onPress={() => setLeft(n)} />)}</Wrap>
    <T accessibilityLiveRegion="polite" style={{ color: C.white, marginTop: 13, fontSize: 17, lineHeight: 25 }}>{need <= 0 ? `You will reach ${goal}% even with no marks in ${many}. Aim higher.` : need > 100 ? `${goal}% is out of reach with ${many} alone. The best possible average is ${Math.floor(high * 10) / 10}%.` : <>You need {left > 1 && 'an average of '}<T bold style={{ color: '#c9b8ff', fontSize: 27, lineHeight: 33 }}>{need}%</T> in {many} to reach {goal}%.</>}</T>
    <T small style={{ color: '#d4d6de', marginTop: 8 }}>{split.length ? `Your average counts ${split.map((p) => `${p.kind}s ${p.weight}%`).join(', ')}.` : 'Each test counts the same here. Your school may use other weights on the report card.'}</T></Box>
}

export function SubjectPage({ name, go }: { name: string; go: Go }) {
  const q = useLoad<Detail>(`me/subject/?name=${encodeURIComponent(name)}`)
  return <Page q={q}>{(d) => { const weak = d.topics[0]; return <><View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}><View style={{ flex: 1 }}><T bold style={{ fontSize: 25, lineHeight: 31 }}>{d.name}</T><T muted>{d.teachers.join(', ')}</T></View>{d.average !== null && <T bold style={{ fontSize: 33, lineHeight: 40, color: band(d.average, d.pass_mark) }}>{d.average}%</T>}</View>
    {d.average !== null && <Calculator average={d.average} tests={d.results.length} pass={d.pass_mark} split={d.split} />}
    <Box title="My marks over time">{d.results.length ? <><T style={{ marginBottom: 8 }}>{d.reason}</T><Marks marks={d.results.slice(0, 8).map((r) => r.percent).reverse()} pass={d.pass_mark} /></> : <T muted>Your marks appear here after your first test.</T>}</Box>
    <Box title="Topics, weakest first">{d.topics.length === 0 ? <T muted>Your topics appear here when your teacher marks tests by topic.</T> : <>{d.topics.map((t) => <View key={t.topic} style={{ marginBottom: 11, gap: 4 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{t.topic}</T><T bold style={{ color: band(t.percent, d.pass_mark) }}>{t.percent}%</T></View><Bar value={t.percent} color={band(t.percent, d.pass_mark)} /></View>)}
      {weak.percent < 60 && <View style={{ backgroundColor: C.pink, borderRadius: 16, padding: 13, gap: 10 }}><T><T bold>Start with {weak.topic}.</T> It is your weakest topic.</T><Wrap><Button icon="chatbubble-ellipses-outline" title="Ask Rene" onPress={() => go({ to: 'rene', subject: d.name, ask: `Explain ${weak.topic.toLowerCase()} to me, step by step` })} /><Button kind="light" title="Practise" onPress={() => go({ to: 'practice', subject: d.name })} /><Button kind="light" title="Plan time" onPress={() => go({ to: 'page', page: 'planner' })} /></Wrap></View>}</>}</Box>
    {d.coming.length > 0 && <Box title="Coming up">{d.coming.map((n, i) => <Line key={n.id} first={i === 0} title={n.title} sub={`${n.kind === 'assignment' ? 'Due' : n.open ? 'Test closes' : 'Test opens'} ${when(n.at)}`} onPress={() => openNext(go, n)} />)}</Box>}
    {d.results.length > 0 && <Box title="Every test">{d.results.map((r, i) => <Line key={r.attempt} first={i === 0} title={r.title} sub={day(r.date)} right={<T bold style={{ color: band(r.percent, d.pass_mark) }}>{r.percent}%</T>} onPress={() => go({ to: 'attempt', id: r.attempt })} />)}</Box>}
    {d.lesson_list.length > 0 && <Box title="Lessons">{d.lesson_list.map((l, i) => <Line key={l.id} first={i === 0} icon="book-outline" title={l.title} onPress={() => go({ to: 'lesson', id: l.id })} />)}</Box>}</> }}</Page>
}

// ---------- progress and reports ----------

type Report = { id: string; term: string; school: string; name: string; class_name: string; class_teacher: string; starts: string; ends: string; average: number | null; passed: number; subjects: { subject: string; percent: number; level: number; grade: string; passed: boolean }[]; comments: Record<string, string>; comment: string; activities: string[]; attendance: { days: number; present: number; absent: number; late: number } }
type Data = { attendance: { absent: number; late: number; period: { name: string; days: number; present: number } }; steps: { text: string; link: string | null; action: string }[]; timeline: { id?: string; kind: string; date: string; title: string; text: string; by?: string }[]
  academics: { average: number | null; passed: number; total: number; subjects: { name: string; average: number; level: number; grade: string; passed: boolean; pass_mark: number }[]; results: { attempt: string; title: string; subject: string; date: string; percent: number }[]; terms: { name: string; passed: number; total: number; average: number }[] } }

export function Progress({ go }: { go: Go }) {
  const q = useLoad<Data>('me/progress/'), reports = useLoad<Report[]>('my-reports/'), [all, setAll] = useState(false)
  return <Page q={q}>{(d) => { const m = d.academics, p = d.attendance.period, praise = d.timeline.filter((r) => ['achievement', 'activity', 'feedback'].includes(r.kind)); return <>
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 13 }}>{[[m.total ? `${m.passed} of ${m.total}` : 'None yet', 'subjects passed', C.blue], [m.average === null ? 'None yet' : `${m.average}%`, 'overall average', C.pink]].map(([v, t, c]) => <View key={t} style={{ flex: 1, backgroundColor: c, borderRadius: 18, padding: 14 }}><T bold style={{ fontSize: 25, lineHeight: 31 }}>{v}</T><T small>{t}</T></View>)}</View>
    {!!reports.data?.length && <Box title="Term reports">{reports.data.map((r, i) => <Line key={r.id} first={i === 0} icon="document-text-outline" title={r.term} right={<T bold>{r.average}%</T>} onPress={() => go({ to: 'report', id: r.id })} />)}</Box>}
    {d.steps.length > 0 && <Box title="What to do next" color={C.blue}>{d.steps.map((s) => { const to = screenFor(s.link); return <View key={s.text} style={{ marginBottom: 8, gap: 8 }}><T>{s.text}</T>{to && <View style={{ flexDirection: 'row' }}><Button kind="light" title={s.action} onPress={() => go(to)} /></View>}</View> })}</Box>}
    {m.subjects.length > 0 && <Box title="Subjects">{m.subjects.map((s, i) => <Line key={s.name} first={i === 0} title={s.name} sub={`Level ${s.level}, ${s.grade}. ${s.passed ? 'Passed' : `Not yet, pass mark ${s.pass_mark}%`}`} right={<T bold style={{ color: band(s.average, s.pass_mark) }}>{s.average}%</T>} onPress={() => go({ to: 'subject', name: s.name })} />)}</Box>}
    {m.terms.length > 1 && <Box title="Term by term">{m.terms.map((t) => <View key={t.name} style={{ marginBottom: 10, gap: 4 }}><T>{t.name}: <T bold>{t.average}%</T>, {t.passed} of {t.total} passed</T><Bar value={t.average} /></View>)}</Box>}
    {m.results.length > 0 && <Box title="Every result">{(all ? m.results : m.results.slice(0, 6)).map((r, i) => <Line key={r.attempt} first={i === 0} title={r.title} sub={`${r.subject}, ${day(r.date)}`} right={<T bold>{r.percent}%</T>} onPress={() => go({ to: 'attempt', id: r.attempt })} />)}{m.results.length > 6 && <Button kind="light" title={all ? 'Show fewer' : `Show all ${m.results.length}`} onPress={() => setAll(!all)} />}</Box>}
    {p.days > 0 && <Box title="Attendance"><T style={{ marginBottom: 7 }}>{p.name}: <T bold>{p.present} of {p.days} days</T> in class, {d.attendance.late} late</T><Bar value={(100 * p.present) / p.days} color={C.good} /></Box>}
    {praise.length > 0 && <Box title="Achievements and feedback">{praise.map((r, i) => <Line key={i} first={i === 0} icon="ribbon-outline" title={r.text} sub={`${day(r.date)}${r.by ? `, ${r.by}` : ''}`} />)}</Box>}</> }}</Page>
}

export function ReportPage({ id }: { id: string }) {
  const q = useLoad<Report[]>('my-reports/')
  return <Page q={q}>{(all) => { const r = all.find((x) => x.id === id), a = r?.attendance; return !r || !a ? <T>This report is not available. The school may be correcting it.</T> : <><T bold style={{ fontSize: 24, lineHeight: 30 }}>Report for {r.term}</T><T muted style={{ marginBottom: 13 }}>{r.school}. {day(r.starts)} to {day(r.ends)}{'\n'}{r.name}, {r.class_name}{r.class_teacher ? `. Class teacher: ${r.class_teacher}` : ''}</T>
    <Box>{r.subjects.length === 0 ? <T>No results were released in this term.</T> : r.subjects.map((s, i) => <Line key={s.subject} first={i === 0} title={s.subject} sub={`Level ${s.level}, ${s.grade}. ${s.passed ? 'Passed' : 'Not yet'}${r.comments[s.subject] ? `\n${r.comments[s.subject]}` : ''}`} right={<T bold style={{ fontSize: 18 }}>{s.percent}%</T>} />)}</Box>
    <Box color={C.blue}><T>Average of the subjects: <T bold>{r.average === null ? 'None yet' : `${r.average}%`}</T></T><T>Subjects passed: <T bold>{r.passed} of {r.subjects.length}</T></T><T>Attendance: <T bold>{a.days ? `${a.present} of ${a.days} days` : 'Not recorded'}</T></T>{r.activities.length > 0 && <T>Activities: {r.activities.join(', ')}</T>}</Box>{!!r.comment && <Box title="From the class teacher"><T>{r.comment}</T></Box>}<T small muted>To print this report, open the platform on a computer.</T></> }}</Page>
}

// ---------- planner ----------

type Session = { id: string; subject: string; topic: string; date: string; start: string; minutes: number; done: boolean }
type Due = { id: string; title: string; subject: string; date: string; time: string; open?: boolean }
type Week = { today: string; monday: string; sessions: Session[]; activities: { weekday: number; start: string; end: string; name: string }[]; lessons: { weekday: number; start: string; end: string; subject: string }[]; exams: Due[]; assignments: Due[] }
type Idea = Omit<Session, 'id' | 'done'> & { why: string }
const add = (d: string, n: number) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

export function Planner({ go }: { go: Go }) {
  const [week, setWeek] = useState(''), [picked, setPicked] = useState(''), [open, setOpen] = useState<'' | 'new' | 'ideas'>(''), q = useLoad<Week>(`planner/${week && `?week=${week}`}`), me = useLoad<Me>('me/'), act = useAct()
  const change = (what: () => Promise<unknown>) => void act.run(async () => { await what(); await q.again() })
  return <Page q={q}>{(d) => { const days = Array.from({ length: 7 }, (_, i) => add(d.monday, i)), focus = days.includes(picked) ? picked : days.includes(d.today) ? d.today : days[0], n = days.indexOf(focus)
    if (open === 'new') return <NewSession today={d.today} date={focus < d.today ? d.today : focus} subjects={me.data?.subjects.map((s) => s.name) ?? []} close={(saved) => { setOpen(''); if (saved) void q.again() }} />
    if (open === 'ideas') return <Ideas close={(saved) => { setOpen(''); if (saved) void q.again() }} />
    const rows: ({ at: string; s: Session } | { at: string; text: string; sub: string; icon: IconName; to?: () => void })[] = [...d.sessions.filter((s) => s.date === focus).map((s) => ({ at: s.start, s })), ...d.lessons.filter((l) => l.weekday === n).map((l) => ({ at: l.start, text: l.subject, sub: `Lesson until ${l.end.slice(0, 5)}`, icon: 'school-outline' as const })), ...d.activities.filter((l) => l.weekday === n).map((l) => ({ at: l.start, text: l.name, sub: `Activity until ${l.end.slice(0, 5)}`, icon: 'people-outline' as const })),
      ...d.exams.filter((e) => e.date === focus).map((e) => ({ at: e.time, text: e.title, sub: e.open ? 'Test closes' : 'Test', icon: 'document-text-outline' as const, to: () => go({ to: 'page', page: 'exams' }) })), ...d.assignments.filter((e) => e.date === focus).map((e) => ({ at: e.time, text: e.title, sub: 'Work due', icon: 'clipboard-outline' as const, to: () => go({ to: 'assignment', id: e.id }) }))].sort((a, b) => a.at.localeCompare(b.at))
    const finished = d.sessions.filter((s) => s.done).length
    return <><View style={{ flexDirection: 'row', gap: 8, marginBottom: 13 }}><Button kind="violet" icon="chatbubble-ellipses-outline" title="Suggest a plan" onPress={() => setOpen('ideas')} /><Button icon="add" title="Add" label="Add a study session" onPress={() => setOpen('new')} /></View><Wrong text={act.error} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}><Button kind="light" icon="chevron-back" title="" label="Week before" onPress={() => setWeek(add(d.monday, -7))} /><T bold>{day(days[0], { day: 'numeric', month: 'short' })} to {day(days[6], { day: 'numeric', month: 'short' })}</T><Button kind="light" icon="chevron-forward" title="" label="Next week" onPress={() => setWeek(add(d.monday, 7))} /></View>
      <View style={{ flexDirection: 'row', gap: 4, marginBottom: 13 }}>{days.map((x) => { const on = x === focus, busy = d.sessions.some((s) => s.date === x) || d.exams.some((e) => e.date === x) || d.assignments.some((e) => e.date === x); return <View key={x} style={{ flex: 1 }}><Tap on={on} label={day(x, { weekday: 'long', day: 'numeric', month: 'long' })} onPress={() => setPicked(x)}><T style={{ fontSize: 12, color: on ? C.white : C.muted }}>{day(x, { weekday: 'short' })}</T><T bold style={{ color: on ? C.white : x === d.today ? C.violet : C.ink }}>{Number(x.slice(8))}</T><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: busy ? on ? C.white : C.violet : 'transparent' }} /></Tap></View> })}</View>
      {rows.length === 0 ? <Box><T muted>Nothing on this day.</T></Box> : rows.map((r, i) => 's' in r ? <Box key={r.s.id} color={r.s.done ? '#e3f5ec' : C.blue}><T bold>{r.s.start.slice(0, 5)}  {r.s.subject}</T><T small>{r.s.topic ? `${r.s.topic}. ` : ''}{r.s.minutes} minutes</T><View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}><Button kind={r.s.done ? 'light' : 'dark'} icon="checkmark" title={r.s.done ? 'Done' : 'Mark as done'} disabled={act.busy || focus > d.today} onPress={() => change(() => api(`planner/${r.s.id}/`, 'PATCH', { done: !r.s.done }))} /><Button kind="bad" title="Delete" disabled={act.busy} onPress={() => sure('Delete this session?', r.s.subject, 'Delete', () => change(() => api(`planner/${r.s.id}/`, 'DELETE')))} /></View></Box>
        : <View key={i} style={{ paddingHorizontal: 8 }}><Line first={i === 0} icon={r.icon} title={`${r.at.slice(0, 5)}  ${r.text}`} sub={r.sub} onPress={r.to} /></View>)}
      {d.sessions.length > 0 && <View style={{ marginTop: 12, gap: 6 }}><T bold>{finished} of {d.sessions.length} study sessions done this week</T><Bar value={(100 * finished) / d.sessions.length} color={C.good} /></View>}<T small muted style={{ marginTop: 12 }}>Only you can see your plan.</T></> }}</Page>
}
function Tap({ on, label, onPress, children }: { on: boolean; label: string; onPress: () => void; children: ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ alignItems: 'center', paddingVertical: 7, gap: 2, borderRadius: 14, backgroundColor: on ? C.violet : C.canvas }}>{children}</Pressable>
}

const TIMES = ['13:00', '14:00', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00']
function NewSession({ today, date, subjects, close }: { today: string; date: string; subjects: string[]; close: (saved: boolean) => void }) {
  const [subject, setSubject] = useState(subjects[0] ?? ''), [topic, setTopic] = useState(''), [on, setOn] = useState(date), [start, setStart] = useState('16:00'), [minutes, setMinutes] = useState(40), act = useAct(), days = [...new Set([date, ...Array.from({ length: 14 }, (_, i) => add(today, i))])].sort()
  return <><T bold style={{ fontSize: 23, lineHeight: 29, marginBottom: 12 }}>Add a study session</T>{subjects.length ? <><T bold style={{ marginBottom: 7 }}>Subject</T><Wrap>{subjects.map((s) => <Choice key={s} title={s} on={s === subject} onPress={() => setSubject(s)} />)}</Wrap><View style={{ height: 16 }} /></> : <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={80} />}
    <Field label="What will you work on? (optional)" value={topic} onChangeText={setTopic} maxLength={150} /><T bold style={{ marginBottom: 7 }}>Day</T><Wrap>{days.map((x) => <Choice key={x} title={day(x, { weekday: 'short', day: 'numeric' })} on={x === on} onPress={() => setOn(x)} />)}</Wrap>
    <T bold style={{ marginTop: 16, marginBottom: 7 }}>Start</T><Wrap>{TIMES.map((t) => <Choice key={t} title={t} on={t === start} onPress={() => setStart(t)} />)}</Wrap><T bold style={{ marginTop: 16, marginBottom: 7 }}>How long</T><Wrap>{[20, 30, 40, 60, 90].map((m) => <Choice key={m} title={`${m} min`} on={m === minutes} onPress={() => setMinutes(m)} />)}</Wrap><Wrong text={act.error} />
    <View style={{ gap: 9, marginTop: 20 }}><Button kind="violet" title="Save" busy={act.busy} disabled={!subject.trim()} onPress={() => void act.run(() => api('planner/', 'POST', { subject: subject.trim(), topic: topic.trim(), date: on, start, minutes })).then((ok) => { if (ok) close(true) })} /><Button kind="light" title="Cancel" onPress={() => close(false)} /></View></>
}
function Ideas({ close }: { close: (saved: boolean) => void }) {
  const q = useLoad<Idea[]>('planner/suggest/'), [off, setOff] = useState<number[]>([]), act = useAct()
  if (!q.data) return q.error ? <Note>{q.error}</Note> : <Wait />
  const d = q.data
  return <><T bold style={{ fontSize: 23, lineHeight: 29 }}>A plan for the next two weeks</T>{d.length === 0 ? <T style={{ marginVertical: 12 }}>Nothing to add. You have planned for everything that is coming up.</T> : <><T muted style={{ marginVertical: 8 }}>Based on your tests, due dates and marks. Press the ones you do not want.</T>{d.map((x, i) => { const on = !off.includes(i); return <Line key={i} first={i === 0} icon={on ? 'checkbox' : 'square-outline'} title={`${x.subject}: ${x.topic}`} sub={`${day(x.date, { weekday: 'long', day: 'numeric', month: 'short' })} at ${x.start.slice(0, 5)}. ${x.why}.`} onPress={() => setOff(on ? [...off, i] : off.filter((k) => k !== i))} /> })}<Wrong text={act.error} /></>}
    <View style={{ gap: 9, marginTop: 16 }}>{d.length > 0 && <Button kind="violet" title={`Add ${d.length - off.length} to my plan`} busy={act.busy} disabled={off.length === d.length} onPress={() => void act.run(() => api('planner/', 'POST', d.filter((_, i) => !off.includes(i)).map(({ why: _why, ...x }) => x))).then((ok) => { if (ok) close(true) })} />}<Button kind="light" title="Back" onPress={() => close(false)} /></View></>
}

// ---------- practice ----------

type Item = { id: string; subject: string; test: string; topic: string; prompt: string; options: string[]; correct: number; explanation: string }
type Reply = { topic: { name: string; before: number; now: number } | null; lesson: { id: string; title: string } | null }
export function Practice({ subject = '', go }: { subject?: string; go: Go }) {
  const q = useLoad<Item[]>(`me/practice/${subject && `?subject=${encodeURIComponent(subject)}`}`), [round, setRound] = useState(0)
  return <Page q={q}>{(d) => <><T muted style={{ marginBottom: 12 }}>Questions you missed in earlier tests{subject && ` in ${subject}`}. Nothing here counts for marks, and only you see your answers.</T>{d.length === 0 ? <Box><T>Nothing to practise yet. Questions you miss in a test appear here after your teacher releases the results.</T></Box> : <Run key={round} items={d} go={go} again={() => void q.again().then(() => setRound(round + 1))} />}</>}</Page>
}
function Run({ items, go, again }: { items: Item[]; go: Go; again: () => void }) {
  const [list] = useState(items), [at, setAt] = useState(0), [choice, setChoice] = useState<number | null>(null), [shown, setShown] = useState(false), [right, setRight] = useState(0), [r, setR] = useState<Reply | null>(null), q = list[at], good = !!q && choice === q.correct
  if (!q) return <Box color={C.blue}><T bold style={{ fontSize: 42, lineHeight: 50, textAlign: 'center' }}>{right} of {list.length}</T><T style={{ textAlign: 'center', marginBottom: 14 }}>{right === list.length ? 'All correct. You have closed these gaps.' : 'Good practice. Try again, or ask Rene about the ones you missed.'}</T><Button title="Practise again" onPress={again} /></Box>
  return <><View style={{ flexDirection: 'row', marginBottom: 8, gap: 10, alignItems: 'center' }}><Badge text={`Question ${at + 1} of ${list.length}`} /><T small muted style={{ flex: 1 }}>{q.subject}{q.topic && `: ${q.topic}`}</T></View><T bold style={{ fontSize: 20, lineHeight: 27, marginBottom: 14 }}>{q.prompt}</T>
    {q.options.map((o, i) => <Option key={i} index={i} text={o} on={choice === i} disabled={shown} mark={shown ? i === q.correct ? 'right' : i === choice ? 'wrong' : undefined : undefined} onPress={() => setChoice(i)} />)}
    {shown && <View accessibilityLiveRegion="polite" style={{ gap: 10, marginBottom: 14 }}><T bold style={{ fontSize: 18, color: good ? C.good : C.bad }}>{good ? 'Correct' : `Not yet. The right answer is ${'ABCDEFGH'[q.correct]}.`}</T>{!!q.explanation && <View style={{ backgroundColor: C.blue, borderRadius: 14, padding: 13 }}><T><T bold>Why: </T>{q.explanation}</T></View>}{r?.topic && <T>{r.topic.name}: <T bold>{r.topic.now === r.topic.before ? `${r.topic.now}%` : `${r.topic.before}% to ${r.topic.now}%`}</T> when practice is counted. Your marks stay the same.</T>}
      {r?.lesson && <Button kind="light" icon="book-outline" title={`Lesson: ${r.lesson.title}`} onPress={() => go({ to: 'lesson', id: r.lesson!.id })} />}{!good && <Button kind="light" icon="chatbubble-ellipses-outline" title="Ask Rene to explain" onPress={() => go({ to: 'rene', subject: q.subject, ask: `Please explain this question to me: ${q.prompt}` })} />}</View>}
    {shown ? <Button title={at + 1 < list.length ? 'Next question' : 'See how I did'} onPress={() => { setAt(at + 1); setChoice(null); setShown(false); setR(null) }} /> : <Button kind="violet" title="Check my answer" disabled={choice === null} onPress={() => { setShown(true); if (good) setRight(right + 1); void api<Reply>('me/practice/', 'POST', { question: q.id, choice }).then(setR).catch(() => {}) }} />}</>
}

// ---------- achievements ----------

const MEDAL: Record<string, IconName> = { first: 'checkmark-circle', ten: 'checkmark-done', run5: 'calendar', run20: 'calendar', study10: 'locate', rise10: 'trending-up', pass: 'ribbon', here: 'person' }
export function Achievements() {
  const q = useLoad<{ badges: { id: string; title: string; text: string; value: number; goal: number; unit: string; earned: boolean }[]; activity: { streak: number; best: number }; notes: { id: string; text: string; date: string }[] }>('me/achievements/')
  return <Page q={q}>{(d) => <><Box color={C.ink}><View style={{ flexDirection: 'row' }}>{[[d.activity.streak, 'learning days in a row'], [d.badges.filter((b) => b.earned).length, `of ${d.badges.length} badges`]].map(([n, t]) => <View key={t} style={{ flex: 1 }}><T bold style={{ color: C.white, fontSize: 42, lineHeight: 50 }}>{n}</T><T small style={{ color: C.white }}>{t}</T></View>)}</View><T small style={{ color: '#d4d6de', marginTop: 10 }}>You only compete with yourself here. Your classmates cannot see this page.</T></Box>
    {d.badges.map((b) => <View key={b.id} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 9 }}><View style={{ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: b.earned ? C.violet : C.canvas }}><Icon name={b.earned ? MEDAL[b.id] ?? 'checkmark-circle' : 'lock-closed'} size={25} color={b.earned ? C.white : C.muted} /></View><View style={{ flex: 1, gap: 3 }}><T bold>{b.title}</T><T small muted>{b.text}</T>{!b.earned && <><Bar value={(100 * b.value) / b.goal} /><T small muted>{b.value}{b.unit === '%' && '%'} of {b.goal}{b.unit === '%' ? '%' : b.unit && ` ${b.unit}`}</T></>}</View></View>)}
    {d.notes.length > 0 && <View style={{ marginTop: 14 }}><Box title="From your teachers" color={C.pink}>{d.notes.map((n, i) => <Line key={n.id} first={i === 0} title={n.text} sub={day(n.date)} />)}</Box></View>}</>}</Page>
}
