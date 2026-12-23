import { useEffect, useState, type ReactNode } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { fromSite, useApp } from './api'
import { fetched } from './files'
import { Icon, subjectIcon, T, type IconName } from './ui'

// The same photos as on the platform (frontend/public/photos). They come from there, so the app stays small.
const NAMED: [RegExp, string][] = [[/swim|water polo/i, 'swim'], [/athlet|run|cross.?country/i, 'track'], [/basket|netball|volley/i, 'court'], [/chess/i, 'chess'], [/debat|speak|union|council/i, 'debate'], [/read|book|librar|writ/i, 'books'], [/garden|eco|nature|environment/i, 'garden']]
const BY: Record<string, string> = { sport: 'football', music: 'music', drama: 'stage', art: 'paint', coding: 'code', society: 'debate', volunteer: 'garden', other: 'event' }
const NEWS: Record<string, string> = { notice: 'notice', emergency: 'emergency', exam: 'exam', event: 'event', sport: 'football', transport: 'bus', teacher: 'classroom', newsletter: 'news' }
export const clubPhoto = (name: string, section: string) => (['sport', 'society', 'volunteer', 'other'].includes(section) && NAMED.find(([r]) => r.test(name))?.[1]) || BY[section] || 'event'
export const newsPhoto = (category: string) => NEWS[category] ?? 'notice'

/** A picture of the school, fetched with the sign-in. Without one: a photo of the platform, and if that is missing a sign on a colour. */
export function Pic({ url, photo, icon, color, ink = '#ffffff', size, height, radius = 14 }: { url: string | null; photo?: string; icon: IconName; color: string; ink?: string; size?: number; height?: number; radius?: number }) {
  const { server } = useApp(), [uri, setUri] = useState(''), [gone, setGone] = useState(''), box = { width: size ?? ('100%' as const), height: height ?? size, borderRadius: radius }, own = photo ? `${server}/photos/${photo}.jpg` : ''
  useEffect(() => { let on = true; setUri(''); if (url) void fetched(url, 'picture.jpg').then((u) => { if (on) setUri(u) }).catch(() => {}); return () => { on = false } }, [url])
  if (uri) return <Image source={{ uri }} accessible={false} resizeMode="cover" style={box} />
  return <View style={{ ...box, backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Icon name={icon} size={size ? size * 0.48 : Math.min(76, (height ?? 100) * 0.5)} color={ink} />
    {!!own && !url && gone !== own && <Image source={{ uri: own, headers: fromSite(server) }} accessible={false} resizeMode="cover" onError={() => setGone(own)} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />}</View>
}

const SUBJECTS: [RegExp, string][] = [[/social|geog|touris/i, 'globe'], [/math/i, 'maths'], [/physical sci|physics|chem/i, 'physics'], [/agric/i, 'field'], [/life sci|bio/i, 'leaves'], [/comput|inform|coding|robot/i, 'code'], [/techn|electr|mechan|engineer/i, 'circuit'], [/scien/i, 'science'], [/histor/i, 'history'], [/life ori/i, 'hands'],
  [/account|econ|business|financ/i, 'coins'], [/music/i, 'music'], [/drama|dance|theat/i, 'stage'], [/\barts?\b|design|visual/i, 'paint'], [/engl/i, 'writing'], [/afrik|zulu|xhosa|sotho|tswana|venda|tsonga|swati|ndebele|lang|french/i, 'pages'], [/sport|physical/i, 'track']]
const SOLID: Record<string, string> = { globe: '#9a5a08', maths: '#1c4f8f', physics: '#12616e', science: '#12616e', field: '#0f7a4d', leaves: '#0f7a4d', coins: '#0f7a4d', history: '#7a4a1e', hands: '#a02f4d', code: '#4a3f9b', circuit: '#4a3f9b', music: '#8a2f7a', stage: '#8a2f7a', paint: '#8a2f7a', track: '#b8420f' }
/** The photo of a subject: a square, or the whole width with only a height. */
export function SubjectPic({ subject, size, height, radius }: { subject: string; size?: number; height?: number; radius?: number }) {
  const photo = SUBJECTS.find(([r]) => r.test(subject))?.[1] ?? 'books'
  return <Pic url={null} photo={photo} icon={subjectIcon(subject)} color={SOLID[photo] ?? '#14305a'} size={size} height={height} radius={radius} />
}

/** The photo of each section, by the name of its page. The same as on the platform. */
export const SECTION: Record<string, string> = { home: 'school', study: 'library', rene: 'laptop', work: 'notebook', assignment: 'notebook', more: 'school', exams: 'exam', attempt: 'exam', progress: 'chart', subject: 'books', subjects: 'books', planner: 'notebook', week: 'notebook', practice: 'maths', achievements: 'trophy', behaviour: 'hands', timetable: 'hourglass', live: 'laptop', activities: 'football', announcements: 'news', notices: 'news',
  feedback: 'talk', account: 'office', calendar: 'notice', notifications: 'typing', downloaded: 'library', report: 'pages', reports: 'pages', updates: 'family', messages: 'typing', child: 'family', attendance: 'classroom', results: 'graduates', homework: 'notebook', fees: 'coins' }
/** A small photo where a drawn sign would be. */
export const Shot = ({ name, size, radius = 14, off }: { name: string; size: number; radius?: number; off?: boolean }) => <View style={{ opacity: off ? 0.4 : 1 }}><Pic url={null} photo={name} icon="image-outline" color="#14305a" size={size} radius={radius} /></View>
/** A wide photo with words on it, at the top of a page. */
export const Strip = ({ name, title, text, height = 104, children }: { name: string; title?: string; text?: string; height?: number; children?: ReactNode }) => <View style={{ minHeight: height, borderRadius: 20, overflow: 'hidden', marginBottom: 14, justifyContent: 'flex-end', backgroundColor: '#14305a' }}>
  <View style={StyleSheet.absoluteFill}><View style={{ flex: 1 }}><Cover name={name} /></View></View>{!!(title || text || children) && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,30,60,0.5)' }]} />}
  {!!(title || text || children) && <View style={{ padding: 16, gap: 2 }}>{!!title && <T bold accessibilityRole="header" style={{ color: '#ffffff', fontSize: 22, lineHeight: 28 }}>{title}</T>}{!!text && <T style={{ color: '#ffffff' }}>{text}</T>}{children}</View>}</View>
function Cover({ name }: { name: string }) {
  const { server } = useApp(), [gone, setGone] = useState(false)
  return gone ? null : <Image source={{ uri: `${server}/photos/${name}.jpg`, headers: fromSite(server) }} accessible={false} resizeMode="cover" onError={() => setGone(true)} style={{ width: '100%', height: '100%' }} />
}
