import Ionicons from '@expo/vector-icons/Ionicons'
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps } from 'react-native'

export const C = { navy: '#14305a', ink: '#0e0e12', muted: '#4d5566', line: '#dfe3ea', canvas: '#f1f5f9', violet: '#6a48de', blue: '#cde6f8', pink: '#fccfe9', bad: '#b8243a', good: '#0f7a4d', white: '#ffffff' }
export type IconName = ComponentProps<typeof Ionicons>['name']
export const Icon = ({ name, size = 22, color = C.ink }: { name: IconName; size?: number; color?: string }) => <Ionicons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" aria-hidden />

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]+ ?/gu
/** The school asked for no emoji anywhere, also in what teachers, parents or Rene write. */
export const plain = (v: ReactNode): ReactNode => typeof v === 'string' ? v.replace(EMOJI, '') : Array.isArray(v) ? v.map(plain) : v
export const T = ({ style, bold, small, muted, children, ...p }: TextProps & { bold?: boolean; small?: boolean; muted?: boolean }) => <Text {...p} children={plain(children)} style={[s.text, bold && s.bold, small && s.small, muted && { color: C.muted }, style]} />
export const H = ({ children }: { children: ReactNode }) => <T bold accessibilityRole="header" style={{ fontSize: 20, marginTop: 20, marginBottom: 10 }}>{children}</T>

export function Button({ title, onPress, kind = 'dark', icon, disabled, busy, label }: { title: string; onPress: () => void; kind?: 'dark' | 'light' | 'bad' | 'violet'; icon?: IconName; disabled?: boolean; busy?: boolean; label?: string }) {
  const color = kind === 'light' ? C.ink : kind === 'bad' ? C.bad : C.white
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: kind === 'dark' ? C.ink : kind === 'violet' ? C.violet : C.white, borderWidth: 1, borderColor: kind === 'dark' ? C.ink : kind === 'violet' ? C.violet : C.line, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}>
    {busy ? <ActivityIndicator size="small" color={color} /> : icon && <Icon name={icon} size={17} color={color} />}<T bold style={{ color, fontSize: 15 }}>{title}</T></Pressable>
}
/** A round choice. `strong` is the violet one, as Downloaded in the design. */
export const Pill = ({ title, on, strong, onPress }: { title: string; on?: boolean; strong?: boolean; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.pill, strong ? { backgroundColor: C.violet, borderColor: C.violet } : on && { backgroundColor: C.blue }]}><T bold={on || strong} numberOfLines={1} style={{ fontSize: 14.5, color: strong ? C.white : C.ink }}>{title}</T></Pressable>
export const Note = ({ children, tone = 'pink' }: { children: ReactNode; tone?: 'pink' | 'blue' }) => <View accessibilityLiveRegion="polite" style={{ backgroundColor: C[tone], borderRadius: 18, padding: 15, marginBottom: 14 }}><T>{children}</T></View>
export const Wait = () => <ActivityIndicator color={C.violet} style={{ marginVertical: 40 }} size="large" />
export const Field = ({ label, error, ...p }: TextInputProps & { label: string; error?: string }) => <View style={{ marginBottom: 14 }}><T bold style={{ marginBottom: 6 }}>{label}</T><TextInput accessibilityLabel={label} placeholderTextColor="#6b7280" {...p} style={[s.field, p.style]} />{!!error && <T small style={{ color: C.bad, marginTop: 4 }}>{error}</T>}</View>

const LOOK: [RegExp, IconName][] = [[/social|geog/i, 'earth-outline'], [/math/i, 'calculator-outline'], [/physical sci|physics|chem/i, 'magnet-outline'], [/life sci|bio|agric/i, 'leaf-outline'], [/scien/i, 'flask-outline'], [/histor/i, 'library-outline'], [/life ori/i, 'people-outline'], [/techn|comput|inform/i, 'hardware-chip-outline'],
  [/account|econ|business|finan/i, 'wallet-outline'], [/art|music|drama|dance/i, 'brush-outline'], [/sport|physical/i, 'barbell-outline'], [/engl/i, 'book-outline'], [/afrik|zulu|xhosa|sotho|tswana|venda|tsonga|swati|ndebele|lang|french/i, 'language-outline']]
export const subjectIcon = (name: string): IconName => LOOK.find(([r]) => r.test(name))?.[1] ?? 'bookmark-outline'

export const Box = ({ children, title, color, pad = 15 }: { children: ReactNode; title?: string; color?: string; pad?: number }) => <View style={{ borderWidth: color ? 0 : 1, borderColor: C.line, backgroundColor: color ?? C.white, borderRadius: 20, padding: pad, marginBottom: 13 }}>{!!title && <T bold accessibilityRole="header" style={{ fontSize: 18.5, marginBottom: 8 }}>{title}</T>}{children}</View>
export const Badge = ({ text, tone = 'plain' }: { text: string; tone?: 'good' | 'bad' | 'warn' | 'plain' }) => <View style={{ alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: { good: '#e3f5ec', bad: '#fde8ea', warn: '#fdf2da', plain: C.canvas }[tone] }}><T small bold style={{ color: { good: C.good, bad: C.bad, warn: '#8f4a00', plain: C.muted }[tone] }}>{text}</T></View>
export const Bar = ({ value, color = C.violet, back = C.line }: { value: number; color?: string; back?: string }) => <View style={{ height: 9, borderRadius: 5, backgroundColor: back, overflow: 'hidden' }}><View style={{ height: 9, borderRadius: 5, width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: color }} /></View>
export const Wrong = ({ text }: { text?: string }) => text ? <View accessibilityLiveRegion="assertive" style={{ backgroundColor: '#fde8ea', borderRadius: 14, padding: 13, marginVertical: 8 }}><T style={{ color: C.bad }}>{text}</T></View> : null
export const Line = ({ title, sub, right, onPress, first, icon }: { title: string; sub?: string; right?: ReactNode; onPress?: () => void; first?: boolean; icon?: IconName }) => <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>{icon && <Icon name={icon} />}<View style={{ flex: 1 }}><T bold>{title}</T>{!!sub && <T small muted>{sub}</T>}</View>{right}</Pressable>
export const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
/** A choice from a short list. */
export const Choice = ({ title, on, onPress }: { title: string; on?: boolean; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 42, borderRadius: 21, borderWidth: 1, borderColor: on ? C.violet : C.line, backgroundColor: on ? C.violet : C.white, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: 14.5, color: on ? C.white : C.ink }}>{title}</T></Pressable>
export const sure = (title: string, text: string, yes: string, act: () => void) => Alert.alert(title, text, [{ text: 'Cancel', style: 'cancel' }, { text: yes, style: 'destructive', onPress: act }])
/** Red below the pass mark, amber up to 60, green above. */
export const band = (v: number, pass: number) => v < pass ? C.bad : v < Math.max(60, pass + 10) ? '#8f4a00' : C.good

type Loaded<D> = { data?: D; error?: string; again: () => Promise<void> }
/** A page that scrolls, can be pulled down to refresh, and shows what is missing while it loads. */
/** What every page starts with: the photo of its section. */
export const Top = createContext<ReactNode>(null)
export function Page<D>({ q, children }: { q: Loaded<D>; children: (d: D) => ReactNode }) {
  const [turning, setTurning] = useState(false), photo = useContext(Top)
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={turning} tintColor={C.violet} colors={[C.violet]} onRefresh={() => { setTurning(true); void q.again().finally(() => setTurning(false)) }} />}>{photo}{q.data !== undefined ? children(q.data) : q.error ? <><Note>{q.error}</Note><Button kind="light" title="Try again" onPress={() => void q.again()} /></> : <Wait />}</ScrollView>
}

const s = StyleSheet.create({
  text: { color: C.ink, fontSize: 16, lineHeight: 22 }, bold: { fontWeight: '700' }, small: { fontSize: 14, lineHeight: 19 },
  button: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pill: { flexGrow: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: C.ink, backgroundColor: C.white, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  field: { minHeight: 50, borderWidth: 1, borderColor: C.ink, borderRadius: 13, paddingHorizontal: 14, fontSize: 16, color: C.ink, backgroundColor: C.white },
})

export type ActivityProgress = { total: number; done: number; period: string; attendance: number | null; hours: number | null; next: { date: string; start: string | null; end: string | null } | null }
const soon = (iso: string) => {
  const d = new Date(`${iso}T00:00`), now = new Date(), days = Math.round((d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5)
  return `${days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`} (${d.toLocaleDateString('en-ZA', { weekday: 'long' })})`
}
/** One activity: sessions done out of all, attendance, hours, and the next session. */
export function ActivityCard({ name, p, who, children }: { name: string; p: ActivityProgress; who?: string; children?: ReactNode }) {
  const year = p.period === 'Full year', tone = year ? '#5fa833' : '#ef8f1f', pct = p.total ? Math.min(100, (100 * p.done) / p.total) : 0
  return <View style={{ borderBottomWidth: 1, borderColor: C.line, paddingVertical: 16 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}><T bold style={{ fontSize: 19 }}>{name}</T><View style={{ backgroundColor: tone, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1 }}><T small bold style={{ color: C.white }}>{p.period}</T></View>{!!who && <T small muted>{who}</T>}</View>
    {p.total > 0 && <View accessible accessibilityLabel={`${p.done} of ${p.total} sessions done`} style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', marginBottom: 4 }}><View style={{ width: `${Math.min(pct, 72)}%` }} /><View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 5, paddingHorizontal: 6 }}><T small>Done: {p.done}</T></View></View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, height: 9, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ width: `${pct}%`, height: 9, backgroundColor: tone }} /></View>
        <View style={{ backgroundColor: tone, borderTopRightRadius: 6, borderBottomRightRadius: 6, paddingHorizontal: 8, paddingVertical: 2, marginLeft: -2 }}><T small bold style={{ color: C.white }}>Total: {p.total}</T></View></View></View>}
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1, flexDirection: 'row', gap: 9, alignItems: 'center' }}><Icon name="person-circle-outline" size={32} color="#4caf50" /><View><T small muted>Attendance</T><T bold style={{ fontSize: 18 }}>{p.attendance === null ? 'Not marked' : `${p.attendance} %`}</T></View></View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 9, alignItems: 'center' }}><Icon name="stopwatch-outline" size={32} color="#ef8f1f" /><View><T small muted>Attendance hours</T><T bold style={{ fontSize: 18 }}>{p.hours === null ? '-' : `${p.hours} ${p.hours === 1 ? 'hour' : 'hours'}`}</T></View></View></View>
    {p.next && <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center', marginTop: 12 }}><View style={{ width: 32, borderWidth: 2, borderColor: C.violet, borderRadius: 6, overflow: 'hidden', alignItems: 'center' }}><View style={{ height: 6, alignSelf: 'stretch', backgroundColor: C.violet }} /><T bold small style={{ color: C.violet }}>{Number(p.next.date.slice(8))}</T></View>
      <View><T small muted>Next session</T><T bold>{soon(p.next.date)}{p.next.start && p.next.end ? ` ${p.next.start.slice(0, 5)} to ${p.next.end.slice(0, 5)}` : ''}</T></View></View>}
    {children}
  </View>
}

/** A window that comes up from the bottom. */
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <Modal transparent animationType="slide" onRequestClose={close}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(14,14,18,0.45)' }}><Pressable accessibilityLabel="Close the window" onPress={close} style={{ flex: 1, minHeight: 60 }} />
    <View accessibilityViewIsModal style={{ backgroundColor: C.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '88%' }}><View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 10 }}><T bold accessibilityRole="header" style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>{title}</T><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={26} /></Pressable></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 6, paddingBottom: 34 }}>{children}</ScrollView></View></KeyboardAvoidingView></Modal>
}
export const Tick = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) => <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => set(!on)} style={{ flexDirection: 'row', gap: 12, minHeight: 48, alignItems: 'center', paddingVertical: 5 }}><View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: on ? C.violet : '#9aa3b2', backgroundColor: on ? C.violet : C.white, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="checkmark" size={18} color={C.white} />}</View><T style={{ flex: 1 }}>{children}</T></Pressable>
/** Tabs in one row that can be pushed to the side. */
export function Tabs<K extends string>({ tabs, on, set }: { tabs: readonly (readonly [K, string])[]; on: K; set: (k: K) => void }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ flexGrow: 0, marginBottom: 14, marginHorizontal: -16 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 16 }}>{tabs.map(([k, t]) => <Pressable key={k || 'all'} accessibilityRole="tab" accessibilityState={{ selected: on === k }} aria-selected={on === k} onPress={() => set(k)} style={{ minHeight: 42, borderRadius: 21, paddingHorizontal: 15, justifyContent: 'center', backgroundColor: on === k ? C.navy : C.canvas }}><T bold style={{ fontSize: 14.5, color: on === k ? C.white : C.ink }}>{t}</T></Pressable>)}</ScrollView>
}
export const Round = ({ icon, label, onPress, color = C.white }: { icon: IconName; label: string; onPress: () => void; color?: string }) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: color, borderWidth: color === C.white ? 1 : 0, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}><Icon name={icon} size={21} /></Pressable>
