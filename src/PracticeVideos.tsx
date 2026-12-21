import { useEffect, useRef, useState } from 'react'
import { Film, Play, Trash2, Upload } from 'lucide-react'
import { api } from './api'
import { useStudio } from './context'
import { Empty } from './components'

type PracticeVideo = { id: string; title: string; size: number; createdAt: string; url: string }

function uploadVideo(file: File, title: string, progress: (n: number) => void): Promise<PracticeVideo> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/practice-videos?' + new URLSearchParams({ title }))
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100)) }
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
    xhr.onload = () => {
      let data
      try { data = JSON.parse(xhr.responseText) } catch { reject(new Error('Upload failed.')); return }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data)
      else reject(new Error(typeof data.detail === 'string' ? data.detail : 'Upload failed.'))
    }
    xhr.send(file)
  })
}

export function PracticeVideos() {
  const { notify, openAuth, state } = useStudio()
  const [videos, setVideos] = useState<PracticeVideo[]>([])
  const [loading, setLoading] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    void api<PracticeVideo[]>('/practice-videos').then(setVideos).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [])
  const submit = async () => {
    if (!file || !title.trim()) { setError('Choose a video and enter a title.'); return }
    if (!/\.(mp4|mov|webm)$/i.test(file.name) || file.size > 100 * 1024 * 1024) {
      setError('Choose an MP4, MOV or WebM video up to 100 MB.'); return
    }
    setError(''); setProgress(0)
    try {
      const video = await uploadVideo(file, title.trim(), setProgress)
      setVideos(v => [video, ...v]); setFile(null); setTitle('')
      if (fileInput.current) fileInput.current.value = ''
      notify('Practice video uploaded')
    } catch (e) { setError((e as Error).message) }
    finally { setProgress(null) }
  }
  const remove = async (id: string) => {
    if (!window.confirm('Permanently delete this practice video?')) return
    try {
      await api('/practice-videos/' + id, 'DELETE')
      setVideos(v => v.filter(x => x.id !== id)); if (playing === id) setPlaying(null)
      notify('Practice video deleted')
    } catch (e) { setError((e as Error).message) }
  }
  return <div className="page-stack">
    <form className="surface form-stack" onSubmit={e => { e.preventDefault(); void submit() }}>
      <div className="section-heading"><div><h2>Upload practice video</h2><p>Private to your account. MP4, MOV or WebM, up to 100 MB.</p></div><Upload size={20}/></div>
      {state.user.guest && <p>Guest uploads are tied to this browser session. <button type="button" className="text-link" onClick={() => openAuth('register')}>Create an account</button> for a permanent library.</p>}
      <label>Video file<input ref={fileInput} className="field" type="file" accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm" required onChange={e => {
        const f = e.target.files?.[0] || null; setFile(f); setError('')
        if (f) setTitle(f.name.replace(/\.[^.]+$/, '').slice(0, 100))
      }}/></label>
      <label>Video title<input className="field" value={title} maxLength={100} required onChange={e => setTitle(e.target.value)}/></label>
      {progress !== null && <div><div className="progress-track"><i style={{ width: progress + '%' }}/></div><small>Uploading {progress}%</small></div>}
      <button className="button primary align-start" disabled={progress !== null}><Upload size={16}/> {progress !== null ? 'Uploading…' : 'Upload video'}</button>
    </form>
    {error && <div className="form-error" role="alert">{error}</div>}
    <div><h2>Your practice videos</h2><p>Up to 20 videos and 500 MB per account.</p></div>
    {loading ? <p>Loading videos…</p> : !videos.length ? <Empty title="No practice videos yet" text="Upload a recording to review your movement here."/> :
      <div className="practice-video-grid">{videos.map(v => <article className="surface practice-video-card" key={v.id}>
        {playing === v.id ? <video src={v.url} controls autoPlay playsInline/> : <button className="video-cover" onClick={() => setPlaying(v.id)}><Play size={20} fill="currentColor"/> Play video</button>}
        <div className="form-between"><div><h3>{v.title}</h3><p><Film size={14}/> {(v.size/1024/1024).toFixed(1)} MB · {new Date(v.createdAt + 'Z').toLocaleDateString()}</p></div>
          <button className="icon-button danger" onClick={() => void remove(v.id)} aria-label={'Delete ' + v.title}><Trash2 size={17}/></button></div>
      </article>)}</div>}
  </div>
}
