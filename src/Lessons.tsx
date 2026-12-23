import { useVideoPlayer, VideoView } from 'expo-video'
import { shareAsync } from 'expo-sharing'
import { useEffect, useState, type ReactNode } from 'react'
import { Alert, Image, Pressable, ScrollView, TextInput, View } from 'react-native'
import { api, useApp, type Lesson, type LessonFile, type Me, type Page } from './api'
import { check, extOf, filesOf, pause, remove, save, saved, sizeOf, sizeText, useDownloads, type Saved } from './downloads'
import { useLoad, type Go } from './load'
import { SubjectPic, Strip } from './Pic'
import { Box, Button, C, H, Icon, Note, Pill, T, Wait } from './ui'

const askDelete = (l: Lesson) => Alert.alert('Delete this download?', `"${l.title}" is deleted from this phone. You can download it again later.`, [{ text: 'Keep it', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove(l.id) }])

function SaveButton({ lesson }: { lesson: Lesson }) {
  const { list, jobs, problems } = useDownloads(), { offline } = useApp(), mine = list.find((s) => s.id === lesson.id), job = jobs[lesson.id], part = Math.round((job ?? 0) * 100)
  if (lesson.downloadable === false) return <T small muted style={{ width: '100%' }}>Read it on the platform. Downloads are off for this one.</T>
  return <>{job !== undefined ? <><View style={{ flex: 1, minWidth: 84 }} accessibilityRole="progressbar" accessibilityValue={{ now: part, min: 0, max: 100 }}><View style={{ height: 9, borderRadius: 5, backgroundColor: C.white, overflow: 'hidden' }}><View style={{ height: 9, width: `${part}%`, backgroundColor: C.violet }} /></View><T small>{part}%</T></View><Button kind="light" title="Stop" onPress={() => pause(lesson.id)} /></>
    : mine?.ready && !mine.stale ? <Button kind="light" title="Delete" label={`Delete the download of ${lesson.title}`} onPress={() => askDelete(lesson)} />
      : <Button kind="light" icon="download-outline" title={mine?.stale ? 'Update' : mine ? 'Continue' : 'Download'} disabled={offline} onPress={() => void save(lesson.id)} />}
    {!!problems[lesson.id] && <T small style={{ color: C.bad, width: '100%' }}>{problems[lesson.id]}</T>}</>
}

function contents(l: Lesson, part?: Saved) {
  const files = filesOf(l), v = files.filter((f) => f.kind === 'video').length, a = files.filter((f) => f.kind === 'audio').length, d = files.length - v - a, size = sizeOf(l)
  const text = [v && `${v} ${v === 1 ? 'video' : 'videos'}`, a && `${a} audio`, d && `${d} ${d === 1 ? 'document' : 'documents'}`, l.notes && 'notes', size && sizeText(size)].filter(Boolean).join(', ').replace(/^n/, 'N') || 'Nothing in it yet'
  return part && !part.ready ? `${text}. Not finished` : text
}
export const Card = ({ lesson, go, part }: { lesson: Lesson; go: Go; part?: Saved }) => <View style={{ flexDirection: 'row', gap: 13, backgroundColor: C.blue, borderRadius: 20, padding: 13, marginBottom: 12 }}>
  <SubjectPic subject={lesson.subject} size={96} radius={17} /><View style={{ flex: 1 }}><T bold>{lesson.title}</T><T small>{lesson.kind === 'textbook' ? `Textbook, ${lesson.author || lesson.subject}` : lesson.subject}</T><T small muted>{contents(lesson, part)}</T>{lesson.done ? <T small bold style={{ color: C.good }}>Completed</T> : typeof lesson.shelf?.percent === 'number' && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}><View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.white, overflow: 'hidden' }}><View style={{ height: 6, width: `${lesson.shelf.percent}%`, backgroundColor: C.good }} /></View><T small>{lesson.shelf.percent}%</T></View>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 10 }}><SaveButton lesson={lesson} /><Button title="Explore" label={`Open ${lesson.title}`} onPress={() => go({ to: 'lesson', id: lesson.id })} /></View></View></View>

const Saveds = ({ list, go }: { list: Saved[]; go: Go }) => list.length ? <>{list.map((s) => <Card key={s.id} lesson={s.lesson} part={s} go={go} />)}</> : <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 22, alignItems: 'center', gap: 6 }}><Icon name="cloud-download-outline" size={38} color={C.violet} /><T bold>Nothing downloaded yet</T><T muted style={{ textAlign: 'center' }}>Press Download on a lesson while you have Wi-Fi. Then you can study it without a connection.</T></View>
const Gone = () => { const { gone } = useDownloads(); return gone.length ? <Note>No longer shared by your teacher, so deleted here: {gone.join(', ')}.</Note> : null }

const SHELVES = [['type=textbook', 'Textbooks'], ['type=pdf', 'PDF'], ['type=notes', 'Notes'], ['type=video', 'Video'], ['type=audio', 'Audio'], ['show=starred', 'Bookmarks'], ['show=recent', 'Recently viewed']] as const

export function Study({ go }: { go: Go }) {
  const [shelf, setShelf] = useState('')
  const { offline } = useApp(), { list } = useDownloads(), [tab, setTab] = useState<'subjects' | 'lessons'>('subjects'), [subject, setSubject] = useState(''), [text, setText] = useState(''), [find, setFind] = useState(''), [done, setDone] = useState(''), [filter, setFilter] = useState(false), [page, setPage] = useState(1)
  useEffect(() => { const t = setTimeout(() => { setFind(text.trim()); setPage(1) }, 350); return () => clearTimeout(t) }, [text])
  useEffect(() => { void check() }, [offline])
  const lessons = tab === 'lessons' || !!find, me = useLoad<Me>('me/'), next = useLoad<Page<Lesson>>('lessons/?page=1&done=no')
  const q = useLoad<Page<Lesson>>(lessons ? `lessons/?page=${page}${shelf && `&${shelf}`}${subject && `&subject=${encodeURIComponent(subject)}`}${find && `&search=${encodeURIComponent(find)}`}${done && `&done=${done}`}` : '')
  const open = (t: typeof tab, s = '') => { setTab(t); setShelf(''); setSubject(s); setText(''); setFind(''); setDone(''); setPage(1) }, subjects = me.data?.subjects ?? [], tall = `${100 / 3}%` as const
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 6 }}><Strip name="library" />
    <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.ink, borderRadius: 13, paddingLeft: 13, marginBottom: 16 }}><Icon name="search-outline" size={21} /><TextInput accessibilityLabel="Search lessons" placeholder="Search lessons" placeholderTextColor="#6b7280" value={text} onChangeText={setText} editable={!offline} style={{ flex: 1, minHeight: 50, fontSize: 16, paddingHorizontal: 9, color: C.ink }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Choose which lessons to show" onPress={() => setFilter(!filter)} style={{ width: 50, height: 50, alignItems: 'center', justifyContent: 'center' }}><Icon name="options-outline" /></Pressable></View>
    {filter && <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>{([['', 'All'], ['no', 'Still to do'], ['yes', 'Completed']] as const).map(([k, t]) => <Pill key={k} title={t} on={lessons && done === k} onPress={() => { setTab('lessons'); setDone(k); setPage(1) }} />)}</View>}
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}><Pill title="My courses" on={!lessons} onPress={() => open('subjects')} /><Pill title="My lectures" on={lessons} onPress={() => open('lessons')} /><Pill strong title="Downloaded" onPress={() => go({ to: 'page', page: 'downloaded' })} /></View>
    {!offline && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14, marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{SHELVES.map(([k, t]) => <Pill key={k} title={t} on={lessons && shelf === k} onPress={() => { open('lessons'); setShelf(k) }} />)}</ScrollView>}
    <Gone />
    {offline ? <><Note>You have no connection. These are the lessons on this phone.</Note><Saveds list={list} go={go} /></>
      : lessons ? <>{!!subject && <H>{subject}</H>}{q.error ? <Note>{q.error}</Note> : !q.data ? <Wait /> : q.data.count === 0 ? <T muted>No lessons here. Try another word or subject.</T> : <>{q.data.results.map((l) => <Card key={l.id} lesson={l} go={go} />)}
        {(page > 1 || !!q.data.next) && <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Button kind="light" title="Newer" disabled={page === 1} onPress={() => setPage(page - 1)} /><Button kind="light" title="Older" disabled={!q.data.next} onPress={() => setPage(page + 1)} /></View>}</>}</>
        : <>{!!next.data?.results[0] && <><H>Continue studying</H><Card lesson={next.data.results[0]} go={go} /></>}<View style={{ height: 4 }} />{me.error ? <Note>{me.error}</Note> : !me.data ? <Wait /> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>{subjects.map((s) => <View key={s.name} style={{ width: tall, padding: 4 }}>
          <Pressable accessibilityRole="button" onPress={() => open('lessons', s.name)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, gap: 6 })}><SubjectPic subject={s.name} height={92} radius={14} /><T bold numberOfLines={2} style={{ textAlign: 'center', fontSize: 14, lineHeight: 18, minHeight: 36 }}>{s.name}</T></Pressable></View>)}</View>}</>}
  </ScrollView>
}

export function Downloaded({ go }: { go: Go }) {
  const { list } = useDownloads(), [by, setBy] = useState(false), names = [...new Set(list.map((s) => s.lesson.subject))].sort(), bytes = list.reduce((n, s) => n + s.bytes, 0)
  useEffect(() => { void check() }, [])
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6 }}><View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}><Pill title="All lessons" on={!by} onPress={() => setBy(false)} /><Pill title="By subject" on={by} onPress={() => setBy(true)} /></View><Gone />
    {by && list.length ? names.map((n) => <View key={n}><H>{n}</H><Saveds list={list.filter((s) => s.lesson.subject === n)} go={go} /></View>) : <Saveds list={list} go={go} />}
    {list.length > 0 && <T small muted>{list.length} {list.length === 1 ? 'lesson' : 'lessons'}{bytes > 0 && `, ${sizeText(bytes)}`} on this phone. Signing out deletes them.</T>}</ScrollView>
}

function Video({ uri, name, audio }: { uri: string; name: string; audio?: boolean }) {
  const player = useVideoPlayer(uri)
  return <VideoView player={player} accessibilityLabel={name} style={{ width: '100%', aspectRatio: audio ? 3 : 16 / 9, borderRadius: 14, backgroundColor: C.ink }} allowsPictureInPicture={false} />
}
function Words({ lesson, file }: { lesson: string; file: LessonFile }) {
  const [text, setText] = useState('')
  useEffect(() => { void saved(lesson, file).text().then(setText).catch(() => setText('This file could not be read.')) }, [lesson, file.id])  // eslint-disable-line react-hooks/exhaustive-deps
  return <T>{text}</T>
}
function Picture({ uri, name }: { uri: string; name: string }) {
  const [shape, setShape] = useState(4 / 3)
  return <Image source={{ uri }} accessibilityLabel={name} resizeMode="contain" onLoad={(e) => { const i = e.nativeEvent.source; if (i?.width && i.height) setShape(i.width / i.height) }} style={{ width: '100%', aspectRatio: shape, borderRadius: 14 }} />
}

export function LessonPage({ id, go }: { id: string; go: Go }) {
  const { offline, writing } = useApp(), { list } = useDownloads(), q = useLoad<Lesson>(`lessons/${id}/`), mine = list.find((s) => s.id === id && s.ready), lesson = q.data ?? mine?.lesson, [busy, setBusy] = useState(false)
  const star = async () => { try { await api(`lessons/${id}/shelf/`, 'POST', { starred: !lesson?.shelf?.starred }); await q.again() } catch (e) { Alert.alert('Not saved', (e as Error).message) } }
  const there = !!q.data
  useEffect(() => { if (there) void api(`lessons/${id}/shelf/`, 'POST', { opened: true }).catch(() => {}) }, [there, id])
  if (writing) return <View style={{ padding: 16 }}><Note>You are writing a test, so lessons are closed until you hand in.</Note><Button title="Go to my test" onPress={() => go({ to: 'attempt', id: writing })} /></View>
  if (!lesson) return q.error ? <View style={{ padding: 16 }}><Note>{q.error}</Note></View> : <Wait />
  const here = (f: LessonFile) => !!mine?.lesson.files.some((x) => x.id === f.id), files = filesOf(lesson)
  const done = async () => { setBusy(true); try { await api(`lessons/${id}/done/`, 'POST', { done: !lesson.done }); await q.again() } catch (e) { Alert.alert('Not saved', (e as Error).message) } setBusy(false) }
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6 }}><T bold accessibilityRole="header" style={{ fontSize: 25, lineHeight: 31 }}>{lesson.title}</T><T muted style={{ marginBottom: 12 }}>{[lesson.kind === 'textbook' ? 'Textbook' : '', lesson.subject, lesson.author || lesson.teacher_name].filter(Boolean).join(', ')}</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 16, backgroundColor: C.blue, borderRadius: 20, padding: 12 }}><SaveButton lesson={lesson} /><Button kind="light" icon={lesson.shelf?.starred ? 'star' : 'star-outline'} title={lesson.shelf?.starred ? 'Bookmarked' : 'Bookmark'} disabled={offline} onPress={() => void star()} /><Button kind={lesson.done ? 'light' : 'dark'} icon="checkmark" title={lesson.done ? 'Completed' : 'Mark as completed'} busy={busy} disabled={offline} onPress={() => void done()} /></View>
    {files.map((f) => { const ext = extOf(f.name), uri = here(f) ? saved(id, f).uri : ''; return <Box key={f.id}>
      {f.kind !== 'note' && !!uri && <View style={{ marginBottom: 9 }}><Video uri={uri} name={f.name} audio={f.kind === 'audio'} /></View>}{/^(png|jpe?g)$/.test(ext) && !!uri && <Picture uri={uri} name={f.name} />}{ext === 'txt' && !!uri && <Words lesson={id} file={f} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name={f.kind === 'video' ? 'videocam-outline' : f.kind === 'audio' ? 'headset-outline' : 'document-text-outline'} /><T style={{ flex: 1 }} numberOfLines={2}>{f.name} <T small muted>{sizeText(f.size)}</T></T>
        {!uri ? <T small muted>Download to open</T>
          : !/^(png|jpe?g|txt)$/.test(ext) && f.kind === 'note' && <Button title="Open" label={`Open ${f.name}`} onPress={() => void shareAsync(uri, { dialogTitle: f.name }).catch(() => Alert.alert('Not opened', 'No app on this phone opens this kind of file.'))} />}</View></Box> })}
    {!!lesson.notes && <Box title="Notes"><T selectable style={{ lineHeight: 25 }}>{lesson.notes}</T></Box>}</ScrollView>
}
