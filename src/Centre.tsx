import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Svg, { Circle, Polyline } from 'react-native-svg'
import { api, day, fromNow, when, type LessonFile, type Me, type Page as List, type Subject } from './api'
import { openFile } from './files'
import { useAct, useLoad, type Go, type Route } from './load'
import { Badge, Bar, Box, Button, C, Choice, Field, Icon, Line, Page, T, Wrap, Wrong, band, subjectIcon, type IconName } from './ui'

/* ------------------------------------------------------------------ shared */

type Next = { kind: 'test' | 'assignment'; id: string; title: string; subject: string; at: string; open?: boolean }
type Advice = { subject: string; minutes: number; kind: 'practice' | 'deadline'; why: string; title: string; link: string }
type Course = Subject & { lessons?: number; lessons_done?: number; history: number[]; weak_topics?: { topic: string; percent: number }[]; upcoming?: Next[]; declining?: boolean; resources?: number }
type MeMore = Omit<Me, 'subjects'> & {
  subjects: Course[]; average: number | null; class_name: string; attendance: number | null; period?: { name: string; days: number; present: number }
  coming: Next[]; average_history?: number[]; average_change?: number | null; struggling?: string[]
}
const nextRoute = (n: Next): Route => n.kind === 'test' ? { to: 'page', page: 'exams' } : { to: 'assignment', id: n.id }
const linkRoute = (link: string): Route => link.startsWith('/practice') ? { to: 'practice', subject: decodeURIComponent(link.split('subject=')[1] ?? '') } : link.startsWith('/assignments/') ? { to: 'assignment', id: link.split('/')[2]! } : { to: 'page', page: 'exams' }
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' }
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
const hm = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`

export const Ring = ({ part, size = 96, children }: { part: number; size?: number; children: ReactNode }) => {
  const r = 40, c = 2 * Math.PI * r
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx="50" cy="50" r={r} stroke={C.line} strokeWidth="10" fill="none" />
      <Circle cx="50" cy="50" r={r} stroke={C.violet} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${c}`} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, part)))} /></Svg>{children}</View>
}
const Spark = ({ values }: { values: number[] }) => {
  if (values.length < 2) return null
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1
  return <Svg width={84} height={30}><Polyline points={values.map((v, i) => `${(i / (values.length - 1)) * 80 + 2},${28 - ((v - lo) / span) * 24}`).join(' ')} fill="none" stroke={C.white} strokeWidth="2" /></Svg>
}
const Stat = ({ label, value, note, icon, onPress }: { label: string; value: string; note: string; icon: IconName; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ width: '48.5%', borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 18, padding: 13, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Icon name={icon} size={18} color={C.violet} /><T small muted>{label}</T></View>
    <T bold style={{ fontSize: 24, lineHeight: 31 }}>{value}</T><T small muted numberOfLines={1}>{note}</T></Pressable>
)
const DateTile = ({ d }: { d: string }) => <View style={{ width: 46, alignItems: 'center', backgroundColor: C.canvas, borderRadius: 12, paddingVertical: 4 }}><T small muted style={{ fontSize: 11, lineHeight: 14 }}>{day(d, { month: 'short' }).toUpperCase()}</T><T bold style={{ fontSize: 17 }}>{day(d, { day: 'numeric' })}</T></View>
const AiTag = () => <View style={{ backgroundColor: '#fdf2da', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 }}><T bold style={{ fontSize: 11, lineHeight: 16, color: '#8f4a00' }}>AI</T></View>

/* --------------------------------------------------------------- Timetable */

type Slot = { id: string; weekday: number; start: string; end: string; subject: string; teacher_name: string; room: string }
type Row = { kind: 'lesson'; n: number; s: Slot } | { kind: 'break'; label: string; start: string; end: string }
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
function rows(slots: Slot[]): Row[] {
  const list = [...slots].sort((a, b) => a.start.localeCompare(b.start)), out: Row[] = []
  const gaps = list.slice(1).map((s, i) => ({ start: list[i]!.end, end: s.start, at: i })).filter((g) => mins(g.end) - mins(g.start) >= 15)
  const lunch = gaps.filter((g) => mins(g.end) >= 12 * 60).sort((a, b) => (mins(b.end) - mins(b.start)) - (mins(a.end) - mins(a.start)))[0]
  list.forEach((s, i) => { out.push({ kind: 'lesson', n: i + 1, s }); const g = gaps.find((x) => x.at === i); if (g) out.push({ kind: 'break', label: g === lunch ? 'Lunch' : 'Break', start: g.start, end: g.end }) })
  return out
}

export function MyTimetable({ go }: { go: Go }) {
  const wd = (new Date().getDay() + 6) % 7, [on, setOn] = useState(wd < 5 ? wd : 0), q = useLoad<Slot[]>('timetable/'), me = useLoad<MeMore>('me/'), work = useLoad<{ pending: number; overdue: number }>('assignments/mine/')
  const m = me.data, nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  return <Page q={q}>{(all) => <>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 9, marginBottom: 16 }}>
      <Stat label="Subjects" value={m ? String(m.subjects.length) : '--'} note={m ? `Class ${m.class_name}` : ''} icon="library-outline" onPress={() => go({ to: 'page', page: 'subjects' })} />
      <Stat label="Attendance" value={m?.attendance != null ? `${m.attendance}%` : '--'} note={m?.period ? `${m.period.present} of ${m.period.days} days` : 'This term'} icon="calendar-outline" onPress={() => go({ to: 'page', page: 'progress' })} />
      <Stat label="Assignments" value={work.data ? String(work.data.pending) : '--'} note={work.data?.overdue ? `to do, ${work.data.overdue} overdue` : 'to do'} icon="clipboard-outline" onPress={() => go({ to: 'tab', tab: 'work' })} />
      <Stat label="Average" value={m?.average != null ? `${m.average}%` : '--'} note={m?.average_change ? `${m.average_change > 0 ? '+' : ''}${m.average_change} in 30 days` : 'All subjects'} icon="trending-up-outline" onPress={() => go({ to: 'page', page: 'progress' })} />
    </View>
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>{DAYS.map((d, i) => <Pressable key={d} accessibilityRole="tab" accessibilityState={{ selected: on === i }} onPress={() => setOn(i)} style={{ flex: 1, minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on === i ? C.violet : C.canvas }}>
      <T bold style={{ color: on === i ? C.white : C.ink }}>{d}</T>{i === wd && <T small style={{ fontSize: 11, lineHeight: 14, color: on === i ? C.white : C.muted }}>Today</T>}</Pressable>)}</View>
    <Box pad={0}>{rows(all.filter((s) => s.weekday === on)).map((r, i) => r.kind === 'break'
      ? <View key={r.start} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, paddingVertical: 10, backgroundColor: C.canvas, borderTopWidth: i ? 1 : 0, borderColor: C.line }}><Icon name={r.label === 'Lunch' ? 'restaurant-outline' : 'cafe-outline'} size={18} color={C.muted} /><T bold small style={{ flex: 1 }}>{r.label}</T><T small muted>{r.start.slice(0, 5)} - {r.end.slice(0, 5)}</T></View>
      : <View key={r.s.id} style={{ flexDirection: 'row', gap: 12, padding: 15, borderTopWidth: i ? 1 : 0, borderColor: C.line, backgroundColor: on === wd && nowMin >= mins(r.s.start) && nowMin < mins(r.s.end) ? C.blue : C.white }}>
        <View style={{ width: 58 }}><T bold>P{r.n}</T><T small muted>{r.s.start.slice(0, 5)}</T><T small muted>{r.s.end.slice(0, 5)}</T></View>
        <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.canvas, alignItems: 'center', justifyContent: 'center' }}><Icon name={subjectIcon(r.s.subject)} /></View>
        <View style={{ flex: 1 }}><T bold>{r.s.subject}</T><T small muted>{r.s.teacher_name || 'Teacher not set'}</T><T small muted>{r.s.room || 'Room not set'}</T></View></View>)}
      {all.filter((s) => s.weekday === on).length === 0 && <T muted style={{ padding: 15 }}>No lessons on this day.</T>}</Box>
    {!!m?.coming.length && <Box title="Upcoming assessments">{m.coming.slice(0, 4).map((n, i) => <Pressable key={n.id} accessibilityRole="button" onPress={() => go(nextRoute(n))} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
      <DateTile d={n.at} /><View style={{ flex: 1 }}><T bold numberOfLines={1}>{n.title}</T><T small muted>{n.subject}</T></View><Badge text={n.kind === 'test' ? 'Test' : 'Assignment'} tone={n.kind === 'test' ? 'bad' : 'warn'} /></Pressable>)}</Box>}
    {!!m && <Box title="Learning progress"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 }}><Ring part={(m.average ?? 0) / 100} size={84}><T bold style={{ fontSize: 18 }}>{m.average == null ? '--' : `${Math.round(m.average)}%`}</T></Ring>
      <T small muted style={{ flex: 1 }}>{m.struggling?.length ? `${m.struggling.join(' and ')} need${m.struggling.length === 1 ? 's' : ''} attention.` : 'You are on track in every subject.'}</T></View>
      {m.subjects.filter((s) => s.average != null).map((s) => <View key={s.name} style={{ marginBottom: 10 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}><T small>{s.name}</T><T small bold style={{ color: band(s.average!, s.pass_mark) }}>{s.average}%</T></View><Bar value={s.average!} color={s.average! < s.pass_mark ? C.bad : C.violet} /></View>)}</Box>}
    <Box color={C.ink}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}><Icon name="chatbubble-ellipses-outline" color={C.white} /><T bold style={{ color: C.white, fontSize: 18 }}>Ask Rene</T><AiTag /></View>
      <T style={{ color: C.white, marginBottom: 12 }}>{m?.struggling?.length ? `Stuck on ${m.struggling[0]}? Rene explains it step by step.` : 'Your study copilot. Ask about any lesson.'}</T>
      <Button kind="violet" icon="arrow-forward" title="Ask Rene" onPress={() => go({ to: 'rene', subject: m?.struggling?.[0] })} /></Box>
  </>}</Page>
}

/* ------------------------------------- My Courses, My Plan, Announcements */

export function Centre({ tab: first, go }: { tab: 'courses' | 'plan' | 'news'; go: Go }) {
  const [tab, setTab] = useState(first), me = useLoad<MeMore>('me/'), news = useLoad<List<News>>('announcements/?page=1')
  const unread = news.data?.results.filter((n) => !n.read).length ?? 0
  return <Page q={me}>{(d) => <>
    <View style={{ backgroundColor: C.ink, borderRadius: 22, padding: 16, marginBottom: 12, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: '#2b2b33', alignItems: 'center', justifyContent: 'center' }}><T bold style={{ color: C.white, fontSize: 18 }}>{initials(d.name)}</T></View>
        <View style={{ flex: 1 }}><T small style={{ color: '#c9ccd4' }}>{greeting()},</T><T bold style={{ color: C.white, fontSize: 22, lineHeight: 28 }}>{d.name.split(' ')[0]}</T><T small style={{ color: '#c9ccd4' }}>{d.class_name}</T></View></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#24242b', borderRadius: 16, padding: 12 }}><View style={{ flex: 1 }}><T small style={{ color: '#c9ccd4' }}>Overall average</T><T bold style={{ color: C.white, fontSize: 26, lineHeight: 33 }}>{d.average == null ? 'None yet' : `${d.average}%`}</T></View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}><Spark values={d.average_history ?? []} />{d.average_change != null && <T small bold style={{ color: d.average_change < 0 ? '#ffb4c0' : '#a7e9c6' }}>{d.average_change > 0 ? '+' : ''}{d.average_change} points</T>}</View></View></View>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 6, backgroundColor: C.canvas, borderRadius: 16, padding: 4, marginBottom: 14 }}>
      {([['courses', 'Courses'], ['plan', 'Plan'], ['news', 'News']] as const).map(([k, label]) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={{ flex: 1, minHeight: 44, borderRadius: 12, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === k ? C.violet : 'transparent' }}>
        <T bold style={{ color: tab === k ? C.white : C.ink }}>{label}</T>{k === 'news' && unread > 0 && <View style={{ minWidth: 20, borderRadius: 10, backgroundColor: tab === k ? C.white : C.violet, paddingHorizontal: 5 }}><T small bold style={{ textAlign: 'center', color: tab === k ? C.violet : C.white, fontSize: 12 }}>{unread}</T></View>}</Pressable>)}</View>
    {tab === 'courses' ? <Courses d={d} go={go} /> : tab === 'plan' ? <Plan go={go} /> : <News again={news.again} />}
  </>}</Page>
}

function Courses({ d, go }: { d: MeMore; go: Go }) {
  if (!d.subjects.length) return <T muted>Your courses appear here once your timetable is ready.</T>
  const warn = (s: Course) => !!s.declining || (s.average != null && s.average < s.pass_mark)
  return <>{!!d.struggling?.length && <Box color={C.blue}><T><T bold>Rene: </T>{d.struggling.join(' and ')} need{d.struggling.length === 1 ? 's' : ''} attention. Your plan has extra practice.</T></Box>}
    {[...d.subjects].sort((a, b) => Number(warn(b)) - Number(warn(a)) || a.name.localeCompare(b.name)).map((s) => { const h = s.history, trend = h.length >= 2 ? Math.round((h[h.length - 1]! - h[h.length - 2]!) * 10) / 10 : null, part = s.lessons ? Math.round((100 * (s.lessons_done ?? 0)) / s.lessons) : 0
      return <View key={s.name} style={{ borderWidth: warn(s) ? 1.5 : 1, borderColor: warn(s) ? '#f1b9c1' : C.line, borderRadius: 20, padding: 15, marginBottom: 12, backgroundColor: C.white }}>
        <Pressable accessibilityRole="button" onPress={() => go({ to: 'subject', name: s.name })} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.canvas, alignItems: 'center', justifyContent: 'center' }}><Icon name={subjectIcon(s.name)} /></View>
          <View style={{ flex: 1 }}><T bold style={{ fontSize: 17 }}>{s.name}</T><T small muted numberOfLines={1}>{s.teachers.join(', ') || 'Teacher not set yet'}</T></View>
          <View style={{ alignItems: 'flex-end' }}><T bold style={{ fontSize: 21, lineHeight: 27, color: s.average == null ? C.muted : band(s.average, s.pass_mark) }}>{s.average == null ? '--' : `${s.average}%`}</T>{trend !== null && <T small bold style={{ color: trend < 0 ? C.bad : trend > 0 ? C.good : C.muted }}>{trend > 0 ? 'up ' : trend < 0 ? 'down ' : ''}{Math.abs(trend)}</T>}</View></Pressable>
        {warn(s) && <View style={{ flexDirection: 'row', gap: 8, backgroundColor: '#fde8ea', borderRadius: 12, padding: 10, marginTop: 12 }}><Icon name="trending-down-outline" size={18} color={C.bad} /><T small style={{ flex: 1, color: C.bad }}>{s.average != null && s.average < s.pass_mark ? `Below the pass mark of ${s.pass_mark}%.` : 'Your marks are going down.'}{s.declining && h.length >= 3 ? ` Last results: ${h.slice(-3).map((x) => `${Math.round(x)}%`).join(', ')}.` : ''} Rene added extra practice to your plan.</T></View>}
        <View style={{ marginTop: 12, gap: 5 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T small>Progress</T><T small muted>{s.lessons ? `${s.lessons_done ?? 0} of ${s.lessons} lessons` : 'No lessons yet'}</T></View><Bar value={part} /></View>
        {!!s.weak_topics?.length && <View style={{ marginTop: 12 }}><T small bold style={{ marginBottom: 6 }}>Topics to work on</T><Wrap>{s.weak_topics.map((t) => <Badge key={t.topic} text={`${t.topic} ${t.percent}%`} tone="warn" />)}</Wrap></View>}
        {!!s.upcoming?.length && <View style={{ marginTop: 10 }}>{s.upcoming.slice(0, 2).map((n, i) => <Line key={n.id} first={i === 0} icon={n.kind === 'test' ? 'document-text-outline' : 'create-outline'} title={n.title} sub={`${n.kind === 'test' ? 'Test' : 'Due'} ${fromNow(n.at)}`} onPress={() => go(nextRoute(n))} />)}</View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}><Icon name="folder-open-outline" size={18} color={C.muted} /><T small muted style={{ flex: 1 }}>{s.resources ?? 0} resources</T><Button icon="arrow-forward" title="Continue learning" onPress={() => go({ to: 'tab', tab: 'study' })} /></View>
      </View> })}</>
}

type Session = { id: string; subject: string; topic: string; date: string; start: string; minutes: number; done: boolean }
type Overview = {
  today: string; weekly_minutes: number; studied: number; planned: number; today_minutes: number; today_planned: number; sessions: Session[]; advice: Advice[]
  goals: { title: string; done: boolean; progress: number | null }[]; milestones: { subject: string; target: number; average: number | null; set_by_me: boolean; progress: number }[]; deadlines: Next[]
}

function Plan({ go }: { go: Go }) {
  const q = useLoad<Overview>('planner/overview/'), act = useAct(), [made, setMade] = useState<number | null>(null), [editing, setEditing] = useState(false)
  const d = q.data
  if (!d) return q.error ? <Wrong text={q.error} /> : <T muted>Loading your plan</T>
  return <>
    <Box color={C.blue}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}><Icon name="sparkles-outline" color={C.violet} /><T bold style={{ fontSize: 18, flex: 1 }}>Rene's recommendations</T><AiTag /></View>
      <T small muted style={{ marginBottom: 10 }}>Made from your marks, weak topics and due dates.</T>
      {d.advice.length === 0 ? <T>You are on track. Nothing extra to add.</T> : d.advice.map((a) => <View key={a.title} style={{ backgroundColor: C.white, borderRadius: 16, padding: 13, marginBottom: 8 }}>
        <T bold>{a.title}</T><T small muted>{a.why}</T><View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}><Icon name="time-outline" size={16} color={C.muted} /><T small muted style={{ flex: 1, marginLeft: 4 }}>{a.minutes} min</T><Button kind="light" title={a.kind === 'practice' ? 'Practise' : 'Open'} onPress={() => go(linkRoute(a.link))} /></View></View>)}
      <Wrong text={act.error} />{made !== null && <T small bold style={{ color: C.good, marginBottom: 8 }}>{made ? `Rene added ${made} study session${made === 1 ? '' : 's'} to your plan.` : 'Your plan already covers everything coming up.'}</T>}
      <Button kind="violet" icon="sparkles-outline" title="Make my plan" busy={act.busy} onPress={() => void act.run(async () => { const r = await api<{ made: number }>('planner/generate/', 'POST'); setMade(r.made); await q.again() })} /></Box>
    <Box title="Study time"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><Ring part={d.studied / d.weekly_minutes}><T bold style={{ fontSize: 18 }}>{Math.min(100, Math.round((100 * d.studied) / d.weekly_minutes))}%</T><T small muted>of goal</T></Ring>
      <View style={{ flex: 1, gap: 6 }}><T small><T small muted>This week </T>{hm(d.studied)} of {hm(d.weekly_minutes)}</T><T small><T small muted>Today </T>{hm(d.today_minutes)} of {hm(d.today_planned)}</T><T small><T small muted>Planned </T>{hm(d.planned)}</T></View></View></Box>
    <Box title="This week's sessions">{d.sessions.length === 0 ? <T muted>No sessions yet. Press Make my plan.</T> : d.sessions.map((s, i) => <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: s.done, disabled: s.date > d.today }} accessibilityLabel={`Done: ${s.subject}`} disabled={s.date > d.today || act.busy} onPress={() => void act.run(async () => { await api(`planner/${s.id}/`, 'PATCH', { done: !s.done }); await q.again() })}
        style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: s.done ? C.good : C.line, backgroundColor: s.done ? C.good : C.white, alignItems: 'center', justifyContent: 'center', opacity: s.date > d.today ? 0.4 : 1 }}>{s.done && <Icon name="checkmark" size={16} color={C.white} />}</Pressable>
      <View style={{ flex: 1 }}><T bold style={{ color: s.done ? C.good : C.ink }}>{s.subject}</T><T small muted numberOfLines={1}>{s.date === d.today ? 'Today' : day(s.date, { weekday: 'short', day: 'numeric', month: 'short' })}, {s.start.slice(0, 5)}, {s.minutes} min{s.topic ? `. ${s.topic}` : ''}</T></View></View>)}
      <View style={{ marginTop: 8 }}><Button kind="light" icon="calendar-number-outline" title="Week calendar" onPress={() => go({ to: 'page', page: 'week' })} /></View></Box>
    <Box title="Weekly goals">{d.goals.map((g) => <View key={g.title} style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}><Icon name={g.done ? 'checkmark-circle' : 'ellipse-outline'} color={g.done ? C.good : C.muted} /><View style={{ flex: 1, gap: 5 }}><T style={{ color: g.done ? C.muted : C.ink, textDecorationLine: g.done ? 'line-through' : 'none' }}>{g.title}</T>{g.progress !== null && !g.done && <Bar value={g.progress} />}</View></View>)}</Box>
    <Box title="Academic goals">{d.milestones.length === 0 ? <T muted>Goals appear once you have marks.</T> : d.milestones.map((x) => <View key={x.subject} style={{ marginBottom: 11 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}><T small bold>{x.subject}</T><T small muted>{x.average == null ? '--' : `${x.average}%`} of {x.target}%{x.set_by_me ? '' : ' (suggested)'}</T></View><Bar value={x.progress} color={x.progress >= 100 ? C.good : x.average != null && x.average < 50 ? C.bad : C.violet} /></View>)}
      {d.milestones.length > 0 && <Button kind="light" icon="create-outline" title="Change my goals" onPress={() => setEditing(!editing)} />}{editing && <Goals d={d} done={() => { setEditing(false); void q.again() }} />}</Box>
    {d.deadlines.length > 0 && <Box title="Deadlines">{d.deadlines.map((n, i) => <Pressable key={n.id} accessibilityRole="button" onPress={() => go(nextRoute(n))} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: C.line }}><DateTile d={n.at} /><View style={{ flex: 1 }}><T bold numberOfLines={1}>{n.title}</T><T small muted>{n.subject}, {n.kind === 'test' ? 'test' : 'assignment'}</T></View></Pressable>)}</Box>}
  </>
}

function Goals({ d, done }: { d: Overview; done: () => void }) {
  const [minutes, setMinutes] = useState(String(d.weekly_minutes)), [targets, setTargets] = useState<Record<string, string>>(Object.fromEntries(d.milestones.map((m) => [m.subject, String(m.target)]))), act = useAct()
  return <View style={{ marginTop: 14 }}><Field label="Study time each week (minutes)" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} />
    {d.milestones.map((m) => <Field key={m.subject} label={`${m.subject}: the mark I aim for`} keyboardType="number-pad" value={targets[m.subject]} onChangeText={(v) => setTargets({ ...targets, [m.subject]: v })} />)}
    <Wrong text={act.error} /><Button kind="violet" title="Save goals" busy={act.busy} onPress={() => void act.run(async () => { await api('planner/goal/', 'POST', { weekly_minutes: Number(minutes), targets: Object.fromEntries(Object.entries(targets).filter(([, v]) => v).map(([k, v]) => [k, Number(v)])) }); done() })} /></View>
}

type News = { id: string; title: string; body: string; author_name: string; created_at: string; class_name: string; needs_reply: boolean; confirmed: boolean; category: string; category_name: string; grades: number[]; read: boolean; files: LessonFile[] }
const KINDS: [string, string, IconName, string][] = [['', 'All', 'megaphone-outline', C.violet], ['notice', 'Notices', 'megaphone-outline', C.violet], ['emergency', 'Emergency', 'warning-outline', C.bad], ['exam', 'Exams', 'document-text-outline', '#5b3fc4'],
  ['event', 'Events', 'calendar-outline', '#8f4a00'], ['sport', 'Sport', 'trophy-outline', C.good], ['transport', 'Transport', 'bus-outline', '#12626e'], ['teacher', 'Teachers', 'person-outline', '#11677a']]

function News({ again }: { again: () => Promise<void> }) {
  const [kind, setKind] = useState(''), [open, setOpen] = useState(''), q = useLoad<List<News>>(`announcements/?page=1${kind && `&category=${kind}`}`), act = useAct()
  const reload = async () => { await q.again(); await again() }
  const read = (n: News) => { setOpen(open === n.id ? '' : n.id); if (!n.read) void act.run(async () => { await api(`announcements/${n.id}/read/`, 'POST'); await reload() }) }
  const alarm = q.data?.results.find((n) => n.category === 'emergency' && !n.read), unread = q.data?.results.filter((n) => !n.read).length ?? 0
  return <>
    {alarm && <Pressable accessibilityRole="button" onPress={() => read(alarm)} style={{ flexDirection: 'row', gap: 10, backgroundColor: C.bad, borderRadius: 18, padding: 14, marginBottom: 12 }}><Icon name="warning-outline" color={C.white} /><View style={{ flex: 1 }}><T bold style={{ color: C.white }}>Emergency: {alarm.title}</T><T small numberOfLines={2} style={{ color: C.white }}>{alarm.body}</T></View></Pressable>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingBottom: 12 }}>{KINDS.map(([k, label]) => <Choice key={k || 'all'} title={label} on={kind === k} onPress={() => setKind(k)} />)}</ScrollView>
    {unread > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}><T muted style={{ flex: 1 }}>{unread} unread</T><Button kind="light" icon="checkmark-done-outline" title="Mark all as read" busy={act.busy} onPress={() => void act.run(async () => { await api('announcements/read-all/', 'POST'); await reload() })} /></View>}
    <Wrong text={act.error || q.error} />
    {q.data?.results.length === 0 && <T muted>No announcements here yet.</T>}
    {q.data?.results.map((n) => { const [, label, icon, color] = KINDS.find((x) => x[0] === n.category) ?? KINDS[1]!, isOpen = open === n.id
      return <View key={n.id} style={{ borderWidth: 1, borderColor: C.line, backgroundColor: n.read ? C.white : '#f4f1fe', borderRadius: 18, marginBottom: 10 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => read(n)} style={{ flexDirection: 'row', gap: 11, padding: 14 }}><View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.canvas, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={color} /></View>
          <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><T bold>{n.title}</T>{!n.read && <Badge text="New" tone="bad" />}{n.files.length > 0 && <Icon name="attach-outline" size={17} color={C.muted} />}</View>
            <T small muted>{label}, {n.author_name}, {when(n.created_at)}</T>{!isOpen && <T small numberOfLines={1} style={{ marginTop: 3 }}>{n.body}</T>}</View><Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} /></Pressable>
        {isOpen && <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 9 }}><T>{n.body}</T>
          {n.files.filter((f) => f.ready).map((f) => <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`Open ${f.name}`} onPress={() => void act.run(() => openFile(f.url!, f.name))} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 11 }}><Icon name="document-attach-outline" /><T style={{ flex: 1 }} numberOfLines={1}>{f.name}</T><Icon name="download-outline" color={C.violet} /></Pressable>)}
          {n.needs_reply && (n.confirmed ? <T bold style={{ color: C.good }}>You confirmed this</T> : <Button kind="violet" icon="checkmark" title="I have read this" busy={act.busy} onPress={() => void act.run(async () => { await api(`announcements/${n.id}/confirm/`, 'POST'); await reload() })} />)}</View>}
      </View> })}
  </>
}

/* ------------------------------------------------------------- Assignments */

type State = 'pending' | 'overdue' | 'submitted' | 'late' | 'marked'
type Work = { id: string; title: string; subject: string; due_at: string; marks: number; teacher_name: string; state: State; awarded: string | null }
const STATE: Record<State, [string, 'warn' | 'bad' | 'plain' | 'good']> = { pending: ['Pending', 'warn'], overdue: ['Overdue', 'bad'], submitted: ['Submitted', 'plain'], late: ['Submitted late', 'plain'], marked: ['Marked', 'good'] }
const finished = (s: State) => s === 'submitted' || s === 'late' || s === 'marked'

export function MyAssignments({ go }: { go: Go }) {
  const q = useLoad<{ total: number; submitted: number; pending: number; overdue: number; results: Work[] }>('assignments/mine/'), me = useLoad<MeMore>('me/'), [show, setShow] = useState<'all' | 'pending' | 'overdue' | 'submitted'>('all')
  return <Page q={q}>{(d) => { const list = d.results.filter((r) => show === 'all' || (show === 'submitted' ? finished(r.state) : r.state === show))
    .sort((a, b) => Number(finished(a.state)) - Number(finished(b.state)) || (finished(a.state) ? b.due_at.localeCompare(a.due_at) : a.due_at.localeCompare(b.due_at)))
    const weak = me.data?.subjects.find((s) => s.average != null && s.average < s.pass_mark), next = list.find((r) => !finished(r.state))
    return <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 9, marginBottom: 12 }}>
        {([['all', 'Total', d.total, 'clipboard-outline'], ['submitted', 'Submitted', d.submitted, 'checkmark-circle-outline'], ['pending', 'Pending', d.pending, 'hourglass-outline'], ['overdue', 'Overdue', d.overdue, 'alert-circle-outline']] as const).map(([k, label, n, icon]) =>
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: show === k }} onPress={() => setShow(k)} style={{ width: '48.5%', borderWidth: show === k ? 2 : 1, borderColor: show === k ? C.violet : C.line, borderRadius: 18, padding: 13, backgroundColor: C.white }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Icon name={icon} size={18} color={k === 'overdue' ? C.bad : k === 'submitted' ? C.good : C.violet} /><T small muted>{label}</T></View><T bold style={{ fontSize: 24, lineHeight: 31 }}>{n}</T></Pressable>)}</View>
      {next && <Box color={C.blue}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 }}><Icon name="sparkles-outline" size={18} color={C.violet} /><T bold>Tip from Rene</T></View>
        <T small style={{ marginBottom: 10 }}>{weak ? `Your ${weak.name} average is ${weak.average}%. A short practice before "${next.title}" will help.` : `Start "${next.title}" early and split it into two short sessions.`}</T>
        <Button kind="light" icon="locate-outline" title={`Practise ${weak?.name ?? next.subject}`} onPress={() => go({ to: 'practice', subject: weak?.name ?? next.subject })} /></Box>}
      {list.length === 0 ? <T muted>{d.total === 0 ? 'No assignments yet.' : 'Nothing here.'}</T> : <Box pad={14}>{list.map((a, i) => <Pressable key={a.id} accessibilityRole="button" onPress={() => go({ to: 'assignment', id: a.id })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.canvas, alignItems: 'center', justifyContent: 'center' }}><Icon name={subjectIcon(a.subject)} /></View>
        <View style={{ flex: 1 }}><T bold numberOfLines={1}>{a.title}</T><T small muted numberOfLines={1}>{a.subject}. Due {day(a.due_at, { day: 'numeric', month: 'short' })}{finished(a.state) ? '' : `, ${fromNow(a.due_at)}`}</T></View>
        <Badge text={a.state === 'marked' && a.awarded != null ? `${Math.round((100 * Number(a.awarded)) / a.marks)}%` : STATE[a.state][0]} tone={STATE[a.state][1]} /></Pressable>)}</Box>}
    </> }}</Page>
}

/** The announcements on their own, for parents. They see the ones for their children's grades and classes. */
export function NewsPage() {
  const q = useLoad<List<News>>('announcements/?page=1')
  return <Page q={q}>{() => <News again={q.again} />}</Page>
}
