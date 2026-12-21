import { useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, Check, Crown, LogOut, ShieldCheck, SlidersHorizontal, Trash2, UserRound } from 'lucide-react'
import { api } from './api'
import { useStudio } from './context'
import { Avatar, Modal, SectionHeading } from './components'
import type { Preferences } from './types'

const experiences = ['Complete beginner', 'Beginner', 'Intermediate', 'Advanced', 'Professional']
const goals = ['Learn choreography', 'Become a professional dancer', 'Prepare for dance auditions', 'Improve flexibility', 'Improve coordination', 'Improve confidence', 'Learn dancing for fitness', 'Master specific dance styles']
const availability = ['10–15 minutes daily', '20–30 minutes daily', '45–60 minutes daily', 'More than one hour']
const formats = ['Slow-motion tutorials', 'Step-by-step lessons', 'Full choreography videos', 'Beginner-friendly explanations', 'Music-based practice']

export function PreferencesPage() {
  const { state, catalog, update, notify, navigate } = useStudio()
  const p = state.user.preferences
  const [form, setForm] = useState<Preferences>({ experience: p.experience || 'Complete beginner', styles: p.styles || [], goals: p.goals || [], availability: p.availability || availability[0], format: p.format || formats[1], onboarded: true })
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const titles = ['Dance experience', 'Dance styles', 'Learning goals', 'Practice availability', 'Learning preference']
  const choices = [experiences, catalog.styles, goals, availability, formats][step]
  const multi = step === 1 || step === 2
  const selected = (choice: string) => step === 0 ? form.experience === choice : step === 1 ? form.styles.includes(choice) : step === 2 ? form.goals.includes(choice) : step === 3 ? form.availability === choice : form.format === choice
  const choose = (choice: string) => {
    const toggle = (list: string[]) => list.includes(choice) ? list.filter(x => x !== choice) : [...list, choice]
    if (step === 0) setForm({ ...form, experience: choice })
    if (step === 1) setForm({ ...form, styles: toggle(form.styles) })
    if (step === 2) setForm({ ...form, goals: toggle(form.goals) })
    if (step === 3) setForm({ ...form, availability: choice })
    if (step === 4) setForm({ ...form, format: choice })
    setError('')
  }
  const next = async () => {
    if ((step === 1 && !form.styles.length) || (step === 2 && !form.goals.length)) { setError('Choose at least one option to continue.'); return }
    if (step < 4) { setStep(step + 1); return }
    try { await update('/preferences', 'PUT', form); notify('Dance preferences saved'); navigate('home') } catch (e) { setError((e as Error).message) }
  }
  return <div className="page-stack narrow"><div className="intro"><span className="eyebrow">PERSONALIZE YOUR STUDIO</span><h1>Dance preferences</h1><p>Tell us how you want to learn.</p></div>
    <div className="surface form-stack"><div className="form-between"><span className="eyebrow">STEP {step+1} OF 5</span><strong>{titles[step]}</strong></div>
      <div className="progress-track"><i style={{ width: (step+1)*20 + '%' }}/></div>
      <h2>{titles[step]}</h2><p>{multi ? 'Choose all that apply.' : 'Choose one option.'}</p>
      <div className="choice-grid">{choices.map(c => <button className={'choice ' + (selected(c) ? 'selected' : '')} key={c} onClick={() => choose(c)} aria-pressed={selected(c)}>{c}{selected(c) && <Check size={16}/>}</button>)}</div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="form-between"><button className="button secondary" disabled={step === 0} onClick={() => { setStep(step-1); setError('') }}><ArrowLeft size={16}/> Back</button>
        <button className="button primary" onClick={() => void next()}>{step === 4 ? 'Save preferences' : 'Continue'} <ArrowRight size={16}/></button></div>
    </div>
  </div>
}

export function ProfilePage() {
  const { state, update, notify, navigate, openAuth } = useStudio()
  const u = state.user
  const [form, setForm] = useState({ name: u.name, username: u.username, phone: u.phone, country: u.country, avatar: u.avatar })
  const [devLink, setDevLink] = useState('')
  const save = async () => { try { await update('/profile', 'PATCH', form); notify('Profile saved') } catch (e) { notify((e as Error).message) } }
  const upload = (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { notify('Choose a JPG, PNG or WebP image'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256
        const size = Math.min(img.width, img.height)
        canvas.getContext('2d')?.drawImage(img, (img.width-size)/2, (img.height-size)/2, size, size, 0, 0, 256, 256)
        setForm(f => ({ ...f, avatar: canvas.toDataURL('image/jpeg', .85) }))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }
  const verify = async () => {
    try { const r = await api<{ devLink: string | null }>('/resend', 'POST'); setDevLink(r.devLink || ''); notify('Verification link requested') } catch (e) { notify((e as Error).message) }
  }
  return <div className="page-stack narrow"><div className="intro"><span className="eyebrow">YOUR ACCOUNT</span><h1>My profile</h1><p>Manage your trainee details and preferences.</p></div>
    {u.guest && <div className="surface form-between"><div><strong>Guest studio</strong><p>Create an account to keep your learning on any device.</p></div><button className="button primary" onClick={() => openAuth('register')}>Create account</button><button className="button secondary" onClick={() => openAuth('login')}>Sign in</button></div>}
    <form className="surface form-stack" onSubmit={e => { e.preventDefault(); void save() }}>
      <div className="profile-avatar">{form.avatar ? <span className="avatar avatar-large"><img src={form.avatar} alt="Profile preview"/></span> : <Avatar size="large"/>}
        <label className="button secondary upload-button"><Camera size={16}/> Change photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => upload(e.target.files?.[0])}/></label></div>
      <div className="form-grid">{(['name', 'username', 'phone', 'country'] as const).map(key => <label key={key}>{({ name: 'Full name', username: 'Username', phone: 'Phone number', country: 'Country' })[key]}
        <input className="field" value={form[key]} required={key === 'name' || key === 'username'} minLength={key === 'username' ? 3 : key === 'name' ? 2 : undefined} onChange={e => setForm({ ...form, [key]: e.target.value })}/></label>)}</div>
      {!u.guest && <div className="form-between"><span>{u.email}</span>{u.verified ? <span className="done-label"><ShieldCheck size={15}/> Verified</span> : <button type="button" className="text-link" onClick={() => void verify()}>Verify email</button>}</div>}
      {devLink && <a className="text-link" href={devLink}>Open development verification link</a>}
      <button className="button primary align-start">Save profile</button>
    </form>
    <div className="surface"><SectionHeading title="Dance preferences" subtitle={u.preferences.experience || 'Set your experience level'}/>
      <p>{u.preferences.styles?.join(' · ') || 'No styles selected'}</p><button className="button secondary" onClick={() => navigate('preferences')}><SlidersHorizontal size={16}/> Update preferences</button></div>
    <div className="surface"><SectionHeading title="Learning summary"/><p>{state.stats.completed} lessons completed · {state.stats.styles} styles explored · {state.stats.badges.length} achievements</p>
      <button className="text-link" onClick={() => navigate('progress')}>View progress <ArrowRight size={16}/></button></div>
  </div>
}

export function SettingsPage() {
  const { state, update, notify, logout, openAuth } = useStudio()
  const [settings, setSettings] = useState(state.user.settings)
  const [password, setPassword] = useState({ current: '', password: '', confirm: '' })
  const [deleting, setDeleting] = useState(false)
  const save = async () => { try { await update('/settings', 'PUT', settings); notify('Settings saved') } catch (e) { notify((e as Error).message) } }
  const changePassword = async () => {
    if (password.password !== password.confirm) { notify('Passwords do not match'); return }
    try { await api('/password', 'POST', password); setPassword({ current: '', password: '', confirm: '' }); notify('Password changed') } catch (e) { notify((e as Error).message) }
  }
  const remove = async () => {
    try { await api('/account', 'DELETE'); await logout() } catch (e) { notify((e as Error).message) }
  }
  const plan = async () => { try { await update('/plan', 'POST'); notify('Preview plan updated') } catch (e) { notify((e as Error).message) } }
  return <div className="page-stack narrow"><div className="intro"><span className="eyebrow">YOUR ACCOUNT</span><h1>Settings</h1><p>Personalize your studio and account.</p></div>
    <div className="surface form-stack"><h2>Appearance</h2><div className="choice-grid">{['light', 'dark'].map(t => <button key={t} className={'choice ' + (settings.theme === t ? 'selected' : '')} onClick={() => setSettings({ ...settings, theme: t })}>{t === 'light' ? 'Light' : 'Dark'} theme</button>)}</div>
      <h2>Notifications</h2>{(['reminders', 'summaries', 'recommendations'] as const).map(k => <label className="toggle-row" key={k}><span>{({ reminders: 'Practice reminders', summaries: 'Weekly progress summaries', recommendations: 'Tutorial recommendations' })[k]}</span><input type="checkbox" checked={settings[k]} onChange={e => setSettings({ ...settings, [k]: e.target.checked })}/></label>)}
      <button className="button primary align-start" onClick={() => void save()}>Save settings</button></div>
    <div className="surface form-stack"><h2><Crown size={19}/> Plan</h2><p>Current plan · {state.user.plan === 'free' ? 'Free' : 'Premium'}</p><p>Free includes selected lessons and basic tracking. Premium adds advanced lessons and special challenges.</p>
      {import.meta.env.DEV && <button className="button secondary align-start" onClick={() => void plan()}>Preview {state.user.plan === 'free' ? 'Premium' : 'Free'} plan</button>}</div>
    {!state.user.guest && <form className="surface form-stack" onSubmit={e => { e.preventDefault(); void changePassword() }}><h2>Change password</h2>
      {(['current', 'password', 'confirm'] as const).map(k => <label key={k}>{({ current: 'Current password', password: 'New password', confirm: 'Confirm new password' })[k]}<input className="field" type="password" required minLength={8} value={password[k]} onChange={e => setPassword({ ...password, [k]: e.target.value })}/></label>)}
      <button className="button secondary align-start">Change password</button></form>}
    <div className="surface form-stack">{state.user.guest && <button className="button secondary align-start" onClick={() => openAuth('register')}><UserRound size={16}/> Create account</button>}
      <button className="button secondary align-start" onClick={() => void logout().catch(e => notify(e.message))}><LogOut size={16}/> Sign out</button>
      <button className="button danger align-start" onClick={() => setDeleting(true)}><Trash2 size={16}/> Delete account</button></div>
    {deleting && <Modal title="Delete your account?" close={() => setDeleting(false)}><div className="form-stack"><p>Your profile and learning history will be permanently deleted.</p><button className="button danger" onClick={() => void remove()}>Delete account</button><button className="button secondary" onClick={() => setDeleting(false)}>Cancel</button></div></Modal>}
  </div>
}
