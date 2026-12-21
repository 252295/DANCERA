import React, { useState } from 'react'
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { api, connection, saveConnection, suggestedServer, testConnection } from './api'
import { Button, Field, Label, useTheme } from './ui'
import type { State } from './types'
export type AuthResult = { state: State; token: string; devLink?: string | null }
export function Mark() {
  return <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#7047eb', alignItems: 'center', justifyContent: 'center' }}>
    <Label size={23} weight="800" style={{ color: '#fff', fontStyle: 'italic', lineHeight: 27 }}>D</Label>
  </View>
}
export function Auth({ onSession }: { onSession: (r: AuthResult, onboard?: boolean) => Promise<void> }) {
  const t = useTheme()
  const [mode, setMode] = useState<'login'|'register'|'forgot'|'reset'|'server'>('login')
  const [server, setServer] = useState(connection().base)
  const [form, setForm] = useState({ name: '', username: '', email: '', phone: '', country: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetToken, setResetToken] = useState('')
  const change = (m: typeof mode) => { setMode(m); setError(''); setMessage('') }
  const field = (key: keyof typeof form, label: string, secure = false) => <Field key={key} label={label} value={form[key]} secureTextEntry={secure}
    autoComplete={key === 'email' ? 'email' : key === 'password' ? (mode === 'login' ? 'current-password' : 'new-password') : key === 'confirm' ? 'new-password' : key === 'name' ? 'name' : key === 'phone' ? 'tel' : key === 'username' ? 'username' : 'off'}
    autoCapitalize={key === 'name' || key === 'country' ? 'words' : 'none'} keyboardType={key === 'email' ? 'email-address' : key === 'phone' ? 'phone-pad' : 'default'}
    onChangeText={v => setForm(f => ({ ...f, [key]: v }))}/>
  const submit = async (demo = false) => {
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'server' && !demo) {
        const address = await testConnection(server)
        await saveConnection(address); change('login'); setMessage('Connected to DANCERA. You can sign in now.'); return
      }
      if (mode === 'forgot' && !demo) {
        const r = await api<{message: string; devLink?: string}>('/forgot', 'POST', { email: form.email })
        setMessage(r.message); setResetToken(r.devLink?.split('token=')[1] || ''); return
      }
      if (mode === 'reset' && !demo) {
        if (form.password !== form.confirm) throw new Error('Passwords do not match.')
        await api('/token/reset', 'POST', { token: resetToken, password: form.password })
        setResetToken(''); change('login'); setMessage('Password reset. Sign in with your new password.'); return
      }
      const r = await api<AuthResult>(demo ? '/demo' : mode === 'register' ? '/register' : '/login', 'POST', demo ? undefined : { ...form, remember: true })
      if (r.devLink) Alert.alert('Account created', 'You can verify your email from your profile.')
      await onSession(r, !demo && mode === 'register')
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={{ padding: 22, gap: 16, width: '100%', maxWidth: 540, alignSelf: 'center' }} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
      <View style={{ height: 175, borderRadius: 20, overflow: 'hidden', backgroundColor: '#25163d' }}>
        <Image source={require('./assets/hero.jpg')} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }}/>
        <View style={{ flex: 1, backgroundColor: '#21123875', justifyContent: 'flex-end', padding: 18, gap: 6 }}>
          <Mark/><Label size={30} weight="800" style={{ color: '#fff' }}>Find your rhythm.</Label>
        </View>
      </View>
      <Label size={27} weight="800">{mode === 'login' ? 'Sign in to DANCERA' : mode === 'register' ? 'Create an account' : mode === 'forgot' || mode === 'reset' ? 'Reset password' : 'Connect to server'}</Label>
      {mode === 'server' ? <><Label muted>Enter your computer’s Wi-Fi address, for example http://192.168.1.10:8000. Start the DANCERA backend first.</Label><Field label="Server URL" value={server} onChangeText={setServer} autoCapitalize="none" keyboardType="url" placeholder="http://192.168.1.10:8000"/></> :
        <>{mode === 'register' && <>{field('name', 'Full name')}{field('username', 'Username')}{field('phone', 'Phone number')}{field('country', 'Country')}</>}
          {mode !== 'reset' && field('email', 'Email address')}{mode !== 'forgot' && field('password', 'Password', true)}{(mode === 'register' || mode === 'reset') && field('confirm', 'Confirm password', true)}</>}
      {!!error && <Label style={{ color: '#ce4160' }}>{error}</Label>}{!!message && <Label style={{ color: t.accentText }}>{message}</Label>}
      <Button disabled={busy} onPress={() => void submit()}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'reset' ? 'Reset password' : 'Test and save server'}</Button>
      {mode === 'server' && __DEV__ && <Button secondary onPress={() => { setServer(suggestedServer()); setError('') }}>Use suggested address</Button>}
      {mode === 'forgot' && !!resetToken && <Button secondary onPress={() => change('reset')}>Complete development reset</Button>}
      {mode === 'login' ? <><Button secondary onPress={() => change('register')}>Create account</Button><Button secondary onPress={() => change('forgot')}>Forgot password</Button>
        <Button secondary disabled={busy} onPress={() => void submit(true)}>Explore demo studio</Button></> :
        <Button secondary onPress={() => change('login')}>Back to sign in</Button>}
      {mode !== 'server' && <Pressable onPress={() => change('server')}><Label muted size={12}>Server · {connection().base}  ›</Label></Pressable>}
    </ScrollView>
  </KeyboardAvoidingView>
}
