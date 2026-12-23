import { Shot } from './Pic'
import qrcode from 'qrcode-generator'
import { useEffect, useMemo, useState } from 'react'
import { Image, Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { api, schoolOf, useApp, when, type Me, type Page as List } from './api'
import { fetched } from './files'
import { screenFor, useAct, useLoad, type Go } from './load'
import { Badge, Box, Button, C, Field, Line, Page, T, Wrong } from './ui'



export function Live() {
  const q = useLoad<List<{ id: string; title: string; host_name: string; starts_at: string; minutes: number; state: string }>>('live/?page=1', 15_000)
  return <Page q={q}>{(d) => d.count === 0 ? <T muted>No live classes planned.</T> : <>{[...d.results].sort((a, b) => Number(/ended|missed/.test(a.state)) - Number(/ended|missed/.test(b.state))).map((l) => <Box key={l.id}><View style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}><Shot name="laptop" size={46} radius={12} /><T bold style={{ flex: 1, fontSize: 18 }}>{l.title}</T><Badge text={{ live: 'live now', scheduled: 'planned', ended: 'ended' }[l.state] ?? 'did not take place'} tone={l.state === 'live' ? 'bad' : 'plain'} /></View><T small muted>{l.host_name}. {when(l.starts_at)}, {l.minutes} minutes</T>{l.state === 'live' && <View style={{ backgroundColor: C.pink, borderRadius: 14, padding: 12, marginTop: 10 }}><T>Your teacher has started. Join this class in a browser on a computer. Video calls do not work in Expo Go.</T></View>}</Box>)}</>}</Page>
}

export function Notifications({ go }: { go: Go }) {
  const q = useLoad<{ unread: number; items: { id: string; title: string; link: string; read_at: string | null; created_at: string }[] }>('notifications/'), act = useAct()
  return <Page q={q}>{(d) => d.items.length === 0 ? <T muted>Nothing new.</T> : <>{d.unread > 0 && <View style={{ marginBottom: 8 }}><Button kind="light" title="Mark all as read" busy={act.busy} onPress={() => void act.run(async () => { await api('notifications/', 'POST'); await q.again() })} /></View>}{d.items.map((n, i) => { const to = screenFor(n.link); return <Line key={n.id} first={i === 0} title={n.title} sub={when(n.created_at)} right={!n.read_at ? <View accessibilityLabel="unread" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.violet }} /> : undefined} onPress={to ? () => go(to) : undefined} /> })}</>}</Page>
}

const ASK = [['understood', 'I understood the work'], ['explained', 'Lessons were explained clearly'], ['supported', 'I got help when I needed it']] as const
export function Feedback() {
  const q = useLoad<{ term: string; term_name: string; subject: string; teachers: string[] }[]>('feedback/')
  return <Page q={q}>{(d) => <><T muted style={{ marginBottom: 13 }}>Your name is not kept with your answers. Teachers see results only after feedback closes, and only if at least five students answered. They do read comments, so leave out names. If something makes you feel unsafe, please tell an adult you trust instead.</T>{d.length === 0 ? <Box><T>Nothing to answer right now. You will be asked at the end of each term.</T></Box> : <One key={d[0].subject} item={d[0]} left={d.length} done={q.again} />}</>}</Page>
}
function One({ item, left, done }: { item: { term_name: string; subject: string; teachers: string[] }; left: number; done: () => Promise<void> }) {
  const [v, setV] = useState<Record<string, number>>({}), [comment, setComment] = useState(''), act = useAct()
  return <Box><T small muted>{item.term_name}, {left} {left === 1 ? 'subject' : 'subjects'} left</T><T bold style={{ fontSize: 21, lineHeight: 28 }}>{item.subject}</T><T muted style={{ marginBottom: 12 }}>{item.teachers.join(', ')}</T>{ASK.map(([k, t]) => <View key={k} style={{ marginBottom: 15, gap: 7 }}><T bold>{t}</T><View style={{ flexDirection: 'row', gap: 7 }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} of 5`} accessibilityState={{ checked: v[k] === n }} onPress={() => setV({ ...v, [k]: n })} style={{ flex: 1, minHeight: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: v[k] === n ? C.violet : C.canvas }}><T bold style={{ color: v[k] === n ? C.white : C.ink }}>{n}</T></Pressable>)}</View><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T small muted>Not at all</T><T small muted>Very much</T></View></View>)}
    <Field label="What would help you learn better? (optional)" value={comment} onChangeText={setComment} maxLength={1000} multiline /><Wrong text={act.error} /><Button kind="violet" title="Send" busy={act.busy} disabled={ASK.some(([k]) => !v[k])} onPress={() => void act.run(async () => { await api('feedback/', 'POST', { ...v, comment, subject: item.subject }); await done() })} /></Box>
}

/** The code is a link that only signed-in staff can open. It holds no personal details. */
function Qr({ text }: { text: string }) {
  const { path, n } = useMemo(() => { const q = qrcode(0, 'M'); q.addData(text); q.make(); const size = q.getModuleCount(); let d = ''; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`; return { path: d, n: size + 8 } }, [text])
  return <View accessible accessibilityRole="image" accessibilityLabel="QR code for school staff to scan" style={{ width: 200, height: 200, alignSelf: 'center' }}><Svg width={200} height={200} viewBox={`0 0 ${n} ${n}`}><Path d={path} fill="#000" /></Svg></View>
}
export function Account() {
  const { session, server } = useApp(), q = useLoad<Me>('me/'), [photo, setPhoto] = useState(''), [old, setOld] = useState(''), [fresh, setFresh] = useState(''), [saved, setSaved] = useState(false), act = useAct()
  useEffect(() => { if (q.data?.photo) void fetched(q.data.photo, 'photo.jpg').then(setPhoto).catch(() => {}) }, [q.data?.photo])
  return <Page q={q}>{(d) => <><View style={{ borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: C.line, marginBottom: 14 }}><View style={{ backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 }}><Image source={require('../assets/seal.png')} style={{ width: 36, height: 36 }} /><T bold style={{ color: C.white, flex: 1 }}>{schoolOf(session)?.name}</T></View>
    <View style={{ padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center' }}>{photo ? <Image source={{ uri: photo }} accessibilityLabel={`Photo of ${d.name}`} style={{ width: 82, height: 82, borderRadius: 17 }} /> : <View style={{ width: 82, height: 82, borderRadius: 17, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: 27, lineHeight: 34 }}>{d.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</T></View>}<View style={{ flex: 1 }}><T bold style={{ fontSize: 19, lineHeight: 25 }}>{d.name}</T><T muted>{d.class_name}</T><T small muted style={{ marginTop: 4 }}>Student ID</T><T bold>{d.student_id}</T></View></View><Qr text={`${server}/card/${encodeURIComponent(d.card)}`} /><T small muted style={{ textAlign: 'center', padding: 12 }}>Only staff of your school can open this code.</T></View>
    <Box title="Change password">{saved ? <T bold style={{ color: C.good }}>Your password has been changed. Other devices have been signed out.</T> : <><Field label="Current password" value={old} onChangeText={setOld} secureTextEntry autoCapitalize="none" autoComplete="current-password" /><Field label="New password (at least 10 characters)" value={fresh} onChangeText={setFresh} secureTextEntry autoCapitalize="none" autoComplete="new-password" /><Wrong text={act.error} /><Button title="Change password" busy={act.busy} disabled={!old || fresh.length < 10} onPress={() => void act.run(async () => { await api('password/', 'POST', { current: old, new: fresh }); setSaved(true); setOld(''); setFresh('') })} /></>}</Box><T small muted>To add or change your photo, or to print your card, use the platform on a computer.</T></>}</Page>
}
