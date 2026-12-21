import React, { useEffect, useRef, useState } from 'react'
import { Image, Pressable, ScrollView, View } from 'react-native'
import { useVideoPlayer, VideoView } from 'expo-video'
import { mediaUrl } from './api'
import { useStudio } from './studio'
import { Button, Heading, Label, Panel, useTheme } from './ui'

export function Room({ id }: { id: string }) {
  const { catalog, state, update, alert, back } = useStudio()
  const lesson = catalog.lessons.find(l => l.id === id)
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState('Full choreography')
  const [speed, setSpeed] = useState(1)
  const [repeat, setRepeat] = useState(false)
  const t = useTheme()
  const locked = !!lesson?.premium && state.user.plan !== 'premium'
  const player = useVideoPlayer(lesson?.media && !locked ? mediaUrl(lesson.media) : null, p => { p.timeUpdateEventInterval = .25 })
  const options = useRef({ step, mode, repeat })
  options.current = { step, mode, repeat }
  useEffect(() => {
    if (!lesson || locked) return
    void update('/progress', 'POST', { lessonId: id }).catch(e => alert(e.message))
    let seconds = 0
    const timer = setInterval(() => {
      if (player.playing) seconds++
      if (seconds >= 30) { void update('/activity', 'POST', { seconds }).catch(() => {}); seconds = 0 }
    }, 1000)
    return () => { clearInterval(timer); if (seconds) void update('/activity','POST',{ seconds }).catch(() => {}) }
  }, [id, locked])
  useEffect(() => {
    if (!lesson?.media || locked) return
    const sub = player.addListener('timeUpdate', e => {
      const o = options.current
      if (!['Step-by-step','Slow motion','Practice'].includes(o.mode) || !player.duration) return
      const start = player.duration * o.step / lesson.steps.length
      const end = player.duration * (o.step+1) / lesson.steps.length
      if (e.currentTime >= end && player.playing) {
        if (o.repeat || o.mode === 'Practice') player.currentTime = start
        else { player.pause(); player.currentTime = end }
      }
    })
    return () => sub.remove()
  }, [player, lesson, locked])
  useEffect(() => { player.playbackRate = speed }, [player, speed])
  if (!lesson) return <Panel><Label>Lesson not found.</Label><Button secondary onPress={back}>Go back</Button></Panel>
  const record = state.learning.find(l => l.lessonId === id)
  const seek = (n: number, play = false) => {
    setStep(n)
    if (mode === 'Full choreography' && n > 0) setMode('Step-by-step')
    if (player.duration) player.currentTime = player.duration * n / lesson.steps.length
    if (play && lesson.media) player.play()
  }
  const chooseMode = (m: string) => {
    player.pause(); setMode(m); setStep(0); setSpeed(m === 'Slow motion' ? .5 : 1); setRepeat(m === 'Practice')
    player.currentTime = 0; player.muted = m === 'Music'
  }
  const mark = async (complete = false) => {
    try { await update('/progress','POST',{ lessonId: id, ...(complete ? { complete: true } : { step: step+1 }) }); alert(complete ? 'Lesson completed.' : 'Step mastered.') }
    catch (e) { alert((e as Error).message) }
  }
  const save = async (kind: 'favourite'|'later') => {
    const list = kind === 'favourite' ? state.favourites : state.later
    try { await update('/saved','POST',{ lessonId: id, kind, saved: !list.includes(id) }) }
    catch (e) { alert((e as Error).message) }
  }
  const current = lesson.steps[step]
  return <><Heading title={lesson.title} subtitle={lesson.style + ' · ' + lesson.level + ' · ' + lesson.minutes + ' min'}/>
    {locked ? <Panel><Label weight="700">Premium lesson</Label><Label muted>This lesson requires Premium.</Label></Panel> : <>
      {lesson.media ? <VideoView player={player} nativeControls contentFit="contain" fullscreenOptions={{ enable: true }} style={{ width: '100%', aspectRatio: 16/9, backgroundColor: '#1b142b', borderRadius: 12 }}/> :
        <View style={{ borderRadius: 15, overflow: 'hidden' }}><Image source={{ uri: mediaUrl(lesson.image) }} style={{ width: '100%', aspectRatio: 16/9 }}/>
          <Label muted style={{ padding: 10 }}>Instructor video coming soon. Follow the written steps below.</Label></View>}
      {!!lesson.media && <Label muted size={12}>Sample reference footage. Written steps are illustrative.</Label>}
      <Panel><Label size={19} weight="700">Learning mode</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {['Full choreography','Step-by-step','Slow motion','Practice','Music'].map(m => <Pressable key={m} onPress={() => chooseMode(m)} style={{ padding: 9, borderRadius: 9, backgroundColor: mode === m ? t.soft : t.bg }}><Label size={12} weight="700">{m}</Label></Pressable>)}
        </ScrollView>
        {!!lesson.media && <><View style={{ flexDirection: 'row', gap: 8 }}><Button secondary onPress={() => seek(step, true)}>Replay</Button>
          <Button secondary onPress={() => { const s = speed === 1 ? .75 : speed === .75 ? .5 : 1; setSpeed(s) }}>{speed}× speed</Button></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Button secondary onPress={() => setRepeat(!repeat)}>{repeat ? 'Repeat on' : 'Repeat off'}</Button></View></>}
        {mode === 'Music' && <Label muted size={12}>Video audio is muted for music practice. Play your own music alongside the routine.</Label>}
        <Label size={21} weight="800">{step+1}. {current.name}</Label><Label>{current.instructions}</Label>
        <Label muted>Practice {current.repetitions} counts · {current.difficulty}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          <Button secondary disabled={step === 0} onPress={() => seek(step-1)}>Previous</Button>
          <Button secondary disabled={step === lesson.steps.length-1} onPress={() => seek(step+1)}>Next</Button>
        </View>
        <Button disabled={record?.steps.includes(step+1)} onPress={() => void mark()}>{record?.steps.includes(step+1) ? 'Mastered' : 'Mark mastered'}</Button>
      </Panel>
      <Panel><Label size={19} weight="700">Step breakdown</Label>
        {lesson.steps.map((x,i) => <Pressable key={x.number} onPress={() => seek(i)} style={{ padding: 11, borderRadius: 9, backgroundColor: step === i ? t.soft : t.bg }}>
          <Label weight="600">{record?.steps.includes(x.number) ? '✓' : x.number} · {x.name}</Label></Pressable>)}
        <Button disabled={record?.completed} onPress={() => void mark(true)}>{record?.completed ? 'Lesson completed' : 'Complete lesson'}</Button>
      </Panel>
    </>}
    <Panel><Label>{lesson.description}</Label><Button secondary onPress={() => void save('favourite')}>{state.favourites.includes(id) ? 'Remove favourite' : 'Add favourite'}</Button>
      <Button secondary onPress={() => void save('later')}>{state.later.includes(id) ? 'Remove from saved' : 'Save for later'}</Button></Panel>
  </>
}
