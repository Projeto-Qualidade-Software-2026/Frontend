import { vi } from 'vitest'

// Imita o back Laravel (routes/api.php) no mesmo formato JSON dos controllers,
// incluindo os erros: { mensagem } nos controllers, { message, errors } na validação
// e { message: 'Unauthenticated.' } do Sanctum. Substitui o fetch global nos testes.

type Usuario = { id: number; nome: string; identificador_publico: string; email: string; senha: string }
type Amizade = { id: number; solicitante_id: number; destinatario_id: number; status: 'pendente' | 'aceita'; created_at: string; updated_at: string }
export type Chamada = { metodo: string; caminho: string; corpo: unknown; token: string | null }

export const SENHA = 'SenhaTeste123!'
const BASE = 'http://api.tpost.test/api'

export function criarApiFalsa() {
  const usuarios: Usuario[] = [
    { id: 1, nome: 'Ana Souza', identificador_publico: 'anasouza', email: 'ana@tpost.com', senha: SENHA },
    { id: 2, nome: 'Bruno Lima', identificador_publico: 'brunolima', email: 'bruno@tpost.com', senha: SENHA },
    { id: 3, nome: 'Carla Mendes', identificador_publico: 'carla', email: 'carla@tpost.com', senha: SENHA },
  ]
  const agora = '2026-10-13T12:00:00.000000Z'
  const amizades: Amizade[] = [
    { id: 1, solicitante_id: 1, destinatario_id: 2, status: 'aceita', created_at: agora, updated_at: agora },
    { id: 2, solicitante_id: 3, destinatario_id: 1, status: 'pendente', created_at: agora, updated_at: agora },
  ]
  const tokens = new Map<string, number>()
  const chamadas: Chamada[] = []
  let proximoToken = 1

  const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })
  const validacao = (errors: Record<string, string[]>) => json({ message: Object.values(errors)[0][0], errors }, 422)
  const publico = ({ id, nome, identificador_publico, email }: Usuario) => ({ id, nome, identificador_publico, email })
  const resumo = (id: number) => { const u = usuarios.find((item) => item.id === id)!; return { id: u.id, name: u.nome, identificador_publico: u.identificador_publico } }
  const emitirToken = (usuario: Usuario) => { const token = `${proximoToken++}|token${usuario.id}`; tokens.set(token, usuario.id); return token }

  function responder(metodo: string, caminho: string, corpo: Record<string, unknown>, token: string | null): Response {
    if (metodo === 'POST' && caminho === '/login') {
      const errors: Record<string, string[]> = {}
      if (!corpo.login) errors.login = ['Informe seu e-mail ou identificador público.']
      if (!corpo.senha) errors.senha = ['O campo senha é obrigatório.']
      if (Object.keys(errors).length) return validacao(errors)
      const usuario = usuarios.find((u) => u.email === corpo.login || u.identificador_publico === corpo.login)
      if (!usuario || usuario.senha !== corpo.senha) return json({ mensagem: 'E-mail, identificador ou senha inválidos.' }, 401)
      return json({ mensagem: 'Login realizado com sucesso.', usuario: publico(usuario), token: emitirToken(usuario) })
    }
    if (metodo === 'POST' && caminho === '/register') {
      const errors: Record<string, string[]> = {}
      if (usuarios.some((u) => u.identificador_publico === corpo.identificador_publico)) errors.identificador_publico = ['Este identificador público já está em uso.']
      if (usuarios.some((u) => u.email === corpo.email)) errors.email = ['Este e-mail já está cadastrado.']
      if (corpo.senha !== corpo.confirmacao_senha) errors.senha = ['A confirmação da senha não corresponde.']
      if (Object.keys(errors).length) return validacao(errors)
      const novo: Usuario = { id: usuarios.length + 1, nome: String(corpo.nome), identificador_publico: String(corpo.identificador_publico), email: String(corpo.email), senha: String(corpo.senha) }
      usuarios.push(novo)
      return json({ mensagem: 'Usuário cadastrado com sucesso.', usuario: publico(novo), token: emitirToken(novo) }, 201)
    }

    // Daqui para baixo: rotas com auth:sanctum.
    const usuarioId = token ? tokens.get(token) : undefined
    if (!usuarioId) return json({ message: 'Unauthenticated.' }, 401)
    const eu = usuarios.find((u) => u.id === usuarioId)!

    if (metodo === 'POST' && caminho === '/logout') { tokens.delete(token!); return json({ mensagem: 'Logout realizado com sucesso.' }) }
    if (metodo === 'GET' && caminho === '/perfil') return json({ usuario: publico(eu) })
    if (metodo === 'PUT' && caminho === '/perfil') {
      if (usuarios.some((u) => u.identificador_publico === corpo.identificador_publico && u.id !== eu.id)) return validacao({ identificador_publico: ['Este identificador público já está em uso.'] })
      if (typeof corpo.nome === 'string') eu.nome = corpo.nome
      if (typeof corpo.identificador_publico === 'string') eu.identificador_publico = corpo.identificador_publico
      return json({ mensagem: 'Perfil atualizado com sucesso.', usuario: publico(eu) })
    }
    if (metodo === 'GET' && caminho === '/amizades') {
      const lista = amizades.filter((a) => a.status === 'aceita' && (a.solicitante_id === eu.id || a.destinatario_id === eu.id))
      return json({ amizades: lista.map((a) => ({ ...a, solicitante: resumo(a.solicitante_id), destinatario: resumo(a.destinatario_id) })) })
    }
    if (metodo === 'GET' && caminho === '/amizades/solicitacoes') {
      const lista = amizades.filter((a) => a.status === 'pendente' && a.destinatario_id === eu.id)
      return json({ solicitacoes: lista.map((a) => ({ ...a, solicitante: resumo(a.solicitante_id) })) })
    }
    if (metodo === 'POST' && caminho === '/amizades') {
      const destinatario = Number(corpo.destinatario_id)
      if (!usuarios.some((u) => u.id === destinatario)) return validacao({ destinatario_id: ['The selected destinatario id is invalid.'] })
      if (destinatario === eu.id) return json({ mensagem: 'Você não pode enviar uma solicitação para si mesmo.' }, 422)
      if (amizades.some((a) => (a.solicitante_id === eu.id && a.destinatario_id === destinatario) || (a.solicitante_id === destinatario && a.destinatario_id === eu.id))) {
        return json({ mensagem: 'Já existe uma solicitação ou amizade entre esses usuários.' }, 409)
      }
      const nova: Amizade = { id: amizades.length + 1, solicitante_id: eu.id, destinatario_id: destinatario, status: 'pendente', created_at: agora, updated_at: agora }
      amizades.push(nova)
      return json({ mensagem: 'Solicitação de amizade enviada.', amizade: nova }, 201)
    }
    const aceitar = caminho.match(/^\/amizades\/(\d+)\/aceitar$/)
    if (metodo === 'POST' && aceitar) {
      const amizade = amizades.find((a) => a.id === Number(aceitar[1]) && a.destinatario_id === eu.id && a.status === 'pendente')
      if (!amizade) return json({ mensagem: 'Solicitação não encontrada ou não pode ser aceita.' }, 404)
      amizade.status = 'aceita'
      return json({ mensagem: 'Solicitação de amizade aceita.', amizade })
    }
    return json({ message: 'Not Found' }, 404)
  }

  const fetchFalso = vi.fn(async (entrada: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(entrada)
    if (!url.startsWith(BASE)) throw new TypeError(`URL fora da API: ${url}`)
    const caminho = url.slice(BASE.length)
    const headers = new Headers(init.headers)
    const token = headers.get('Authorization')?.replace(/^Bearer /, '') ?? null
    const corpo = init.body ? JSON.parse(String(init.body)) : {}
    const metodo = init.method ?? 'GET'
    chamadas.push({ metodo, caminho, corpo, token })
    return responder(metodo, caminho, corpo, token)
  })

  vi.stubGlobal('fetch', fetchFalso)
  return { usuarios, amizades, tokens, chamadas, fetchFalso, emitirToken: (id: number) => emitirToken(usuarios.find((u) => u.id === id)!) }
}
