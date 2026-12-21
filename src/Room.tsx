import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Bookmark, Check, ChevronLeft, ChevronRight, FolderPlus, Heart, LockKeyhole, Music2, RotateCcw } from 'lucide-react'
import { api } from './api'
import { useStudio } from './context'
import { Empty, Modal, SectionHeading } from './components'
import type { State } from './types'

export function Room({ id }: { id: string }) {
  const { catalog, state, update, notify, navigate } = useStudio()
  const lesson = catalog.lessons.find(l => l.id === id)
  const video = useRef<HTMLVideoElement>(null)
  const audio = useRef<AudioContext | null>(null)
  const beatTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const pendingSeconds = useRef(0)
  const [mode, setMode] = useState('Full choreography')
  const [step, setStep] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [loop, setLoop] = useState(false)
  const [beatPlaying, setBeatPlaying] = useState(false)
  const [collectionModal, setCollectionModal] = useState(false)
  const [collectionId, setCollectionId] = useState('')
  const [collectionName, setCollectionName] = useState('')
  const locked = !!lesson?.premium && state.user.plan !== 'premium'
  const modes = ['Full choreography', 'Step-by-step', 'Slow motion', 'Practice', 'Music']
  const recordRef = useRef(update)
  recordRef.current = update
  useEffect(() => {
    if (!lesson || locked) return
    void recordRef.current('/progress', 'POST', { lessonId: id }).catch(e => notify(e.message))
    const timer = setInterval(() => {
      if (video.current && !video.current.paused && !document.hidden) pendingSeconds.current += 10
      if (pendingSeconds.current >= 10) {
        const seconds = pendingSeconds.current; pendingSeconds.current = 0
        void recordRef.current('/activity', 'POST', { seconds }).catch(() => {})
      }
    }, 10000)
    return () => {
      clearInterval(timer)
      if (pendingSeconds.current) void fetch('/api/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seconds: pendingSeconds.current }), keepalive: true })
      if (beatTimer.current) clearInterval(beatTimer.current)
      void audio.current?.close()
    }
  }, [id, locked])
  useEffect(() => {
    if (video.current) video.current.playbackRate = speed
  }, [speed])
  const stopBeat = () => { if (beatTimer.current) { clearInterval(beatTimer.current); beatTimer.current = null }; setBeatPlaying(false) }
  const startBeat = () => {
    if (mode !== 'Music') return
    try {
      const ctx = audio.current || new AudioContext(); audio.current = ctx
      void ctx.resume()
      const tick = () => {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain()
        oscillator.type = 'sine'; oscillator.frequency.value = 120
        gain.gain.setValueAtTime(.16, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .12)
        oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime + .13)
      }
      stopBeat(); tick(); beatTimer.current = setInterval(tick, 500); setBeatPlaying(true)
    } catch { notify('Practice beat is unavailable in this browser') }
  }
  if (!lesson) return <Empty title="Tutorial not found" text="Return to the studio library to choose a lesson."/>
  const record = state.learning.find(l => l.lessonId === id)
  const current = lesson.steps[step]
  const sectionMode = ['Step-by-step', 'Slow motion', 'Practice'].includes(mode)
  const seek = (index: number, play = false) => {
    setStep(index)
    const useSection = sectionMode || index > 0
    if (!sectionMode && index > 0) setMode('Step-by-step')
    if (video.current && Number.isFinite(video.current.duration)) {
      video.current.currentTime = useSection ? video.current.duration * index / lesson.steps.length : 0
      if (play) void video.current.play().catch(() => {})
    }
  }
  const selectMode = (m: string) => {
    stopBeat(); setMode(m); setSpeed(m === 'Slow motion' ? .5 : 1); setLoop(m === 'Practice')
    if (video.current) { video.current.pause(); video.current.currentTime = 0; video.current.muted = m === 'Music' }
    setStep(0)
  }
  const mark = async (complete = false) => {
    try { await update('/progress', 'POST', { lessonId: id, ...(complete ? { complete: true } : { step: step+1 }) }); notify(complete ? 'Lesson completed!' : 'Step mastered') }
    catch (e) { notify((e as Error).message) }
  }
  const save = async (kind: 'favourite' | 'later') => {
    const list = kind === 'favourite' ? state.favourites : state.later
    try { await update('/saved', 'POST', { lessonId: id, kind, saved: !list.includes(id) }); notify(list.includes(id) ? 'Removed from library' : 'Saved to library') }
    catch (e) { notify((e as Error).message) }
  }
  const addCollection = async () => {
    try {
      if (collectionId) {
        const c = state.collections.find(x => x.id === Number(collectionId))!
        await update('/collections/' + c.id, 'PUT', { name: c.name, lessons: [...new Set([...c.lessons, id])] })
      } else await update('/collections', 'POST', { name: collectionName, lessons: [id] })
      setCollectionModal(false); notify('Added to collection')
    } catch (e) { notify((e as Error).message) }
  }
  return <div className="page-stack">
    <button className="text-link align-start" onClick={() => navigate('explore')}><ArrowLeft size={16}/> Back to tutorials</button>
    <div className="intro"><span className="eyebrow">{lesson.style} · {lesson.level}</span><h1>{lesson.title}</h1><p>With {lesson.instructor} · {lesson.minutes} min · {lesson.steps.length} steps</p></div>
    {locked ? <div className="surface"><LockKeyhole size={24}/><h2>Premium lesson</h2><p>This choreography is available with Premium.</p><button className="button secondary" onClick={() => navigate('settings')}>View plan settings</button></div> :
    <div className="room-grid"><div className="room-main">
      {lesson.media ? <div className="video-wrap"><video ref={video} src={lesson.media} poster={lesson.image} controls playsInline preload="metadata" loop={loop && !sectionMode}
        onPlay={startBeat} onPause={stopBeat} onEnded={stopBeat}
        onTimeUpdate={() => {
          const v = video.current
          if (!v || !sectionMode || !Number.isFinite(v.duration)) return
          const start = v.duration * step / lesson.steps.length, end = v.duration * (step+1) / lesson.steps.length
          if (v.currentTime >= end) {
            if (loop) v.currentTime = start
            else { v.pause(); v.currentTime = end }
          }
        }}/></div> : <div className="media-placeholder" style={{ backgroundImage: `linear-gradient(0deg, #171122dc, #17112255), url("${lesson.image}")` }}>
        <strong>Instructor video coming soon</strong><span>Follow the written steps below for this sample lesson.</span>
      </div>}
      <p className="media-note">{lesson.media ? 'Sample reference footage. Step instructions are illustrative and can be replaced with instructor demonstrations.' : 'Demonstration media will be available when an instructor video is added.'}</p>
      <div className="surface form-stack"><SectionHeading title="Learning mode"/>
        <div className="tabs">{modes.map(m => <button className={mode === m ? 'selected' : ''} key={m} onClick={() => selectMode(m)}>{m}</button>)}</div>
        {lesson.media && <div className="practice-controls"><button className="button secondary" onClick={() => seek(step, true)}><RotateCcw size={16}/> Replay</button>
          <label>Speed <select className="field" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[.25,.5,.75,1,1.25,1.5,2].map(s => <option key={s} value={s}>{s}×</option>)}</select></label>
          <label className="check-label"><input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)}/> Repeat section</label>
        </div>}
        {mode === 'Music' && <p><Music2 size={16}/> A 120 BPM practice beat plays with the video.</p>}
        {mode === 'Music' && !lesson.media && <button className="button secondary align-start" onClick={() => beatPlaying ? stopBeat() : startBeat()}>{beatPlaying ? 'Stop beat' : 'Start practice beat'}</button>}
        <h3>{current.name}</h3><p>{current.instructions}</p><small>Practice {current.repetitions} counts · {current.difficulty}</small>
        <div className="form-between"><button className="button secondary" disabled={step === 0} onClick={() => seek(step-1)}><ChevronLeft size={16}/> Previous</button>
          <button className="button primary" onClick={() => void mark()} disabled={record?.steps.includes(step+1)}><Check size={16}/> {record?.steps.includes(step+1) ? 'Mastered' : 'Mark mastered'}</button>
          <button className="button secondary" disabled={step === lesson.steps.length-1} onClick={() => seek(step+1)}>Next <ChevronRight size={16}/></button></div>
      </div>
    </div><aside className="surface step-list"><h2>Step breakdown</h2><p>{record?.steps.length || 0} of {lesson.steps.length} mastered</p>
      <div className="progress-track"><i style={{ width: (record?.steps.length || 0)/lesson.steps.length*100 + '%' }}/></div>
      {lesson.steps.map((s, i) => <button key={s.number} className={'step-row ' + (i === step ? 'selected' : '')} onClick={() => seek(i)}>
        <span>{record?.steps.includes(s.number) ? <Check size={15}/> : s.number}</span><strong>{s.name}</strong>
      </button>)}
      <button className="button primary" disabled={record?.completed} onClick={() => void mark(true)}>{record?.completed ? 'Lesson completed' : 'Complete lesson'}</button>
    </aside></div>}
    <div className="surface"><SectionHeading title="About this lesson"/><p>{lesson.description}</p><p>Estimated learning time · {lesson.estimatedMinutes} min · {lesson.rating} / 5 from {lesson.reviews} reviews</p>
      <div className="practice-controls"><button className="button secondary" onClick={() => void save('favourite')}><Heart size={16} fill={state.favourites.includes(id) ? 'currentColor' : 'none'}/> {state.favourites.includes(id) ? 'Favourited' : 'Favourite'}</button>
        <button className="button secondary" onClick={() => void save('later')}><Bookmark size={16}/> {state.later.includes(id) ? 'Saved for later' : 'Save for later'}</button>
        <button className="button secondary" onClick={() => setCollectionModal(true)}><FolderPlus size={16}/> Collection</button></div>
    </div>
    {collectionModal && <Modal title="Add to collection" close={() => setCollectionModal(false)}><form className="form-stack" onSubmit={e => { e.preventDefault(); void addCollection() }}>
      <label>Collection<select className="field" value={collectionId} onChange={e => setCollectionId(e.target.value)}><option value="">Create new collection</option>{state.collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {!collectionId && <label>Name<input className="field" required value={collectionName} onChange={e => setCollectionName(e.target.value)}/></label>}
      <button className="button primary">Add lesson</button></form></Modal>}
  </div>
}
