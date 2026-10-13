import { createContext } from 'react'
import type { ProfileData, SignupData, User } from './api'
import type { Post } from './data'

export type AppContextValue = {
  theme: 'light' | 'dark'
  toggleTheme: () => void
  user: User | null
  authReady: boolean
  login: (login: string, senha: string) => Promise<void>
  signup: (data: SignupData) => Promise<void>
  logout: () => Promise<void>
  updateProfile: (data: ProfileData) => Promise<void>
  posts: Post[]
  publish: (text: string) => Promise<void>
  following: string[]
  setFollowing: (handles: string[]) => void
  toggleFollow: (handle: string) => void
}

export const AppContext = createContext<AppContextValue | null>(null)
