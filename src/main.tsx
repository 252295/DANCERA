import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Activity, Bell, BookOpen, ChevronDown, ChevronRight, CircleHelp, Compass, Grid2X2, Heart, House, Layers3, Menu, Play, Search, Settings, Sparkles, Target, UserRound, X } from 'lucide-react'
import { api } from './api'
import { Studio } from './context'
import { Avatar, BrandMark } from './components'
import { Dashboard } from './Dashboard'
import { Explore, Categories, LearningPage, ProgressPage, ChallengesPage, NotificationsPage } from './Pages'
import { ProfilePage, SettingsPage, PreferencesPage } from './Profile'
import { Room } from './Room'
import { Auth } from './Auth'
import type { Catalog, Lesson, State } from './types'
import './styles.css'

const studioNav = [
  { id: 'home', label: 'Dashboard', icon: House },
  { id: 'explore', label: 'Explore tutorials', icon: Compass },
  { id: 'categories', label: 'Dance categories', icon: Grid2X2 },
  { id: 'learning', label: 'My learning', icon: BookOpen },
  { id: 'challenges', label: 'Challenges', icon: Target },
  { id: 'progress', label: 'My progress', icon: Activity },
]
const accountNav = [
  { id: 'favourites', label: 'Favourites', icon: Heart },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'My profile', icon: UserRound },
  { id: 'settings', label: 'Settings', icon: Settings },
]
const labels: Record<string, string> = Object.fromEntries([...studioNav, ...accountNav].map(n => [n.id, n.label]))
Object.assign(labels, { lesson: 'Learning room', preferences: 'Dance preferences' })

function getRoute() { return decodeURIComponent(window.location.hash.slice(1)) || 'home' }
function App() {
  const [state, setState] = useState<State | null>(null)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authMode, setAuthMode] = useState('')
  const [route, setRoute] = useState(getRoute)
  const [search, setSearch] = useState('')
  const [menu, setMenu] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const boot = async () => {
    setLoading(true); setError('')
    try {
      const [c, session] = await Promise.all([api<Catalog>('/catalog'), api<State | null>('/session')])
      setCatalog(c)
      if (new URLSearchParams(location.search).has('action')) { setAuthMode('token'); setState(session) }
      else setState(session || await api<State>('/demo', 'POST'))
    } catch (e) { setError((e as Error).message) }
    finally { setLoading(false) }
  }
  useEffect(() => { void boot() }, [])
  useEffect(() => {
    const change = () => { setRoute(getRoute()); setMenu(false); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', change)
    const key = (e: KeyboardEvent) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('hashchange', change); window.removeEventListener('keydown', key) }
  }, [])
  useEffect(() => { document.documentElement.dataset.theme = state?.user.settings.theme || 'light' }, [state?.user.settings.theme])
  const notify = (message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3500)
  }
  const navigate = (next: string) => {
    setMenu(false)
    if (next === route) { window.scrollTo(0, 0); return }
    window.location.hash = next
  }
  const update = async (path: string, method: string, body?: unknown) => {
    const result = await api<State>(path, method, body)
    setState(result)
    return result
  }
  const logout = async () => {
    await api('/logout', 'POST')
    setState(null); setAuthMode('login'); history.replaceState(null, '', location.pathname); setRoute('home')
  }
  const openLesson = (lesson: Lesson) => navigate('lesson/' + lesson.id)
  if (loading) return <div className="loading"><BrandMark/><span>Opening your studio…</span></div>
  if (error || !catalog) return <div className="loading"><BrandMark/><h2>Couldn’t connect to the studio</h2><p>{error}</p><button className="button primary" onClick={boot}>Try again</button></div>
  if (authMode || !state) return <Auth mode={authMode || 'login'} setMode={setAuthMode} onLogin={(s, onboard) => {
    const needsPreferences = onboard || !s.user.preferences.onboarded
    setState(s); setAuthMode(''); history.replaceState(null, '', location.pathname + (needsPreferences ? '#preferences' : '#home')); setRoute(needsPreferences ? 'preferences' : 'home')
  }} onDemo={async () => { if (!state?.user.guest) setState(await api<State>('/demo', 'POST')); setAuthMode(''); navigate('home') }}/>
  const section = route.split('/')[0]
  const title = labels[section] || 'Dashboard'
  const unread = state.notifications.filter(n => !n.read).length
  let page: React.ReactNode
  switch (section) {
    case 'home': page = <Dashboard/>; break
    case 'explore': page = <Explore/>; break
    case 'categories': page = <Categories/>; break
    case 'learning': page = <LearningPage/>; break
    case 'favourites': page = <LearningPage favouritesOnly/>; break
    case 'progress': page = <ProgressPage/>; break
    case 'challenges': page = <ChallengesPage/>; break
    case 'notifications': page = <NotificationsPage/>; break
    case 'profile': page = <ProfilePage/>; break
    case 'settings': page = <SettingsPage/>; break
    case 'preferences': page = <PreferencesPage/>; break
    case 'lesson': page = <Room key={route} id={route.split('/')[1]}/>; break
    default: page = <Dashboard/>
  }
  const navItem = (n: typeof studioNav[number]) => <button key={n.id} className={'nav-item ' + (section === n.id ? 'active' : '')} onClick={() => { if (n.id === 'explore') setSearch(''); navigate(n.id) }} aria-current={section === n.id ? 'page' : undefined}>
    <n.icon size={19} strokeWidth={1.8}/><span>{n.label}</span>{n.id === 'notifications' && unread > 0 && <i className="nav-dot"/>}
  </button>
  return <Studio.Provider value={{ state, catalog, route, search, setSearch, navigate, update, setState, notify, openAuth: setAuthMode, logout, openLesson }}>
    <div className="app-shell">
      {menu && <div className="drawer-scrim" onClick={() => setMenu(false)}/>}
      <aside className={'sidebar ' + (menu ? 'drawer-open' : '')}>
        <button className="brand" onClick={() => navigate('home')} aria-label="DANCERA dashboard"><BrandMark/><span><strong>DANCERA</strong><small>DANCE ACADEMY</small></span></button>
        <button className="drawer-close icon-button" onClick={() => setMenu(false)} aria-label="Close menu"><X size={20}/></button>
        <div className="side-scroll">
          <div className="nav-label">STUDIO</div><nav aria-label="Studio navigation">{studioNav.map(navItem)}</nav>
          <div className="nav-label account-label">ACCOUNT</div><nav aria-label="Account navigation">{accountNav.map(navItem)}</nav>
        </div>
        <button className="side-profile" onClick={() => navigate('profile')}>
          <Avatar/><span><strong>{state.user.name}</strong><small>{state.user.plan === 'premium' ? 'Premium plan' : 'Free plan'}</small></span><ChevronRight size={17}/>
        </button>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={22}/></button>
          <div className="page-heading"><h2>{title}</h2><p>{section === 'home' ? `Welcome back, ${state.user.name.split(' ')[0] === 'Guest' ? 'Guest Dancer' : state.user.name.split(' ')[0]}. Ready to move?` : 'DANCERA Dance Academy'}</p></div>
          <div className="header-actions">
            <form className="global-search" onSubmit={e => { e.preventDefault(); navigate('explore'); searchRef.current?.blur() }}>
              <Search size={18}/><input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tutorials..." aria-label="Search tutorials"/>
              <kbd>/</kbd>
            </form>
            <button className="header-bell icon-button" onClick={() => navigate('notifications')} aria-label={`Notifications, ${unread} unread`}><Bell size={20}/>{unread > 0 && <i/>}</button>
            {state.user.guest && <button className="button secondary header-signin" onClick={() => setAuthMode('login')}>Sign in</button>}
          </div>
        </header>
        <div className="content">{page}</div>
      </main>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {[studioNav[0], studioNav[1], studioNav[3], studioNav[5]].map(n => <button key={n.id} className={section === n.id ? 'active' : ''} onClick={() => { if (n.id === 'explore') setSearch(''); navigate(n.id) }}><n.icon size={20}/><span>{n.id === 'explore' ? 'Explore' : n.id === 'learning' ? 'Learning' : n.id === 'progress' ? 'Progress' : 'Home'}</span></button>)}
        <button onClick={() => setMenu(true)}><Menu size={20}/><span>More</span></button>
      </nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  </Studio.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)
