// Cliente das rotas que o back (Laravel, routes/api.php) já oferece:
// autenticação, perfil e amizades. Publicações ainda não existem no back.

const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '')
const tokenKey = 'tpost-token'

// Sem VITE_API_URL o app roda em modo demonstração, sem servidor.
export const hasApi = Boolean(apiUrl)

export type User = {
  id: number
  nome: string
  identificador_publico: string
  email: string
}

export type FriendshipUser = {
  id: number
  name: string
  identificador_publico: string | null
}

export type Friendship = {
  id: number
  solicitante_id: number
  destinatario_id: number
  status: 'pendente' | 'aceita'
  created_at: string
  updated_at: string
  solicitante?: FriendshipUser
  destinatario?: FriendshipUser
}

export type SignupData = {
  nome: string
  identificador_publico: string
  email: string
  senha: string
  confirmacao_senha: string
}

export type ProfileData = {
  nome?: string
  identificador_publico?: string
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getToken() {
  try {
    return localStorage.getItem(tokenKey)
  } catch {
    return null
  }
}

function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(tokenKey, token)
    else localStorage.removeItem(tokenKey)
  } catch {
    // Sem localStorage a sessão dura só até recarregar a página.
  }
}

// Laravel: { mensagem } nos controllers, { message, errors } na validação (422)
// e { message: 'Unauthenticated.' } quando o token do Sanctum não vale.
function errorMessage(status: number, body: unknown) {
  if (typeof body === 'object' && body !== null) {
    const { mensagem, message, errors } = body as { mensagem?: string; message?: string; errors?: Record<string, string[]> }
    const firstError = errors ? Object.values(errors)[0]?.[0] : undefined
    if (status === 401 && (!mensagem || message === 'Unauthenticated.')) return 'Sua sessão expirou. Entre novamente.'
    if (firstError ?? mensagem ?? message) return (firstError ?? mensagem ?? message)!
  }
  return `Erro inesperado do servidor (${status}).`
}

let onUnauthorized: () => void = () => {}

// Chamado quando uma rota protegida responde 401 (o token já foi apagado).
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

async function request<T>(method: string, path: string, body?: unknown, isPublic = false): Promise<T> {
  if (!apiUrl) throw new ApiError('API não configurada (VITE_API_URL).', 0)
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = isPublic ? null : getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${apiUrl}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError('Não foi possível conectar à API. Verifique sua conexão.', 0)
  }

  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (response.status === 401 && !isPublic) {
    setToken(null)
    onUnauthorized()
  }
  if (!response.ok) throw new ApiError(errorMessage(response.status, payload), response.status)
  return payload as T
}

type AuthResponse = { mensagem: string; usuario: User; token: string }

// "login" aceita o e-mail ou o identificador público.
export async function login(loginValue: string, senha: string) {
  const data = await request<AuthResponse>('POST', '/login', { login: loginValue, senha }, true)
  setToken(data.token)
  return data.usuario
}

export async function register(signup: SignupData) {
  const data = await request<AuthResponse>('POST', '/register', signup, true)
  setToken(data.token)
  return data.usuario
}

// Revoga o token no servidor; o token local é apagado mesmo se a chamada falhar.
export async function logout() {
  try {
    if (getToken()) await request('POST', '/logout')
  } catch {
    // Segue para limpar a sessão local.
  } finally {
    setToken(null)
  }
}

export async function getProfile() {
  return (await request<{ usuario: User }>('GET', '/perfil')).usuario
}

export async function updateProfile(profile: ProfileData) {
  return (await request<{ usuario: User }>('PUT', '/perfil', profile)).usuario
}

export async function listFriends() {
  return (await request<{ amizades: Friendship[] }>('GET', '/amizades')).amizades
}

export async function listFriendRequests() {
  return (await request<{ solicitacoes: Friendship[] }>('GET', '/amizades/solicitacoes')).solicitacoes
}

// O back ainda não tem busca de usuários: a solicitação vai pelo id numérico.
export async function sendFriendRequest(destinatarioId: number) {
  return (await request<{ amizade: Friendship }>('POST', '/amizades', { destinatario_id: destinatarioId })).amizade
}

export async function acceptFriendRequest(id: number) {
  return (await request<{ amizade: Friendship }>('POST', `/amizades/${id}/aceitar`)).amizade
}

// Numa amizade aceita, o amigo é o lado que não é o usuário logado.
export function friendOf(friendship: Friendship, me: User) {
  return friendship.solicitante_id === me.id ? friendship.destinatario : friendship.solicitante
}
