import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native'
import { api, day, fromNow, type Me } from './api'
import { useAct, useLoad, type Go } from './load'
import { Box, Button, C, Choice, Icon, Line, Page, Round, Sheet, T, Tick, Wrap, Wrong } from './ui'

/** The timetable with real days: changes, tests, homework, events and holidays. */
type Lesson = {
  id: string; date: string; status: 'normal' | 'changed' | 'extra' | 'cancelled' | 'moved' | 'given away'; subject: string; start: string; end: string; teacher_name: string; room: string; class_name: string; classroom: string; note: string
  was: { date?: string; start?: string; end?: string; room?: string; teacher?: number; teacher_name?: string; moved_to?: string }
}
type Exam = { id: string; title: string; subject: string; kind: string; date: string; time: string; minutes: number }
type Week = {
  today: string; class_name: string; days: { date: string; off: string | null }[]; lessons: Lesson[]; exams: Exam[]; homework: { id: string; title: string; subject: string; date: string; done: boolean }[]
  events: { id: string; title: string; kind: string; date: string; time: string | null }[]; clubs: { id: string; name: string; date: string; start: string; end: string; place: string }[]
}
type Setting = { minutes: number; first_only: boolean; evening: boolean; colours: Record<string, Colour> }
const COLOURS = {
  red: ['#e5243b', '#fdd3d6'], orange: ['#f0701a', '#fde3ca'], yellow: ['#d9a300', '#fbefbd'], green: ['#2aa84a', '#cff3d6'], teal: ['#0fa592', '#c1f2ea'],
  sky: ['#12a5d6', '#c5eefb'], blue: ['#1466e0', '#c5e0fd'], violet: ['#a01ed0', '#f0ccf7'], pink: ['#7a2068', '#e2c2de'], grey: ['#5b6678', '#dde2ea'],
} as const
type Colour = keyof typeof COLOURS
const USUAL: [RegExp, Colour][] = [[/sport|physical ed/i, 'sky'], [/math/i, 'blue'], [/physic|chem/i, 'pink'], [/life sci|bio|agric/i, 'green'], [/life ori/i, 'yellow'], [/social|geog|histor/i, 'teal'], [/scien/i, 'green'],
  [/techn|comput|inform/i, 'sky'], [/account|econ|business|finan/i, 'orange'], [/art|music|drama|dance/i, 'orange'], [/engl/i, 'violet'], [/afrik|zulu|xhosa|sotho|tswana|venda|tsonga|swati|ndebele|lang|french|german/i, 'red']]
const usual = (subject: string): Colour => USUAL.find(([r]) => r.test(subject))?.[1] ?? 'grey'
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), hm = (t: string) => t.slice(0, 5), RED = '#c4122f'
export const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
export const plus = (d: string, n: number) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return iso(x) }
export const mondayOf = (d: string) => plus(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7))
const held = (l: Lesson) => !['cancelled', 'moved', 'given away'].includes(l.status)
function change(l: Lesson) {
  if (l.status === 'cancelled') return 'Cancelled'
  if (l.status === 'extra') return 'Extra lesson'
  if (l.status === 'moved') return `Moved to ${day(l.was.moved_to!, { weekday: 'short', day: 'numeric', month: 'short' })}, ${hm(l.was.start ?? l.start)}`
  if (l.status !== 'changed') return ''
  const w = l.was
  return [w.date ? `Moved from ${day(w.date, { weekday: 'short' })}` : (w.start || w.end) && 'New time', w.room !== undefined && 'New room', (w.teacher !== undefined || w.teacher_name !== undefined) && 'Substitute'].filter(Boolean).join(', ') || 'Note'
}
const Label = ({ l }: { l: Lesson }) => { const t = change(l); return t ? <View style={{ alignSelf: 'flex-start', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1, marginVertical: 2, backgroundColor: held(l) ? C.white : '#5b6678' }}><T bold numberOfLines={1} style={{ fontSize: 11.5, lineHeight: 16, color: held(l) ? '#a3102a' : C.white }}>{t}</T></View> : null }
const Count = ({ n, hot }: { n: number; hot: boolean }) => <View accessible accessibilityLabel={`${n} homework due`} style={{ minWidth: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: hot ? '#d5112c' : '#6b7280' }}><T bold style={{ color: C.white, fontSize: 12, lineHeight: 16 }}>{n}</T></View>

export function MyTimetable({ go, at = '' }: { go: Go; at?: string }) {
  const [from, setFrom] = useState(at ? mondayOf(at) : ''), [picked, setPicked] = useState(at), [week, setWeek] = useState(false), [open, setOpen] = useState<Lesson | null>(null), [box, setBox] = useState<'' | 'remind' | 'colours' | 'exams'>('')
  const q = useLoad<Week>(`timetable/week/${from ? `?from=${from}` : ''}`, 20_000), me = useLoad<Me>('me/'), set = useLoad<Setting>('me/timetable/'), [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t) }, [])
  const s = set.data ?? { minutes: 0, first_only: false, evening: false, colours: {} }, colour = (n: string) => COLOURS[s.colours[n] ?? usual(n)] ?? COLOURS.grey, minute = now.getHours() * 60 + now.getMinutes()
  return <><Page q={q}>{(d) => {
    const start = d.days[0]!.date, on = picked && picked >= start && picked <= plus(start, 6) ? picked : d.today >= start && d.today <= plus(start, 6) ? d.today : start, move = (n: number) => { const to = plus(start, 7 * n); setFrom(to); setPicked(to) }
    const props = { d, colour, minute, onOpen: setOpen, go }, news = d.lessons.filter((l) => l.status !== 'normal')
    return <><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}><T bold accessibilityRole="header" style={{ flex: 1, fontSize: 25, lineHeight: 32 }}>Class {d.class_name}</T><Round icon="color-palette-outline" label="Subject colours" onPress={() => setBox('colours')} /><Round icon="alarm-outline" label="Lesson reminders" onPress={() => setBox('remind')} />
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderRadius: 23, backgroundColor: C.canvas, padding: 3 }}>{([[false, 'list-outline', 'Day'], [true, 'grid-outline', 'Week']] as const).map(([v, icon, t]) => <Pressable key={t} accessibilityRole="tab" accessibilityLabel={t} accessibilityState={{ selected: week === v }} aria-selected={week === v} onPress={() => setWeek(v)} style={{ width: 42, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: week === v ? C.white : 'transparent' }}><Icon name={icon} size={20} /></Pressable>)}</View></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}><Round icon="chevron-back" label="The week before" onPress={() => move(-1)} /><Pressable accessibilityRole="button" accessibilityLabel="Go to this week" onPress={() => { setFrom(''); setPicked('') }} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><T bold style={{ textAlign: 'center' }}>{day(start, { day: 'numeric', month: 'short' })} to {day(plus(start, 6), { day: 'numeric', month: 'short', year: 'numeric' })}</T></Pressable><Round icon="chevron-forward" label="The week after" onPress={() => move(1)} /></View>
      {week ? <Grid {...props} /> : <><View style={{ flexDirection: 'row', gap: 5, marginBottom: 12 }}>{d.days.filter((x, i) => i < 5 || x.date === on || d.lessons.some((l) => l.date === x.date) || d.clubs.some((l) => l.date === x.date)).map((x) => { const yes = x.date === on; return <Pressable key={x.date} accessibilityRole="tab" accessibilityLabel={day(x.date, { weekday: 'long', day: 'numeric' })} accessibilityState={{ selected: yes }} aria-selected={yes} onPress={() => setPicked(x.date)} style={{ flex: 1, minHeight: 58, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: yes ? C.navy : x.date === d.today ? '#d5dbe6' : C.canvas }}><T bold style={{ color: yes ? C.white : C.ink }}>{day(x.date, { weekday: 'short' })}</T><T small style={{ color: yes ? C.white : C.muted }}>{Number(x.date.slice(8))}</T></Pressable> })}</View><Day {...props} date={on} /></>}
      {news.length > 0 && <Box title="Changes this week">{news.map((l, i) => <Line key={l.id} first={i === 0} title={l.subject} sub={`${change(l)}, ${day(l.date, { weekday: 'long' })} ${hm(l.start)}`} onPress={() => setOpen(l)} />)}</Box>}
      <Box title="Open homework">{!me.data ? <T muted>Loading</T> : !me.data.to_do?.length ? <T muted>Everything is handed in.</T> : me.data.to_do.slice(0, 4).map((h) => <Pressable key={h.id} accessibilityRole="button" onPress={() => go({ to: 'assignment', id: h.id })} style={{ flexDirection: 'row', gap: 13, paddingVertical: 9, alignItems: 'center' }}><View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: RED }} /><View style={{ flex: 1 }}><T bold>{h.subject}</T><T numberOfLines={1}>{h.title}</T><T small muted>Due {fromNow(h.due_at)}</T></View></Pressable>)}</Box>
      <Button kind="light" icon="document-text-outline" title="Exam schedule" onPress={() => setBox('exams')} /></>
  }}</Page>
    {open && q.data && <Details l={open} d={q.data} go={go} close={() => setOpen(null)} />}{box === 'exams' && <Exams close={() => setBox('')} />}
    {box === 'remind' && <Remind s={s} close={(yes) => { setBox(''); if (yes) void set.again() }} />}{box === 'colours' && <Paint s={s} subjects={[...new Set([...(me.data?.subjects ?? []).map((x) => x.name), ...(q.data?.lessons ?? []).map((l) => l.subject)])].sort()} close={() => setBox('')} again={set.again} />}</>
}

type Props = { d: Week; colour: (n: string) => readonly [string, string]; minute: number; onOpen: (l: Lesson) => void; go: Go }
const dueOn = (d: Week, l: Lesson) => held(l) && d.lessons.find((x) => x.date === l.date && x.subject === l.subject && held(x)) === l ? d.homework.filter((h) => h.date === l.date && h.subject === l.subject) : []
const examIn = (d: Week, l: Lesson) => held(l) ? d.exams.find((x) => x.date === l.date && x.subject === l.subject) : undefined
const hot = (d: Week, l: Lesson) => dueOn(d, l).some((h) => !h.done) && l.date <= plus(d.today, 1)

function Notes({ d, date }: { d: Week; date: string }) {
  const has = (n: string) => d.lessons.some((l) => l.date === date && held(l) && l.subject === n)
  const rows = [...d.exams.filter((x) => x.date === date && !has(x.subject)).map((x) => [x.id, `${hm(x.time)} ${x.title}`, 'document-text-outline', '#fdd3d6'] as const), ...d.events.filter((e) => e.date === date).map((e) => [e.id, `${e.time ? `${hm(e.time)} ` : ''}${e.title}`, e.kind === 'live' ? 'videocam-outline' : 'calendar-outline', '#fbefd0'] as const), ...d.homework.filter((h) => h.date === date && !h.done && !has(h.subject)).map((h) => [h.id, `Due: ${h.title}`, 'clipboard-outline', C.canvas] as const)]
  return rows.length ? <View style={{ gap: 6, marginBottom: 10 }}>{rows.map(([id, t, icon, bg]) => <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: bg, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7 }}><Icon name={icon} size={16} /><T bold small style={{ flex: 1 }}>{t}</T></View>)}</View> : null
}
const Off = ({ text }: { text: string }) => <View style={{ alignItems: 'center', gap: 5, backgroundColor: '#fbefd0', borderRadius: 18, paddingVertical: 36, paddingHorizontal: 14, marginBottom: 13 }}><Icon name="sunny-outline" size={34} color={C.navy} /><T bold style={{ fontSize: 19, textAlign: 'center' }}>{text}</T><T>No lessons on this day.</T></View>

function Day({ d, date, colour, minute, onOpen }: Props & { date: string }) {
  const list = d.lessons.filter((l) => l.date === date), real = list.filter(held), off = d.days.find((x) => x.date === date)?.off
  if (off) return <><Notes d={d} date={date} /><Off text={off} /></>
  return <View style={{ marginBottom: 13 }}><Notes d={d} date={date} />{!list.length && <View style={{ backgroundColor: C.canvas, borderRadius: 18, padding: 26 }}><T muted style={{ textAlign: 'center' }}>No lessons on this day.</T></View>}
    {list.map((l) => { const [strip, soft] = colour(l.subject), gone = !held(l), live = !gone && date === d.today && minute >= mins(l.start) && minute < mins(l.end), i = real.indexOf(l), next = i >= 0 ? real[i + 1] : undefined, gap = next ? mins(next.start) - mins(l.end) : 0, due = dueOn(d, l)
      return <View key={l.id}><Pressable accessibilityRole="button" onPress={() => onOpen(l)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 14, paddingVertical: 12, paddingRight: 12, paddingLeft: 19, marginBottom: 9, backgroundColor: gone ? C.white : soft, borderWidth: live ? 3 : gone ? 1 : 0, borderStyle: gone ? 'dashed' : 'solid', borderColor: live ? RED : '#9aa3b2', opacity: pressed ? 0.7 : 1 })}><View style={{ position: 'absolute', left: 7, top: 8, bottom: 8, width: 5, borderRadius: 3, backgroundColor: gone ? '#a3abb9' : strip }} />
        <View style={{ width: 54 }}><T bold>{hm(l.start)}</T><T small muted>{hm(l.end)}</T></View><View style={{ flex: 1 }}><T bold style={{ fontSize: 18, lineHeight: 24, textDecorationLine: gone ? 'line-through' : 'none', color: gone ? C.muted : C.ink }}>{l.subject}{live ? '  now' : ''}</T><Label l={l} /><T small style={{ color: '#4a5364' }}>{l.room || 'Room not set'}, {l.teacher_name || 'teacher not set'}</T>{!!l.note && <T small>{l.note}</T>}</View>
        {examIn(d, l) && <View accessible accessibilityLabel="Test in this lesson"><Icon name="pencil" size={22} color={RED} /></View>}{due.length > 0 && <Count n={due.length} hot={hot(d, l)} />}</Pressable>
        {gap >= 15 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 19, marginBottom: 9 }}><Icon name={gap >= 30 && mins(next!.start) >= 720 ? 'restaurant-outline' : 'cafe-outline'} size={16} color={C.muted} /><T small muted>{gap >= 30 && mins(next!.start) >= 720 ? 'Lunch' : 'Break'}, {gap} min</T></View>}</View> })}
    {d.clubs.filter((c) => c.date === date).map((c) => <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderStyle: 'dashed', borderColor: '#9aa3b2', borderRadius: 14, padding: 13, marginBottom: 9 }}><Icon name="football-outline" size={20} /><View style={{ flex: 1 }}><T bold>{c.name}</T><T small muted>{hm(c.start)} to {hm(c.end)}{c.place && `, ${c.place}`}</T></View></View>)}</View>
}

/** The whole week. It can be pushed to the side, and opens at today. */
function Grid({ d, colour, minute, onOpen }: Props) {
  const ref = useRef<ScrollViewInstance>(null), W = 126, days = d.days.filter((x, i) => i < 5 || d.lessons.some((l) => l.date === x.date) || d.clubs.some((l) => l.date === x.date)), shown = new Set(days.map((x) => x.date))
  const main = d.lessons.filter((l) => shown.has(l.date) && held(l)), over = (a: { date: string; start: string; end: string }) => main.some((m) => m.date === a.date && m.start < a.end && m.end > a.start), ghosts = d.lessons.filter((l) => shown.has(l.date) && !held(l) && !over(l)), clubs = d.clubs.filter((c) => shown.has(c.date) && !over(c)), all = [...main, ...ghosts, ...clubs]
  const a = all.length ? Math.min(...all.map((x) => mins(x.start))) : 480, z = all.length ? Math.max(...all.map((x) => mins(x.end))) : 840, k = 1.6, y = (m: number) => (m - a) * k, height = y(z) + 8, at = days.findIndex((x) => x.date === d.today)
  const starts = [...new Set(all.map((x) => hm(x.start)))].sort().filter((t, i, l) => !i || (mins(t) - mins(l[i - 1]!)) * k >= 15), line = at >= 0 && minute >= a && minute <= z
  return <View style={{ flexDirection: 'row', marginHorizontal: -6, marginBottom: 14 }}><View style={{ width: 43, paddingTop: 58, height: height + 58 }}>{starts.map((t) => <T key={t} style={{ position: 'absolute', top: 60 + y(mins(t)), fontSize: 12, lineHeight: 15, color: C.muted }}>{t}</T>)}</View>
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => ref.current?.scrollTo({ x: Math.max(0, at * W - 60), animated: false })}><View><View style={{ flexDirection: 'row' }}>{days.map((x) => <View key={x.date} style={{ width: W, height: 58, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: x.date === d.today ? '#d5dbe6' : 'transparent' }}><T bold style={{ fontSize: 21, lineHeight: 27 }}>{day(x.date, { weekday: 'short' })}</T><T small muted>{day(x.date, { day: 'numeric', month: 'short' })}</T></View>)}</View>
      <View style={{ flexDirection: 'row', height }}>{days.map((x) => <View key={x.date} style={{ width: W, height, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, backgroundColor: x.date === d.today ? '#d5dbe6' : 'transparent' }}>{!!x.off && <View style={{ margin: 3, backgroundColor: '#fbefd0', borderRadius: 10, padding: 10, alignItems: 'center' }}><T bold small style={{ textAlign: 'center' }}>{x.off}</T></View>}
        {[...main, ...ghosts].filter((l) => l.date === x.date).map((l) => { const [strip, soft] = colour(l.subject), gone = !held(l), h = (mins(l.end) - mins(l.start)) * k - 3, due = dueOn(d, l); return <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={`${l.subject}, ${day(l.date, { weekday: 'long' })} ${hm(l.start)}${change(l) ? `, ${change(l)}` : ''}`} onPress={() => onOpen(l)} style={{ position: 'absolute', left: 3, right: 3, top: y(mins(l.start)), height: h, borderRadius: 9, paddingLeft: 13, paddingRight: 4, paddingTop: 4, overflow: 'hidden', backgroundColor: gone ? C.white : soft, borderWidth: gone ? 1 : 0, borderStyle: 'dashed', borderColor: '#9aa3b2' }}><View style={{ position: 'absolute', left: 4, top: 5, bottom: 5, width: 4, borderRadius: 2, backgroundColor: gone ? '#a3abb9' : strip }} />
          <T numberOfLines={h > 66 ? 2 : 1} style={{ fontSize: l.subject.split(' ').some((x) => x.length > 9) ? 13 : 15, lineHeight: 19, paddingRight: due.length ? 20 : 0, textDecorationLine: gone ? 'line-through' : 'none' }}>{l.subject}</T><Label l={l} />{h > 45 && <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: '#4a5364' }}>{l.room}</T>}{h > 85 && <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: '#4a5364' }}>{l.teacher_name}</T>}{due.length > 0 && <View style={{ position: 'absolute', right: 3, top: 3 }}><Count n={due.length} hot={hot(d, l)} /></View>}{examIn(d, l) && <View style={{ position: 'absolute', right: 5, bottom: 4 }}><Icon name="pencil" size={18} color={RED} /></View>}</Pressable> })}
        {clubs.filter((c) => c.date === x.date).map((c) => <View key={c.id} style={{ position: 'absolute', left: 3, right: 3, top: y(mins(c.start)), height: (mins(c.end) - mins(c.start)) * k - 3, borderWidth: 1, borderStyle: 'dashed', borderColor: '#9aa3b2', borderRadius: 9, padding: 6, backgroundColor: C.white, overflow: 'hidden' }}><T bold small numberOfLines={2}>{c.name}</T></View>)}</View>)}
        {line && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: y(minute), height: 3, backgroundColor: RED }} />}</View></View></ScrollView></View>
}

function Details({ l, d, go, close }: { l: Lesson; d: Week; go: Go; close: () => void }) {
  const w = l.was, x = examIn(d, l), old = (v?: string) => v ? ` (before: ${v})` : '', Row = ({ a, b }: { a: string; b: string }) => <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 11 }}><T muted>{a}</T><T bold style={{ flexShrink: 1, textAlign: 'right' }}>{b}</T></View>
  const leave = (to: Parameters<Go>[0]) => { close(); go(to) }
  return <Sheet title={l.subject} close={close}><T muted>{day(l.date, { weekday: 'long', day: 'numeric', month: 'long' })}</T>{!!(change(l) || l.note) && <View style={{ backgroundColor: held(l) ? '#fdf2da' : '#fde8ea', borderRadius: 12, padding: 12, marginTop: 8 }}>{!!change(l) && <T bold>{change(l)}</T>}{!!l.note && <T>{l.note}</T>}</View>}
    <Row a="Time" b={`${hm(l.start)} to ${hm(l.end)}${l.status !== 'moved' && (w.start || w.end) ? old(`${hm(w.start ?? l.start)} to ${hm(w.end ?? l.end)}`) : ''}`} /><Row a="Room" b={`${l.room || 'Not set'}${old(w.room)}`} /><Row a="Teacher" b={`${l.teacher_name || 'Not set'}${old(w.teacher_name)}`} />
    {x && <Line first icon="pencil" title={`${x.kind === 'exam' ? 'Exam' : 'Test'}: ${x.title}`} sub={`At ${hm(x.time)}, ${x.minutes} minutes`} onPress={() => leave({ to: 'page', page: 'exams' })} />}{dueOn(d, l).map((h) => <Line key={h.id} first icon={h.done ? 'checkmark-circle-outline' : 'clipboard-outline'} title={h.title} sub={h.done ? 'Handed in' : 'Homework due'} onPress={() => leave({ to: 'assignment', id: h.id })} />)}
    <View style={{ marginTop: 16 }}><Button title="Open the course" onPress={() => leave({ to: 'subject', name: l.subject })} /></View></Sheet>
}
function Exams({ close }: { close: () => void }) {
  const q = useLoad<Exam[]>('timetable/exams/')
  return <Sheet title="Exam schedule" close={close}>{!q.data ? <T muted>{q.error ?? 'Loading'}</T> : !q.data.length ? <T muted>No tests or exams are planned.</T> : q.data.map((x) => { const [strip, soft] = COLOURS[usual(x.subject)]; return <View key={x.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: soft, borderRadius: 14, padding: 12, paddingLeft: 20, marginBottom: 9 }}><View style={{ position: 'absolute', left: 7, top: 8, bottom: 8, width: 5, borderRadius: 3, backgroundColor: strip }} /><View style={{ width: 48 }}><T bold style={{ fontSize: 21, lineHeight: 26 }}>{Number(x.date.slice(8))}</T><T small>{day(x.date, { month: 'short' })}</T></View><View style={{ flex: 1 }}><T bold>{x.subject}</T><T small>{x.title}</T><T small>{x.kind === 'exam' ? 'Exam' : 'Test'} at {hm(x.time)}{x.minutes ? `, ${x.minutes} minutes` : ''}</T></View></View> })}</Sheet>
}
function Remind({ s, close }: { s: Setting; close: (saved: boolean) => void }) {
  const [v, set] = useState(s), act = useAct()
  return <Sheet title="Lesson reminders" close={() => close(false)}><T bold style={{ marginBottom: 8 }}>Before a lesson</T><Wrap>{[0, 5, 10, 15, 30].map((m) => <Choice key={m} title={m ? `${m} min` : 'Off'} on={v.minutes === m} onPress={() => set({ ...v, minutes: m })} />)}</Wrap><View style={{ marginVertical: 12 }}>{v.minutes > 0 && <Tick on={v.first_only} set={(x) => set({ ...v, first_only: x })}>Only before the first lesson of the day</Tick>}<Tick on={v.evening} set={(x) => set({ ...v, evening: x })}>Tell me tomorrow's lessons at 18:00</Tick></View>
    <T small muted style={{ marginBottom: 12 }}>Reminders come under the bell in this app. For messages while the app is closed, open the platform in a browser and choose Messages on this device.</T><Wrong text={act.error} /><Button title="Save" busy={act.busy} onPress={() => void act.run(() => api('me/timetable/', 'POST', { minutes: v.minutes, first_only: v.first_only, evening: v.evening })).then((ok) => { if (ok) close(true) })} /></Sheet>
}
function Paint({ s, subjects, close, again }: { s: Setting; subjects: string[]; close: () => void; again: () => Promise<void> }) {
  const act = useAct()
  return <Sheet title="Subject colours" close={close}><Wrong text={act.error} />{subjects.map((n) => <View key={n} style={{ marginBottom: 14 }}><T bold style={{ marginBottom: 6 }}>{n}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{(Object.keys(COLOURS) as Colour[]).map((c) => { const on = (s.colours[n] ?? usual(n)) === c; return <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${n}: ${c}`} accessibilityState={{ selected: on }} disabled={act.busy} onPress={() => void act.run(async () => { await api('me/timetable/', 'POST', { minutes: s.minutes, colours: { ...s.colours, [n]: c } }); await again() })} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: COLOURS[c][0], alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="checkmark" size={24} color={C.white} />}</Pressable> })}</View></View>)}<Button title="Done" onPress={close} /></Sheet>
}
