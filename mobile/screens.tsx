import React, { useEffect, useState } from 'react'
import { Alert, Image, Pressable, ScrollView, Switch, useWindowDimensions, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { api } from './api'
import { useStudio } from './studio'
import { Button, Field, Heading, Icon, type IconName, Label, LessonCard, Panel, useTheme } from './ui'
import { PracticeVideos } from './videos'
import type { Lesson } from './types'

function useCards() {
  const { width } = useWindowDimensions()
  const cardWidth = width < 370 ? '100%' : width >= 760 ? '32%' : '48.5%'
  const { state, update, openLesson, alert } = useStudio()
  const toggle = async (l: Lesson) => {
    try { await update('/saved', 'POST', { lessonId: l.id, kind: 'favourite', saved: !state.favourites.includes(l.id) }) }
    catch (e) { alert((e as Error).message) }
  }
  return (lessons: Lesson[]) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{lessons.map(l =>
    <View key={l.id} style={{ width: cardWidth }}><LessonCard lesson={l} favourite={state.favourites.includes(l.id)}
      onOpen={() => openLesson(l)} onFavourite={() => void toggle(l)}/></View>)}</View>
}
export function Dashboard() {
  const { state, catalog, go, openLesson } = useStudio()
  const cards = useCards()
  const preferred = state.user.preferences.styles || []
  const lessons = [...catalog.lessons].sort((a,b) => Number(preferred.includes(b.style)) - Number(preferred.includes(a.style))).slice(0, 4)
  const current = catalog.lessons.find(l => l.id === state.learning.find(r => !r.completed)?.lessonId)
  return <>
    <View style={{ gap: 4 }}><Label size={26} weight="800">Dashboard</Label><Label muted>Welcome back, {state.user.name}.</Label></View>
    <View style={{ height: 245, borderRadius: 20, overflow: 'hidden', backgroundColor: '#211335' }}>
      <Image source={require('./assets/hero.jpg')} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }}/>
      <View style={{ flex: 1, backgroundColor: '#21123885', padding: 19, justifyContent: 'flex-end', gap: 9 }}>
        <Label size={10} weight="800" style={{ color: '#dfd1ff', letterSpacing: 1.5 }}>✦  YOUR DANCE STUDIO</Label>
        <Label size={35} weight="800" style={{ color: 'white' }}>Find your rhythm.</Label>
        <Label size={14} style={{ color: '#eee8ff' }}>Explore styles and learn new moves, one step at a time.</Label>
        <View style={{ alignSelf: 'flex-start' }}><Button icon="arrow-forward" onPress={() => go('explore')}>Explore tutorials</Button></View>
      </View>
    </View>
    <Heading title="Recommended for you" subtitle="Picked for your level and interests." action="View all" onAction={() => go('explore')}/>
    {cards(lessons)}
    {current && <><Heading title="Continue learning" subtitle="Pick up where you left off."/>
      <Panel><Label size={18} weight="700">{current.title}</Label><Label muted>{state.learning.find(r => r.lessonId === current.id)?.steps.length || 0} of {current.steps.length} steps mastered</Label>
        <Button secondary onPress={() => openLesson(current)}>Continue lesson</Button></Panel></>}
    <Heading title="Studio activity" action="View progress" onAction={() => go('progress')}/>
    <Panel><Label size={19} weight="800">{state.stats.completed} lessons completed</Label>
      <Label muted>{state.stats.streak} day streak · {(state.stats.seconds/3600).toFixed(1)} practice hours</Label>
      <Button secondary onPress={() => go('challenges')}>View challenges</Button></Panel>
  </>
}
export function Explore() {
  const { catalog } = useStudio()
  const cards = useCards()
  const [query, setQuery] = useState('')
  const [style, setStyle] = useState('All')
  const [level, setLevel] = useState('All')
  const t = useTheme()
  const chips = (options: string[], selected: string, select: (v: string) => void) => <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
    {options.map(o => <Pressable key={o} onPress={() => select(o)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: o === selected ? t.soft : t.surface, borderWidth: 1, borderColor: o === selected ? t.accent : t.line }}>
      <Label size={13} weight="700" style={{ color: o === selected ? t.accentText : t.muted }}>{o}</Label></Pressable>)}</ScrollView>
  const lessons = catalog.lessons.filter(l => (style === 'All' || style === l.style) && (level === 'All' || level === l.level) && (l.title + ' ' + l.style + ' ' + l.instructor).toLowerCase().includes(query.toLowerCase().trim()))
  return <><Heading title="Explore tutorials" subtitle="Find your next dance lesson."/>
    <Field label="Search" placeholder="Lesson, style or instructor" value={query} onChangeText={setQuery}/>
    {chips(['All', ...catalog.styles], style, setStyle)}{chips(['All', 'Beginner', 'Intermediate', 'Advanced'], level, setLevel)}
    <Label muted>{lessons.length} tutorials</Label>{lessons.length ? cards(lessons) : <Panel><Label>No matching tutorials.</Label><Button secondary onPress={() => { setQuery(''); setStyle('All'); setLevel('All') }}>Clear filters</Button></Panel>}</>
}
export function Learning() {
  const { state, catalog, go } = useStudio()
  const cards = useCards()
  const [tab, setTab] = useState('In progress')
  const t = useTheme()
  const ids = tab === 'Favourites' ? state.favourites : tab === 'Saved' ? state.later : state.learning.filter(l => tab === 'Completed' ? l.completed : !l.completed).map(l => l.lessonId)
  const lessons = ids.map(id => catalog.lessons.find(l => l.id === id)).filter((l): l is Lesson => !!l)
  return <><Heading title="My learning" subtitle="Your personal lesson library."/>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {['In progress', 'Completed', 'Favourites', 'Saved'].map(x => <Pressable key={x} onPress={() => setTab(x)} style={{ padding: 10, borderRadius: 10, backgroundColor: x === tab ? t.soft : t.surface }}><Label weight="700" size={13}>{x}</Label></Pressable>)}
    </ScrollView>
    {lessons.length ? cards(lessons) : <Panel><Label muted>No lessons here yet.</Label><Button secondary onPress={() => go('explore')}>Explore tutorials</Button></Panel>}
    <Button secondary icon="videocam-outline" onPress={() => go('videos')}>Practice videos</Button>
  </>
}
export function Progress() {
  const { state, catalog } = useStudio()
  const t = useTheme()
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 6 + i)
    const key = [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
    return { label: d.toLocaleDateString(undefined, { weekday: 'short' }), minutes: Math.round((state.activity.find(a => a.day === key)?.seconds || 0)/60) }
  })
  const max = Math.max(10, ...days.map(d => d.minutes))
  return <><Heading title="My progress" subtitle="Your practice and achievements."/>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{[
      [state.stats.completed, 'Lessons completed'], [state.stats.streak + ' days', 'Current streak'],
      [(state.stats.seconds/3600).toFixed(1) + ' h', 'Practice time'], [state.stats.styles, 'Styles explored'],
    ].map(([v,l]) => <Panel key={l} style={{ width: '48.5%' }}><Label size={24} weight="800" style={{ color: t.accentText }}>{v}</Label><Label muted>{l}</Label></Panel>)}</View>
    <Panel><Label size={19} weight="700">Weekly practice</Label><View style={{ height: 145, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      {days.map((d,i) => <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 5 }}>
        <Label muted size={10}>{d.minutes}</Label><View style={{ height: Math.max(3, 95*d.minutes/max), width: '75%', backgroundColor: t.accent, borderRadius: 5 }}/><Label muted size={10}>{d.label}</Label></View>)}
    </View></Panel>
    <Panel><Label weight="700" size={19}>Learning progress</Label><Label muted>{Math.round(state.stats.completed/catalog.lessons.length*100)}% of catalog completed</Label></Panel>
    <Heading title="Achievements"/>{state.stats.badges.length ? state.stats.badges.map(b => <Panel key={b} style={{ flexDirection: 'row', alignItems: 'center' }}><Icon name="trophy-outline" color={t.accent}/><Label weight="700">{b}</Label></Panel>) : <Label muted>Complete a lesson to unlock your first achievement.</Label>}
  </>
}
export function More() {
  const { go } = useStudio()
  const items: [string, string, IconName][] = [['challenges','Challenges','flag-outline'], ['videos','Practice videos','videocam-outline'], ['profile','My profile','person-outline'], ['preferences','Dance preferences','options-outline'], ['notifications','Notifications','notifications-outline'], ['settings','Settings','settings-outline']]
  return <><Heading title="Studio menu"/>{items.map(([id,label,icon]) => <Pressable key={id} onPress={() => go(id)}><Panel style={{ flexDirection: 'row', alignItems: 'center' }}><Icon name={icon}/><View style={{ flex: 1 }}><Label weight="700" size={16}>{label}</Label></View><Icon name="chevron-forward" size={18}/></Panel></Pressable>)}</>
}
export function Challenges() {
  const { catalog, state, update, openLesson, alert } = useStudio()
  const complete = async (id: string) => { try { await update('/challenges/complete', 'POST', { id }); alert('Challenge completed. XP earned!') } catch (e) { alert((e as Error).message) } }
  return <><Heading title="Dance challenges" subtitle="Daily and weekly practice."/>{catalog.challenges.map(c => {
    const lesson = catalog.lessons.find(l => l.id === c.lessonId)
    return <Panel key={c.id}><Label size={11} weight="700">{c.period.toUpperCase()} · {c.level} · +{c.xp} XP</Label>
      <Label size={20} weight="800">{c.title}</Label><Label muted>{c.description}</Label>
      {lesson && <Button secondary onPress={() => openLesson(lesson)}>View lesson</Button>}
      <Button onPress={() => void complete(c.id)}>Complete challenge</Button></Panel>
  })}</>
}
export function Notifications() {
  const { state, update, alert } = useStudio()
  useEffect(() => { void update('/notifications', 'GET').catch(e => alert(e.message)) }, [])
  return <><Heading title="Notifications"/><Button secondary onPress={() => void update('/notifications/read','POST').catch(e => alert(e.message))}>Mark all as read</Button>
    {state.notifications.map(n => <Panel key={n.id}><Label weight={n.read ? '500' : '700'}>{n.message}</Label><Label muted size={12}>{new Date(n.date + 'Z').toLocaleDateString()}</Label></Panel>)}</>
}
export function Profile() {
  const { state, update, go, signOut, alert } = useStudio()
  const u = state.user
  const [form, setForm] = useState({ name: u.name, username: u.username, phone: u.phone, country: u.country, avatar: u.avatar })
  const photo = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1,1], base64: true, quality: .5 })
      if (!r.canceled && r.assets[0].base64) {
        const asset = r.assets[0]
        const avatar = 'data:' + (asset.mimeType || 'image/jpeg') + ';base64,' + asset.base64
        if (avatar.length > 500000) { alert('Choose a smaller profile photo.'); return }
        setForm(f => ({ ...f, avatar }))
      }
    } catch (e) { alert((e as Error).message) }
  }
  const save = async () => { try { await update('/profile', 'PATCH', form); alert('Profile saved.') } catch (e) { alert((e as Error).message) } }
  const verify = async () => {
    try {
      const r = await api<{devLink?: string}>('/resend','POST')
      const token = r.devLink?.split('token=')[1]
      if (token) { await api('/token/verify','POST',{ token }); await update('/session','GET'); alert('Email verified.') }
      else alert('Verification email sent.')
    } catch (e) { alert((e as Error).message) }
  }
  return <><Heading title="My profile" subtitle={u.plan + ' plan'}/>
    {u.guest && <Panel><Label weight="700">Guest studio</Label><Label muted>Create an account to keep your learning across devices.</Label><Button onPress={() => void signOut()}>Sign in or create account</Button></Panel>}
    <Panel>{form.avatar ? <Image source={{ uri: form.avatar }} style={{ width: 70, height: 70, borderRadius: 35 }}/> : <Icon name="person-circle-outline" size={70}/>}
      <Button secondary onPress={() => void photo()}>Change photo</Button>
      {(['name','username','phone','country'] as const).map(k => <Field key={k} label={({name:'Full name',username:'Username',phone:'Phone number',country:'Country'})[k]}
        value={form[k]} onChangeText={v => setForm(f => ({ ...f, [k]: v }))}/>)}
      {!u.guest && <Label muted>{u.email} · {u.verified ? 'Verified' : 'Email not verified'}</Label>}
      {!u.guest && !u.verified && <Button secondary onPress={() => void verify()}>Verify email</Button>}
      <Button onPress={() => void save()}>Save profile</Button>
    </Panel>
    <Button secondary onPress={() => go('preferences')}>Update dance preferences</Button>
    <Panel><Label weight="700">Learning summary</Label><Label muted>{state.stats.completed} lessons · {state.stats.styles} styles · {state.stats.badges.length} achievements</Label></Panel>
  </>
}
const experiences = ['Complete beginner', 'Beginner', 'Intermediate', 'Advanced', 'Professional']
const goals = ['Learn choreography', 'Become a professional dancer', 'Prepare for dance auditions', 'Improve flexibility', 'Improve coordination', 'Improve confidence', 'Learn dancing for fitness', 'Master specific dance styles']
const times = ['10–15 minutes daily', '20–30 minutes daily', '45–60 minutes daily', 'More than one hour']
const formats = ['Slow-motion tutorials', 'Step-by-step lessons', 'Full choreography videos', 'Beginner-friendly explanations', 'Music-based practice']
export function Preferences() {
  const { state, catalog, update, back, alert } = useStudio()
  const p = state.user.preferences
  const [form, setForm] = useState({ experience: p.experience || experiences[0], styles: p.styles || [], goals: p.goals || [], availability: p.availability || times[0], format: p.format || formats[1], onboarded: true })
  const [step, setStep] = useState(0)
  const t = useTheme()
  const choices = [experiences, catalog.styles, goals, times, formats][step]
  const selected = (v: string) => step === 0 ? form.experience === v : step === 1 ? form.styles.includes(v) : step === 2 ? form.goals.includes(v) : step === 3 ? form.availability === v : form.format === v
  const choose = (v: string) => {
    const toggle = (a: string[]) => a.includes(v) ? a.filter(x => x !== v) : [...a,v]
    if (step === 0) setForm({ ...form, experience: v })
    if (step === 1) setForm({ ...form, styles: toggle(form.styles) })
    if (step === 2) setForm({ ...form, goals: toggle(form.goals) })
    if (step === 3) setForm({ ...form, availability: v })
    if (step === 4) setForm({ ...form, format: v })
  }
  const next = async () => {
    if ((step === 1 && !form.styles.length) || (step === 2 && !form.goals.length)) { alert('Choose at least one option.'); return }
    if (step < 4) { setStep(step + 1); return }
    try { await update('/preferences', 'PUT', form); back(); alert('Preferences saved.') } catch (e) { alert((e as Error).message) }
  }
  return <><Heading title={['Dance experience','Dance styles','Learning goals','Practice availability','Learning preference'][step]} subtitle={'Step ' + (step+1) + ' of 5'}/>
    {choices.map(c => <Pressable key={c} onPress={() => choose(c)} style={{ borderWidth: 1, borderColor: selected(c) ? t.accent : t.line, backgroundColor: selected(c) ? t.soft : t.surface, borderRadius: 11, padding: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
      <Label weight="600">{c}</Label>{selected(c) && <Icon name="checkmark" color={t.accent}/>}</Pressable>)}
    <Button onPress={() => void next()}>{step === 4 ? 'Save preferences' : 'Continue'}</Button>
    {step > 0 && <Button secondary onPress={() => setStep(step-1)}>Previous step</Button>}
  </>
}
export function Settings() {
  const { state, update, signOut, alert } = useStudio()
  const [settings, setSettings] = useState(state.user.settings)
  const [password, setPassword] = useState({ current: '', password: '', confirm: '' })
  const save = async () => { try { await update('/settings', 'PUT', settings); alert('Settings saved.') } catch (e) { alert((e as Error).message) } }
  const change = async () => {
    if (password.password !== password.confirm) { alert('Passwords do not match.'); return }
    try { await api('/password','POST',password); setPassword({ current: '', password: '', confirm: '' }); alert('Password changed.') } catch (e) { alert((e as Error).message) }
  }
  const remove = () => Alert.alert('Delete account?', 'Your learning history and videos will be permanently deleted.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void api('/account','DELETE').then(signOut).catch(e => alert(e.message)) } },
  ])
  return <><Heading title="Settings"/><Panel><Label size={19} weight="700">Appearance</Label>
    <Button secondary={settings.theme !== 'light'} onPress={() => setSettings({ ...settings, theme: 'light' })}>Light theme</Button>
    <Button secondary={settings.theme !== 'dark'} onPress={() => setSettings({ ...settings, theme: 'dark' })}>Dark theme</Button>
    <Label size={19} weight="700">Notifications</Label>
    {(['reminders','summaries','recommendations'] as const).map(k => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Label>{({reminders:'Practice reminders',summaries:'Weekly summaries',recommendations:'Recommendations'})[k]}</Label>
      <Switch value={settings[k]} onValueChange={v => setSettings({ ...settings, [k]: v })}/></View>)}
    <Button onPress={() => void save()}>Save settings</Button></Panel>
    {!state.user.guest && <Panel><Label size={19} weight="700">Change password</Label>
      {(['current','password','confirm'] as const).map(k => <Field key={k} label={({current:'Current password',password:'New password',confirm:'Confirm password'})[k]} secureTextEntry value={password[k]} onChangeText={v => setPassword(p => ({ ...p, [k]: v }))}/>)}
      <Button secondary onPress={() => void change()}>Change password</Button></Panel>}
    <Panel><Label weight="700">Account</Label><Button secondary onPress={() => void signOut().catch(e => alert(e.message))}>Sign out</Button>
      <Button secondary onPress={remove}>Delete account</Button></Panel>
  </>
}
