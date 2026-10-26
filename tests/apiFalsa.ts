import { vi } from 'vitest'
import { createDemoServer, DEMO_PASSWORD } from '../src/demoServer'

// Back falso dos testes: o servidor de demonstração do app (src/demoServer.ts), que imita o
// Laravel (routes/api.php) no mesmo formato JSON dos controllers, por trás de um fetch
// simulado. Cada teste ganha um servidor novo, com os dados de src/data.ts.

export type Chamada = { metodo: string; caminho: string; corpo: unknown; token: string | null }

export const SENHA = DEMO_PASSWORD
const BASE = 'http://api.tpost.test/api'

export function criarApiFalsa() {
  const servidor = createDemoServer()
  const chamadas: Chamada[] = []

  const fetchFalso = vi.fn(async (entrada: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(entrada)
    if (!url.startsWith(BASE)) throw new TypeError(`URL fora da API: ${url}`)
    const caminho = url.slice(BASE.length)
    const headers = new Headers(init.headers)
    const token = headers.get('Authorization')?.replace(/^Bearer /, '') ?? null
    // Arquivos chegam como FormData (multipart); o resto, como JSON.
    const corpo = init.body instanceof FormData ? Object.fromEntries(init.body) : init.body ? JSON.parse(String(init.body)) : {}
    const metodo = init.method ?? 'GET'
    chamadas.push({ metodo, caminho, corpo, token })
    const { status, body } = servidor.handle(metodo, caminho, init.body instanceof FormData ? init.body : corpo, token)
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  })

  vi.stubGlobal('fetch', fetchFalso)
  return {
    chamadas,
    fetchFalso,
    // Getters: o servidor troca as listas ao apagar itens.
    get usuarios() { return servidor.db.usuarios },
    get amizades() { return servidor.db.amizades },
    get publicacoes() { return servidor.db.publicacoes },
    get tokens() { return servidor.db.tokens },
    emitirToken: (id: number) => servidor.emitirToken(id),
  }
}
