import type { User } from './api'
import type { Post } from './data'

// PENDENTE: o back ainda não tem rotas de publicações (só o model Publicacao e a
// migration). Até lá o feed é local e as publicações novas ficam só nesta sessão.
// Quando as rotas existirem, as chamadas entram aqui, como em api.ts.

export function createLocalPost(text: string, author: User): Post {
  return {
    id: crypto.randomUUID(),
    name: author.nome,
    handle: `@${author.identificador_publico}`,
    time: 'agora',
    avatar: '',
    text,
    likes: 0,
    comments: 0,
    reposts: 0,
  }
}
