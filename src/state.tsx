import { useEffect, useState, type ReactNode } from 'react'
import { AppContext, type AppContextValue } from './appContext'
import { createDemoPost, createPost, initialDataMode, loadPosts } from './postsApi'
import { seedPosts } from './data'

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => localStorage.getItem('tpost-theme') === 'light' ? 'light' : 'dark')
  const [posts, setPosts] = useState(seedPosts)
  const [following, setFollowing] = useState<string[]>([])
  const [dataMode, setDataMode] = useState(initialDataMode)

  useEffect(() => {
    localStorage.setItem('tpost-theme', theme)
  }, [theme])

  useEffect(() => {
    if (initialDataMode === 'demo') return
    let active = true
    loadPosts().then((loadedPosts) => {
      if (active) {
        setPosts(loadedPosts)
        setDataMode((current) => current === 'offline' ? current : 'connected')
      }
    }).catch(() => {
      if (active) setDataMode('offline')
    })
    return () => { active = false }
  }, [])

  const value: AppContextValue = {
    theme,
    toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light'),
    posts,
    dataMode,
    publish: async (text) => {
      if (dataMode === 'demo' || dataMode === 'offline') {
        setPosts((current) => [createDemoPost(text), ...current])
        return
      }

      try {
        const post = await createPost(text)
        setPosts((current) => [post, ...current])
        setDataMode('connected')
      } catch {
        setDataMode('offline')
        setPosts((current) => [createDemoPost(text), ...current])
      }
    },
    following,
    toggleFollow: (handle) => setFollowing((current) => current.includes(handle) ? current.filter((item) => item !== handle) : [...current, handle]),
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

