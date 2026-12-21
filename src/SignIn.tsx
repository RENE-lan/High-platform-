import { useEffect, useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { api, ApiError, guess, now, set, signIn, useApp, useServer, type Session } from './api'
import { Button, C, Field, Note, Pill, T } from './ui'

export default function SignIn() {
  const { session, server, ended } = useApp(), schools = session?.student_schools
  const [who, setWho] = useState<'student' | 'other' | 'new'>('student'), [sign, setSign] = useState(''), [again, setAgain] = useState(''), [fields, setFields] = useState<Record<string, string>>({}), [school, setSchool] = useState(''), [id, setId] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState('')
  const [step, setStep] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [address, setAddress] = useState(server || guess()), [change, setChange] = useState(false)
  const look = async () => {
    setBusy(true); setError('')
    try { const fresh = await api<Session>('session/'); if (!now().session?.user) set({ session: fresh }); setChange(false) } catch (e) { setError((e as Error).message); setChange(true) }
    setBusy(false)
  }
  useEffect(() => { if (!schools && !ended) void look() }, [])  // eslint-disable-line react-hooks/exhaustive-deps
  const go = async () => {
    if (who === 'new') return join()
    setBusy(true); setError('')
    try { await signIn({ ...(who === 'student' ? { school: school || schools?.[0]?.id || '', student_id: id.trim() } : { email: email.trim() }), password, ...(step ? { code: code.trim() } : {}) }) } catch (e) {
      if (e instanceof ApiError && e.code === 'two_factor' && !step) setStep(true); else setError((e as Error).message)
    }
    setBusy(false)
  }
  /** A new student: the ID and the one-time code from the school's sign-up slip, then a password. */
  const join = async () => {
    setFields({})
    if (password !== again) return setFields({ again: 'The two passwords are different.' })
    setBusy(true); setError('')
    try { await signIn({ school: school || schools?.[0]?.id || '', student_id: id.trim(), code: sign.trim().toUpperCase(), password }, 'register/') } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fields).length) setFields(e.fields); else setError((e as Error).message)
    }
    setBusy(false)
  }
  const swap = (to: 'student' | 'new') => { setWho(to); setError(''); setFields({}); setPassword(''); setAgain('') }
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, flexGrow: 1, justifyContent: 'center' }}>
    <Image source={require('../assets/seal.png')} accessibilityIgnoresInvertColors style={{ width: 104, height: 104, alignSelf: 'center' }} />
    <T bold accessibilityRole="header" style={{ fontSize: 26, lineHeight: 32, textAlign: 'center', marginVertical: 14 }}>{who === 'new' ? 'Create your student account' : 'High School Platform'}</T>
    {ended && <Note>Your sign-in has ended. Please sign in again. Your downloaded lessons are still here.</Note>}
    {!!error && <View accessibilityLiveRegion="assertive" style={{ backgroundColor: '#fde8ea', borderRadius: 14, padding: 13, marginBottom: 14 }}><T style={{ color: C.bad }}>{error}</T></View>}
    {change ? <><Field label="Address of the platform" value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="http://192.168.1.20:8082" /><Button title="Connect" busy={busy} onPress={() => { useServer(address); void look() }} /></>
      : step ? <><T style={{ marginBottom: 14 }}>Type the 6-digit code from your authenticator app.</T><Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={20} /><Button title="Sign in" busy={busy} disabled={!code} onPress={() => void go()} /><View style={{ height: 10 }} /><Button kind="light" title="Back" onPress={() => { setStep(false); setCode('') }} /></>
        : who === 'new' ? <>{(schools?.length ?? 0) > 1 && <View style={{ marginBottom: 14, gap: 8 }}><T bold>School</T>{schools!.map((s) => <Pill key={s.id} title={s.name} on={school === s.id} onPress={() => setSchool(s.id)} />)}</View>}
          <T muted style={{ marginBottom: 14 }}>Your school gives you a sign-up slip with your student ID and a code. The code works once.</T>
          <Field label="Student ID" value={id} onChangeText={setId} error={fields.student_id} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={30} />
          <Field label="Sign-up code from your school" value={sign} onChangeText={setSign} error={fields.code} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} placeholder="ABCD-EFGH" />
          <Field label="Choose a password (at least 10 characters)" value={password} onChangeText={setPassword} error={fields.password} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          <Field label="Type the password again" value={again} onChangeText={setAgain} error={fields.again} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          <Button title="Create my account" busy={busy} disabled={!id.trim() || sign.trim().length < 4 || password.length < 10 || !again || ((schools?.length ?? 0) > 1 && !school)} onPress={() => void join()} />
          <View style={{ borderTopWidth: 1, borderColor: C.line, marginTop: 22, paddingTop: 16, alignItems: 'center' }}><T>Already have an account?</T><T bold accessibilityRole="button" onPress={() => swap('student')} style={{ color: C.violet, padding: 8 }}>Sign in</T></View></>
        : <><View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}><Pill title="Student" on={who === 'student'} onPress={() => setWho('student')} /><Pill title="Staff or parent" on={who === 'other'} onPress={() => setWho('other')} /></View>
          {who === 'student' ? <>{(schools?.length ?? 0) > 1 && <View style={{ marginBottom: 14, gap: 8 }}><T bold>School</T>{schools!.map((s) => <Pill key={s.id} title={s.name} on={school === s.id} onPress={() => setSchool(s.id)} />)}</View>}<Field label="Student ID" value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={30} /></>
            : <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" />}
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
          <Button title="Sign in" busy={busy} disabled={!password || (who === 'student' ? !id.trim() || ((schools?.length ?? 0) > 1 && !school) : !email.trim())} onPress={() => void go()} />
          {who === 'student' && <View style={{ borderTopWidth: 1, borderColor: C.line, marginTop: 22, paddingTop: 16, alignItems: 'center' }}><T>First time here?</T><Button kind="violet" title="Create an account" onPress={() => swap('new')} /></View>}
          <T small muted style={{ textAlign: 'center', marginTop: 14 }}>Forgot your password? Ask the school office to reset it.</T>
          <T small accessibilityRole="button" onPress={() => setChange(true)} style={{ textAlign: 'center', marginTop: 10, color: C.violet, padding: 8 }}>Connected to {server.replace(/^https?:\/\//, '') || 'nothing yet'}. Change</T></>}
  </ScrollView></KeyboardAvoidingView>
}
