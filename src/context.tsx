import { createContext, useContext } from 'react'
import type { Catalog, Lesson, State } from './types'

export type StudioContext = {
  state: State; catalog: Catalog; route: string; search: string
  navigate: (route: string) => void; setSearch: (value: string) => void
  update: (path: string, method: string, body?: unknown) => Promise<State>
  setState: (state: State) => void; notify: (message: string) => void
  openAuth: (mode: string) => void; logout: () => Promise<void>
  openLesson: (lesson: Lesson) => void
}
export const Studio = createContext<StudioContext>(null!)
export const useStudio = () => useContext(Studio)
