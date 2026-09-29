import { createContext } from 'react'
import type { Post } from './data'
import type { DataMode } from './postsApi'

export type AppContextValue = {
  theme: 'light' | 'dark'
  toggleTheme: () => void
  posts: Post[]
  dataMode: DataMode
  publish: (text: string) => Promise<void>
  following: string[]
  toggleFollow: (handle: string) => void
}

export const AppContext = createContext<AppContextValue | null>(null)