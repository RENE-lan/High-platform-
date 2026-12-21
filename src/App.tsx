import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Alert, BackHandler, Image, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Activities, Account, Announcements, Calendar, Feedback, Live, Notifications, Timetable } from './School'
import { Achievements, Planner, Practice, Progress, ReportPage, SubjectPage, Subjects } from './Learning'
import { Attempt, Exams } from './Attempt'
import { Rene } from './Rene'
import { AssignmentPage, Assignments } from './Work'
import { api, fromNow, schoolOf, signOut, start, useApp, type Lesson, type Me, type Page } from './api'
import { loadSaved, removeAll, useDownloads } from './downloads'
import { Card, Downloaded, LessonPage, Study } from './Lessons'
import { useLoad, type Go, type Name, type Route } from './load'
import Parent from './Parent'
import SignIn from './SignIn'
import { Button, C, H, Icon, Note, T, Wait, type IconName } from './ui'
import Web from './Web'

type Tab = 'home' | 'study' | 'rene' | 'work' | 'more'
const TABS: [Tab, string, IconName, IconName][] = [['home', 'Home', 'home-outline', 'home'], ['study', 'Study', 'book-outline', 'book'], ['rene', 'Rene', 'chatbubble-ellipses-outline', 'chatbubble-ellipses'], ['work', 'Assignments', 'clipboard-outline', 'clipboard'], ['more', 'More', 'menu-outline', 'menu']]
const TITLE: Record<Tab, string> = { home: '', study: 'My study', rene: 'Ask Rene', work: 'Assignments', more: 'More' }
const PAGES: Record<Name, [string, IconName]> = { exams: ['Tests and exams', 'document-text-outline'], progress: ['My progress', 'trending-up-outline'], subjects: ['My subjects', 'library-outline'], planner: ['Study planner', 'calendar-number-outline'], practice: ['Practice', 'locate-outline'], achievements: ['Achievements', 'ribbon-outline'],
  timetable: ['Timetable', 'time-outline'], live: ['Live classes', 'videocam-outline'], activities: ['Activities', 'people-outline'], announcements: ['Announcements', 'megaphone-outline'], feedback: ['Give feedback', 'chatbox-ellipses-outline'], account: ['My account and student card', 'person-circle-outline'], calendar: ['Calendar', 'calendar-outline'], notifications: ['Notifications', 'notifications-outline'], downloaded: ['Downloaded', 'cloud-download-outline'] }
const titleOf = (r: Route) => r.to === 'page' ? PAGES[r.page][0].replace(' and student card', '') : { lesson: 'Lesson', assignment: 'Assignment', attempt: 'Test', report: 'Term report', subject: 'My subjects', rene: 'Ask Rene', practice: 'Practice', tab: '' }[r.to]

/** One number in the summary card. */
const Stat = ({ value, label, last }: { value: string; label: string; last?: boolean }) => <View style={{ flex: 1, paddingHorizontal: 12, borderRightWidth: last ? 0 : 1, borderColor: 'rgba(255,255,255,0.18)' }}><T bold style={{ color: C.white, fontSize: 20, lineHeight: 26 }}>{value}</T><T small style={{ color: '#c8cad3' }}>{label}</T></View>
/** A section title with an optional link on the right, so every section starts the same way. */
const Head = ({ title, more, onMore }: { title: string; more?: string; onMore?: () => void }) => <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}><T bold accessibilityRole="header" style={{ fontSize: 19 }}>{title}</T>{!!more && <T bold accessibilityRole="button" onPress={onMore} style={{ color: C.violet, fontSize: 15, paddingVertical: 4, paddingLeft: 12 }}>{more}</T>}</View>
const SHORTCUTS: [string, IconName, Route][] = [['Study', 'book-outline', { to: 'tab', tab: 'study' }], ['Tests', 'document-text-outline', { to: 'page', page: 'exams' }], ['Assignments', 'clipboard-outline', { to: 'tab', tab: 'work' }], ['Ask Rene', 'chatbubble-ellipses-outline', { to: 'tab', tab: 'rene' }],
  ['Progress', 'trending-up-outline', { to: 'page', page: 'progress' }], ['Timetable', 'time-outline', { to: 'page', page: 'timetable' }], ['Planner', 'calendar-number-outline', { to: 'page', page: 'planner' }], ['Activities', 'people-outline', { to: 'page', page: 'activities' }]]

function Home({ go, name }: { go: Go; name: string }) {
  const { offline, session } = useApp(), me = useLoad<Me>('me/'), next = useLoad<Page<Lesson>>('lessons/?page=1&done=no'), hour = new Date().getHours(), d = me.data, marked = d?.subjects.filter((s) => s.average !== null) ?? []
  const passed = marked.filter((s) => s.average! >= s.pass_mark).length, initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  const coming = [...new Map((d?.subjects ?? []).flatMap((s) => s.next ? [[`${s.next.kind}${s.next.id}`, { ...s.next, subject: s.name }] as const] : [])).values()].sort((x, y) => x.at.localeCompare(y.at)).slice(0, 3)
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 18 }}><View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: 18 }}>{initials}</T></View>
      <View style={{ flex: 1 }}><T bold accessibilityRole="header" numberOfLines={1} style={{ fontSize: 21, lineHeight: 27 }}>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, {name.split(' ')[0]}</T><T small muted numberOfLines={1}>{[d?.class_name, new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })].filter(Boolean).join('  \u00b7  ')}</T></View></View>
    {offline && <View style={{ marginBottom: 14 }}><Note>You have no connection. Your marks show again when you are connected.</Note><Button title="Open my downloads" onPress={() => go({ to: 'page', page: 'downloaded' })} /></View>}
    {!d ? !offline && (me.error ? <Note>{me.error}</Note> : <Wait />) : <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Overall average ${d.average ?? 'none yet'}. Open my progress`} onPress={() => go({ to: 'page', page: 'progress' })} style={({ pressed }) => ({ backgroundColor: C.ink, borderRadius: 22, paddingVertical: 20, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 18 }}><View><T small style={{ color: '#c8cad3' }}>Overall average</T><T bold style={{ color: C.white, fontSize: 40, lineHeight: 46 }}>{d.average === null ? 'None yet' : `${d.average}%`}</T></View><T bold style={{ color: '#c9b8ff', fontSize: 15, marginBottom: 6 }}>My progress</T></View>
        <View style={{ flexDirection: 'row', paddingHorizontal: 8 }}><Stat value={marked.length ? `${passed}/${marked.length}` : '0'} label="passed" /><Stat value={d.attendance === null ? '-' : `${Math.round(d.attendance)}%`} label="attendance" /><Stat value={String(d.to_do_count)} label="to hand in" last /></View></Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 20, marginHorizontal: -4 }}>{SHORTCUTS.map(([label, icon, to]) => <Pressable key={label} accessibilityRole="button" onPress={() => go(to)} style={{ width: '25%', alignItems: 'center', paddingVertical: 8, gap: 7 }}>{({ pressed }) => <><View style={{ width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.blue : C.canvas }}><Icon name={icon} size={24} /></View><T small numberOfLines={1} style={{ fontSize: 13 }}>{label}</T></>}</Pressable>)}</View>
      {(coming.length > 0 || d.feedback_due > 0) && <><Head title="Coming up" more="Calendar" onMore={() => go({ to: 'page', page: 'calendar' })} /><View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 14 }}>
        {coming.map((n, i) => { const at = new Date(n.at); return <Pressable key={n.id} accessibilityRole="button" onPress={() => go(n.kind === 'test' ? { to: 'page', page: 'exams' } : { to: 'assignment', id: n.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
          <View style={{ width: 46, alignItems: 'center', borderRadius: 12, paddingVertical: 5, backgroundColor: n.kind === 'test' ? C.pink : C.blue }}><T small bold>{at.toLocaleDateString('en-ZA', { month: 'short' })}</T><T bold style={{ fontSize: 18, lineHeight: 22 }}>{at.getDate()}</T></View>
          <View style={{ flex: 1 }}><T bold numberOfLines={1}>{n.title}</T><T small muted numberOfLines={1}>{n.subject}, {n.kind === 'test' ? n.open ? 'test closes' : 'test' : 'due'} {fromNow(n.at)}</T></View><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable> })}
        {d.feedback_due > 0 && <Pressable accessibilityRole="button" onPress={() => go({ to: 'page', page: 'feedback' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, borderTopWidth: coming.length ? 1 : 0, borderColor: C.line }}><View style={{ width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.canvas }}><Icon name="chatbox-ellipses-outline" /></View><View style={{ flex: 1 }}><T bold>How was this term?</T><T small muted>Give feedback on {d.feedback_due} {d.feedback_due === 1 ? 'subject' : 'subjects'}</T></View><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable>}</View></>}</>}
    {!!next.data?.results[0] && <><Head title="Continue studying" more="My study" onMore={() => go({ to: 'tab', tab: 'study' })} /><Card lesson={next.data.results[0]} go={go} /></>}</ScrollView>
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
      {!top && tab === 'home' ? <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Image source={require('../assets/seal.png')} style={{ width: 40, height: 40 }} /><View style={{ flex: 1 }}><T bold accessibilityRole="header" numberOfLines={1} style={{ fontSize: 17, lineHeight: 22 }}>{schoolOf(session)?.name}</T><T small muted>Student portal</T></View></View> : <>      <View style={{ width: 88 }}>{top || tab !== 'home' ? <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => top ? back() : setTab('home')} style={{ width: 44, height: 44, justifyContent: 'center' }}><Icon name="chevron-back" size={28} /></Pressable> : <Image source={require('../assets/seal.png')} style={{ width: 38, height: 38 }} />}</View>
      <T bold accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>{title}</T></>}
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
  const role = schoolOf(session)?.role
  return session.user.must_change_password ? <Others /> : role === 'student' ? <Student /> : role === 'guardian' ? <Parent /> : <Others />
}
export default function App() { return <SafeAreaProvider><StatusBar style="dark" /><Root /></SafeAreaProvider> }
