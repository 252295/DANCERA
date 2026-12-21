export type Step = { number: number; name: string; instructions: string; repetitions: number; difficulty: string }
export type Lesson = { id: string; title: string; style: string; image: string; instructor: string; level: string; minutes: number; rating: number; reviews: number; premium: boolean; new: boolean; description: string; media: string | null; steps: Step[]; estimatedMinutes: number }
export type Challenge = { id: string; title: string; style: string; level: string; period: string; minutes: number; description: string; lessonId: string; xp: number }
export type Preferences = { experience: string; styles: string[]; goals: string[]; availability: string; format: string; onboarded: boolean }
export type Settings = { theme: string; reminders: boolean; summaries: boolean; recommendations: boolean }
export type State = {
  user: { id: number; name: string; username: string; email: string; phone: string; country: string; verified: boolean; guest: boolean; plan: string; preferences: Partial<Preferences>; settings: Settings; avatar: string }
  learning: { lessonId: string; steps: number[]; completed: boolean; updatedAt: string }[]
  favourites: string[]; later: string[]; activity: { day: string; seconds: number }[]
  challenges: { id: string; period: string }[]; collections: { id: number; name: string; lessons: string[] }[]
  notifications: { id: number; message: string; read: boolean; date: string }[]
  stats: { started: number; completed: number; seconds: number; streak: number; styles: number; xp: number; badges: string[] }
}
export type Catalog = { lessons: Lesson[]; styles: string[]; challenges: Challenge[] }
export type PracticeVideo = { id: string; title: string; size: number; createdAt: string; url: string }
