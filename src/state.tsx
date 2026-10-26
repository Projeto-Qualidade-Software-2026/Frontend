import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as api from './api'
import { AppContext, type AppContextValue } from './appContext'
import type { Person, Post } from './data'
import type { ProfileExtras } from './postsApi'

// Curso, ano, bio e foto do usuário logado, como o GET /perfil devolve.
function extrasOf(user: api.User | null): ProfileExtras {
  return { curso: user?.curso ?? '', ano: user?.ano ?? '', bio: user?.bio ?? '', avatar: user?.avatar_url ?? null }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => localStorage.getItem('tpost-theme') === 'light' ? 'light' : 'dark')
  const [user, setUser] = useState<api.User | null>(null)
  // Com token salvo, espera o GET /perfil antes de decidir entre feed e login.
  const [authReady, setAuthReady] = useState(() => !api.getToken())
  // Posts já carregados, por id: curtir, comentar ou apagar numa tela vale para todas.
  const [posts, setPosts] = useState<Record<number, Post>>({})
  const [deleted, setDeleted] = useState<number[]>([])
  // Posts publicados nesta sessão: o feed põe no topo sem recarregar.
  const [created, setCreated] = useState<number[]>([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)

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

  // Contadores do sino e da aba Mensagens; falha de rede só deixa os números como estão.
  const refreshCounts = useCallback(async () => {
    try {
      const [notifications, conversations] = await Promise.all([api.getNotifications(), api.getConversations()])
      setUnreadNotifications(notifications.unread)
      setUnreadMessages(conversations.reduce((total, item) => total + item.nao_lidas, 0))
    } catch {
      // Tenta de novo na próxima troca de tela.
    }
  }, [])

  const remember = useCallback((list: Post[]) => {
    if (list.length) setPosts((current) => ({ ...current, ...Object.fromEntries(list.map((post) => [post.id, post])) }))
  }, [])

  const extras = extrasOf(user)
  const me: Person | null = useMemo(() => user ? { id: user.id, nome: user.nome, usuario: user.identificador_publico, avatar: user.avatar_url ?? null, curso: user.curso || null } : null, [user])

  const value: AppContextValue = {
    theme,
    toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light'),
    user,
    me,
    extras,
    authReady,
    login: async (loginValue, senha) => {
      setUser(await api.login(loginValue, senha))
      // O login não traz curso, bio nem foto: o perfil completo vem logo em seguida.
      api.getProfile().then(setUser, () => {})
    },
    signup: async (data) => {
      setUser(await api.register(data))
    },
    logout: async () => {
      await api.logout()
      setUser(null)
      setPosts({})
      setCreated([])
      setDeleted([])
    },
    // Nome, @, curso, ano e bio pelo PUT /perfil; a foto pelo POST /perfil/foto.
    // O autor dos posts já carregados muda junto (nome, curso e foto).
    updateProfile: async (data, typed, photo) => {
      if (!user) return
      let updated = await api.updateProfile({ ...data, curso: typed.curso || null, ano: typed.ano || null, bio: typed.bio || null })
      if (photo) updated = await api.uploadProfilePhoto(photo)
      setUser(updated)
      const author: Person = { id: updated.id, nome: updated.nome, usuario: updated.identificador_publico, avatar: updated.avatar_url ?? null, curso: updated.curso || null }
      setPosts((current) => Object.fromEntries(Object.entries(current).map(([id, post]) => [id, post.autor.id === updated.id ? { ...post, autor: author } : post])))
    },
    posts,
    deleted,
    created,
    remember,
    publish: async (text, media) => {
      const post = await api.createPost(text, media)
      remember([post])
      setCreated((current) => [post.id, ...current])
    },
    // Só o autor apaga; o back leva junto curtidas, comentários e notificações.
    deletePost: async (postId) => {
      await api.deletePost(postId)
      setDeleted((current) => [...current, postId])
    },
    // Curtida otimista: muda na hora e acerta com o total que o back devolve.
    toggleLike: async (postId) => {
      const post = posts[postId]
      if (!post) return
      const liking = !post.curtido_por_mim
      remember([{ ...post, curtido_por_mim: liking, curtidas: post.curtidas + (liking ? 1 : -1) }])
      try {
        const state = liking ? await api.like(postId) : await api.unlike(postId)
        setPosts((current) => current[postId] ? { ...current, [postId]: { ...current[postId], curtidas: state.curtidas, curtido_por_mim: state.curtido_por_mim } } : current)
      } catch {
        remember([post])
      }
    },
    commented: (postId) => setPosts((current) => current[postId] ? { ...current, [postId]: { ...current[postId], comentarios: current[postId].comentarios + 1 } } : current),
    unreadNotifications,
    unreadMessages,
    refreshCounts,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
