import React, { useEffect, useState } from 'react'
import { Alert, BackHandler, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { api, connection, restore, saveToken } from './api'
import { Button, dark, Icon, type IconName, Label, light, Loading, Panel, Theme } from './ui'
import { StudioContext } from './studio'
import { Auth, Mark, type AuthResult } from './Auth'
import { Dashboard, Explore, Learning, Progress, More, Challenges, Notifications, Profile, Preferences, Settings } from './screens'
import { Room } from './room'
import { PracticeVideos } from './videos'
import type { Catalog, State } from './types'

const tabs: { id: string; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline' }, { id: 'explore', label: 'Explore', icon: 'compass-outline' },
  { id: 'learning', label: 'Learning', icon: 'book-outline' }, { id: 'progress', label: 'Progress', icon: 'stats-chart-outline' },
  { id: 'more', label: 'More', icon: 'grid-outline' },
]
const titles: Record<string, string> = { challenges: 'Challenges', notifications: 'Notifications', profile: 'My profile', preferences: 'Dance preferences', settings: 'Settings', lesson: 'Learning room', videos: 'Practice videos' }
function Root() {
  const [state, setState] = useState<State | null>(null)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [stack, setStack] = useState(['home'])
  const [bootError, setBootError] = useState('')
  const route = stack[stack.length - 1]
  const theme = state?.user.settings.theme === 'dark' ? dark : light
  useEffect(() => {
    const boot = async () => {
      try {
        await restore()
        if (connection().token) {
          const session = await api<State | null>('/session')
          if (session) { setCatalog(await api<Catalog>('/catalog')); setState(session) }
          else await saveToken('')
        }
      } catch (e) { setBootError((e as Error).message) }
      finally { setLoading(false) }
    }
    void boot()
  }, [])
  const go = (next: string) => setStack(s => tabs.some(t => t.id === next) ? [next] : [...s, next])
  const back = () => setStack(s => s.length > 1 ? s.slice(0, -1) : ['home'])
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { back(); return true }
      return false
    })
    return () => sub.remove()
  }, [stack])
  const onSession = async (r: AuthResult, onboard = false) => {
    await saveToken(r.token)
    setCatalog(await api<Catalog>('/catalog')); setState(r.state); setBootError('')
    setStack(onboard || !r.state.user.preferences.onboarded ? ['home', 'preferences'] : ['home'])
  }
  const update = async (path: string, method: string, body?: unknown) => {
    const result = await api<State>(path, method, body); setState(result); return result
  }
  const signOut = async () => {
    try { await api('/logout', 'POST') } catch { /* Clear the local session even when offline. */ }
    await saveToken(''); setState(null); setStack(['home'])
  }
  const alert = (message: string) => Alert.alert('DANCERA', message)
  return <Theme.Provider value={theme}><SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top','left','right','bottom']}>
    <StatusBar style={theme === dark ? 'light' : 'dark'}/>
    {loading ? <Loading/> : !state || !catalog ? <>{!!bootError && <Panel><Label>{bootError}</Label><Button secondary onPress={() => setBootError('')}>Dismiss</Button></Panel>}<Auth onSession={onSession}/></> :
      <StudioContext.Provider value={{ state, catalog, route, go, back, openLesson: l => go('lesson:' + l.id), update, signOut, alert }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 960, alignSelf: 'center' }}>
          <View style={{ paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: theme.line, backgroundColor: theme.surface }}>
            {stack.length > 1 ? <Pressable accessibilityLabel="Go back" onPress={back} style={{ padding: 5 }}><Icon name="arrow-back"/></Pressable> : <Mark/>}
            <View style={{ flex: 1 }}><Label size={stack.length > 1 ? 19 : 22} weight="800">{stack.length > 1 ? titles[route.split(':')[0]] || 'DANCERA' : 'DANCERA'}</Label>
              {stack.length === 1 && <Label muted size={10} weight="700" style={{ letterSpacing: 1.7 }}>DANCE ACADEMY</Label>}</View>
            <Pressable accessibilityLabel="Notifications" onPress={() => go('notifications')} style={{ padding: 8 }}><Icon name="notifications-outline"/></Pressable>
            <Pressable accessibilityLabel="Profile" onPress={() => go('profile')} style={{ width: 35, height: 35, borderRadius: 18, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Label weight="800" style={{ color: theme.accentText }}>{state.user.name.split(' ').map(x => x[0]).slice(0,2).join('').toUpperCase()}</Label>
            </Pressable>
          </View>
          <ScrollView key={route} contentContainerStyle={{ padding: 17, gap: 20, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
            {route === 'home' && <Dashboard/>}{route === 'explore' && <Explore/>}{route === 'learning' && <Learning/>}
            {route === 'progress' && <Progress/>}{route === 'more' && <More/>}{route === 'challenges' && <Challenges/>}
            {route === 'notifications' && <Notifications/>}{route === 'profile' && <Profile/>}{route === 'preferences' && <Preferences/>}
            {route === 'settings' && <Settings/>}{route === 'videos' && <PracticeVideos/>}{route.startsWith('lesson:') && <Room key={route} id={route.slice(7)}/>}
          </ScrollView>
          {stack.length === 1 && <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: theme.line, backgroundColor: theme.surface, paddingVertical: 7 }}>
            {tabs.map(t => <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: route === t.id }} onPress={() => go(t.id)}
              style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4 }}>
              <Icon name={t.icon} color={route === t.id ? theme.accent : theme.muted}/><Label size={10} weight={route === t.id ? '800' : '500'} style={{ color: route === t.id ? theme.accent : theme.muted }}>{t.label}</Label>
            </Pressable>)}
          </View>}
        </View>
      </StudioContext.Provider>}
  </SafeAreaView></Theme.Provider>
}
export default function App() { return <SafeAreaProvider><Root/></SafeAreaProvider> }
