import { SECTION, Shot, Strip } from './Pic'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Alert, BackHandler, Image, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Account, Feedback, Live, Notifications } from './School'
import { Calendar, NoticePage, Notices } from './Board'
import { Activities } from './Clubs'
import { Achievements, Progress } from './Mine'
import { Practice } from './Practise'
import { MyTimetable } from './Week'
import { Centre, MyAssignments } from './Centre'
import { MyBehaviour } from './Behaviour'
import { Planner, ReportPage, SubjectPage } from './Learning'
import { Attempt, Exams } from './Attempt'
import { Rene } from './Rene'
import { AssignmentPage } from './Work'
import { api, fromNow, schoolOf, signOut, start, useApp, type Lesson, type Me, type Page } from './api'
import { loadSaved, removeAll, useDownloads } from './downloads'
import { Card, Downloaded, LessonPage, Study } from './Lessons'
import { screenFor, useLoad, type Go, type Name, type Route } from './load'
import Parent from './Parent'
import SignIn from './SignIn'
import { Button, C, H, Icon, Note, T, Wait, type IconName, Top } from './ui'
import Web from './Web'

type Tab = 'home' | 'study' | 'rene' | 'work' | 'more'
const TABS: [Tab, string, IconName, IconName][] = [['home', 'Home', 'home-outline', 'home'], ['study', 'Study', 'book-outline', 'book'], ['rene', 'Rene', 'chatbubble-ellipses-outline', 'chatbubble-ellipses'], ['work', 'Assignments', 'clipboard-outline', 'clipboard'], ['more', 'More', 'menu-outline', 'menu']]
const TITLE: Record<Tab, string> = { home: '', study: 'My study', rene: 'Ask Rene', work: 'Assignments', more: 'More' }
const PAGES: Record<Name, [string, IconName]> = { exams: ['Tests and exams', 'document-text-outline'], progress: ['My progress', 'trending-up-outline'], subjects: ['My courses', 'library-outline'], planner: ['My plan', 'calendar-number-outline'], practice: ['Practice', 'locate-outline'], achievements: ['Achievements', 'ribbon-outline'], behaviour: ['My behaviour', 'shield-outline'],
  timetable: ['Timetable', 'time-outline'], live: ['Live classes', 'videocam-outline'], activities: ['Activities', 'people-outline'], announcements: ['Notice Board', 'megaphone-outline'], feedback: ['Give feedback', 'chatbox-ellipses-outline'], account: ['My account and student card', 'person-circle-outline'], calendar: ['Calendar', 'calendar-outline'], notifications: ['Notifications', 'notifications-outline'], downloaded: ['Downloaded', 'cloud-download-outline'], week: ['Week calendar', 'calendar-number-outline'] }
const titleOf = (r: Route) => r.to === 'page' ? PAGES[r.page][0].replace(' and student card', '') : { lesson: 'Lesson', assignment: 'Assignment', attempt: 'Test', report: 'Term report', subject: 'My subjects', rene: 'Ask Rene', practice: 'Practice', notice: 'Notice', tab: '' }[r.to]

/** A section title with an optional link on the right, so every section starts the same way. */
const Head = ({ title, more, onMore }: { title: string; more?: string; onMore?: () => void }) => <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}><T bold accessibilityRole="header" style={{ fontSize: 19 }}>{title}</T>{!!more && <T bold accessibilityRole="button" onPress={onMore} style={{ color: C.violet, fontSize: 15, paddingVertical: 4, paddingLeft: 12 }}>{more}</T>}</View>
const SHORTCUTS: [string, string, Route][] = [['Study', 'library', { to: 'tab', tab: 'study' }], ['Tests', 'exam', { to: 'page', page: 'exams' }], ['Assignments', 'notebook', { to: 'tab', tab: 'work' }], ['Ask Rene', 'laptop', { to: 'tab', tab: 'rene' }],
  ['Progress', 'chart', { to: 'page', page: 'progress' }], ['Timetable', 'hourglass', { to: 'page', page: 'timetable' }], ['My plan', 'writing', { to: 'page', page: 'planner' }], ['Activities', 'football', { to: 'page', page: 'activities' }]]

function Home({ go, name }: { go: Go; name: string }) {
  const { offline, session } = useApp(), me = useLoad<Me>('me/'), next = useLoad<Page<Lesson>>('lessons/?page=1&done=no'), hour = new Date().getHours(), d = me.data
  const coming = [...new Map((d?.subjects ?? []).flatMap((s) => s.next ? [[`${s.next.kind}${s.next.id}`, { ...s.next, subject: s.name }] as const] : [])).values()].sort((x, y) => x.at.localeCompare(y.at)).slice(0, 3)
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32 }}>
    <Strip name="school" height={150} title={`${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, ${name.split(' ')[0]}`} text={[d?.class_name, new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })].filter(Boolean).join(', ')} />
    {offline && <View style={{ marginBottom: 14 }}><Note>You have no connection. Your marks show again when you are connected.</Note><Button title="Open my downloads" onPress={() => go({ to: 'page', page: 'downloaded' })} /></View>}
    {!d ? !offline && (me.error ? <Note>{me.error}</Note> : <Wait />) : <>
      {!!d.next_action && <View style={{ borderWidth: 1, borderColor: C.line, borderLeftWidth: 6, borderLeftColor: C.violet, borderRadius: 18, padding: 16, marginBottom: 14, gap: 6 }}><T small bold muted>Your next best action</T><T bold style={{ fontSize: 19, lineHeight: 25 }}>{d.next_action.title}</T><T style={{ marginBottom: 6 }}>{d.next_action.text}</T>
        <Button title={d.next_action.minutes ? `${d.next_action.label} (${d.next_action.minutes} min)` : d.next_action.label} onPress={() => { const to = screenFor(d.next_action!.link); if (to) go(to) }} /></View>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4, marginHorizontal: -4 }}>{SHORTCUTS.map(([label, photo, to]) => <Pressable key={label} accessibilityRole="button" onPress={() => go(to)} style={{ width: '25%', alignItems: 'center', paddingVertical: 8, gap: 7 }}>{({ pressed }) => <><View style={{ opacity: pressed ? 0.7 : 1 }}><Shot name={photo} size={66} radius={20} /></View><T small numberOfLines={1} style={{ fontSize: 13 }}>{label}</T></>}</Pressable>)}</View>
      {(coming.length > 0 || d.feedback_due > 0) && <><Head title="Coming up" more="Calendar" onMore={() => go({ to: 'page', page: 'calendar' })} /><View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 14 }}>
        {coming.map((n, i) => { const at = new Date(n.at); return <Pressable key={n.id} accessibilityRole="button" onPress={() => go(n.kind === 'test' ? { to: 'page', page: 'exams' } : { to: 'assignment', id: n.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
          <View style={{ width: 46, alignItems: 'center', borderRadius: 12, paddingVertical: 5, backgroundColor: n.kind === 'test' ? C.pink : C.blue }}><T small bold>{at.toLocaleDateString('en-ZA', { month: 'short' })}</T><T bold style={{ fontSize: 18, lineHeight: 22 }}>{at.getDate()}</T></View>
          <View style={{ flex: 1 }}><T bold numberOfLines={1}>{n.title}</T><T small muted numberOfLines={1}>{n.subject}, {n.kind === 'test' ? n.open ? 'test closes' : 'test' : 'due'} {fromNow(n.at)}</T></View><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable> })}
        {d.feedback_due > 0 && <Pressable accessibilityRole="button" onPress={() => go({ to: 'page', page: 'feedback' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, borderTopWidth: coming.length ? 1 : 0, borderColor: C.line }}><Shot name="talk" size={46} radius={12} /><View style={{ flex: 1 }}><T bold>How was this term?</T><T small muted>Give feedback on {d.feedback_due} {d.feedback_due === 1 ? 'subject' : 'subjects'}</T></View><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable>}</View></>}</>}
    {!!next.data?.results[0] && <><Head title="Continue studying" more="My study" onMore={() => go({ to: 'tab', tab: 'study' })} /><Card lesson={next.data.results[0]} go={go} /></>}</ScrollView>
}

function More({ go }: { go: Go }) {
  const { list } = useDownloads(), leave = async () => { try { await signOut(); removeAll() } catch { Alert.alert('Not signed out', 'Signing out needs a connection. Please try again later.') } }
  return <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 9 }}>{(Object.keys(PAGES) as Name[]).slice(0, 14).map((page) => <Pressable key={page} accessibilityRole="button" onPress={() => go({ to: 'page', page })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 62, paddingHorizontal: 10, borderRadius: 17, backgroundColor: pressed ? C.blue : C.canvas })}><Shot name={SECTION[page] ?? 'school'} size={44} radius={12} /><T bold style={{ flex: 1 }}>{PAGES[page][0]}</T><Icon name="chevron-forward" size={18} color={C.muted} /></Pressable>)}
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
    case 'notice': return <NoticePage id={r.id} />
    case 'tab': return null
  }
  switch (r.page) {
    case 'exams': return <Exams go={go} />
    case 'progress': return <Progress go={go} />
    case 'subjects': return <Centre tab="courses" go={go} />
    case 'planner': return <Centre tab="plan" go={go} />
    case 'week': return <Planner go={go} />
    case 'practice': return <Practice go={go} />
    case 'behaviour': return <MyBehaviour />
    case 'achievements': return <Achievements />
    case 'timetable': return <MyTimetable go={go} at={r.at} />
    case 'live': return <Live />
    case 'activities': return <Activities />
    case 'announcements': return <Notices open={(id) => go({ to: 'notice', id })} />
    case 'feedback': return <Feedback />
    case 'account': return <Account />
    case 'calendar': return <Calendar go={go} at={r.at} />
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
      {!top && tab === 'home' ? <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Image source={require('../assets/seal.png')} style={{ width: 40, height: 40 }} /><View style={{ flex: 1 }}><T bold accessibilityRole="header" numberOfLines={1} style={{ fontSize: 17, lineHeight: 22 }}>{schoolOf(session)?.name}</T><T small muted>Student portal</T></View></View> : <><View style={{ width: 88 }}>{top || tab !== 'home' ? <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => top ? back() : setTab('home')} style={{ width: 44, height: 44, justifyContent: 'center' }}><Icon name="chevron-back" size={28} /></Pressable> : <Image source={require('../assets/seal.png')} style={{ width: 38, height: 38 }} />}</View>
      <T bold accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>{title}</T></>}
      <View style={{ width: 88, flexDirection: 'row', justifyContent: 'flex-end' }}><Pressable accessibilityRole="button" accessibilityLabel="Calendar" onPress={() => go({ to: 'page', page: 'calendar' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="calendar-outline" size={24} /></Pressable>
      {!top && tab === 'home' && <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => go({ to: 'page', page: 'notifications' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="notifications-outline" size={24} />{unread > 0 && <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T bold style={{ color: C.white, fontSize: 11, lineHeight: 14 }}>{unread > 99 ? '99+' : unread}</T></View>}</Pressable>}</View></View>}
    <View key={tab} style={{ flex: 1, display: top ? 'none' : 'flex' }}>{tab === 'home' ? <Home go={go} name={name} /> : tab === 'study' ? <Study go={go} /> : tab === 'rene' ? <Rene go={go} name={name} /> : tab === 'work' ? <Top.Provider value={<Strip name="notebook" />}><MyAssignments go={go} /></Top.Provider> : <More go={go} />}</View>
    {top && <View key={`${stack.length}${JSON.stringify(top)}`} style={{ flex: 1 }}><Top.Provider value={top.to === 'attempt' || top.to === 'notice' || top.to === 'subject' || top.to === 'practice' ? null : <Strip name={SECTION[top.to === 'page' ? top.page : top.to] ?? 'school'} />}><Screen r={top} go={go} back={back} name={name} /></Top.Provider></View>}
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
