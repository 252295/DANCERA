import { ArrowRight, ArrowUpRight, Flame, Play, Sparkles, Target, Trophy, Clock3, CheckCircle2, ChartNoAxesColumnIncreasing, Quote } from 'lucide-react'
import { useStudio } from './context'
import { LessonGrid, SectionHeading } from './components'

export function Dashboard() {
  const { state, catalog, navigate, openLesson } = useStudio()
  const preferred = state.user.preferences.styles || []
  const level = state.user.preferences.experience || 'Beginner'
  const recommended = [...catalog.lessons].sort((a, b) => {
    const score = (l: typeof a) => (preferred.includes(l.style) ? 3 : 0) + (l.level === level || (level === 'Complete beginner' && l.level === 'Beginner') ? 2 : 0)
    return score(b) - score(a)
  }).slice(0, 4)
  const active = state.learning.find(l => !l.completed)
  const current = catalog.lessons.find(l => l.id === active?.lessonId)
  const challenge = catalog.challenges[0]
  const today = new Date().toISOString().slice(0, 10)
  const challengeDone = state.challenges.some(c => c.id === challenge.id && c.period === today)
  const quotes = [
    'Every count is a chance to grow.',
    'Find the beat and let your confidence follow.',
    'Small steps make strong dancers.',
    'Practice gives movement its freedom.',
    'Your rhythm is yours to discover.',
    'Move with intention, one count at a time.',
    'Progress starts with showing up.',
  ]
  const quote = quotes[Math.floor(Date.now() / 86400000) % quotes.length]
  return <div className="dashboard">
    <section className="hero">
      <div className="hero-photo" aria-hidden="true"/>
      <div className="hero-shade" aria-hidden="true"/>
      <div className="hero-content">
        <div className="hero-eyebrow"><Sparkles size={14}/> YOUR DANCE STUDIO</div>
        <h1>Find your rhythm<span>.</span></h1>
        <p>Explore styles, learn new moves, and build your skills one step at a time.</p>
        <div className="hero-actions">
          <button className="button primary" onClick={() => navigate('explore')}>Explore tutorials <ArrowRight size={17}/></button>
          <button className="button hero-secondary" onClick={() => navigate('learning')}><Play size={16}/> My learning</button>
        </div>
      </div>
      <button className="spotlight" onClick={() => openLesson(catalog.lessons[0])} aria-label="Open Hip-Hop Foundations">
        <span className="spotlight-play"><Play size={17} fill="currentColor"/></span>
        <span><small>STUDIO SPOTLIGHT</small><strong>Hip-Hop Foundations</strong></span>
      </button>
    </section>
    <section className="dashboard-section">
      <SectionHeading title="Recommended for you" subtitle="Lessons picked for your level and interests." action="View all" onAction={() => navigate('explore')}/>
      <LessonGrid lessons={recommended}/>
    </section>
    <section className="dashboard-section">
      <SectionHeading title="Your studio activity" subtitle="Keep your momentum going." action="View progress" onAction={() => navigate('progress')}/>
      <div className="activity-grid">
        <div className="activity-panel">
          <div className="panel-label"><ChartNoAxesColumnIncreasing size={17}/> Learning overview</div>
          <div className="mini-stats">
            <div><span className="mini-icon purple"><CheckCircle2 size={19}/></span><strong>{state.stats.completed}</strong><small>Lessons completed</small></div>
            <div><span className="mini-icon orange"><Flame size={19}/></span><strong>{state.stats.streak} days</strong><small>Current streak</small></div>
            <div><span className="mini-icon blue"><Clock3 size={19}/></span><strong>{(state.stats.seconds / 3600).toFixed(1)} h</strong><small>Practice time</small></div>
          </div>
        </div>
        <div className="challenge-panel">
          <div className="panel-label"><Target size={17}/> Daily challenge</div>
          <h3>{challenge.title}</h3><p>{challenge.description}</p>
          <button className="text-link" onClick={() => navigate('challenges')}>{challengeDone ? 'Completed' : 'View challenge'} <ArrowRight size={15}/></button>
        </div>
      </div>
    </section>
    {current && <section className="dashboard-section">
      <SectionHeading title="Continue learning" subtitle="Pick up where you left off."/>
      <button className="continue-card" onClick={() => openLesson(current)}>
        <img src={current.image} alt=""/><span className="continue-detail"><strong>{current.title}</strong>
          <small>{active?.steps.length} of {current.steps.length} steps completed</small>
          <span className="progress-track"><i style={{ width: (100 * (active?.steps.length || 0) / current.steps.length) + '%' }}/></span>
        </span><ArrowUpRight size={20}/>
      </button>
    </section>}
    <section className="dashboard-section">
      <SectionHeading title="Popular tutorials" subtitle="Explore the studio’s most-watched lessons." action="Browse library" onAction={() => navigate('explore')}/>
      <LessonGrid lessons={catalog.lessons.slice(0, 4)}/>
    </section>
    {!!state.user.preferences.goals?.length && <section className="goals-strip"><Trophy size={19}/><span>Learning goals · {state.user.preferences.goals.join(' · ')}</span><button className="text-link" onClick={() => navigate('preferences')}>Edit</button></section>}
    <section className="daily-quote"><Quote size={20}/><div><small>DAILY MOTIVATION</small><p>“{quote}”</p></div></section>
  </div>
}
