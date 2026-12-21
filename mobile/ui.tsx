import React, { createContext, useContext, type ReactNode } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native'
import { mediaUrl } from './api'
import type { Lesson } from './types'

export const light = { bg: '#f6f5fa', surface: '#ffffff', text: '#222132', muted: '#68697b', line: '#e5e3ed', accent: '#7047eb', soft: '#efebff', accentText: '#603bd2' }
export const dark = { bg: '#17151f', surface: '#24212e', text: '#f5f1ff', muted: '#b4aec4', line: '#3c374b', accent: '#8059f4', soft: '#35284e', accentText: '#c4b2ff' }
export const Theme = createContext(light)
export const useTheme = () => useContext(Theme)
export type IconName = React.ComponentProps<typeof Ionicons>['name']
export function Icon({ name, size = 21, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme()
  return <Ionicons name={name} size={size} color={color || t.text}/>
}
export function Label({ children, size = 14, weight = '400', muted = false, style }: { children: ReactNode; size?: number; weight?: '400'|'500'|'600'|'700'|'800'; muted?: boolean; style?: object }) {
  const t = useTheme()
  return <Text style={[{ color: muted ? t.muted : t.text, fontSize: size, fontWeight: weight }, style]}>{children}</Text>
}
export function Button({ children, onPress, secondary = false, disabled = false, icon }: { children: ReactNode; onPress: () => void; secondary?: boolean; disabled?: boolean; icon?: IconName }) {
  const t = useTheme()
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed}) => [s.button, { backgroundColor: secondary ? t.surface : t.accent, borderColor: secondary ? t.line : t.accent, opacity: disabled ? .5 : pressed ? .78 : 1 }]}>
    {icon && <Icon name={icon} size={17} color={secondary ? t.accentText : '#fff'}/>}
    <Text style={{ color: secondary ? t.text : '#fff', fontWeight: '700', fontSize: 14 }}>{children}</Text>
  </Pressable>
}
export function Field(props: TextInputProps & { label: string }) {
  const t = useTheme()
  const { label, ...input } = props
  return <View style={{ gap: 5 }}><Label weight="600" size={13}>{label}</Label>
    <TextInput accessibilityLabel={label} {...input} placeholderTextColor={t.muted} style={[s.input, { color: t.text, backgroundColor: t.surface, borderColor: t.line }, input.style]}/></View>
}
export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme()
  return <View style={[s.panel, { backgroundColor: t.surface, borderColor: t.line }, style]}>{children}</View>
}
export function Heading({ title, subtitle, action, onAction }: { title: string; subtitle?: string; action?: string; onAction?: () => void }) {
  const t = useTheme()
  return <View style={s.heading}><View style={{ flex: 1, gap: 3 }}><Label size={22} weight="800">{title}</Label>{subtitle && <Label muted size={13}>{subtitle}</Label>}</View>
    {action && <Pressable onPress={onAction}><Text style={{ color: t.accentText, fontWeight: '700', fontSize: 13 }}>{action} ›</Text></Pressable>}</View>
}
export function LessonCard({ lesson, favourite, onOpen, onFavourite }: { lesson: Lesson; favourite: boolean; onOpen: () => void; onFavourite: () => void }) {
  const t = useTheme()
  return <View style={[s.card, { backgroundColor: t.surface, borderColor: t.line }]}>
    <Pressable accessibilityRole="button" onPress={onOpen}><Image source={{ uri: mediaUrl(lesson.image) }} style={s.cardImage} resizeMode="cover"/></Pressable>
    <View style={s.chip}><Text style={s.chipText}>{lesson.style}</Text></View>
    <Pressable accessibilityLabel={favourite ? 'Remove from favourites' : 'Add to favourites'} onPress={onFavourite} style={s.heart}><Icon name={favourite ? 'heart' : 'heart-outline'} size={18} color={favourite ? t.accent : '#393244'}/></Pressable>
    <Pressable onPress={onOpen} style={{ padding: 11, gap: 4 }}><Label weight="700" size={16}>{lesson.title}</Label>
      <Label muted size={12}>by {lesson.instructor}</Label>
      <Label muted size={12}>{lesson.level} · {lesson.minutes} min · ★ {lesson.rating}</Label></Pressable>
  </View>
}
export function Loading() { const t = useTheme(); return <View style={s.center}><ActivityIndicator color={t.accent}/></View> }
export const s = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 15, paddingVertical: 10, borderWidth: 1, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, fontSize: 15 },
  panel: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 11 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { borderWidth: 1, borderRadius: 15, overflow: 'hidden' },
  cardImage: { width: '100%', height: 150 },
  chip: { position: 'absolute', top: 9, left: 9, backgroundColor: '#211735c9', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7 },
  chipText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  heart: { position: 'absolute', right: 9, top: 9, width: 31, height: 31, borderRadius: 18, backgroundColor: '#ffffffeb', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
