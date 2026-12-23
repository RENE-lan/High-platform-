import { Strip } from './Pic'
import { useEffect, useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { api, ApiError, enter, guess, joinNew, now, set, signIn, useApp, useServer, type Joined, type Session } from './api'
import { read, write } from './store'
import { Button, C, Field, Icon, Note, Pill, T } from './ui'

export default function SignIn() {
  const { session, server, ended } = useApp(), schools = session?.student_schools
  const [who, setWho] = useState<'student' | 'other' | 'new'>(ended ? 'student' : 'new'), [sign, setSign] = useState(''), [again, setAgain] = useState(''), [fields, setFields] = useState<Record<string, string>>({}), [school, setSchool] = useState(''), [id, setId] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState('')
  const [step, setStep] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [address, setAddress] = useState(server || guess()), [change, setChange] = useState(false)
  const look = async () => {
    setBusy(true); setError('')
    try { const fresh = await api<Session>('session/'); const old = now().session
      // After a sign-in ended the old account stays known for its downloads, but the schools and ways to sign up are the platform's of today.
      set({ session: old?.user ? { ...old, csrf: fresh.csrf, student_schools: fresh.student_schools ?? [], sms_sign_up: fresh.sms_sign_up, sign_up_channels: fresh.sign_up_channels } : fresh }); setChange(false) } catch (e) { setError((e as Error).message); setChange(true) }
    setBusy(false)
  }
  useEffect(() => { if (!schools) void look() }, [])  // eslint-disable-line react-hooks/exhaustive-deps
  /** A new student has no ID yet, so a phone that never signed in starts on Create account. */
  useEffect(() => { void read<'student' | 'other'>('signed-in-as').then((v) => { if (v) setWho(v) }) }, [])
  const go = async () => {
    if (who === 'new') return join()
    setBusy(true); setError('')
    try { await signIn({ ...(who === 'student' ? { school: school || schools?.[0]?.id || '', student_id: id.trim() } : { email: email.trim() }), password, ...(step ? { code: code.trim() } : {}) }); write('signed-in-as', who) } catch (e) {
      if (e instanceof ApiError && e.code === 'two_factor' && !step) setStep(true); else setError((e as Error).message)
    }
    setBusy(false)
  }
  /** A new student: the ID and the one-time code from the school's sign-up slip, then a password. */
  const join = async () => {
    setFields({})
    if (password !== again) return setFields({ again: 'The two passwords are different.' })
    setBusy(true); setError('')
    try { await signIn({ school: school || schools?.[0]?.id || '', student_id: id.trim(), code: sign.trim().toUpperCase(), password }, 'register/'); write('signed-in-as', 'student') } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fields).length) setFields(e.fields); else setError((e as Error).message)
    }
    setBusy(false)
  }
  const [how, setHow] = useState<'number' | 'slip'>('number'), [phone, setPhone] = useState(''), [first, setFirst] = useState(''), [last, setLast] = useState(''), [ready, setReady] = useState<Joined | null>(null)
  /** Name, cell number and an own password. The platform answers with the student ID, already signed in. */
  const create = async () => {
    setFields({})
    if (password !== again) return setFields({ again: 'The two passwords are different.' })
    setBusy(true); setError('')
    try { setReady(await joinNew({ school: school || schools?.[0]?.id || '', first_name: first.trim(), last_name: last.trim(), phone: phone.trim(), password })) } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fields).length) setFields(e.fields); else setError((e as Error).message)
    }
    setBusy(false)
  }
  const swap = (to: 'student' | 'new' | 'other') => { setWho(to); setError(''); setFields({}); setPassword(''); setAgain('') }
  const tabs = who === 'other' ? <T bold style={{ fontSize: 19, marginBottom: 14, textAlign: 'center' }}>Staff and parents</T> : <><View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 6, backgroundColor: C.canvas, borderRadius: 16, padding: 4, marginBottom: 18 }}>{([['new', 'Create account'], ['student', 'Sign in']] as const).map(([k, t]) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: who === k }} onPress={() => swap(k)} style={{ flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: who === k ? C.violet : 'transparent' }}><T bold style={{ color: who === k ? C.white : C.ink }}>{t}</T></Pressable>)}</View>{schools?.length === 0 && <Note>No school has been added yet. The administrator must first sign in on the website and add the school.</Note>}</>
  const other = <View style={{ borderTopWidth: 1, borderColor: C.line, marginTop: 20, paddingTop: 12, alignItems: 'center' }}><T bold accessibilityRole="button" onPress={() => swap(who === 'other' ? 'new' : 'other')} style={{ color: C.violet, padding: 8 }}>{who === 'other' ? 'I am a student' : 'Staff or parent sign-in'}</T></View>
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, flexGrow: 1, justifyContent: 'center' }}>
    <View style={{ marginHorizontal: -22, marginTop: -22, marginBottom: -46 }}><Strip name="school" height={170} /></View><Image source={require('../assets/seal.png')} accessibilityIgnoresInvertColors style={{ width: 104, height: 104, alignSelf: 'center' }} />
    <T bold accessibilityRole="header" style={{ fontSize: 26, lineHeight: 32, textAlign: 'center', marginVertical: 14 }}>High School Platform</T>
    {ended && !ready && <Note>Your sign-in has ended. Please sign in again. Your downloaded lessons are still here.</Note>}
    {!!error && <View accessibilityLiveRegion="assertive" style={{ backgroundColor: '#fde8ea', borderRadius: 14, padding: 13, marginBottom: 14 }}><T style={{ color: C.bad }}>{error}</T></View>}
    {change ? <><Field label="Address of the platform" value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="http://192.168.1.20:8082" /><Button title="Connect" busy={busy} onPress={() => { useServer(address); void look() }} /></>
      : step ? <><T style={{ marginBottom: 14 }}>Type the 6-digit code from your authenticator app.</T><Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={20} /><Button title="Sign in" busy={busy} disabled={!code} onPress={() => void go()} /><View style={{ height: 10 }} /><Button kind="light" title="Back" onPress={() => { setStep(false); setCode('') }} /></>
        : ready ? <View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}><Icon name="checkmark-circle-outline" size={48} color={C.good} /><T bold style={{ fontSize: 22, lineHeight: 30 }}>Your account is ready</T>
          <T muted style={{ marginTop: 14 }}>Your student ID</T><View style={{ alignSelf: 'stretch', alignItems: 'center', backgroundColor: C.canvas, borderRadius: 16, paddingVertical: 14, marginVertical: 6 }}><T bold selectable style={{ fontSize: 30, lineHeight: 38 }}>{ready.student_id}</T></View>
          <T muted style={{ textAlign: 'center', marginBottom: 18 }}>Write it down. Next time, sign in with this ID or your cell number, and your password.</T><View style={{ alignSelf: 'stretch' }}><Button kind="violet" title="Continue" onPress={() => { write('signed-in-as', 'student'); enter(ready) }} /></View></View>
        : who === 'new' ? <>{tabs}
          {(schools?.length ?? 0) > 1 && <View style={{ marginBottom: 14, gap: 8 }}><T bold>School</T>{schools!.map((s) => <Pill key={s.id} title={s.name} on={school === s.id} onPress={() => setSchool(s.id)} />)}</View>}
          {how === 'number' ? <>
            <Field label="First name" value={first} onChangeText={setFirst} error={fields.first_name} autoComplete="given-name" maxLength={80} />
            <Field label="Last name" value={last} onChangeText={setLast} error={fields.last_name} autoComplete="family-name" maxLength={80} />
            <Field label="Cell phone number" value={phone} onChangeText={setPhone} error={fields.phone} keyboardType="phone-pad" autoComplete="tel" maxLength={20} placeholder="082 123 4567" />
            <Field label="Choose a password (at least 10 characters)" value={password} onChangeText={setPassword} error={fields.password} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
            <Field label="Type the password again" value={again} onChangeText={setAgain} error={fields.again} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
            <Button kind="violet" title="Create my account" busy={busy} disabled={!first.trim() || !last.trim() || phone.replace(/\D/g, '').length < 9 || password.length < 10 || !again || !schools?.length || (schools.length > 1 && !school)} onPress={() => void create()} />
            {password.length > 0 && password.length < 10 && <T muted style={{ marginTop: 10 }}>The password needs at least 10 characters.</T>}
            {!busy && !schools && <View style={{ marginTop: 12, gap: 8 }}><T muted>The list of schools did not load.</T><Button kind="light" title="Try again" onPress={() => void look()} /></View>}
            {(schools?.length ?? 0) > 1 && !school && <T muted style={{ marginTop: 10 }}>Choose your school above first.</T>}</> : <>
          <T muted style={{ marginBottom: 14 }}>Your school gives you a sign-up slip with your student ID and a code. The code works once.</T>
          <Field label="Student ID" value={id} onChangeText={setId} error={fields.student_id} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={30} />
          <Field label="Sign-up code from your school" value={sign} onChangeText={setSign} error={fields.code} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} placeholder="ABCD-EFGH" />
          <Field label="Choose a password (at least 10 characters)" value={password} onChangeText={setPassword} error={fields.password} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          <Field label="Type the password again" value={again} onChangeText={setAgain} error={fields.again} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          <Button title="Create my account" busy={busy} disabled={!id.trim() || sign.trim().length < 4 || password.length < 10 || !again || ((schools?.length ?? 0) > 1 && !school)} onPress={() => void join()} /></>}
          <T small accessibilityRole="button" onPress={() => setHow(how === 'number' ? 'slip' : 'number')} style={{ textAlign: 'center', color: C.muted, textDecorationLine: 'underline', padding: 8, marginTop: 8 }}>{how === 'number' ? 'My school gave me a slip with a code' : 'I have no slip'}</T>{other}</>
        : <>{tabs}
          {who === 'student' ? <>{(schools?.length ?? 0) > 1 && <View style={{ marginBottom: 14, gap: 8 }}><T bold>School</T>{schools!.map((s) => <Pill key={s.id} title={s.name} on={school === s.id} onPress={() => setSchool(s.id)} />)}</View>}<Field label="Student ID or cell number" value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={30} /></>
            : <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" />}
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
          <Button title="Sign in" busy={busy} disabled={!password || (who === 'student' ? !id.trim() || ((schools?.length ?? 0) > 1 && !school) : !email.trim())} onPress={() => void go()} />
          <T small muted style={{ textAlign: 'center', marginTop: 14 }}>Forgot your password? Ask the school office to reset it.</T>{other}
          <T small accessibilityRole="button" onPress={() => setChange(true)} style={{ textAlign: 'center', marginTop: 10, color: C.violet, padding: 8 }}>Connected to {server.replace(/^https?:\/\//, '') || 'nothing yet'}. Change</T></>}
  </ScrollView></KeyboardAvoidingView>
}
