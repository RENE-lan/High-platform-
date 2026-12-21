import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Alert, BackHandler, Image, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Activities, Account, Announcements, Calendar, Feedback, Live, Notifications, Timetable } from './School'
import { Achievements, Planner, Practice, Progress, ReportPage, SubjectPage, Subjects } from './Learning'
import { Attempt, Exams } from './Attempt'
import { Rene } from './Rene'
import { AssignmentPage, Assignments } from './Work'
import { api, schoolOf, signOut, start, useApp, when, type Lesson, type Me, type Page } from './api'
import { loadSaved, removeAll, useDownloads } from './downloads'
import { Card, Downloaded, LessonPage, Study } from './Lessons'
import { useLoad, type Go, type Name, type Route } from './load'
import SignIn from './SignIn'
import { Button, C, H, Icon, Note, T, Wait, type IconName } from './ui'
import Web from './Web'

type Tab = 'home' | 'study' | 'rene' | 'work' | 'more'
const TABS: [Tab, string, IconName, IconName][] = [['home', 'Home', 'home-outline', 'home'], ['study', 'Study', 'book-outline', 'book'], ['rene', 'Rene', 'sparkles-outline', 'sparkles'], ['work', 'Assignments', 'clipboard-outline', 'clipboard'], ['more', 'More', 'menu-outline', 'menu']]
const TITLE: Record<Tab, string> = { home: '', study: 'My study', rene: 'Ask Rene', work: 'Assignments', more: 'More' }
const PAGES: Record<Name, [string, IconName]> = { exams: ['Tests and exams', 'document-text-outline'], progress: ['My progress', 'trending-up-outline'], subjects: ['My subjects', 'library-outline'], planner: ['Study planner', 'calendar-number-outline'], practice: ['Practice', 'locate-outline'], achievements: ['Achievements', 'trophy-outline'],
  timetable: ['Timetable', 'time-outline'], live: ['Live classes', 'videocam-outline'], activities: ['Activities', 'football-outline'], announcements: ['Announcements', 'megaphone-outline'], feedback: ['Give feedback', 'chatbox-ellipses-outline'], account: ['My account and student card', 'person-circle-outline'], calendar: ['Calendar', 'calendar-outline'], notifications: ['Notifications', 'notifications-outline'], downloaded: ['Downloaded', 'cloud-download-outline'] }
const titleOf = (r: Route) => r.to === 'page' ? PAGES[r.page][0].replace(' and student card', '') : { lesson: 'Lesson', assignment: 'Assignment', attempt: 'Test', report: 'Term report', subject: 'My subjects', rene: 'Ask Rene', practice: 'Practice', tab: '' }[r.to]

const Tile = ({ label, value, color, onPress }: { label: string; value: string; color: string; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={`${value} ${label}`} onPress={onPress} style={({ pressed }) => ({ flex: 1, backgroundColor: color, borderRadius: 18, padding: 14, opacity: pressed ? 0.7 : 1 })}><T bold style={{ fontSize: 25, lineHeight: 31 }}>{value}</T><T small>{label}</T></Pressable>
function Home({ go, name }: { go: Go; name: string }) {
  const { offline } = useApp(), me = useLoad<Me>('me/'), next = useLoad<Page<Lesson>>('lessons/?page=1&done=no'), hour = new Date().getHours(), d = me.data, marked = d?.subjects.filter((s) => s.average !== null) ?? []
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6 }}><T bold accessibilityRole="header" style={{ fontSize: 25, lineHeight: 32 }}>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, {name.split(' ')[0]}</T>
    <T muted style={{ marginBottom: 14 }}>{new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
    {offline && <><Note>You have no connection. Your marks show again when you are connected.</Note><Button title="Open my downloads" onPress={() => go({ to: 'page', page: 'downloaded' })} /></>}
    {!d ? !offline && (me.error ? <Note>{me.error}</Note> : <Wait />) : <>
      <View style={{ backgroundColor: C.ink, borderRadius: 22, padding: 20, marginTop: offline ? 16 : 0, marginBottom: 10, gap: 12 }}><View><T style={{ color: C.white }}>Overall average</T><T bold style={{ color: C.white, fontSize: 46, lineHeight: 54 }}>{d.average === null ? 'None yet' : `${d.average}%`}</T></View><View style={{ flexDirection: 'row', gap: 8 }}><Button kind="violet" icon="locate-outline" title="Practise" onPress={() => go({ to: 'page', page: 'practice' })} /><Button kind="light" icon="trending-up-outline" title="My progress" onPress={() => go({ to: 'page', page: 'progress' })} /></View></View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Tile label="subjects passed" value={marked.length ? `${marked.filter((s) => s.average! >= s.pass_mark).length} of ${marked.length}` : 'None yet'} color={C.blue} onPress={() => go({ to: 'page', page: 'subjects' })} /><Tile label="to hand in" value={String(d.to_do_count)} color={C.pink} onPress={() => go({ to: 'tab', tab: 'work' })} /></View>
      {!!d.next_exam && <Pressable accessibilityRole="button" onPress={() => go({ to: 'page', page: 'exams' })} style={{ borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14, marginTop: 10 }}><T small muted>Next test</T><T bold>{d.next_exam.title}</T><T small>{d.next_exam.subject}, {Date.parse(d.next_exam.opens_at) < Date.now() ? `open until ${when(d.next_exam.closes_at)}` : when(d.next_exam.opens_at)}</T></Pressable>}
      {d.feedback_due > 0 && <Pressable accessibilityRole="button" onPress={() => go({ to: 'page', page: 'feedback' })} style={{ borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14, marginTop: 10 }}><T bold>How was this term?</T><T small muted>Give feedback on {d.feedback_due} {d.feedback_due === 1 ? 'subject' : 'subjects'}</T></Pressable>}</>}
    {!!next.data?.results[0] && <><H>Next lesson</H><Card lesson={next.data.results[0]} go={go} /></>}</ScrollView>
}

function More({ go }: { go: Go }) {
  const { list } = useDownloads(), leave = async () => { try { await signOut(); removeAll() } catch { Alert.alert('Not signed out', 'Signing out needs a connection. Please try again later.') } }
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 9 }}>{(Object.keys(PAGES) as Name[]).slice(0, 12).map((page) => <Pressable key={page} accessibilityRole="button" onPress={() => go({ to: 'page', page })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 56, paddingHorizontal: 15, borderRadius: 17, backgroundColor: pressed ? C.blue : C.canvas })}><Icon name={PAGES[page][1]} /><T bold style={{ flex: 1 }}>{PAGES[page][0]}</T><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable>)}
    <View style={{ marginTop: 10 }}><Button title="Sign out" onPress={() => Alert.alert('Sign out?', list.length ? `${list.length} downloaded ${list.length === 1 ? 'lesson' : 'lessons'} will be deleted from this phone.` : 'You need your student ID and password to come back.', [{ text: 'Stay', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void leave() }])} /></View></ScrollView>
}

function Screen({ r, go, back, name }: { r: Route; go: Go; back: () => void; name: string }) {
  switch (r.to) {
    case 'lesson': return <LessonPage id={r.id} go={go} />
    case 'assignment': return <AssignmentPage id={r.id} go={go} />
    case 'attempt': return <Attempt id={r.id} go={go} leave={back} />
    case 'report': return <ReportPage id={r.id} />
    case 'subject': return <SubjectPage name={r.name} go={go} />
    case 'rene': return <Rene go={go} ask={r.ask} about={r.subject} name={name} />
    case 'practice': return <Practice subject={r.subject} go={go} />
    case 'tab': return null
  }
  switch (r.page) {
    case 'exams': return <Exams go={go} />
    case 'progress': return <Progress go={go} />
    case 'subjects': return <Subjects go={go} />
    case 'planner': return <Planner go={go} />
    case 'practice': return <Practice go={go} />
    case 'achievements': return <Achievements />
    case 'timetable': return <Timetable />
    case 'live': return <Live />
    case 'activities': return <Activities />
    case 'announcements': return <Announcements />
    case 'feedback': return <Feedback />
    case 'account': return <Account />
    case 'calendar': return <Calendar go={go} />
    case 'notifications': return <Notifications go={go} />
    case 'downloaded': return <Downloaded go={go} />
  }
}

function Student() {
  const { session, offline, writing } = useApp(), [tab, setTab] = useState<Tab>('home'), [stack, setStack] = useState<Route[]>([]), top = stack.at(-1), name = session!.user!.name, notes = useLoad<{ unread: number }>('notifications/', writing ? 0 : 60_000)
  const go: Go = (r) => { if (r.to === 'tab') { setStack([]); setTab(r.tab) } else setStack((s) => r.to === 'attempt' && s.at(-1)?.to === 'attempt' ? [...s.slice(0, -1), r] : [...s, r]) }, back = () => setStack((s) => s.slice(0, -1))
  useEffect(() => { void loadSaved() }, [session?.user?.id])
  // While a protected test runs, only that test is on the screen.
  useEffect(() => { if (writing && !(top?.to === 'attempt' && top.id === writing)) setStack([{ to: 'page', page: 'exams' }, { to: 'attempt', id: writing }]) }, [writing, top])
  useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { if (writing) return true; if (stack.length) { back(); return true } if (tab !== 'home') { setTab('home'); return true } return false }); return () => h.remove() }, [stack.length, tab, writing])
  useEffect(() => { if (!offline) return; const t = setInterval(() => void api('health/').catch(() => {}), 10_000); return () => clearInterval(t) }, [offline])
  const title = top ? titleOf(top) : TITLE[tab] || schoolOf(session)?.name || '', unread = notes.data?.unread ?? 0
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.white }}>
    {!writing && <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 54 }}>
      <View style={{ width: 88 }}>{top || tab !== 'home' ? <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => top ? back() : setTab('home')} style={{ width: 44, height: 44, justifyContent: 'center' }}><Icon name="chevron-back" size={28} /></Pressable> : <Image source={require('../assets/seal.png')} style={{ width: 38, height: 38 }} />}</View>
      <T bold accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>{title}</T>
      <View style={{ width: 88, flexDirection: 'row', justifyContent: 'flex-end' }}><Pressable accessibilityRole="button" accessibilityLabel="Calendar" onPress={() => go({ to: 'page', page: 'calendar' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="calendar-outline" size={24} /></Pressable>
      {!top && tab === 'home' && <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => go({ to: 'page', page: 'notifications' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="notifications-outline" size={24} />{unread > 0 && <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T bold style={{ color: C.white, fontSize: 11, lineHeight: 14 }}>{unread > 99 ? '99+' : unread}</T></View>}</Pressable>}</View></View>}
    <View key={tab} style={{ flex: 1, display: top ? 'none' : 'flex' }}>{tab === 'home' ? <Home go={go} name={name} /> : tab === 'study' ? <Study go={go} /> : tab === 'rene' ? <Rene go={go} name={name} /> : tab === 'work' ? <Assignments go={go} /> : <More go={go} />}</View>
    {top && <View key={`${stack.length}${JSON.stringify(top)}`} style={{ flex: 1 }}><Screen r={top} go={go} back={back} name={name} /></View>}
    {!writing && top?.to !== 'attempt' && <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line }}>{TABS.map(([k, label, icon, full]) => { const on = tab === k; return <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { setStack([]); setTab(k) }} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}><Icon name={on ? full : icon} size={23} color={on ? C.violet : C.ink} /><T numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, color: on ? C.violet : C.ink }}>{label}</T></Pressable> })}</View>}
  </SafeAreaView>
}

/** Teachers, parents and the office use the pages of the platform, in full. */
function Others() {
  const leave = async () => { try { await signOut() } catch { Alert.alert('Not signed out', 'Signing out needs a connection. Please try again later.') } }
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.white }}><View style={{ flex: 1 }}><Web path="/" /></View><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, borderTopWidth: 1, borderColor: C.line }}><T small muted>High School Platform</T><Button kind="light" title="Sign out of the app" onPress={() => void leave()} /></View></SafeAreaView>
}

function Root() {
  const { ready, session, ended } = useApp()
  useEffect(() => { void start() }, [])
  if (!ready) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.white }}><Wait /></View>
  if (!session?.user || ended) return <SafeAreaView style={{ flex: 1, backgroundColor: C.white }}><SignIn /></SafeAreaView>
  return schoolOf(session)?.role === 'student' && !session.user.must_change_password ? <Student /> : <Others />
}
export default function App() { return <SafeAreaProvider><StatusBar style="dark" /><Root /></SafeAreaProvider> }
