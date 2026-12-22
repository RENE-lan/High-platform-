import { useEffect, useState } from 'react'
import { Alert, BackHandler, Image, Pressable, ScrollView, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, day, fromNow, schoolOf, signOut, useApp, when, type Page as List } from './api'
import { fetched } from './files'
import { ReportPage } from './Learning'
import { screenFor, useAct, useLoad, type Route } from './load'
import { MyBehaviour } from './Behaviour'
import { Calendar, Notifications } from './School'
import { NewsPage } from './Centre'
import { ActivityCard, Badge, Bar, Box, Button, C, Choice, Field, Icon, Line, Note, Page, T, Wait, Wrap, Wrong, band, sure, type ActivityProgress, type IconName } from './ui'

type Child = { id: string; name: string; class_name: string; student_id: string; photo: string | null; attendance: number | null; latest: { date: string; status: string } | null; average: number | null; owing: number; overdue: number }
type Update = { id: string; student: string; student_name: string; label: string; text: string; urgent: boolean; seen_at: string | null; created_at: string; author_name: string }
type Detail = {
  student: { id: string; name: string; class_name: string; student_id: string; photo: string | null }
  attendance: { absent: number; late: number; period: { name: string; days: number; present: number; rate: number | null }; history: { date: string; status: string }[] }
  academics: { average: number | null; passed: number; total: number; pass_mark: number; subjects: { name: string; average: number; grade: string; level: number; passed: boolean; pass_mark: number; change: number | null }[]; results: { attempt: string; title: string; subject: string; date: string; percent: number }[] }
  homework: { id: string; title: string; subject: string; due_at: string; state: string; awarded: number | null; marks: number }[]
  fees: { billed: number; balance: number; overdue: number; invoices: { id: string; reference: string; description: string; amount: number; balance: number; due_date: string }[] }
}
type Activity = { id: string; name: string; description: string; weekday: number | null; start: string | null; end: string | null; place: string; leader_name: string; mine: { student: string; name: string; status: string; progress?: ActivityProgress | null }[] }
type Request = { id: string; student_name: string; kind: string; text: string; created_at: string; reply: string; replied_by_name: string; replied_at: string | null }
type PRoute = { to: 'child'; id: string; part?: Part } | { to: 'report'; id: string } | { to: 'page'; page: 'updates' | 'messages' | 'activities' | 'announcements' | 'calendar' | 'notifications' | 'account' | 'reports' | 'behaviour' }
type Part = 'attendance' | 'results' | 'homework' | 'fees'
type PGo = (r: PRoute) => void
type Tab = 'home' | 'updates' | 'messages' | 'notices' | 'more'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const useMoney = () => { const code = schoolOf(useApp().session)?.currency || 'ZAR'; return (v: number) => { try { return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: code }).format(v) } catch { return `${code} ${v.toFixed(2)}` } } }
const initials = (n: string) => n.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

/** The child's photo when the school has one, otherwise the initials. */
function Face({ name, photo, size = 56 }: { name: string; photo: string | null; size?: number }) {
  const [uri, setUri] = useState('')
  useEffect(() => { if (photo) void fetched(photo, 'photo.jpg').then(setUri).catch(() => {}) }, [photo])
  return uri ? <Image source={{ uri }} accessibilityLabel={`Photo of ${name}`} style={{ width: size, height: size, borderRadius: size / 2 }} /> : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: size / 3 }}>{initials(name)}</T></View>
}
const Head = ({ title, more, onMore }: { title: string; more?: string; onMore?: () => void }) => <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}><T bold accessibilityRole="header" style={{ fontSize: 19 }}>{title}</T>{!!more && <T bold accessibilityRole="button" onPress={onMore} style={{ color: C.violet, fontSize: 15, paddingVertical: 4, paddingLeft: 12 }}>{more}</T>}</View>

// ---------- home ----------

function Home({ go, name, unread, setChild, child }: { go: PGo; name: string; unread: number; child: string; setChild: (id: string) => void }) {
  const q = useLoad<Child[]>('family/'), feed = useLoad<{ updates: Update[] }>('family/updates/'), acts = useLoad<Activity[]>('activities/'), money = useMoney(), hour = new Date().getHours(), act = useAct()
  const kids = q.data ?? [], k = kids.find((c) => c.id === child) ?? kids[0], ask = (acts.data ?? []).reduce((n, a) => n + a.mine.filter((m) => m.status === 'consent').length, 0)
  const urgent = (feed.data?.updates ?? []).filter((u) => u.urgent && !u.seen_at), latest = [...urgent, ...(feed.data?.updates ?? []).filter((u) => !(u.urgent && !u.seen_at))].slice(0, 3)
  const GRID: [string, IconName, () => void, number][] = k ? [['Attendance', 'calendar-clear-outline', () => go({ to: 'child', id: k.id, part: 'attendance' }), 0], ['Results', 'stats-chart-outline', () => go({ to: 'child', id: k.id, part: 'results' }), 0], ['Homework', 'clipboard-outline', () => go({ to: 'child', id: k.id, part: 'homework' }), 0], ['Fees', 'wallet-outline', () => go({ to: 'child', id: k.id, part: 'fees' }), k.overdue > 0 ? 1 : 0],
    ['Reports', 'document-text-outline', () => go({ to: 'page', page: 'reports' }), 0], ['Activities', 'people-outline', () => go({ to: 'page', page: 'activities' }), ask], ['Messages', 'chatbubbles-outline', () => go({ to: 'page', page: 'messages' }), 0], ['Calendar', 'calendar-outline', () => go({ to: 'page', page: 'calendar' }), 0]] : []
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32 }}>
    <T bold accessibilityRole="header" style={{ fontSize: 21, lineHeight: 27 }}>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, {name.split(' ')[0]}</T><T small muted style={{ marginBottom: 16 }}>{new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
    {q.error ? <Note>{q.error}</Note> : !q.data ? <Wait /> : kids.length === 0 ? <Box><T>No children are linked to your account yet. Please ask the school office.</T></Box> : <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ marginHorizontal: -16 }} contentInset={{ left: 16, right: 16 }}><View style={{ width: 6 }} />{kids.map((c) => { const on = c.id === k!.id; return <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${c.name}, ${c.class_name}`} onPress={() => setChild(c.id)} style={{ width: kids.length === 1 ? 358 : 150, alignItems: kids.length === 1 ? 'flex-start' : 'center', flexDirection: kids.length === 1 ? 'row' : 'column', gap: 10, padding: 14, borderRadius: 20, borderWidth: 2, borderColor: on ? C.violet : C.line, backgroundColor: on ? '#f1edff' : C.white }}><Face name={c.name} photo={c.photo} /><View style={{ alignItems: kids.length === 1 ? 'flex-start' : 'center' }}><T bold numberOfLines={1}>{c.name}</T><T small muted>{c.class_name}</T></View></Pressable> })}<View style={{ width: 6 }} /></ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${k!.name}`} onPress={() => go({ to: 'child', id: k!.id })} style={({ pressed }) => ({ backgroundColor: C.ink, borderRadius: 22, paddingVertical: 18, marginTop: 14, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 }}><T bold style={{ color: C.white, fontSize: 17 }}>{k!.name.split(' ')[0]} at a glance</T><T bold style={{ color: '#c9b8ff', fontSize: 15 }}>Open</T></View>
        <View style={{ flexDirection: 'row', paddingHorizontal: 8 }}>{([[k!.average === null ? '-' : `${k!.average}%`, 'average'], [k!.attendance === null ? '-' : `${Math.round(k!.attendance)}%`, 'attendance'], [k!.owing > 0 ? money(k!.owing) : 'Paid', 'fees owing']] as const).map(([v, l], i) => <View key={l} style={{ flex: 1, paddingHorizontal: 12, borderRightWidth: i < 2 ? 1 : 0, borderColor: 'rgba(255,255,255,0.18)' }}><T bold numberOfLines={1} adjustsFontSizeToFit style={{ color: C.white, fontSize: 20, lineHeight: 26 }}>{v}</T><T small style={{ color: '#c8cad3' }}>{l}</T></View>)}</View>
        {k!.latest && <T small style={{ color: k!.latest.status === 'absent' ? '#ffb4bf' : '#c8cad3', paddingHorizontal: 20, marginTop: 14 }}>Last register: {k!.latest.status} on {day(k!.latest.date, { weekday: 'long', day: 'numeric', month: 'short' })}</T>}</Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, marginHorizontal: -4 }}>{GRID.map(([label, icon, open, count]) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={count ? `${label}, ${count} waiting` : label} onPress={open} style={{ width: '25%', alignItems: 'center', paddingVertical: 8, gap: 7 }}>{({ pressed }) => <><View style={{ width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.blue : C.canvas }}><Icon name={icon} size={24} />{count > 0 && <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}><T bold style={{ color: C.white, fontSize: 11, lineHeight: 14 }}>{count}</T></View>}</View><T small numberOfLines={1} style={{ fontSize: 13 }}>{label}</T></>}</Pressable>)}</View>
      {ask > 0 && <Box color={C.pink}><T bold>{ask === 1 ? 'An activity needs your permission' : `${ask} activities need your permission`}</T><View style={{ marginTop: 10, flexDirection: 'row' }}><Button title="Look now" onPress={() => go({ to: 'page', page: 'activities' })} /></View></Box>}
      <Head title="Latest from school" more={unread ? `All (${unread} new)` : 'All'} onMore={() => go({ to: 'page', page: 'updates' })} />
      {!feed.data ? <Wait /> : latest.length === 0 ? <Box><T muted>Nothing yet. You will read here when something happens at school.</T></Box> : <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 14 }}>{latest.map((u, i) => <UpdateRow key={u.id} u={u} first={i === 0} busy={act.busy} seen={() => void act.run(async () => { await api('family/updates/', 'POST', { seen: [u.id] }); await feed.again() })} />)}</View>}<Wrong text={act.error} /></>}
  </ScrollView>
}

function UpdateRow({ u, first, seen, busy }: { u: Update; first?: boolean; seen: () => void; busy: boolean }) {
  const must = u.urgent && !u.seen_at
  return <View style={{ paddingVertical: 13, borderTopWidth: first ? 0 : 1, borderColor: C.line, gap: 4 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{must ? <Badge text="urgent" tone="bad" /> : !u.seen_at && <View accessibilityLabel="new" style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.violet }} />}<T small bold style={{ flex: 1 }} numberOfLines={1}>{u.student_name}</T><T small muted>{fromNow(u.created_at)}</T></View>
    <T small muted>{u.label}{u.author_name ? `, from ${u.author_name}` : ''}</T><T>{u.text}</T>{must && <View style={{ flexDirection: 'row', marginTop: 6 }}><Button icon="checkmark" title="I have read this" busy={busy} onPress={seen} /></View>}</View>
}

// ---------- one child ----------

const PARTS: [Part, string][] = [['attendance', 'Attendance'], ['results', 'Results'], ['homework', 'Homework'], ['fees', 'Fees']]
const STATUS: Record<string, [string, string]> = { present: ['Present', C.good], absent: ['Absent', C.bad], late: ['Late', '#c27803'], excused: ['Excused', C.muted] }
function ChildPage({ id, part: first = 'attendance', go }: { id: string; part?: Part; go: PGo }) {
  const q = useLoad<Detail>(`family/${id}/`), [part, setPart] = useState<Part>(first), money = useMoney(), reports = useLoad<{ id: string; student: string; term: string; average: number | null }[]>('my-reports/')
  return <Page q={q}>{(d) => { const a = d.attendance, m = d.academics, rate = a.period.rate; return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 }}><Face name={d.student.name} photo={d.student.photo} size={62} /><View style={{ flex: 1 }}><T bold style={{ fontSize: 22, lineHeight: 28 }}>{d.student.name}</T><T muted>{d.student.class_name}, student ID {d.student.student_id}</T></View></View>
    <View style={{ flexDirection: 'row', backgroundColor: C.canvas, borderRadius: 22, padding: 4, marginBottom: 16 }}>{PARTS.map(([k, t]) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: part === k }} onPress={() => setPart(k)} style={{ flex: 1, minHeight: 40, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: part === k ? C.white : 'transparent' }}><T bold={part === k} style={{ fontSize: 14 }}>{t}</T></Pressable>)}</View>
    {part === 'attendance' && <><Box><T bold style={{ fontSize: 30, lineHeight: 36 }}>{rate === null ? 'No registers yet' : `${Math.round(rate)}%`}</T><T muted style={{ marginBottom: 10 }}>{a.period.name}: in class {a.period.present} of {a.period.days} school days</T>{rate !== null && <Bar value={rate} color={rate < 80 ? C.bad : rate < 90 ? '#c27803' : C.good} />}<View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}><Badge text={`${a.absent} absent`} tone={a.absent ? 'bad' : 'plain'} /><Badge text={`${a.late} late`} tone={a.late ? 'warn' : 'plain'} /></View></Box>
      <Box title="Recent registers">{a.history.length === 0 ? <T muted>No registers yet.</T> : a.history.slice(0, 15).map((h, i) => <Line key={h.date} first={i === 0} title={day(h.date, { weekday: 'long', day: 'numeric', month: 'short' })} right={<T bold style={{ color: STATUS[h.status]?.[1] ?? C.ink }}>{STATUS[h.status]?.[0] ?? h.status}</T>} />)}</Box><T small muted>If your child was absent, the office may ask you for a reason. Send it under Messages.</T></>}
    {part === 'results' && <>{m.total > 0 && <View style={{ flexDirection: 'row', gap: 10, marginBottom: 13 }}>{[[`${m.passed} of ${m.total}`, 'subjects passed', C.blue], [m.average === null ? '-' : `${m.average}%`, 'average', C.pink]].map(([v, l, c]) => <View key={l} style={{ flex: 1, backgroundColor: c, borderRadius: 18, padding: 14 }}><T bold style={{ fontSize: 24, lineHeight: 30 }}>{v}</T><T small>{l}</T></View>)}</View>}
      <Box title="Subjects">{m.subjects.length === 0 ? <T muted>No released marks yet.</T> : m.subjects.map((s, i) => <View key={s.name} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.line, gap: 5 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T bold style={{ flex: 1 }}>{s.name}</T><T bold style={{ color: band(s.average, s.pass_mark) }}>{s.average}%</T></View><Bar value={s.average} color={band(s.average, s.pass_mark)} /><T small muted>Level {s.level}, {s.grade}. {s.passed ? 'Passed' : `Below the pass mark of ${s.pass_mark}%`}{s.change ? `. ${s.change > 0 ? 'Up' : 'Down'} ${Math.abs(s.change)} points since the test before` : ''}</T></View>)}</Box>
      {m.results.length > 0 && <Box title="Latest tests">{m.results.slice(0, 8).map((r, i) => <Line key={r.attempt} first={i === 0} title={r.title} sub={`${r.subject}, ${day(r.date)}`} right={<T bold>{r.percent}%</T>} />)}</Box>}
      {(reports.data ?? []).filter((r) => r.student === id).map((r) => <Line key={r.id} icon="document-text-outline" title={`Term report: ${r.term}`} right={<Icon name="chevron-forward" size={18} color={C.muted} />} onPress={() => go({ to: 'report', id: r.id })} />)}</>}
    {part === 'homework' && <Box>{d.homework.length === 0 ? <T muted>No homework set.</T> : d.homework.map((h, i) => <Line key={h.id} first={i === 0} title={h.title} sub={`${h.subject}. Due ${when(h.due_at)}`} right={h.awarded !== null ? <T bold>{Math.round((100 * h.awarded) / h.marks)}%</T> : <Badge text={h.state} tone={h.state === 'missing' ? 'bad' : h.state.startsWith('handed') ? 'good' : 'plain'} />} />)}</Box>}
    {part === 'fees' && <><Box color={d.fees.overdue > 0 ? C.pink : C.blue}><T small>Still to pay</T><T bold style={{ fontSize: 32, lineHeight: 38 }}>{money(d.fees.balance)}</T><T small>Billed this year {money(d.fees.billed)}{d.fees.overdue > 0 ? `. Overdue ${money(d.fees.overdue)}` : ''}</T></Box>
      <Box title="Statements">{d.fees.invoices.length === 0 ? <T muted>No statements yet.</T> : d.fees.invoices.map((v, i) => <Line key={v.id} first={i === 0} title={`${v.reference}  ${v.description}`} sub={`${money(v.amount)}, due ${day(v.due_date)}`} right={<Badge text={v.balance > 0 ? Date.parse(v.due_date) < Date.now() ? 'overdue' : 'to pay' : 'paid'} tone={v.balance > 0 ? Date.parse(v.due_date) < Date.now() ? 'bad' : 'warn' : 'good'} />} />)}</Box><T small muted>Pay the school by EFT with the reference on the statement. Payments can take a few days to show here.</T></>}</> }}</Page>
}

// ---------- updates, messages, activities, reports, account ----------

function Updates() {
  const q = useLoad<{ updates: Update[] }>('family/updates/'), act = useAct(), mark = (ids: string[]) => void act.run(async () => { await api('family/updates/', 'POST', { seen: ids }); await q.again() })
  return <Page q={q}>{(d) => { const fresh = d.updates.filter((u) => !u.seen_at && !u.urgent).map((u) => u.id); return <>{fresh.length > 0 && <View style={{ flexDirection: 'row', marginBottom: 10 }}><Button kind="light" title={`Mark ${fresh.length} as read`} busy={act.busy} onPress={() => mark(fresh)} /></View>}<Wrong text={act.error} />
    {d.updates.length === 0 ? <Box><T muted>Nothing yet. You will read here when something happens at school.</T></Box> : <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 14 }}>{d.updates.map((u, i) => <UpdateRow key={u.id} u={u} first={i === 0} busy={act.busy} seen={() => mark([u.id])} />)}</View>}</> }}</Page>
}

function Messages() {
  const q = useLoad<List<Request>>('requests/?page=1'), kids = useLoad<Child[]>('family/'), [open, setOpen] = useState(false), [about, setAbout] = useState(''), [kind, setKind] = useState('question'), [text, setText] = useState(''), act = useAct()
  const send = () => void act.run(async () => { await api('requests/', 'POST', { student: about || kids.data?.[0]?.id, kind, text: text.trim() }); setText(''); setOpen(false); await q.again() })
  return <Page q={q}>{(d) => <>{open ? <Box title="Message the school">{(kids.data?.length ?? 0) > 1 && <><T bold style={{ marginBottom: 7 }}>About</T><Wrap>{kids.data!.map((k) => <Choice key={k.id} title={k.name} on={(about || kids.data![0].id) === k.id} onPress={() => setAbout(k.id)} />)}</Wrap><View style={{ height: 14 }} /></>}
      <T bold style={{ marginBottom: 7 }}>Type</T><Wrap><Choice title="Question" on={kind === 'question'} onPress={() => setKind('question')} /><Choice title="Ask for a meeting" on={kind === 'meeting'} onPress={() => setKind('meeting')} /></Wrap><View style={{ height: 14 }} />
      <Field label="Message" value={text} onChangeText={setText} multiline maxLength={2000} placeholder={kind === 'meeting' ? 'Which days and times suit you?' : 'Your question'} style={{ minHeight: 130, textAlignVertical: 'top', paddingTop: 13 }} />
      <Wrong text={act.error} /><View style={{ gap: 9 }}><Button kind="violet" title="Send" busy={act.busy} disabled={text.trim().length < 3} onPress={send} /><Button kind="light" title="Cancel" onPress={() => setOpen(false)} /></View></Box> : <View style={{ flexDirection: 'row', marginBottom: 12 }}><Button icon="create-outline" title="New message" onPress={() => setOpen(true)} /></View>}
    {d.count === 0 ? <Box><T muted>No messages yet. Ask the school a question or ask for a meeting.</T></Box> : d.results.map((r) => <Box key={r.id}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}><T bold style={{ flex: 1 }}>{r.student_name}</T><Badge text={r.kind === 'meeting' ? 'meeting' : 'question'} tone={r.kind === 'meeting' ? 'warn' : 'plain'} /></View><T small muted style={{ marginBottom: 6 }}>{when(r.created_at)}</T><T>{r.text}</T>
      {r.reply ? <View style={{ backgroundColor: C.canvas, borderRadius: 14, padding: 12, marginTop: 10 }}><T small muted>{r.replied_by_name}, {when(r.replied_at!)}</T><T>{r.reply}</T></View> : <T small muted style={{ marginTop: 8 }}>Waiting for a reply</T>}</Box>)}</>}</Page>
}

function Activities() {
  const q = useLoad<Activity[]>('activities/'), act = useAct(), time = (a: Activity) => a.weekday === null ? '' : `${DAYS[a.weekday]}s${a.start && a.end ? `, ${a.start.slice(0, 5)} to ${a.end.slice(0, 5)}` : ''}`
  const answer = (a: Activity, student: string, agrees: boolean) => void act.run(async () => { await api(`activities/${a.id}/consent/`, 'POST', { student, agrees }); await q.again() })
  return <Page q={q}>{(all) => { const rows = all.flatMap((a) => a.mine.filter((m) => m.status !== 'left').map((m) => ({ a, m }))), ask = rows.filter((r) => r.m.status === 'consent'), other = rows.filter((r) => r.m.status !== 'consent'); return <><Wrong text={act.error} />
    {ask.map(({ a, m }) => <Box key={a.id + m.student} color={C.pink}><T bold style={{ fontSize: 18 }}>{m.name} would like to join {a.name}</T>{!!a.description && <T style={{ marginTop: 6 }}>{a.description}</T>}<T small style={{ marginTop: 6 }}>{[time(a), a.place, a.leader_name && `with ${a.leader_name}`].filter(Boolean).join(', ')}</T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}><Button icon="checkmark" title={`Yes, ${m.name.split(' ')[0]} may join`} busy={act.busy} onPress={() => answer(a, m.student, true)} /><Button kind="light" title="No" disabled={act.busy} onPress={() => sure(`Say no to ${a.name}?`, `${m.name} will not join this activity.`, 'Say no', () => answer(a, m.student, false))} /></View></Box>)}
    <Box title="What your children do">{other.length === 0 ? <T muted>{ask.length ? 'Nothing yet.' : 'Your children have not chosen an activity yet. They choose it themselves in the app.'}</T> : other.map(({ a, m }, i) => m.status === 'joined' && m.progress ? <ActivityCard key={a.id + m.student} name={a.name} who={m.name} p={m.progress} /> : <Line key={a.id + m.student} first={i === 0} title={`${m.name}: ${a.name}`} sub={[time(a), a.place].filter(Boolean).join(', ')} right={<Badge text={m.status === 'joined' ? 'joined' : 'waiting list'} tone={m.status === 'joined' ? 'good' : 'plain'} />} />)}</Box></> }}</Page>
}

function Reports({ go }: { go: PGo }) {
  const q = useLoad<{ id: string; name: string; term: string; average: number | null; passed: number; subjects: unknown[] }[]>('my-reports/')
  return <Page q={q}>{(d) => d.length === 0 ? <Box><T muted>No term reports yet. You will see them here when the school releases them.</T></Box> : <Box>{d.map((r, i) => <Line key={r.id} first={i === 0} icon="document-text-outline" title={`${r.name}: ${r.term}`} sub={`${r.passed} of ${r.subjects.length} subjects passed`} right={<T bold>{r.average === null ? '' : `${r.average}%`}</T>} onPress={() => go({ to: 'report', id: r.id })} />)}</Box>}</Page>
}

function Account() {
  const { session } = useApp(), [old, setOld] = useState(''), [fresh, setFresh] = useState(''), [saved, setSaved] = useState(false), act = useAct()
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6 }}><Box><T bold style={{ fontSize: 19 }}>{session?.user?.name}</T><T muted>Parent or guardian at {schoolOf(session)?.name}</T></Box>
    <Box title="Change password">{saved ? <T bold style={{ color: C.good }}>Your password has been changed. Other devices have been signed out.</T> : <><Field label="Current password" value={old} onChangeText={setOld} secureTextEntry autoCapitalize="none" autoComplete="current-password" /><Field label="New password (at least 10 characters)" value={fresh} onChangeText={setFresh} secureTextEntry autoCapitalize="none" autoComplete="new-password" /><Wrong text={act.error} /><Button title="Change password" busy={act.busy} disabled={!old || fresh.length < 10} onPress={() => void act.run(async () => { await api('password/', 'POST', { current: old, new: fresh }); setSaved(true); setOld(''); setFresh('') })} /></>}</Box>
    <T small muted>To choose which emails you get, use the platform on a computer.</T></ScrollView>
}

const MORE: [PRoute['to'] extends string ? 'reports' | 'activities' | 'behaviour' | 'calendar' | 'account' : never, string, IconName][] = [['reports', 'Term reports', 'document-text-outline'], ['behaviour', 'Behaviour', 'shield-outline'], ['activities', 'Activities', 'people-outline'], ['calendar', 'Calendar', 'calendar-outline'], ['account', 'My account', 'person-circle-outline']]
function More({ go }: { go: PGo }) {
  const leave = async () => { try { await signOut() } catch { Alert.alert('Not signed out', 'Signing out needs a connection. Please try again later.') } }
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 9 }}>{MORE.map(([page, title, icon]) => <Pressable key={page} accessibilityRole="button" onPress={() => go({ to: 'page', page })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 56, paddingHorizontal: 15, borderRadius: 17, backgroundColor: pressed ? C.blue : C.canvas })}><Icon name={icon} /><T bold style={{ flex: 1 }}>{title}</T><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable>)}
    <View style={{ marginTop: 10 }}><Button title="Sign out" onPress={() => sure('Sign out?', 'You need your email and password to come back.', 'Sign out', () => void leave())} /></View></ScrollView>
}

// ---------- the frame ----------

const TABS: [Tab, string, IconName, IconName][] = [['home', 'Home', 'home-outline', 'home'], ['updates', 'Updates', 'newspaper-outline', 'newspaper'], ['messages', 'Messages', 'chatbubbles-outline', 'chatbubbles'], ['notices', 'Notices', 'megaphone-outline', 'megaphone'], ['more', 'More', 'menu-outline', 'menu']]
const TITLE: Record<string, string> = { updates: 'Updates', messages: 'Messages', notices: 'Notices', more: 'More', activities: 'Activities', calendar: 'Calendar', notifications: 'Notifications', account: 'My account', reports: 'Term reports', behaviour: 'Behaviour', announcements: 'Notices', report: 'Term report', child: '' }

export default function Parent() {
  const { session } = useApp(), [tab, setTab] = useState<Tab>('home'), [stack, setStack] = useState<PRoute[]>([]), [child, setChild] = useState(''), top = stack.at(-1), name = session!.user!.name, kids = useLoad<Child[]>('family/'), notes = useLoad<{ unread: number }>('notifications/', 60_000), feed = useLoad<{ updates: Update[] }>('family/updates/', 60_000)
  const go: PGo = (r) => { if (r.to === 'page' && (r.page === 'updates' || r.page === 'messages')) { setStack([]); setTab(r.page) } else setStack((s) => [...s, r]) }, back = () => setStack((s) => s.slice(0, -1))
  /** Notifications and the calendar name pages of the platform. */
  const from = (r: Route) => { if (r.to === 'report') go({ to: 'report', id: r.id }); else if (r.to === 'page' && ['activities', 'announcements', 'calendar', 'notifications', 'account', 'behaviour'].includes(r.page)) go({ to: 'page', page: r.page as 'activities' }); else if (r.to === 'tab' && r.tab === 'home') { setStack([]); setTab('home') } }
  const fromLink = (link: string) => { if (link.startsWith('/updates')) go({ to: 'page', page: 'updates' }); else if (link.startsWith('/messages')) go({ to: 'page', page: 'messages' }); else if (link.startsWith('/family/')) go({ to: 'child', id: link.split('/')[2] }); else { const r = screenFor(link); if (r) from(r) } }
  useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length) { back(); return true } if (tab !== 'home') { setTab('home'); return true } return false }); return () => h.remove() }, [stack.length, tab])
  const unread = (feed.data?.updates ?? []).filter((u) => !u.seen_at).length, bell = notes.data?.unread ?? 0
  const title = top ? top.to === 'child' ? kids.data?.find((k) => k.id === top.id)?.name.split(' ')[0] ?? '' : TITLE[top.to === 'page' ? top.page : top.to] : tab === 'home' ? schoolOf(session)?.name ?? '' : TITLE[tab]
  const screen = (r: PRoute) => r.to === 'child' ? <ChildPage id={r.id} part={r.part} go={go} /> : r.to === 'report' ? <ReportPage id={r.id} /> : r.page === 'activities' ? <Activities /> : r.page === 'calendar' ? <Calendar go={from} /> : r.page === 'notifications' ? <NotificationsFor open={fromLink} /> : r.page === 'account' ? <Account /> : r.page === 'reports' ? <Reports go={go} /> : r.page === 'announcements' ? <NewsPage /> : r.page === 'behaviour' ? <MyBehaviour parent /> : r.page === 'updates' ? <Updates /> : <Messages />
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.white }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 54 }}>
      {!top && tab === 'home' ? <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Image source={require('../assets/seal.png')} style={{ width: 40, height: 40 }} /><View style={{ flex: 1 }}><T bold accessibilityRole="header" numberOfLines={1} style={{ fontSize: 17, lineHeight: 22 }}>{schoolOf(session)?.name}</T><T small muted>Parent portal</T></View></View> : <><View style={{ width: 88 }}>{top || tab !== 'home' ? <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => top ? back() : setTab('home')} style={{ width: 44, height: 44, justifyContent: 'center' }}><Icon name="chevron-back" size={28} /></Pressable> : <Image source={require('../assets/seal.png')} style={{ width: 38, height: 38 }} />}</View>
      <T bold accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>{title}</T></>}
      <View style={{ width: 88, flexDirection: 'row', justifyContent: 'flex-end' }}><Pressable accessibilityRole="button" accessibilityLabel="Calendar" onPress={() => go({ to: 'page', page: 'calendar' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="calendar-outline" size={24} /></Pressable>
        {!top && tab === 'home' && <Pressable accessibilityRole="button" accessibilityLabel={bell ? `Notifications, ${bell} unread` : 'Notifications'} onPress={() => go({ to: 'page', page: 'notifications' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="notifications-outline" size={24} />{bell > 0 && <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T bold style={{ color: C.white, fontSize: 11, lineHeight: 14 }}>{bell > 99 ? '99+' : bell}</T></View>}</Pressable>}</View></View>
    <View key={tab} style={{ flex: 1, display: top ? 'none' : 'flex' }}>{tab === 'home' ? <Home go={go} name={name} unread={unread} child={child} setChild={setChild} /> : tab === 'updates' ? <Updates /> : tab === 'messages' ? <Messages /> : tab === 'notices' ? <NewsPage /> : <More go={go} />}</View>
    {top && <View key={`${stack.length}${JSON.stringify(top)}`} style={{ flex: 1 }}>{screen(top)}</View>}
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line }}>{TABS.map(([k, label, icon, full]) => { const on = tab === k && !top, count = k === 'updates' ? unread : 0; return <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={count ? `${label}, ${count} new` : label} onPress={() => { setStack([]); setTab(k) }} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}><View><Icon name={on ? full : icon} size={23} color={on ? C.violet : C.ink} />{count > 0 && <View style={{ position: 'absolute', top: -4, right: -10, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T bold style={{ color: C.white, fontSize: 10, lineHeight: 13 }}>{count}</T></View>}</View><T numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, color: on ? C.violet : C.ink }}>{label}</T></Pressable> })}</View>
  </SafeAreaView>
}

/** The bell's list. Its links point at pages of the platform, so they are translated for this app. */
function NotificationsFor({ open }: { open: (link: string) => void }) {
  return <Notifications go={(r) => { if (r.to === 'page') open(`/${r.page}`); else if (r.to === 'report') open(`/report/${r.id}`); else if (r.to === 'tab') open('/') }} />
}
