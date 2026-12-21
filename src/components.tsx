import { ArrowRight, Bookmark, Check, Clock3, Heart, Play, Star, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useStudio } from './context'
import type { Lesson } from './types'

export function BrandMark({ size = 38 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <rect width="48" height="48" rx="14" fill="#7047eb"/>
    <path d="M12 13h13c8 0 13 5 13 11s-5 11-13 11H10l5-7h10c4 0 6-2 6-4s-2-4-6-4H7z" fill="white"/>
    <path d="m17 21 7 0-5 6h-7z" fill="#d9ccff"/>
  </svg>
}
export function Avatar({ size = 'normal' }: { size?: 'small' | 'normal' | 'large' }) {
  const { state } = useStudio()
  const initials = state.user.name.split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase()
  return <span className={'avatar avatar-' + size}>{state.user.avatar ? <img src={state.user.avatar} alt="" /> : initials}</span>
}
export function SectionHeading({ title, subtitle, action, onAction }: { title: string; subtitle?: string; action?: string; onAction?: () => void }) {
  return <div className="section-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
    {action && <button className="text-link" onClick={onAction}>{action}<ArrowRight size={16}/></button>}</div>
}
export function LessonCard({ lesson }: { lesson: Lesson }) {
  const { state, update, openLesson, notify } = useStudio()
  const saved = state.favourites.includes(lesson.id)
  const toggle = async () => {
    try { await update('/saved', 'POST', { lessonId: lesson.id, kind: 'favourite', saved: !saved }); notify(saved ? 'Removed from favourites' : 'Added to favourites') }
    catch (e) { notify((e as Error).message) }
  }
  return <article className="lesson-card">
    <div className="lesson-image">
      <button className="image-open" onClick={() => openLesson(lesson)} aria-label={'Open ' + lesson.title}>
        <img src={lesson.image} alt={lesson.style + ' dance'} loading="lazy"/>
        <span className="image-play"><Play size={18} fill="currentColor"/></span>
      </button>
      <span className="style-chip">{lesson.style}</span>
      <button className={'heart-button ' + (saved ? 'is-saved' : '')} onClick={toggle} aria-label={saved ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={saved}><Heart size={17} fill={saved ? 'currentColor' : 'none'}/></button>
    </div>
    <div className="lesson-info">
      <button className="lesson-title" onClick={() => openLesson(lesson)}>{lesson.title}</button>
      <p className="instructor">by {lesson.instructor}</p>
      <div className="lesson-meta"><span><i className="level-dot"/>{lesson.level}</span><span><Clock3 size={14}/>{lesson.minutes} min</span><span className="rating"><Star size={14} fill="currentColor"/>{lesson.rating}</span></div>
    </div>
  </article>
}
export function LessonGrid({ lessons }: { lessons: Lesson[] }) {
  return lessons.length ? <div className="lesson-grid">{lessons.map(l => <LessonCard key={l.id} lesson={l}/>)}</div> : <Empty title="Nothing here yet" text="Explore tutorials and add them to your learning library."/>
}
export function Empty({ title, text }: { title: string; text: string }) {
  return <div className="empty"><Bookmark size={24}/><h3>{title}</h3><p>{text}</p></div>
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    const previous = document.activeElement as HTMLElement
    const el = ref.current
    el?.focus()
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')]
        if (!items.length) { e.preventDefault(); return }
        if (e.shiftKey && (document.activeElement === items[0] || document.activeElement === el)) { e.preventDefault(); items.at(-1)?.focus() }
        else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus() }
      }
    }
    document.addEventListener('keydown', handle)
    return () => { document.removeEventListener('keydown', handle); previous?.focus() }
  }, [])
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="Close"><X size={20}/></button></div>{children}
    </div>
  </div>
}
export function StatIcon({ children }: { children: ReactNode }) { return <span className="stat-icon">{children}</span> }
export function DoneLabel() { return <span className="done-label"><Check size={14}/> Completed</span> }
