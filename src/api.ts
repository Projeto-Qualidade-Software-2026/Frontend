// Cliente do back (Laravel, routes/api.php). Único lugar que conhece o formato cru das
// respostas: as funções abaixo já devolvem os tipos da tela (data.ts).
// Sem VITE_API_URL, as mesmas chamadas vão para o servidor de demonstração (demoServer.ts),
// que responde no mesmo formato do back.

import { createDemoServer, type DemoServer } from './demoServer'
import type { AppNotification, Comment, Conversation, FriendRelation, Media, Message, News, Person, PersonResult, Post, Profile } from './data'

const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '')
const tokenKey = 'tpost-token'

// Sem VITE_API_URL o app roda em modo demonstração, sem servidor.
export const hasApi = Boolean(apiUrl)

let demo: DemoServer | null = null
const demoServer = () => (demo ??= createDemoServer())

// ---------- Formato cru do back ----------

export type User = {
  id: number
  nome: string
  identificador_publico: string
  email: string
  // Vêm do GET/PUT /perfil; o login e o cadastro não enviam.
  curso?: string | null
  ano?: string | null
  bio?: string | null
  avatar_url?: string | null
}

// Usuário como vem nas relações (usuario, autor, solicitante...): "name", sem e-mail.
export type FriendshipUser = {
  id: number
  name: string
  identificador_publico: string | null
  curso?: string | null
  avatar_url?: string | null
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
  curso?: string | null
  ano?: string | null
  bio?: string | null
}

// Paginação do Laravel (paginate): a tela só precisa dos itens e se há próxima página.
type LaravelPage<T> = { data: T[]; current_page: number; last_page: number }
export type Page<T> = { items: T[]; page: number; hasMore: boolean }

type RawPost = { id: number; conteudo: string; created_at: string; imagem_url: string | null; video_url: string | null; curtidas_count: number; comentarios_count: number; curtido_por_mim: boolean; usuario: FriendshipUser }
type RawComment = { id: number; conteudo: string; created_at: string; usuario: FriendshipUser }
type RawNotification = { id: number; tipo: string; texto: string; publicacao_id: number | null; lida_em: string | null; created_at: string; autor: FriendshipUser }
type RawMessage = { id: number; remetente_id: number; destinatario_id: number; conteudo: string | null; imagem_url: string | null; created_at: string }
type RawNews = { id: number; titulo: string; resumo: string; imagem_url: string | null; categoria: string; publicado_em: string }
type RawResult = FriendshipUser & { amizade: FriendRelation; amizade_id: number | null }
type RawProfile = { id: number; nome: string; identificador_publico: string; curso: string | null; ano: string | null; bio: string | null; avatar_url: string | null; total_publicacoes: number; total_amigos: number; amizade: FriendRelation; amizade_id: number | null }

// ---------- Conversão para os tipos da tela ----------

export const toPerson = (u: FriendshipUser): Person => ({ id: u.id, nome: u.name, usuario: u.identificador_publico ?? '', avatar: u.avatar_url ?? null, curso: u.curso ?? null })
const toPost = (p: RawPost): Post => ({
  id: p.id, autor: toPerson(p.usuario), conteudo: p.conteudo, criado_em: p.created_at,
  midia: p.video_url ? { tipo: 'video', url: p.video_url } : p.imagem_url ? { tipo: 'imagem', url: p.imagem_url } : undefined,
  curtidas: p.curtidas_count, curtido_por_mim: Boolean(p.curtido_por_mim), comentarios: p.comentarios_count,
})
const toComment = (c: RawComment): Comment => ({ id: c.id, autor: toPerson(c.usuario), conteudo: c.conteudo, criado_em: c.created_at })
const toResult = (u: RawResult): PersonResult => ({ ...toPerson(u), amizade: u.amizade, amizade_id: u.amizade_id })
const toPage = <R, T>(page: LaravelPage<R>, convert: (item: R) => T): Page<T> => ({ items: page.data.map(convert), page: page.current_page, hasMore: page.current_page < page.last_page })

// ---------- Token e requisição ----------

export class ApiError extends Error {
  readonly status: number
  // true quando a moderação do back recusou o texto (403 com "bloqueado": true).
  readonly blocked: boolean

  constructor(message: string, status: number, blocked = false) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.blocked = blocked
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
    if (status === 404 && !mensagem && !firstError) return 'Não encontrado. Pode ter sido removido.'
    if (firstError ?? mensagem ?? message) return (firstError ?? mensagem ?? message)!
  }
  return `Erro inesperado do servidor (${status}).`
}

// Moderação: { mensagem, bloqueado: true, origem } com status 403.
const isBlockedBody = (body: unknown) => typeof body === 'object' && body !== null && (body as { bloqueado?: unknown }).bloqueado === true

export const isBlocked = (error: unknown): error is ApiError => error instanceof ApiError && error.blocked

let onUnauthorized: () => void = () => {}

// Chamado quando uma rota protegida responde 401 (o token já foi apagado).
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

async function send(method: string, path: string, body: unknown, token: string | null) {
  if (!apiUrl) return demoServer().handle(method, path, body as Record<string, unknown> | FormData | undefined, token)

  const headers: Record<string, string> = { Accept: 'application/json' }
  // Arquivos vão como multipart (o navegador monta o Content-Type com o boundary).
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let response: Response
  try {
    response = await fetch(`${apiUrl}/api${path}`, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) })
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
  return { status: response.status, body: payload }
}

async function request<T>(method: string, path: string, body?: unknown, isPublic = false): Promise<T> {
  const { status, body: payload } = await send(method, path, body, isPublic ? null : getToken())
  if (status === 401 && !isPublic) {
    setToken(null)
    onUnauthorized()
  }
  if (status < 200 || status >= 300) throw new ApiError(errorMessage(status, payload), status, status === 403 && isBlockedBody(payload))
  return payload as T
}

const withMedia = (fields: Record<string, string>, files: Record<string, File | undefined>) => {
  if (!Object.values(files).some(Boolean)) return fields
  const form = new FormData()
  Object.entries(fields).forEach(([key, value]) => form.append(key, value))
  Object.entries(files).forEach(([key, file]) => { if (file) form.append(key, file) })
  return form
}

// ---------- Autenticação e perfil ----------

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

// Troca a foto de perfil (JPG, PNG ou WEBP de até 2 MB); o back apaga a anterior.
export async function uploadProfilePhoto(photo: File) {
  const form = new FormData()
  form.append('foto', photo)
  return (await request<{ usuario: User }>('POST', '/perfil/foto', form)).usuario
}

// ---------- Usuários ----------

// Busca pelo @ (com ou sem o símbolo) ou pelo nome, já com a relação de amizade.
export async function searchUsers(term: string) {
  return (await request<LaravelPage<RawResult>>('GET', `/usuarios?busca=${encodeURIComponent(term.trim())}`)).data.map(toResult)
}

// Até 3 pessoas sem nenhuma relação com quem está logado.
export async function getSuggestions() {
  return (await request<{ usuarios: RawResult[] }>('GET', '/usuarios/sugestoes')).usuarios.map(toResult)
}

export async function getUser(handle: string): Promise<Profile> {
  const u = (await request<{ usuario: RawProfile }>('GET', `/usuarios/${encodeURIComponent(handle)}`)).usuario
  return { id: u.id, nome: u.nome, usuario: u.identificador_publico, avatar: u.avatar_url, curso: u.curso, ano: u.ano, bio: u.bio ?? '', total_publicacoes: u.total_publicacoes, total_amigos: u.total_amigos, amizade: u.amizade, amizade_id: u.amizade_id }
}

// 403 quando não são amigos (mesma regra do feed).
export async function getUserPosts(handle: string, page = 1) {
  return toPage(await request<LaravelPage<RawPost>>('GET', `/usuarios/${encodeURIComponent(handle)}/publicacoes?page=${page}`), toPost)
}

// ---------- Amizades ----------

export async function listFriends() {
  return (await request<{ amizades: Friendship[] }>('GET', '/amizades')).amizades
}

export async function listFriendRequests() {
  return (await request<{ solicitacoes: Friendship[] }>('GET', '/amizades/solicitacoes')).solicitacoes
}

// Solicitações pendentes que eu enviei (para poder cancelar).
export async function listSentRequests() {
  return (await request<{ solicitacoes: Friendship[] }>('GET', '/amizades/enviadas')).solicitacoes
}

export async function sendFriendRequest(destinatarioId: number) {
  return (await request<{ amizade: Friendship }>('POST', '/amizades', { destinatario_id: destinatarioId })).amizade
}

export async function acceptFriendRequest(id: number) {
  return (await request<{ amizade: Friendship }>('POST', `/amizades/${id}/aceitar`)).amizade
}

export async function rejectFriendRequest(id: number) {
  await request('POST', `/amizades/${id}/recusar`)
}

// Cancela a solicitação que enviei ou desfaz uma amizade aceita.
export async function removeFriendship(id: number) {
  await request('DELETE', `/amizades/${id}`)
}

// Numa amizade aceita, o amigo é o lado que não é o usuário logado.
export function friendOf(friendship: Friendship, me: Pick<User, 'id'>) {
  return friendship.solicitante_id === me.id ? friendship.destinatario : friendship.solicitante
}

// ---------- Publicações ----------

// Só do próprio usuário e dos amigos aceitos, mais recentes primeiro; 20 por página.
export async function getFeed(page = 1) {
  return toPage(await request<LaravelPage<RawPost>>('GET', `/feed?page=${page}`), toPost)
}

// Texto obrigatório; foto ou vídeo opcional (nunca os dois), enviado em multipart.
export async function createPost(text: string, media?: { tipo: Media['tipo']; file: File }) {
  const body = withMedia({ conteudo: text }, { imagem: media?.tipo === 'imagem' ? media.file : undefined, video: media?.tipo === 'video' ? media.file : undefined })
  return toPost((await request<{ publicacao: RawPost }>('POST', '/publicacoes', body)).publicacao)
}

export async function getPost(id: number) {
  return toPost((await request<{ publicacao: RawPost }>('GET', `/publicacoes/${id}`)).publicacao)
}

export async function deletePost(id: number) {
  await request('DELETE', `/publicacoes/${id}`)
}

// Idempotentes: clique duplo não inverte a curtida duas vezes.
export async function like(id: number) {
  return request<{ curtidas: number; curtido_por_mim: boolean }>('PUT', `/publicacoes/${id}/curtida`)
}

export async function unlike(id: number) {
  return request<{ curtidas: number; curtido_por_mim: boolean }>('DELETE', `/publicacoes/${id}/curtida`)
}

export async function getComments(postId: number) {
  return (await request<{ comentarios: RawComment[] }>('GET', `/publicacoes/${postId}/comentarios`)).comentarios.map(toComment)
}

export async function addComment(postId: number, text: string) {
  return toComment((await request<{ comentario: RawComment }>('POST', `/publicacoes/${postId}/comentarios`, { conteudo: text })).comentario)
}

// ---------- Notificações ----------

export async function getNotifications(): Promise<{ items: AppNotification[]; unread: number }> {
  const data = await request<{ notificacoes: RawNotification[]; nao_lidas: number }>('GET', '/notificacoes')
  return {
    items: data.notificacoes.map((n) => ({ id: n.id, tipo: n.tipo, usuario: toPerson(n.autor), texto: n.texto, criado_em: n.created_at, lida: Boolean(n.lida_em), post_id: n.publicacao_id })),
    unread: data.nao_lidas,
  }
}

export async function markNotificationRead(id: number) {
  await request('POST', `/notificacoes/${id}/lida`)
}

export async function markAllNotificationsRead() {
  await request('POST', '/notificacoes/lidas')
}

// ---------- Mensagens (a conversa é identificada pelo id do outro usuário) ----------

const toMessage = (m: RawMessage, otherId: number): Message => ({ id: m.id, conteudo: m.conteudo ?? '', midia: m.imagem_url ? { tipo: 'imagem', url: m.imagem_url } : undefined, criado_em: m.created_at, de_mim: m.remetente_id !== otherId })

export async function getConversations(): Promise<Conversation[]> {
  const { conversas } = await request<{ conversas: { participante: FriendshipUser; ultima_mensagem: RawMessage | null; nao_lidas: number }[] }>('GET', '/conversas')
  return conversas.map((c) => ({ participante: toPerson(c.participante), ultima: c.ultima_mensagem ? toMessage(c.ultima_mensagem, c.participante.id) : null, nao_lidas: c.nao_lidas }))
}

// 30 por página, das mais recentes para as mais antigas. Abrir marca as recebidas como lidas.
export async function getConversation(userId: number, page = 1) {
  const data = await request<{ participante: FriendshipUser; mensagens: LaravelPage<RawMessage> }>('GET', `/conversas/${userId}?page=${page}`)
  return { participante: toPerson(data.participante), messages: toPage(data.mensagens, (m) => toMessage(m, userId)) }
}

// Só entre amigos; texto, foto ou os dois.
export async function sendMessage(userId: number, text: string, photo?: File) {
  const body = withMedia(text ? { conteudo: text } : {}, { imagem: photo })
  return toMessage((await request<{ enviada: RawMessage }>('POST', `/conversas/${userId}/mensagens`, body)).enviada, userId)
}

// ---------- Notícias ----------

export async function getNews(page = 1) {
  return toPage(await request<LaravelPage<RawNews>>('GET', `/noticias?page=${page}`), (n): News => ({ id: n.id, titulo: n.titulo, resumo: n.resumo, imagem: n.imagem_url, categoria: n.categoria, publicado_em: n.publicado_em }))
}
