import { useState } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { api } from './api'
import { BrandMark } from './components'
import type { State } from './types'

export function Auth({ mode, setMode, onLogin, onDemo }: {
  mode: string; setMode: (mode: string) => void; onLogin: (s: State, onboard: boolean) => void; onDemo: () => Promise<void>
}) {
  const [form, setForm] = useState({ name: '', username: '', email: '', phone: '', country: '', password: '', confirm: '', remember: true })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [link, setLink] = useState('')
  const [pending, setPending] = useState<State | null>(null)
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const params = new URLSearchParams(location.search)
  const tokenKind = params.get('action') || ''
  const changeMode = (m: string) => { setError(''); setMessage(''); setLink(''); setMode(m) }
  const field = (key: 'name' | 'username' | 'email' | 'phone' | 'country' | 'password' | 'confirm', label: string, type = 'text', auto?: string) =>
    <label>{label}<span className="input-wrap"><input className="field" type={type === 'password' && visible ? 'text' : type} required value={form[key]} autoComplete={auto} minLength={type === 'password' ? 8 : undefined} onChange={e => setForm({ ...form, [key]: e.target.value })}/>
      {type === 'password' && <button type="button" className="reveal" onClick={() => setVisible(!visible)} aria-label="Toggle password visibility">{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button>}</span></label>
  const submit = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'register') {
        const result = await api<{ state: State; devLink: string | null }>('/register', 'POST', form)
        setPending(result.state); setLink(result.devLink || ''); setMessage('Your account is ready. Verify your email using the link we sent.'); setMode('registered')
      } else if (mode === 'login') onLogin(await api<State>('/login', 'POST', form), false)
      else if (mode === 'forgot') {
        const result = await api<{ message: string; devLink: string | null }>('/forgot', 'POST', { email: form.email })
        setMessage(result.message); setLink(result.devLink || '')
      } else if (mode === 'token') {
        if (tokenKind === 'reset' && form.password !== form.confirm) throw new Error('Passwords do not match.')
        await api('/token/' + tokenKind, 'POST', { token: params.get('token'), password: form.password })
        history.replaceState(null, '', location.pathname)
        const session = await api<State | null>('/session')
        if (tokenKind === 'verify' && session) onLogin(session, !session.user.preferences.onboarded)
        else { setMode('login'); setMessage(tokenKind === 'verify' ? 'Email verified. You can sign in.' : 'Password reset. Sign in with your new password.') }
      }
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  const title = mode === 'register' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : mode === 'token' ? tokenKind === 'verify' ? 'Verify your email' : 'Choose a new password' : mode === 'registered' ? 'Welcome to DANCERA' : 'Sign in to your studio'
  return <div className="auth-layout">
    <div className="auth-art"><div className="auth-art-inner"><BrandMark size={48}/><h1>Find your rhythm.</h1><p>Your personal dance academy.</p></div></div>
    <div className="auth-form"><div className="auth-brand"><BrandMark size={34}/><strong>DANCERA</strong></div>
      <h1>{title}</h1><p className="auth-sub">{mode === 'register' ? 'Start your dance learning journey.' : mode === 'forgot' ? 'Enter your account email to request a reset link.' : mode === 'token' ? 'Confirm your account action below.' : mode === 'registered' ? 'Your dance studio is ready.' : 'Continue your dance learning journey.'}</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      {message && <div className="form-success" role="status">{message}</div>}
      {link && <a className="text-link" href={link}>Open development email link <ArrowRight size={15}/></a>}
      {mode === 'registered' && pending ? <div className="form-stack"><CheckCircle2 size={32} className="success-icon"/><button className="button primary" onClick={() => onLogin(pending, true)}>Set up my preferences <ArrowRight size={16}/></button></div> :
      <form className="form-stack" onSubmit={e => { e.preventDefault(); void submit() }}>
        {mode === 'register' && <>{field('name', 'Full name', 'text', 'name')}{field('username', 'Username', 'text', 'username')}</>}
        {['register', 'login', 'forgot'].includes(mode) && field('email', 'Email address', 'email', 'email')}
        {mode === 'register' && <>{field('phone', 'Phone number', 'tel', 'tel')}{field('country', 'Country', 'text', 'country-name')}</>}
        {(['register', 'login'].includes(mode) || (mode === 'token' && tokenKind === 'reset')) && field('password', 'Password', 'password', mode === 'login' ? 'current-password' : 'new-password')}
        {((mode === 'register') || (mode === 'token' && tokenKind === 'reset')) && field('confirm', 'Confirm password', 'password', 'new-password')}
        {mode === 'login' && <div className="form-between"><label className="check-label"><input type="checkbox" checked={form.remember} onChange={e => setForm({ ...form, remember: e.target.checked })}/> Remember me</label><button type="button" className="text-link" onClick={() => changeMode('forgot')}>Forgot password?</button></div>}
        <button className="button primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'token' ? 'Confirm' : 'Sign in'} <ArrowRight size={16}/></button>
      </form>}
      <div className="auth-switch">{mode === 'login' ? <>New to DANCERA? <button onClick={() => changeMode('register')}>Create account</button></> : mode !== 'registered' && <button onClick={() => { history.replaceState(null, '', location.pathname); changeMode('login') }}>Back to sign in</button>}</div>
      <button className="button secondary" onClick={() => void onDemo().catch(e => setError(e.message))}>Explore demo studio</button>
    </div>
  </div>
}
