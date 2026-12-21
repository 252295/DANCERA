import { useEffect, useState } from 'react'
import { Activity, ArrowRight, Award, BarChart3, Check, Clock3, FolderPlus, Heart, LockKeyhole, Play, Plus, Sparkles, Target, Trophy } from 'lucide-react'
import { useStudio } from './context'
import { Empty, LessonGrid, Modal, SectionHeading } from './components'
import { PracticeVideos } from './PracticeVideos'

export function Explore() {
  const { catalog, search, setSearch, route, state } = useStudio()
  const [style, setStyle] = useState(route.split('/')[1] || 'All styles')
  const [level, setLevel] = useState('All levels')
  const [duration, setDuration] = useState('Any duration')
  const [sort, setSort] = useState('Recommended')
  const preferred = state.user.preferences.styles || []
  const lessons = catalog.lessons.filter(l =>
    (style === 'All styles' || l.style === style) && (level === 'All levels' || l.level === level) &&
    (duration === 'Any duration' || (duration === 'Under 20 min' ? l.minutes < 20 : l.minutes >= 20)) &&
    `${l.title} ${l.style} ${l.instructor}`.toLowerCase().includes(search.toLowerCase().trim()))
  if (sort === 'Most popular') lessons.sort((a, b) => b.reviews - a.reviews)
  else if (sort === 'Newest') lessons.sort((a, b) => Number(b.new) - Number(a.new))
  else lessons.sort((a, b) => Number(preferred.includes(b.style)) - Number(preferred.includes(a.style)) || Number(b.level === state.user.preferences.experience) - Number(a.level === state.user.preferences.experience))
  return <div className="page-stack"><div className="intro"><span className="eyebrow">STUDIO LIBRARY</span><h1>Explore tutorials</h1><p>Find your next lesson across every dance style.</p></div>
    <div className="filter-bar">
      <input className="field" placeholder="Search lessons or instructors" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search lessons"/>
      <select className="field" value={style} onChange={e => setStyle(e.target.value)} aria-label="Dance style">{['All styles', ...catalog.styles].map(s => <option key={s}>{s}</option>)}</select>
      <select className="field" value={level} onChange={e => setLevel(e.target.value)} aria-label="Difficulty">{['All levels', 'Beginner', 'Intermediate', 'Advanced'].map(s => <option key={s}>{s}</option>)}</select>
      <select className="field" value={duration} onChange={e => setDuration(e.target.value)} aria-label="Duration">{['Any duration', 'Under 20 min', '20 min or more'].map(s => <option key={s}>{s}</option>)}</select>
      <select className="field" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort">{['Recommended', 'Most popular', 'Newest'].map(s => <option key={s}>{s}</option>)}</select>
    </div>
    <div className="result-count">{lessons.length} tutorials</div>
    {lessons.length ? <LessonGrid lessons={lessons}/> : <Empty title="No matching tutorials" text="Try a different search or clear your filters."/>}
    {!lessons.length && <button className="button secondary" onClick={() => { setSearch(''); setStyle('All styles'); setLevel('All levels'); setDuration('Any duration') }}>Clear filters</button>}
  </div>
}
export function Categories() {
  const { catalog, navigate, setSearch } = useStudio()
  return <div className="page-stack"><div className="intro"><span className="eyebrow">STUDIO LIBRARY</span><h1>Dance categories</h1><p>Discover the styles in the studio.</p></div>
    <div className="category-grid">{catalog.styles.map(style => {
      const lessons = catalog.lessons.filter(l => l.style === style)
      return <button className="category-card" key={style} onClick={() => { setSearch(''); navigate('explore/' + style) }}>
        <img src={lessons[0]?.image} alt=""/><span><strong>{style}</strong><small>{lessons.length} tutorial</small></span><ArrowRight size={18}/>
      </button>
    })}</div>
  </div>
}
export function LearningPage({ favouritesOnly = false }: { favouritesOnly?: boolean }) {
  const { state, catalog, update, notify, navigate } = useStudio()
  const [tab, setTab] = useState(favouritesOnly ? 'Favourites' : 'In progress')
  const [collection, setCollection] = useState<number | null>(null)
  const [modal, setModal] = useState(false)
  const [name, setName] = useState('')
  const ids = tab === 'Favourites' ? state.favourites : tab === 'Saved for later' ? state.later :
    tab === 'Completed' ? state.learning.filter(l => l.completed).map(l => l.lessonId) :
    tab === 'Watch history' ? state.learning.slice(0, state.user.plan === 'free' ? 10 : undefined).map(l => l.lessonId) :
    tab === 'Collections' ? state.collections.find(c => c.id === collection)?.lessons || [] :
    state.learning.filter(l => !l.completed).map(l => l.lessonId)
  const lessons = ids.map(id => catalog.lessons.find(l => l.id === id)).filter((l): l is NonNullable<typeof l> => !!l)
  const create = async () => {
    try { await update('/collections', 'POST', { name, lessons: [] }); setModal(false); setName(''); notify('Collection created') }
    catch (e) { notify((e as Error).message) }
  }
  const remove = async (id: number) => {
    try { await update('/collections/' + id, 'DELETE'); setCollection(null); notify('Collection removed') }
    catch (e) { notify((e as Error).message) }
  }
  return <div className="page-stack">
    <div className="intro"><span className="eyebrow">YOUR LIBRARY</span><h1>{favouritesOnly ? 'Favourites' : 'My learning'}</h1><p>{favouritesOnly ? 'Your saved favourite tutorials.' : 'Your lessons, history and personal collections.'}</p></div>
    {!favouritesOnly && <div className="tabs">{['In progress', 'Completed', 'Watch history', 'Saved for later', 'Favourites', 'Collections', 'Practice videos'].map(t => <button className={tab === t ? 'selected' : ''} key={t} onClick={() => { setTab(t); setCollection(null) }}>{t}</button>)}</div>}
    {tab === 'Practice videos' && <PracticeVideos/>}
    {tab === 'Watch history' && state.user.plan === 'free' && <p>Free history displays your 10 most recent lessons. <button className="text-link" onClick={() => navigate('settings')}>View plans</button></p>}
    {tab === 'Collections' && <div className="collection-list">
      <button className="button secondary" onClick={() => setModal(true)}><FolderPlus size={17}/> New collection</button>
      {state.collections.map(c => <div className="collection-row" key={c.id}>
        <button onClick={() => setCollection(c.id)} className={collection === c.id ? 'text-link' : ''}>{c.name} · {c.lessons.length} lessons</button>
        <button className="muted-button" onClick={() => { if (window.confirm('Delete this collection?')) void remove(c.id) }}>Delete</button>
      </div>)}
    </div>}
    {tab !== 'Practice videos' && (tab !== 'Collections' || collection !== null) && (lessons.length ? <LessonGrid lessons={lessons}/> : <Empty title="No lessons yet" text="Explore tutorials and save or start a lesson to see it here."/>)}
    {tab !== 'Practice videos' && !lessons.length && <button className="button secondary" onClick={() => navigate('explore')}>Explore tutorials <ArrowRight size={16}/></button>}
    {modal && <Modal title="Create collection" close={() => setModal(false)}><form onSubmit={e => { e.preventDefault(); void create() }} className="form-stack"><label>Collection name<input className="field" required maxLength={80} value={name} onChange={e => setName(e.target.value)}/></label><button className="button primary">Create collection</button></form></Modal>}
  </div>
}
function periodKey(period: string) {
  const d = new Date()
  if (period === 'Daily') return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  utc.setUTCDate(utc.getUTCDate() + 4 - (utc.getUTCDay() || 7))
  const year = utc.getUTCFullYear()
  const week = Math.ceil((((utc.getTime() - Date.UTC(year, 0, 1)) / 86400000) + 1) / 7)
  return year + '-W' + String(week).padStart(2, '0')
}
export function ChallengesPage() {
  const { state, catalog, update, notify, openLesson } = useStudio()
  const [filter, setFilter] = useState('All')
  const complete = async (id: string) => {
    try { await update('/challenges/complete', 'POST', { id }); notify('Challenge completed. XP earned!') }
    catch (e) { notify((e as Error).message) }
  }
  return <div className="page-stack"><div className="intro"><span className="eyebrow">PRACTICE STUDIO</span><h1>Dance challenges</h1><p>Build a practice habit with daily and weekly challenges.</p></div>
    <div className="tabs">{['All', 'Daily', 'Weekly'].map(f => <button key={f} className={filter === f ? 'selected' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
    <div className="challenge-grid">{catalog.challenges.filter(c => filter === 'All' || c.period === filter).map(c => {
      const done = state.challenges.some(x => x.id === c.id && x.period === periodKey(c.period))
      const dailyUsed = c.period === 'Daily' && state.challenges.some(x => x.period === periodKey('Daily') && catalog.challenges.some(y => y.id === x.id && y.period === 'Daily'))
      const locked = state.user.plan === 'free' && (c.level === 'Advanced' || (dailyUsed && !done))
      const lesson = catalog.lessons.find(l => l.id === c.lessonId)
      return <article className="challenge-card" key={c.id}>
        {lesson && <button className="challenge-image" onClick={() => openLesson(lesson)}><img src={lesson.image} alt=""/><span><Play size={16}/> View lesson</span></button>}
        <div className="challenge-body"><div className="tag-row"><span className="tag">{c.period}</span><span className="tag">{c.level}</span><span className="tag">+{c.xp} XP</span></div>
          <h3>{c.title}</h3><p>{c.description}</p><small><Clock3 size={14}/> {c.minutes} min · {c.style}</small>
          <div className="progress-track"><i style={{ width: done ? '100%' : '0%' }}/></div>
          <button className="button primary" disabled={done || locked} onClick={() => void complete(c.id)}>{done ? <><Check size={16}/> Completed</> : locked ? <><LockKeyhole size={16}/> Premium</> : 'Complete challenge'}</button>
        </div>
      </article>
    })}</div>
  </div>
}
export function ProgressPage() {
  const { state, catalog } = useStudio()
  const [range, setRange] = useState<'Week' | 'Month'>('Week')
  const days = range === 'Week' ? 7 : 30
  const points = Array.from({ length: days }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (days - 1 - i))
    const key = [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
    return { label: range === 'Week' ? d.toLocaleDateString(undefined, { weekday: 'short' }) : String(d.getDate()), minutes: Math.round((state.activity.find(a => a.day === key)?.seconds || 0)/60) }
  })
  const max = Math.max(10, ...points.map(p => p.minutes))
  const badges = ['First Dance Lesson', 'First Choreography', '5-Day Streak', '10 Lessons Completed', 'K-pop Beginner', 'Dance Explorer', 'Consistency Champion', 'Challenge Finisher']
  const percent = Math.round(100 * state.stats.completed / catalog.lessons.length)
  return <div className="page-stack"><div className="intro"><span className="eyebrow">YOUR ANALYTICS</span><h1>My progress</h1><p>Track your practice and achievements over time.</p></div>
    <div className="metric-grid">{[
      [<Activity size={20}/>, state.stats.started, 'Lessons started'],
      [<BarChart3 size={20}/>, state.stats.completed, 'Lessons completed'],
      [<Clock3 size={20}/>, (state.stats.seconds/3600).toFixed(1) + ' h', 'Practice time'],
      [<Target size={20}/>, state.stats.streak + ' days', 'Current streak'],
    ].map(([icon, value, label], i) => <div className="metric" key={i}><span className="mini-icon purple">{icon}</span><strong>{value}</strong><small>{label}</small></div>)}</div>
    <div className="surface"><div className="section-heading"><div><h2>Practice activity</h2><p>Minutes practiced per day</p></div><div className="segmented">{(['Week', 'Month'] as const).map(r => <button className={range === r ? 'selected' : ''} key={r} onClick={() => setRange(r)}>{r}</button>)}</div></div>
      <div className={'chart ' + (range === 'Month' ? 'month-chart' : '')}>{points.map((p, i) => <div className="chart-column" key={i} title={p.minutes + ' minutes'}><div className="bar" style={{ height: Math.max(2, 100*p.minutes/max) + '%' }}/><small>{p.label}</small></div>)}</div>
    </div>
    <div className="surface"><SectionHeading title="Learning progress" subtitle={state.stats.styles + ' dance styles explored'}/><div className="progress-track"><i style={{ width: percent + '%' }}/></div><p>{percent}% of the catalog completed</p></div>
    <div><SectionHeading title="Achievements"/><div className="badge-grid">{badges.map(b => <div className={'badge ' + (state.stats.badges.includes(b) ? '' : 'locked')} key={b}>{state.stats.badges.includes(b) ? <Award size={23}/> : <LockKeyhole size={21}/>}<strong>{b}</strong><small>{state.stats.badges.includes(b) ? 'Unlocked' : 'Locked'}</small></div>)}</div></div>
  </div>
}
export function NotificationsPage() {
  const { state, update, notify } = useStudio()
  useEffect(() => { void update('/notifications', 'GET').catch(e => notify(e.message)) }, [])
  const read = async () => { try { await update('/notifications/read', 'POST'); notify('Notifications marked as read') } catch (e) { notify((e as Error).message) } }
  return <div className="page-stack"><div className="intro"><span className="eyebrow">YOUR ACCOUNT</span><h1>Notifications</h1><p>Studio updates and learning milestones.</p></div>
    <button className="button secondary align-start" onClick={() => void read()}>Mark all as read</button>
    {state.notifications.length ? <div className="notice-list">{state.notifications.map(n => <div className={'notice ' + (!n.read ? 'unread' : '')} key={n.id}><Sparkles size={19}/><span><strong>{n.message}</strong><small>{new Date(n.date + 'Z').toLocaleString()}</small></span></div>)}</div> : <Empty title="You’re all caught up" text="Your studio notifications will appear here."/>}
  </div>
}
