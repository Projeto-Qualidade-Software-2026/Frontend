import { createContext } from 'react'
import type { ProfileData, SignupData, User } from './api'
import type { Media, Person, Post } from './data'
import type { ProfileExtras } from './postsApi'

export type AppContextValue = {
  theme: 'light' | 'dark'
  toggleTheme: () => void
  user: User | null
  // O usuário logado no formato de autor (com curso e foto do perfil).
  me: Person | null
  extras: ProfileExtras
  authReady: boolean
  login: (login: string, senha: string) => Promise<void>
  signup: (data: SignupData) => Promise<void>
  logout: () => Promise<void>
  // A foto vai como arquivo (POST /perfil/foto); a prévia já está em extras.avatar.
  updateProfile: (data: ProfileData, extras: ProfileExtras, photo?: File) => Promise<void>
  // Posts já carregados por id: curtir, comentar e apagar valem para todas as telas.
  posts: Record<number, Post>
  deleted: number[]
  // Publicados nesta sessão, para o feed pôr no topo.
  created: number[]
  remember: (posts: Post[]) => void
  publish: (text: string, media?: { tipo: Media['tipo']; file: File }) => Promise<void>
  deletePost: (postId: number) => Promise<void>
  toggleLike: (postId: number) => Promise<void>
  commented: (postId: number) => void
  // Contadores do sino e da aba Mensagens.
  unreadNotifications: number
  unreadMessages: number
  refreshCounts: () => Promise<void>
}

export const AppContext = createContext<AppContextValue | null>(null)
