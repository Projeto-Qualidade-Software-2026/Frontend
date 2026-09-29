import { seedPosts, type Post } from './data'

const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '')

export type DataMode = 'demo' | 'connecting' | 'connected' | 'offline'

export const initialDataMode: DataMode = apiUrl ? 'connecting' : 'demo'

function isPost(value: unknown): value is Post {
  if (typeof value !== 'object' || value === null) return false
  const post = value as Record<string, unknown>
  return typeof post.id === 'string'
    && typeof post.name === 'string'
    && typeof post.handle === 'string'
    && typeof post.time === 'string'
    && typeof post.avatar === 'string'
    && typeof post.text === 'string'
    && typeof post.likes === 'number'
    && typeof post.comments === 'number'
    && typeof post.reposts === 'number'
}

export async function loadPosts(): Promise<Post[]> {
  if (!apiUrl) return seedPosts

  const response = await fetch(`${apiUrl}/posts`)
  if (!response.ok) throw new Error(`Falha ao carregar publicações: ${response.status}`)

  const payload: unknown = await response.json()
  const posts = Array.isArray(payload)
    ? payload
    : typeof payload === 'object' && payload !== null && 'posts' in payload && Array.isArray(payload.posts)
      ? payload.posts
      : null

  if (!posts || !posts.every(isPost)) throw new Error('A resposta da API não contém uma lista válida de publicações.')
  return posts
}

export async function createPost(text: string): Promise<Post> {
  if (!apiUrl) return createDemoPost(text)

  const response = await fetch(`${apiUrl}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  if (!response.ok) throw new Error(`Falha ao criar publicação: ${response.status}`)

  const post: unknown = await response.json()
  if (!isPost(post)) throw new Error('A resposta da API não contém uma publicação válida.')
  return post
}

export function createDemoPost(text: string): Post {
  return {
    id: crypto.randomUUID(),
    name: 'Alex Oliveira',
    handle: '@alexoliveira',
    time: 'agora',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&h=120&fit=crop&crop=faces',
    text,
    likes: 0,
    comments: 0,
    reposts: 0,
  }
}