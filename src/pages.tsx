import { IoArrowForward, IoChatbubble, IoChatbubbleOutline, IoChatbubblesOutline, IoClose, IoCreateOutline, IoHeart, IoImageOutline, IoLockClosedOutline, IoNotificationsOutline, IoPersonAdd, IoSearch, IoSend, IoSparklesOutline } from 'react-icons/io5'
import { useCallback, useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Avatar, Composer, ConfirmDialog, CourseBadge, EditProfileButton, FriendActions, LoadError, LoadMore, Loading, MediaViewer, NewsTag, PageHeader, PostCard, ThemeButton } from './components'
import { readMedia, readProfilePhoto } from './mediaFile'
import { categories, DEMO_PASSWORD, topics, type AppNotification, type Conversation, type Media, type Message, type Person, type PersonResult, type Post, type Profile } from './data'
import { clockTime, relativeTime, shortDate } from './format'
import * as api from './api'
import { ApiError } from './api'
import { usePaged } from './usePaged'
import { useApp } from './useApp'

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Algo deu errado. Tente novamente.'
}

// Guarda os posts de uma lista no cache do app, para curtidas e comentários valerem em todas as telas.
function useRemembered(items: Post[]) {
  const { remember } = useApp()
  useEffect(() => { remember(items) }, [items, remember])
}

// GET /feed: só posts próprios e de amigos, do mais recente para o mais antigo (não existe
// "Para você"). O que for publicado nesta sessão entra no topo sem recarregar.
export function FeedPage() {
  const { posts, created } = useApp()
  const feed = usePaged(api.getFeed)
  useRemembered(feed.items)
  const listed = new Set(feed.items.map((post) => post.id))
  const fresh = created.filter((id) => !listed.has(id) && posts[id]).map((id) => posts[id])
  const all = [...fresh, ...feed.items]

  return <>
    <PageHeader title="Início" />
    <div className="feed-composer"><Composer /></div>
    {!api.hasApi && <p className="data-mode-note">Modo demonstração · dados de exemplo, sem servidor</p>}
    {feed.loading ? <Loading label="Carregando o feed…" />
      : feed.error && !all.length ? <LoadError error={feed.error} what="o feed" onRetry={feed.reload} />
        : all.length ? <>{all.map((post) => <PostCard key={post.id} post={post} />)}<LoadMore hasMore={feed.hasMore} loading={feed.loadingMore} error={feed.moreError} onMore={feed.loadMore} /></>
          : <div className="empty-state"><strong>Seu feed está vazio</strong><span>Adicione amigos ou publique algo para ver postagens aqui.</span></div>}
  </>
}

// GET /publicacoes/{id}: o post aberto, com os comentários. 403 quando não são amigos.
export function PostPage() {
  const { id } = useParams()
  const { remember } = useApp()
  const navigate = useNavigate()
  const [post, setPost] = useState<Post | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.getPost(Number(id)).then((found) => { if (active) { setPost(found); setError(null); remember([found]) } }, (reason) => { if (active) setError(reason) })
    return () => { active = false }
  }, [id, attempt, remember])

  const status = error instanceof ApiError ? error.status : null
  return <>
    <PageHeader title="Publicação" back />
    {post ? <PostCard post={post} commentsOpen openOnClick={false} onDeleted={() => navigate('/', { replace: true })} />
      : status === 403 ? <div className="empty-state"><IoLockClosedOutline size={32} /><strong>Publicação só para amigos</strong><span>Apenas o autor e os amigos dele podem ver esta publicação.</span></div>
        : status === 404 ? <div className="empty-state"><strong>Publicação não encontrada</strong><span>Ela pode ter sido removida.</span></div>
          : error ? <LoadError error={error} what="a publicação" onRetry={() => setAttempt((value) => value + 1)} />
            : <Loading label="Carregando a publicação…" />}
  </>
}

// Foto que não carrega some, em vez de mostrar o ícone de imagem quebrada.
const hideBroken = (event: SyntheticEvent<HTMLImageElement>) => { event.currentTarget.hidden = true }

// "Notícias da Toledo" (GET /noticias), como no protótipo: a mais recente em destaque e as demais em lista.
export function NewsPage() {
  const news = usePaged(api.getNews)
  const [featured, ...rest] = news.items
  return <>
    <PageHeader title="Notícias da Toledo" subtitle="Fique por dentro de tudo que acontece na universidade" />
    {news.loading ? <Loading label="Carregando notícias…" />
      : news.error && !featured ? <LoadError error={news.error} what="as notícias" onRetry={news.reload} />
        : !featured ? <div className="empty-state"><span>Nenhuma notícia por enquanto.</span></div>
          : <>
            <article className="news-featured" aria-label={`Destaque: ${featured.titulo}`}>
              {featured.imagem && <img src={featured.imagem} alt="" onError={hideBroken} />}
              <div><NewsTag category={featured.categoria} /><h2>{featured.titulo}</h2><p>{featured.resumo}</p><small>{shortDate(featured.publicado_em)}</small></div>
            </article>
            <div className="news-list">{rest.map((item) => <article key={item.id} className="news-item">
              {item.imagem && <img src={item.imagem} alt="" onError={hideBroken} />}
              <div><NewsTag category={item.categoria} small /><h3>{item.titulo}</h3><p>{item.resumo}</p><small>{shortDate(item.publicado_em)}</small></div>
            </article>)}</div>
            <LoadMore hasMore={news.hasMore} loading={news.loadingMore} error={news.moreError} onMore={news.loadMore} />
          </>}
  </>
}

const notificationIcon: Record<string, typeof IoHeart> = { curtida: IoHeart, comentario: IoChatbubble, amizade_solicitada: IoPersonAdd, amizade_aceita: IoPersonAdd }

// GET /notificacoes: não lidas em destaque e "Marcar todas como lidas". Clicar leva ao post ou ao perfil.
export function NotificationsPage() {
  const { refreshCounts } = useApp()
  const navigate = useNavigate()
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.getNotifications().then((result) => { if (active) { setItems(result.items); setError(null) } }, (reason) => { if (active) setError(reason) })
    return () => { active = false }
  }, [attempt])

  const hasUnread = items?.some((item) => !item.lida)
  const open = (item: AppNotification) => {
    if (!item.lida) api.markNotificationRead(item.id).then(refreshCounts, () => {})
    navigate(item.post_id ? `/post/${item.post_id}` : `/u/${item.usuario.usuario}`)
  }
  const markAll = async () => {
    try {
      await api.markAllNotificationsRead()
      setItems((current) => current?.map((item) => ({ ...item, lida: true })) ?? null)
      refreshCounts()
    } catch (reason) {
      setError(reason)
    }
  }

  return <>
    <PageHeader title="Notificações" action={hasUnread && <button type="button" className="text-action" onClick={markAll}>Marcar todas como lidas</button>} />
    {error && !items ? <LoadError error={error} what="suas notificações" onRetry={() => setAttempt((value) => value + 1)} />
      : !items ? <Loading label="Carregando notificações…" />
        : items.length ? items.map((item) => {
          const Icon = notificationIcon[item.tipo] ?? IoNotificationsOutline
          return <button key={item.id} type="button" className={`notification${item.lida ? '' : ' is-unread'}`} onClick={() => open(item)} aria-label={`${item.usuario.nome} ${item.texto}${item.lida ? '' : ', não lida'}`}>
            <span className="notification-avatar"><Avatar src={item.usuario.avatar} name={item.usuario.nome} /><span className={`notification-type type-${item.tipo.startsWith('amizade') ? 'seguir' : item.tipo}`}><Icon size={10} /></span></span>
            <span className="notification-copy"><span><strong>{item.usuario.nome}</strong> {item.texto}</span><small>{relativeTime(item.criado_em)}</small></span>
            {!item.lida && <span className="unread-dot" />}
          </button>
        }) : <div className="empty-state"><IoNotificationsOutline size={44} /><span>Nenhuma notificação</span></div>}
  </>
}

// GET /conversas: uma conversa por pessoa, a com mensagem mais recente primeiro. Abaixo, os
// amigos (GET /amizades) com quem ainda não há conversa: tocar num deles abre a conversa vazia.
export function MessagesPage() {
  const { user } = useApp()
  const [items, setItems] = useState<Conversation[] | null>(null)
  const [friends, setFriends] = useState<Person[]>([])
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    // Falhar ao listar os amigos não esconde as conversas: a lista de amigos só fica vazia.
    const loadFriends = api.listFriends()
      .then((list) => list.flatMap((friendship) => { const friend = user && api.friendOf(friendship, user); return friend ? [api.toPerson(friend)] : [] }))
      .catch((): Person[] => [])
    Promise.all([api.getConversations(), loadFriends]).then(([list, people]) => { if (active) { setItems(list); setFriends(people); setError(null) } }, (reason) => { if (active) setError(reason) })
    return () => { active = false }
  }, [attempt, user])

  const startable = items ? friends.filter((friend) => !items.some((item) => item.participante.id === friend.id)).sort((a, b) => a.nome.localeCompare(b.nome)) : []

  return <>
    <PageHeader title="Mensagens" />
    {error && !items ? <LoadError error={error} what="suas mensagens" onRetry={() => setAttempt((value) => value + 1)} />
      : !items ? <Loading label="Carregando conversas…" />
        : <>
          {items.map((item) => {
            const last = item.ultima
            return <Link key={item.participante.id} to={`/messages/${item.participante.id}`} className="conversation" aria-label={`Conversa com ${item.participante.nome}${item.nao_lidas ? `, ${item.nao_lidas} não lidas` : ''}`}>
              <span className="conversation-avatar"><Avatar src={item.participante.avatar} name={item.participante.nome} size={44} />{item.nao_lidas > 0 && <span className="conversation-count">{item.nao_lidas}</span>}</span>
              <span className="conversation-copy"><span><strong>{item.participante.nome}</strong>{last && <small>{relativeTime(last.criado_em)}</small>}</span><span className={item.nao_lidas ? 'is-unread' : ''}>{last ? (last.de_mim ? 'Você: ' : '') + (last.conteudo || 'Foto') : 'Nenhuma mensagem ainda'}</span></span>
            </Link>
          })}
          {startable.length > 0 && <>
            <div className="section-title">{items.length ? 'Iniciar uma conversa' : 'Converse com seus amigos'}</div>
            {startable.map((friend) => <Link key={friend.id} to={`/messages/${friend.id}`} className="conversation" aria-label={`Enviar mensagem para ${friend.nome}`}>
              <span className="conversation-avatar"><Avatar src={friend.avatar} name={friend.nome} size={44} /></span>
              <span className="conversation-copy"><span><strong>{friend.nome}</strong></span><span>@{friend.usuario}{friend.curso ? ` · ${friend.curso}` : ''}</span></span>
            </Link>)}
          </>}
          {!items.length && !startable.length && <div className="empty-state"><span className="empty-icon"><IoChatbubbleOutline size={28} /></span><strong>Suas mensagens</strong><span>Você ainda não tem amigos para conversar. Busque pessoas pelo @ e envie uma solicitação de amizade.</span></div>}
        </>}
  </>
}

// GET /conversas/{id} (id do outro usuário): 30 por página, das mais recentes para as mais
// antigas; a tela mostra em ordem de leitura e "Carregar anteriores" busca as mais antigas.
export function ConversationPage() {
  const { id } = useParams()
  const userId = Number(id)
  const { refreshCounts } = useApp()
  const [participant, setParticipant] = useState<Person | null>(null)
  const load = useCallback(async (page: number) => {
    const result = await api.getConversation(userId, page)
    setParticipant(result.participante)
    return result.messages
  }, [userId])
  const chat = usePaged(load)
  const [text, setText] = useState('')
  const [image, setImage] = useState<{ preview: Media; file: File }>()
  const [sendError, setSendError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<Media>()
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const newest = chat.items[0]?.id

  // Abrir a conversa marca as recebidas como lidas no back: o contador acompanha.
  useEffect(() => { if (!chat.loading) refreshCounts() }, [chat.loading, refreshCounts])
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }) }, [newest])

  if (chat.loading && !participant) return <><PageHeader back title="Mensagens" /><Loading label="Carregando a conversa…" /></>
  if (chat.error && !participant) return <><PageHeader back title="Mensagens" /><LoadError error={chat.error} what="a conversa" onRetry={chat.reload} /></>
  if (!participant) return null

  // Mensagens aceitam só foto (POST /conversas/{id}/mensagens).
  const pickImage = (media: Media, file: File) => { if (media.tipo === 'imagem') setImage({ preview: media, file }); else setSendError('Nas mensagens dá para enviar só fotos.') }
  const send = async () => {
    if (!text.trim() && !image) return
    setSendError(null)
    try {
      const message = await api.sendMessage(userId, text.trim(), image?.file)
      chat.setItems((current) => [message, ...current])
      setText('')
      setImage(undefined)
    } catch (reason) {
      setSendError(errorText(reason))
    }
  }
  const inOrder: Message[] = [...chat.items].reverse()

  return <div className="chat">
    <PageHeader back title={<Link to={`/u/${participant.usuario}`} className="chat-title"><Avatar src={participant.avatar} name={participant.nome} size={36} /><span><strong>{participant.nome}</strong><small>@{participant.usuario}</small></span></Link>} />
    <div className="chat-messages">
      {chat.hasMore && <div className="load-more">{chat.loadingMore ? <Loading label="Carregando anteriores…" compact /> : <button type="button" className="text-action" onClick={chat.loadMore}>{chat.moreError ? 'Tentar novamente' : 'Carregar anteriores'}</button>}</div>}
      {inOrder.length === 0 && <p className="muted chat-empty">Nenhuma mensagem ainda. Diga oi!</p>}
      {inOrder.map((message) => <div key={message.id} className={`bubble-row${message.de_mim ? ' is-mine' : ''}`}><div className="bubble">
        {message.midia && <button type="button" className="bubble-media" aria-label="Abrir foto em tela cheia" onClick={() => setViewing(message.midia)}><img src={message.midia.url} alt="Imagem enviada" /></button>}
        {message.conteudo && <p>{message.conteudo}</p>}<small>{clockTime(message.criado_em)}</small>
      </div></div>)}
      <div ref={endRef} />
    </div>
    <form className="chat-input" onSubmit={(event) => { event.preventDefault(); send() }}>
      {image && <span className="image-preview is-small"><img src={image.preview.url} alt="Imagem anexada" /><button type="button" aria-label="Remover imagem" onClick={() => setImage(undefined)}><IoClose size={12} /></button></span>}
      {sendError && <p className="form-error" role="alert">{sendError}</p>}
      <div>
        <button type="button" className="icon-button" aria-label="Anexar imagem" onClick={() => fileRef.current?.click()}><IoImageOutline size={21} /></button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => { setSendError(null); readMedia(event, pickImage, setSendError) }} />
        <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Escreva uma mensagem..." aria-label="Escreva uma mensagem" />
        <button type="submit" className="send-button" aria-label="Enviar mensagem" disabled={!text.trim() && !image}><IoSend size={16} /></button>
      </div>
    </form>
    {viewing && <MediaViewer media={viewing} onClose={() => setViewing(undefined)} />}
  </div>
}

// Amizades reais: GET /amizades, /amizades/solicitacoes e /amizades/enviadas.
function useFriendships() {
  const { user } = useApp()
  const [friends, setFriends] = useState<api.Friendship[]>([])
  const [requests, setRequests] = useState<api.Friendship[]>([])
  const [sent, setSent] = useState<api.Friendship[]>([])
  const [error, setError] = useState<string | null>(null)
  // Falha ao carregar as listas (tela de "Tentar novamente"), separada do erro de uma ação.
  const [loadError, setLoadError] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(() => {
    if (!user) return Promise.resolve()
    return Promise.all([api.listFriends(), api.listFriendRequests(), api.listSentRequests()]).then(([accepted, pending, mine]) => {
      setFriends(accepted)
      setRequests(pending)
      setSent(mine)
      setLoadError(null)
    }, (reason) => setLoadError(reason)).finally(() => setLoading(false))
  }, [user])

  const retry = () => { setLoading(true); setLoadError(null); reload() }

  useEffect(() => { reload() }, [reload])
  return { friends, requests, sent, error, setError, reload, loading, loadError, retry }
}

// Linha de uma pessoa nas listas de amizade, com as ações à direita.
function FriendRow({ person, children }: { person?: api.FriendshipUser; children?: ReactNode }) {
  return <div className="friend-row"><Link to={`/u/${person?.identificador_publico ?? ''}`} className="friend-row-link"><Avatar src={person?.avatar_url ?? null} name={person?.name ?? 'Usuário'} size={32} /><span><strong>{person?.name}</strong><small>@{person?.identificador_publico}</small></span></Link>{children}</div>
}

// No próprio perfil, abaixo dos números: solicitações recebidas (aceitar ou recusar),
// enviadas (cancelar) e amigos (desfazer). Novos amigos se acham pela busca, pelo @. E o "Sair".
function Friendships({ onChange }: { onChange: () => void }) {
  const { user, logout } = useApp()
  const navigate = useNavigate()
  const { friends, requests, sent, error, setError, reload, loading, loadError, retry } = useFriendships()
  const [notice, setNotice] = useState<string | null>(null)
  const [undoing, setUndoing] = useState<{ id: number; name: string } | null>(null)
  if (!user) return null

  const run = async (action: () => Promise<unknown>, success: string) => {
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice(success)
      await reload()
      onChange()
    } catch (reason) {
      setError(errorText(reason))
    }
  }
  // Carregando, erro e listas trocam só o conteúdo: o "Sair" continua o mesmo botão (um clique
  // durante o carregamento não se perde quando as listas chegam).
  const content = loading ? <Loading label="Carregando amizades…" compact />
    : loadError && !friends.length ? <LoadError error={loadError} what="suas amizades" onRetry={retry} compact />
      : null

  return <section className="friendships" aria-label="Amizades">
    {content ?? <div className="friendships-lists">
    <p className="friendships-summary"><strong>{friends.length}</strong> {friends.length === 1 ? 'amigo' : 'amigos'} · encontre pessoas pelo @ na <Link to="/explore" className="text-link">busca</Link></p>
    {notice && <p className="form-notice">{notice}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {requests.length > 0 && <div className="friend-group"><h3>Solicitações recebidas</h3>
      {requests.map((request) => <FriendRow key={request.id} person={request.solicitante}>
        <button type="button" className="primary-pill" onClick={() => run(() => api.acceptFriendRequest(request.id), 'Solicitação aceita.')}>Aceitar</button>
        <button type="button" className="pill-button" onClick={() => run(() => api.rejectFriendRequest(request.id), 'Solicitação recusada.')}>Recusar</button>
      </FriendRow>)}
    </div>}
    {sent.length > 0 && <div className="friend-group"><h3>Solicitações enviadas</h3>
      {sent.map((request) => <FriendRow key={request.id} person={request.destinatario}>
        <button type="button" className="pill-button is-outline" onClick={() => run(() => api.removeFriendship(request.id), 'Solicitação cancelada.')}>Cancelar</button>
      </FriendRow>)}
    </div>}
    <div className="friend-group"><h3>Amigos</h3>
      {friends.length === 0 && <p className="muted">Nenhum amigo ainda.</p>}
      {friends.map((friendship) => { const friend = api.friendOf(friendship, user); return <FriendRow key={friendship.id} person={friend}>
        <button type="button" className="pill-button is-danger" onClick={() => setUndoing({ id: friendship.id, name: friend?.name ?? 'este usuário' })}>Desfazer</button>
      </FriendRow> })}
    </div>
    </div>}
    <button type="button" className="logout-button" onClick={async () => { await logout(); navigate('/login') }}>Sair</button>
    {undoing && <ConfirmDialog title={`Desfazer amizade com ${undoing.name}?`} text="Vocês deixam de ver as publicações um do outro e não poderão trocar mensagens. Para voltar, será preciso enviar outra solicitação." confirmLabel="Desfazer" onCancel={() => setUndoing(null)} onConfirm={() => { const { id } = undoing; setUndoing(null); run(() => api.removeFriendship(id), 'Amizade desfeita.') }} />}
  </section>
}

function EditProfileDialog({ onClose }: { onClose: () => void }) {
  const { user, extras, updateProfile } = useApp()
  const [name, setName] = useState(user?.nome ?? '')
  const [handle, setHandle] = useState(user?.identificador_publico ?? '')
  const [course, setCourse] = useState(extras.curso)
  const [year, setYear] = useState(extras.ano)
  const [bio, setBio] = useState(extras.bio)
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const photoRef = useRef<HTMLInputElement>(null)
  const avatar = photo?.preview ?? extras.avatar

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await updateProfile({ nome: name.trim(), identificador_publico: handle.trim() }, { curso: course.trim(), ano: year.trim(), bio: bio.trim(), avatar }, photo?.file)
      onClose()
    } catch (reason) {
      setError(errorText(reason))
      setSaving(false)
    }
  }

  return <div className="modal" role="dialog" aria-modal="true" aria-label="Editar perfil">
    <div className="modal-backdrop" onClick={onClose} />
    <form className="modal-card" onSubmit={(event) => { event.preventDefault(); save() }}>
      <header className="modal-header"><button type="button" className="icon-button" aria-label="Cancelar" onClick={onClose}><IoClose size={21} /></button><strong>Editar perfil</strong><button type="submit" className="primary-pill" disabled={saving || !name.trim() || !handle.trim()}>{saving ? 'Salvando…' : 'Salvar'}</button></header>
      <div className="modal-body profile-form">
        {/* Foto redonda com o lápis, como no protótipo. */}
        <div className="photo-picker">
          <button type="button" className="photo-picker-button" aria-label="Trocar foto de perfil" onClick={() => photoRef.current?.click()}>
            <Avatar src={avatar} name={name || 'Você'} size={88} /><span className="photo-picker-edit" aria-hidden="true"><IoCreateOutline size={15} /></span>
          </button>
          <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Escolher foto de perfil" onChange={(event) => { setError(null); readProfilePhoto(event, (file, preview) => setPhoto({ file, preview }), setError) }} />
          <small>Clique na foto para trocar · JPG, PNG ou WEBP de até 2 MB</small>
        </div>
        <label>Nome<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Identificador público<input value={handle} onChange={(event) => setHandle(event.target.value)} /></label>
        <label>Curso<input value={course} onChange={(event) => setCourse(event.target.value)} placeholder="ex.: Direito" /></label>
        <label>Ano / Período<input value={year} onChange={(event) => setYear(event.target.value)} placeholder="ex.: 4º Ano" /></label>
        <label>Bio<textarea rows={3} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
        {!api.hasApi && <p className="form-notice">Modo demonstração: as mudanças valem só até recarregar a página.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </form>
  </div>
}

// Perfil pelo @ (GET /usuarios/{identificador}) e as publicações dele (GET .../publicacoes),
// que respondem 403 quando não são amigos. Usado pela aba Perfil e por /u/@.
function ProfileView({ handle, own }: { handle: string; own: boolean }) {
  const { user } = useApp()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(false)
  const reloadProfile = () => setAttempt((value) => value + 1)

  useEffect(() => {
    let active = true
    api.getUser(handle).then((found) => { if (active) { setProfile(found); setError(null) } }, (reason) => { if (active) setError(reason) })
    return () => { active = false }
    // Depois de editar o próprio perfil (user muda), os dados voltam do back.
  }, [handle, attempt, user])

  if (error && !profile) {
    if (error instanceof ApiError && error.status === 404) return <div className="empty-state"><strong>Usuário não encontrado</strong><span>Confira o @ e tente de novo.</span></div>
    return <LoadError error={error} what="o perfil" onRetry={reloadProfile} />
  }
  if (!profile) return <Loading label="Carregando perfil…" />

  return <>
    <div className="profile-cover" />
    <section className="profile-details">
      <div className="profile-top"><span className="profile-avatar"><Avatar src={profile.avatar} name={profile.nome} size={88} /></span>
        {own ? <EditProfileButton onClick={() => setEditing(true)} />
          : <div className="friend-actions">{profile.amizade === 'aceita' && <Link to={`/messages/${profile.id}`} className="pill-button is-outline"><IoChatbubblesOutline size={15} />Mensagem</Link>}<FriendActions person={profile} relation={profile.amizade} friendshipId={profile.amizade_id} onChange={reloadProfile} /></div>}
      </div>
      <h2>{profile.nome}</h2>
      <span className="profile-handle">@{profile.usuario}</span>
      {(profile.curso || profile.ano) && <div className="profile-course">{profile.curso && <CourseBadge course={profile.curso} />}{profile.ano && <small>{profile.ano}</small>}</div>}
      {profile.bio && <p className="profile-bio">{profile.bio}</p>}
      <div className="profile-stats"><span><strong>{profile.total_amigos}</strong> {profile.total_amigos === 1 ? 'amigo' : 'amigos'}</span><span><strong>{profile.total_publicacoes}</strong> {profile.total_publicacoes === 1 ? 'publicação' : 'publicações'}</span></div>
      {own && <Friendships onChange={reloadProfile} />}
    </section>
    <h2 className="section-title">Publicações ({profile.total_publicacoes})</h2>
    {/* A relação na chave: virar amigo (ou deixar de ser) recarrega as publicações. */}
    <ProfilePosts key={profile.amizade} handle={profile.usuario} name={profile.nome} own={own} />
    {editing && <EditProfileDialog onClose={() => setEditing(false)} />}
  </>
}

function ProfilePosts({ handle, name, own }: { handle: string; name: string; own: boolean }) {
  const load = useCallback((page: number) => api.getUserPosts(handle, page), [handle])
  const posts = usePaged(load)
  useRemembered(posts.items)

  if (posts.loading) return <Loading label="Carregando publicações…" compact />
  if (posts.error instanceof ApiError && posts.error.status === 403) return <div className="empty-state"><IoLockClosedOutline size={32} /><strong>Publicações só para amigos</strong><span>Quando vocês forem amigos, as publicações de {name} aparecem aqui.</span></div>
  if (posts.error && !posts.items.length) return <LoadError error={posts.error} what="as publicações" onRetry={posts.reload} compact />
  if (!posts.items.length) return <div className="empty-state"><span>Nenhuma publicação ainda.</span>{own && <Link to="/" className="inline-link">Escrever no feed <IoArrowForward size={14} /></Link>}</div>
  return <>{posts.items.map((post) => <PostCard key={post.id} post={post} linkAuthor={false} />)}<LoadMore hasMore={posts.hasMore} loading={posts.loadingMore} error={posts.moreError} onMore={posts.loadMore} /></>
}

export function ProfilePage() {
  const { me, user } = useApp()
  if (!me || !user) return null
  return <>
    <PageHeader title="Perfil" subtitle={user.email} />
    <ProfileView handle={me.usuario} own />
  </>
}

export function UserPage() {
  const { usuario = '' } = useParams()
  const { me } = useApp()
  const navigate = useNavigate()
  useEffect(() => { if (usuario === me?.usuario) navigate('/profile', { replace: true }) }, [usuario, me, navigate])
  return <>
    <PageHeader title={`@${usuario}`} back />
    <ProfileView key={usuario} handle={usuario} own={false} />
  </>
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const [category, setCategory] = useState('Tudo')
  const query = params.get('q') ?? ''
  const normalized = query.trim().toLocaleLowerCase('pt-BR')
  const filtered = topics.filter((topic) => {
    const categoryMatch = category === 'Tudo' || category === topic.category
    const queryMatch = !normalized || `${topic.title} ${topic.category} ${topic.detail}`.toLocaleLowerCase('pt-BR').includes(normalized)
    return categoryMatch && queryMatch
  })
  return <>
    <PageHeader title="Buscar" subtitle="Pessoas pelo @ ou nome, e assuntos em alta na Toledo" />
    <label className="explore-search"><IoSearch size={18} /><input aria-label="Busque pessoas pelo @ ou assuntos" placeholder="Busque @pessoas ou assuntos" autoFocus={!query} value={query} onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })} />{query && <button type="button" aria-label="Limpar busca" onClick={() => setParams({}, { replace: true })}><IoClose size={18} /></button>}</label>
    {query.trim().replace(/^@+/, '') && <PeopleResults query={query} />}
    <div className="category-strip" aria-label="Categorias">{categories.map((item) => <button type="button" key={item} className={category === item ? 'category-chip is-selected' : 'category-chip'} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <section className="topic-section"><div className="section-heading"><div><h2>{query || category !== 'Tudo' ? 'Resultados da busca' : 'Assuntos em movimento'}</h2><p>{filtered.length} assuntos para explorar</p></div><IoSparklesOutline size={20} /></div>
      {filtered.length ? <div className="topic-grid">{filtered.map((topic) => <button key={topic.title} type="button" className="topic-card" onClick={() => setParams({ q: topic.title })}><span className="topic-image"><img src={topic.image} alt="" /><span className="topic-category">{topic.category}</span></span><span className="topic-copy"><strong>{topic.title}</strong><span>{topic.detail}</span><small>{topic.count}</small></span></button>)}</div> : <div className="empty-state"><IoSearch size={23} /><strong>Nenhum assunto encontrado.</strong><span>Tente outra palavra ou escolha uma categoria diferente.</span></div>}
    </section>
  </>
}

// Pessoas encontradas pela busca (GET /usuarios?busca=), cada uma já com o botão de amizade
// certo. Ações de amizade refazem a busca para o botão acompanhar.
function PeopleResults({ query }: { query: string }) {
  const [attempt, setAttempt] = useState(0)
  // O resultado guarda a busca a que pertence: com outro termo (ou "tentar de novo"), volta a "buscando".
  const key = `${query.trim()}|${attempt}`
  const [result, setResult] = useState<{ key: string; found?: PersonResult[]; error?: unknown }>()

  useEffect(() => {
    let active = true
    // Espera a pessoa parar de digitar antes de chamar a API.
    const timer = setTimeout(() => {
      api.searchUsers(query).then((list) => { if (active) setResult({ key, found: list }) }, (reason) => { if (active) setResult({ key, error: reason }) })
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [query, key])

  // Depois de uma ação de amizade, mantém a lista na tela enquanto a busca volta.
  const current = result?.key === key ? result : result?.key.startsWith(`${query.trim()}|`) ? result : undefined
  const found = (current?.found ?? []).filter((person) => person.amizade !== 'eu_mesmo')
  const error = current?.error ?? null
  const searching = !current

  return <section className="people-results" aria-label="Pessoas encontradas">
    <div className="section-heading"><div><h2>Pessoas</h2>{!searching && !error && <p>{found.length} {found.length === 1 ? 'pessoa encontrada' : 'pessoas encontradas'}</p>}</div></div>
    {searching && <Loading label="Buscando pessoas…" compact />}
    {error ? <LoadError error={error} what="o resultado da busca" onRetry={() => setAttempt((value) => value + 1)} compact /> : null}
    {found.map((person) => <div key={person.id} className="person-result"><Link to={`/u/${person.usuario}`} className="person-result-link"><Avatar src={person.avatar} name={person.nome} size={44} /><span className="person-result-copy"><strong>{person.nome}</strong><small>@{person.usuario}{person.curso ? ` · ${person.curso}` : ''}</small></span></Link><FriendActions person={person} relation={person.amizade} friendshipId={person.amizade_id} onChange={() => setAttempt((value) => value + 1)} /></div>)}
    {!searching && !error && found.length === 0 && <p className="muted">Ninguém encontrado com “{query.trim()}”. Confira o @.</p>}
  </section>
}

// Login (POST /login, por e-mail ou identificador) e cadastro (POST /register).
export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { login, signup: register } = useApp()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [handle, setHandle] = useState('')
  const [loginValue, setLoginValue] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const signup = mode === 'signup'
  const valid = signup
    ? name.trim().length > 0 && handle.trim().length > 0 && email.includes('@') && password.length >= 8 && password === confirmation
    : loginValue.trim().length > 0 && password.length > 0

  const submit = async () => {
    setSending(true)
    setError(null)
    try {
      if (signup) await register({ nome: name.trim(), identificador_publico: handle.trim(), email: email.trim(), senha: password, confirmacao_senha: confirmation })
      else await login(loginValue.trim(), password)
      navigate('/')
    } catch (reason) {
      setError(errorText(reason))
      setSending(false)
    }
  }

  return <main className="auth-page"><header className="auth-header"><Link to="/" className="brand"><span className="brand-symbol" aria-hidden="true">TP</span><span className="brand-copy"><span>TPost</span></span></Link><div className="auth-header-actions"><span>Rede Social Universitária</span><ThemeButton /></div></header>
    <section className="auth-layout"><div className="auth-art"><img src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1400&auto=format&fit=crop&q=85" alt="Campus universitário" /><div className="auth-art-copy"><span>TOLEDO PRUDENTE</span><h1>A rede social de quem vive a universidade.</h1></div></div>
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); if (valid && !sending) submit() }}><span className="eyebrow">{signup ? 'COMECE POR AQUI' : 'BEM-VINDO DE VOLTA'}</span><h2>{signup ? 'Crie seu espaço.' : 'Entre na conversa.'}</h2><p>{signup ? 'Seu próximo círculo começa com uma conta.' : 'Continue de onde sua conversa parou.'}</p>
        {signup ? <>
          <label>Nome<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Como podemos chamar você?" /></label>
          <label>Identificador público<input autoComplete="username" value={handle} onChange={(event) => setHandle(event.target.value)} placeholder="ex.: pedro123" /></label>
          <label>E-mail<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" /></label>
        </> : <label>E-mail ou identificador<input autoComplete="username" value={loginValue} onChange={(event) => setLoginValue(event.target.value)} placeholder="voce@exemplo.com ou pedro123" /></label>}
        <label>Senha<input type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={signup ? 'Pelo menos 8 caracteres' : 'Sua senha'} /></label>
        {signup && <label>Confirmar senha<input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Repita a senha" /></label>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit" disabled={!valid || sending}>{sending ? 'Enviando…' : signup ? 'Criar conta' : 'Entrar'}</button>
        <div className="auth-switch">{signup ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'} <Link to={signup ? '/login' : '/signup'} onClick={() => setError(null)}>{signup ? 'Entrar' : 'Criar conta'}</Link></div>
        {!api.hasApi && <p className="form-notice">Modo demonstração (sem VITE_API_URL): entre com <strong>anasouza</strong> e a senha <strong>{DEMO_PASSWORD}</strong>.</p>}
      </form>
    </section><footer className="auth-footer">Sobre · Privacidade · Termos · © 2026 TPost</footer>
  </main>
}
