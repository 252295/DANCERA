import { createContext, useContext } from 'react'
import type { Catalog, Lesson, State } from './types'
export type Studio = {
  state: State; catalog: Catalog; route: string; go: (route: string) => void; back: () => void
  openLesson: (l: Lesson) => void; update: (path: string, method: string, body?: unknown) => Promise<State>
  signOut: () => Promise<void>; alert: (message: string) => void
}
export const StudioContext = createContext<Studio>(null!)
export const useStudio = () => useContext(StudioContext)
