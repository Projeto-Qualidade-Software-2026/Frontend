import { useEffect, useState, type ReactNode } from 'react'
import * as api from './api'
import { AppContext, type AppContextValue } from './appContext'
import { createLocalPost } from './postsApi'
import { seedPosts } from './data'

// Sem VITE_API_URL: login e cadastro só criam um usuário local para navegar.
function demoUser(nome: string, identificador: string, email = ''): api.User {
  const handle = identificador.replace(/@.*/, '').replace(/[^a-z0-9_.]/gi, '').toLowerCase() || 'visitante'
  return { id: 0, nome: nome || handle, identificador_publico: handle, email }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => localStorage.getItem('tpost-theme') === 'light' ? 'light' : 'dark')
  const [posts, setPosts] = useState(seedPosts)
  const [following, setFollowing] = useState<string[]>([])
  const [user, setUser] = useState<api.User | null>(null)
  // Com token salvo, espera o GET /perfil antes de decidir entre feed e login.
  const [authReady, setAuthReady] = useState(() => !api.hasApi || !api.getToken())

  useEffect(() => {
    localStorage.setItem('tpost-theme', theme)
  }, [theme])

  useEffect(() => {
    api.setUnauthorizedHandler(() => setUser(null))
    if (authReady) return
    let active = true
    api.getProfile()
      .then((profile) => { if (active) setUser(profile) })
      .catch(() => {})
      .finally(() => { if (active) setAuthReady(true) })
    return () => { active = false }
  }, [authReady])

  const value: AppContextValue = {
    theme,
    toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light'),
    user,
    authReady,
    login: async (loginValue, senha) => {
      setUser(api.hasApi ? await api.login(loginValue, senha) : demoUser('', loginValue, loginValue))
    },
    signup: async (data) => {
      setUser(api.hasApi ? await api.register(data) : demoUser(data.nome, data.identificador_publico, data.email))
    },
    logout: async () => {
      if (api.hasApi) await api.logout()
      setUser(null)
      setFollowing([])
    },
    updateProfile: async (data) => {
      if (!user) return
      setUser(api.hasApi ? await api.updateProfile(data) : { ...user, ...data })
    },
    posts,
    publish: async (text) => {
      if (user) setPosts((current) => [createLocalPost(text, user), ...current])
    },
    following,
    setFollowing,
    toggleFollow: (handle) => setFollowing((current) => current.includes(handle) ? current.filter((item) => item !== handle) : [...current, handle]),
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
