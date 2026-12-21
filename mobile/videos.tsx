import React, { useEffect, useState } from 'react'
import { Alert, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { File, UploadType } from 'expo-file-system'
import { useVideoPlayer, VideoView } from 'expo-video'
import { api, authHeaders, connection, mediaUrl } from './api'
import { Button, Field, Heading, Label, Panel, useTheme } from './ui'
import { useStudio } from './studio'
import type { PracticeVideo } from './types'

function VideoPlayer({ video }: { video: PracticeVideo }) {
  const player = useVideoPlayer({ uri: mediaUrl(video.url), headers: authHeaders() }, p => p.play())
  return <VideoView player={player} nativeControls contentFit="contain" fullscreenOptions={{ enable: true }} style={{ width: '100%', aspectRatio: 16/9, backgroundColor: '#1b142b' }}/>
}
export function PracticeVideos() {
  const { state, alert } = useStudio()
  const t = useTheme()
  const [videos, setVideos] = useState<PracticeVideo[]>([])
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null)
  const [title, setTitle] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [playing, setPlaying] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => { void api<PracticeVideo[]>('/practice-videos').then(setVideos).catch(e => alert(e.message)).finally(() => setLoading(false)) }, [])
  const pick = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1, videoExportPreset: ImagePicker.VideoExportPreset.Passthrough })
      if (r.canceled) return
      const a = r.assets[0]
      if (!(['video/mp4', 'video/webm', 'video/quicktime'].includes(a.mimeType || '') || /\.(mp4|mov|webm)$/i.test(a.fileName || ''))) { alert('Choose an MP4, MOV or WebM video.'); return }
      if (a.fileSize && a.fileSize > 100*1024*1024) { alert('Video must be 100 MB or smaller.'); return }
      setAsset(a); setTitle((a.fileName || 'Practice video').replace(/\.[^.]+$/, '').slice(0,100))
    } catch (e) { alert((e as Error).message) }
  }
  const upload = async () => {
    if (!asset || !title.trim()) { alert('Choose a video and enter a title.'); return }
    setProgress(0)
    try {
      const file = new File(asset.uri)
      const result = await file.upload(connection().base + '/api/practice-videos?title=' + encodeURIComponent(title.trim()), {
        uploadType: UploadType.BINARY_CONTENT, httpMethod: 'POST', headers: authHeaders(), mimeType: asset.mimeType || 'video/mp4',
        onProgress: ({ bytesSent, totalBytes }) => setProgress(totalBytes ? Math.round(bytesSent/totalBytes*100) : 0),
      })
      const data = JSON.parse(result.body)
      if (result.status < 200 || result.status >= 300) throw new Error(data.detail || 'Upload failed.')
      setVideos(v => [data, ...v]); setAsset(null); setTitle(''); alert('Video uploaded.')
    } catch (e) { alert((e as Error).message) } finally { setProgress(null) }
  }
  const remove = (id: string) => Alert.alert('Delete video?', 'This permanently removes the video.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => {
      void api('/practice-videos/' + id, 'DELETE').then(() => { setVideos(v => v.filter(x => x.id !== id)); if (playing === id) setPlaying('') }).catch(e => alert(e.message))
    } },
  ])
  return <><Heading title="Practice videos" subtitle="Private recordings for your account."/>
    <Panel><Label size={19} weight="700">Upload a video</Label><Label muted>MP4, MOV or WebM · up to 100 MB</Label>
      {state.user.guest && <Label muted>Guest videos are tied to this device session.</Label>}
      <Button secondary onPress={() => void pick()}>{asset ? 'Choose another video' : 'Choose video'}</Button>
      {asset && <><Field label="Video title" value={title} onChangeText={setTitle} maxLength={100}/>
        {progress !== null && <Label>{progress}% uploaded</Label>}<Button disabled={progress !== null} onPress={() => void upload()}>Upload video</Button></>}
    </Panel>
    {loading ? <Label muted>Loading videos…</Label> : !videos.length ? <Label muted>No practice videos yet.</Label> :
      videos.map(v => <Panel key={v.id}>{playing === v.id && <VideoPlayer video={v}/>}
        <Label size={18} weight="700">{v.title}</Label><Label muted>{(v.size/1024/1024).toFixed(1)} MB</Label>
        <View style={{ flexDirection: 'row', gap: 8 }}><Button secondary onPress={() => setPlaying(playing === v.id ? '' : v.id)}>{playing === v.id ? 'Close player' : 'Play'}</Button>
          <Button secondary onPress={() => remove(v.id)}>Delete</Button></View></Panel>)}
  </>
}
