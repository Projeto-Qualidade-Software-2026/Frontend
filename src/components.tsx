import { IoAdd, IoAlertCircleOutline, IoArrowBack, IoClose, IoCloudOfflineOutline, IoEllipsisHorizontal, IoImageOutline, IoChatbubble, IoChatbubbleOutline, IoCheckmark, IoCreateOutline, IoHeart, IoHeartOutline, IoHome, IoHomeOutline, IoNewspaper, IoNewspaperOutline, IoNotifications, IoNotificationsOutline, IoPeopleOutline, IoPerson, IoPersonAddOutline, IoPersonOutline, IoMoonOutline, IoPlay, IoSearch, IoSend, IoSunnyOutline, IoTimeOutline, IoTrashOutline } from 'react-icons/io5'
import type { IconType } from 'react-icons'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import * as api from './api'
import { ApiError, isBlocked } from './api'
import { readMedia } from './mediaFile'
import { useApp } from './useApp'
import type { Comment, FriendRelation, Media, News, Person, PersonResult, Post } from './data'
import { formatCount, relativeTime, shortDate } from './format'

// Carregando, como o ActivityIndicator do mobile; o texto fica para o leitor de tela.
export function Loading({ label = 'Carregando…', compact }: { label?: string; compact?: boolean }) {
  return <div className={compact ? 'loading is-compact' : 'loading'} role="status"><span className="spinner" aria-hidden="true" /><span className={compact ? '' : 'visually-hidden'}>{label}</span></div>
}

// Falha ao carregar, com os textos do mobile: "Você está offline" quando não há conexão
// (ApiError com status 0) e "Não foi possível carregar" com a mensagem do back nos demais casos.
export function LoadError({ error, what, onRetry, compact }: { error: unknown; what: string; onRetry: () => void; compact?: boolean }) {
  const offline = error instanceof ApiError && error.status === 0
  const message = error instanceof Error ? error.message : 'Algo deu errado. Tente novamente.'
  return <div className={compact ? 'load-error is-compact' : 'load-error'} role="alert">
    <span className="load-error-icon" aria-hidden="true">{offline ? <IoCloudOfflineOutline size={compact ? 22 : 34} /> : <IoAlertCircleOutline size={compact ? 22 : 34} />}</span>
    <strong>{offline ? 'Você está offline' : 'Não foi possível carregar'}</strong>
    <span>{offline ? `Conecte-se à internet para ver ${what}.` : message}</span>
    <button type="button" className="text-action" onClick={onRetry}>Tentar novamente</button>
  </div>
}

// Fim de uma lista paginada: carrega a próxima página quando aparece na tela (rolagem
// infinita, como no mobile) ou pelo botão. Falha ao paginar mostra "Tentar novamente".
export function LoadMore({ hasMore, loading, error, onMore }: { hasMore: boolean; loading: boolean; error: unknown; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element || !hasMore || error || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) onMore() }, { rootMargin: '400px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [hasMore, error, onMore])
  if (!hasMore) return null
  return <div ref={ref} className="load-more">
    {loading ? <Loading label="Carregando mais…" compact /> : <button type="button" className="text-action" onClick={onMore}>{error ? 'Tentar novamente' : 'Carregar mais'}</button>}
  </div>
}

// Foto redonda; sem foto, mostra as iniciais do nome.
export function Avatar({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  const style = { width: size, height: size }
  if (!src) {
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase() || '?'
    return <span className="avatar avatar-initials" style={{ ...style, fontSize: size * 0.36 }} role="img" aria-label={name}>{initials}</span>
  }
  return <img className="avatar" style={style} src={src} alt={name} />
}

// Selo arredondado com o curso ("Direito", "Docente"), como no protótipo.
export function CourseBadge({ course }: { course: string }) {
  return <span className="course-badge" aria-label={`Curso: ${course}`}>{course}</span>
}

// Etiqueta colorida da categoria da notícia; categoria desconhecida fica cinza.
export function NewsTag({ category, small }: { category: string; small?: boolean }) {
  const known = ['Pesquisa', 'Eventos', 'Biblioteca', 'Conquistas', 'Estágios']
  const tone = known.includes(category) ? category.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : 'outra'
  return <span className={`news-tag news-tag-${tone}${small ? ' is-small' : ''}`}>{category}</span>
}

export function ThemeButton({ withLabel }: { withLabel?: boolean }) {
  const { theme, toggleTheme } = useApp()
  const Icon = theme === 'light' ? IoMoonOutline : IoSunnyOutline
  const label = theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'
  return <button className={withLabel ? 'sidebar-action' : 'icon-button'} type="button" onClick={toggleTheme} aria-label={label} title={label}>
    <Icon size={withLabel ? 18 : 21} />{withLabel && <span>{theme === 'light' ? 'Tema escuro' : 'Tema claro'}</span>}
  </button>
}

// Bolinha vermelha com o número de não lidas sobre um ícone.
function Badge({ count }: { count: number }) {
  return count > 0 ? <span className="count-badge">{count > 99 ? '99+' : count}</span> : null
}

function Brand({ subtitle }: { subtitle?: boolean }) {
  return <Link to="/" className="brand" aria-label="TPost, início">
    <span className="brand-symbol" aria-hidden="true">TP</span>
    <span className="brand-copy"><span>TPost</span>{subtitle && <small>Rede Social Universitária</small>}</span>
  </Link>
}

// Sino do topo: contador vermelho de não lidas e abre as notificações.
function BellButton({ count }: { count: number }) {
  return <Link to="/notifications" className="icon-button bell-button" aria-label={count > 0 ? `Notificações, ${count} não lidas` : 'Notificações'}>
    <IoNotificationsOutline size={21} /><Badge count={count} />
  </Link>
}

// "Notícias da Toledo" da coluna da direita: as 3 mais recentes do GET /noticias.
function RailNews() {
  const [news, setNews] = useState<News[] | null>(null)
  useEffect(() => {
    let active = true
    api.getNews(1).then((page) => { if (active) setNews(page.items.slice(0, 3)) }, () => { if (active) setNews([]) })
    return () => { active = false }
  }, [])
  return <section className="rail-section">
    <div className="rail-heading"><h2>Notícias da Toledo</h2><Link to="/news">Ver todas</Link></div>
    {news === null ? <Loading label="Carregando notícias…" compact /> : news.map((item) => <Link key={item.id} to="/news" className="rail-news"><NewsTag category={item.categoria} small /><strong>{item.titulo}</strong><small>{shortDate(item.publicado_em)}</small></Link>)}
  </section>
}

// "Pessoas da Toledo": sugestões do back (quem ainda não tem relação com você).
function RailPeople() {
  const [people, setPeople] = useState<PersonResult[]>([])
  const { pathname } = useLocation()
  useEffect(() => {
    let active = true
    api.getSuggestions().then((list) => { if (active) setPeople(list) }, () => {})
    return () => { active = false }
  }, [pathname])
  if (!people.length) return null
  return <section className="rail-section">
    <div className="rail-heading"><h2>Pessoas da Toledo</h2></div>
    {people.map((person) => <Link key={person.id} to={`/u/${person.usuario}`} className="rail-person"><Avatar src={person.avatar} name={person.nome} size={36} /><span><strong>{person.nome}</strong><small>{person.curso}</small></span><span className="outline-pill">Ver perfil</span></Link>)}
  </section>
}

type NavItem = { to: string; label: string; icon: IconType; activeIcon: IconType; badge?: number }

export function AppShell() {
  const { user, me, authReady, unreadNotifications, unreadMessages, refreshCounts } = useApp()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [search, setSearch] = useState('')
  const [composing, setComposing] = useState(false)

  // Contadores do sino e de Mensagens: na entrada e a cada troca de tela.
  useEffect(() => { if (user) refreshCounts() }, [user, pathname, refreshCounts])

  // Rotas internas exigem sessão: sem usuário, vai para o login.
  if (!authReady) return <div className="session-loading"><Brand /><Loading label="Carregando sessão…" /></div>
  if (!user || !me) return <Navigate to="/login" replace />

  // Como no protótipo: ícone cheio no item ativo e contornado nos demais.
  const home: NavItem = { to: '/', label: 'Início', icon: IoHomeOutline, activeIcon: IoHome }
  const messages: NavItem = { to: '/messages', label: 'Mensagens', icon: IoChatbubbleOutline, activeIcon: IoChatbubble, badge: unreadMessages }
  const bell: NavItem = { to: '/notifications', label: 'Notificações', icon: IoNotificationsOutline, activeIcon: IoNotifications, badge: unreadNotifications }
  const newsItem: NavItem = { to: '/news', label: 'Notícias', icon: IoNewspaperOutline, activeIcon: IoNewspaper }
  const profile: NavItem = { to: '/profile', label: 'Perfil', icon: IoPersonOutline, activeIcon: IoPerson }

  const submitSearch = () => {
    if (search.trim()) navigate(`/explore?q=${encodeURIComponent(search.trim())}`)
  }
  const sidebarLink = ({ to, label, icon: Icon, activeIcon: ActiveIcon, badge }: NavItem) => <NavLink key={to} to={to} end={to === '/'} aria-label={badge ? `${label}, ${badge} não lidas` : label} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}>
    {({ isActive }) => <><span className="nav-icon">{isActive ? <ActiveIcon size={26} /> : <Icon size={26} />}{badge ? <span className="count-badge" aria-hidden="true">{badge}</span> : null}</span><span>{label}</span></>}
  </NavLink>
  const bottomLink = ({ to, label, icon: Icon, activeIcon: ActiveIcon, badge }: NavItem) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`}>
    {({ isActive }) => <><span className="mobile-nav-icon">{isActive ? <ActiveIcon size={23} /> : <Icon size={23} />}<Badge count={badge ?? 0} /></span><span>{label}</span></>}
  </NavLink>

  return <div className="app-layout">
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand subtitle /></div>
      <nav className="primary-nav" aria-label="Navegação principal">
        {[home, messages, bell, newsItem, profile].map(sidebarLink)}
        <button type="button" className="publish-button" onClick={() => setComposing(true)}><IoAdd size={18} /><span>Publicar</span></button>
      </nav>
      <div className="sidebar-bottom">
        <ThemeButton withLabel />
        <Link to="/profile" className="account-chip"><Avatar src={me.avatar} name={me.nome} size={40} /><span className="account-copy"><strong>{me.nome}</strong><small>@{me.usuario}</small></span><IoEllipsisHorizontal size={18} /></Link>
      </div>
    </aside>

    <div className="app-body">
      <header className="mobile-header">
        <Brand />
        <div className="mobile-header-actions"><Link to="/explore" className="icon-button" aria-label="Abrir busca"><IoSearch size={21} /></Link><ThemeButton /><BellButton count={unreadNotifications} /><Link to="/profile" className="mobile-profile" aria-label="Meu perfil"><Avatar src={me.avatar} name={me.nome} size={30} /></Link></div>
      </header>

      <div className="app-content">
        <div className="main-wrap"><main className="main-column"><Outlet /></main></div>
        <aside className="right-rail">
          <form className="search-field" onSubmit={(event) => { event.preventDefault(); submitSearch() }}>
            <IoSearch size={17} /><input aria-label="Buscar pessoas e assuntos" placeholder="Buscar @pessoas e assuntos" value={search} onChange={(event) => setSearch(event.target.value)} /><button type="submit" aria-label="Pesquisar"><IoSearch size={16} /></button>
          </form>
          <RailNews />
          <RailPeople />
          <p className="rail-legal">Sobre · Privacidade · Termos · © 2026 TPost</p>
        </aside>
      </div>

      {/* Barra inferior do mobile: Início, Mensagens, "+", Notícias, Perfil. */}
      <nav className="mobile-nav" aria-label="Navegação móvel">
        {[home, messages].map(bottomLink)}
        <span className="mobile-nav-slot"><button type="button" className="mobile-compose" aria-label="Nova postagem" onClick={() => setComposing(true)}><IoAdd size={24} /></button></span>
        {[newsItem, profile].map(bottomLink)}
      </nav>
    </div>
    {composing && <ComposeDialog onClose={() => setComposing(false)} />}
  </div>
}

// Topo de cada página, como no protótipo: título em azul-marinho, subtítulo e ação à direita.
export function PageHeader({ title, subtitle, action, back }: { title: ReactNode; subtitle?: string; action?: ReactNode; back?: boolean }) {
  const navigate = useNavigate()
  return <header className="page-header">
    {back && <button type="button" className="icon-button" aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}><IoArrowBack size={21} /></button>}
    <div className="page-header-copy"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}
  </header>
}

// Janela de confirmação para ações que não têm volta (apagar, desfazer amizade).
export function ConfirmDialog({ title, text, confirmLabel, onConfirm, onCancel }: { title: string; text: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  return <div className="modal" role="alertdialog" aria-modal="true" aria-label={title}>
    <div className="modal-backdrop" onClick={onCancel} />
    <div className="modal-card confirm-card">
      <strong>{title}</strong><p>{text}</p>
      <button type="button" className="danger-pill" onClick={onConfirm}>{confirmLabel}</button>
      <button type="button" className="pill-button" onClick={onCancel}>Cancelar</button>
    </div>
  </div>
}

// Foto ou vídeo em tela cheia, como no app mobile (MidiaPostTelaCheia): fundo preto, autor em
// cima e, quando é de um post, curtir e comentar embaixo. Fecha no X, clicando fora ou com Esc.
export function MediaViewer({ media, post, linkAuthor = true, onClose, onComments }: { media: Media; post?: Post; linkAuthor?: boolean; onClose: () => void; onComments?: () => void }) {
  const { toggleLike } = useApp()
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  const author = post && <><Avatar src={post.autor.avatar} name={post.autor.nome} size={36} /><span className="media-viewer-byline"><strong>{post.autor.nome}</strong><small>@{post.autor.usuario} · {relativeTime(post.criado_em)}</small></span></>

  return <div className="media-viewer" role="dialog" aria-modal="true" aria-label={media.tipo === 'video' ? 'Vídeo em tela cheia' : 'Foto em tela cheia'}>
    <header className="media-viewer-top">
      <button type="button" className="media-viewer-close" aria-label="Fechar" onClick={onClose}><IoClose size={26} /></button>
      {author && (linkAuthor ? <Link to={`/u/${post.autor.usuario}`} className="media-viewer-author" aria-label={`Ver perfil de ${post.autor.nome}`}>{author}</Link> : <span className="media-viewer-author">{author}</span>)}
    </header>
    <div className="media-viewer-stage" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      {media.tipo === 'video' ? <video src={media.url} controls autoPlay playsInline /> : <img src={media.url} alt={post ? `Foto de ${post.autor.nome}` : 'Imagem em tela cheia'} />}
    </div>
    {post && <footer className="media-viewer-actions">
      <button type="button" className={post.curtido_por_mim ? 'is-liked' : ''} onClick={() => toggleLike(post.id)} aria-label={post.curtido_por_mim ? 'Remover curtida' : 'Curtir'} aria-pressed={post.curtido_por_mim}>
        {post.curtido_por_mim ? <IoHeart size={24} /> : <IoHeartOutline size={24} />}<span>{formatCount(post.curtidas)}</span>
      </button>
      <button type="button" onClick={onComments} aria-label={`${post.comentarios} ${post.comentarios === 1 ? 'comentário' : 'comentários'}, abrir os comentários`}>
        <IoChatbubbleOutline size={22} /><span>{formatCount(post.comentarios)}</span>
      </button>
    </footer>}
  </div>
}

// Mídia dentro do post: a foto inteira, ou a capa do vídeo com o botão de play. Abre em tela cheia.
export function PostMedia({ media, onOpen }: { media: Media; onOpen: () => void }) {
  return <button type="button" className={`post-media media-${media.tipo}`} onClick={onOpen} aria-label={media.tipo === 'video' ? 'Abrir vídeo em tela cheia' : 'Abrir foto em tela cheia'}>
    {/* "#t=0.1" faz o navegador mostrar o primeiro quadro como capa, em vez de um quadro preto. */}
    {media.tipo === 'video' ? <><video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} /><span className="play-badge" aria-hidden="true"><IoPlay size={26} /></span></> : <img src={media.url} alt="Imagem da publicação" />}
  </button>
}

// Aviso de texto recusado pela moderação (403 do back). Diferente de um erro de rede: o texto
// continua no campo para o usuário editar e tentar de novo.
function BlockedNotice({ message }: { message: string }) {
  return <div className="blocked-notice" role="alert">
    <IoAlertCircleOutline size={20} aria-hidden="true" />
    <div><strong>Conteúdo não enviado</strong><span>{message}</span><small>Edite o texto e tente de novo.</small></div>
  </div>
}

// Comentários do post (GET /publicacoes/{id}/comentarios), em ordem de conversa, e o campo
// para comentar (POST). O número no balão do card acompanha.
function Comments({ postId }: { postId: number }) {
  const { me, commented } = useApp()
  const [list, setList] = useState<Comment[] | null>(null)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)
  const [comment, setComment] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.getComments(postId).then((items) => { if (active) { setList(items); setLoadError(null) } }, (reason) => { if (active) setLoadError(reason) })
    return () => { active = false }
  }, [postId, attempt])

  const submit = async () => {
    const text = comment.trim()
    if (!text) return
    setError(null)
    setBlocked(null)
    try {
      const created = await api.addComment(postId, text)
      setList((current) => [...(current ?? []), created])
      setComment('')
      commented(postId)
    } catch (reason) {
      if (isBlocked(reason)) setBlocked(reason.message)
      else setError(reason instanceof Error ? reason.message : 'Não foi possível comentar.')
    }
  }

  return <div className="comments">
    {loadError ? <LoadError error={loadError} what="os comentários" onRetry={() => setAttempt((value) => value + 1)} compact />
      : list === null ? <Loading label="Carregando comentários…" compact />
        : list.map((item) => <div key={item.id} className="comment"><Avatar src={item.autor.avatar} name={item.autor.nome} size={26} /><div className="comment-bubble"><div><strong>{item.autor.nome}</strong><small>{relativeTime(item.criado_em)}</small></div><p>{item.conteudo}</p></div></div>)}
    <form className="comment-form" onSubmit={(event) => { event.preventDefault(); submit() }}>
      {me && <Avatar src={me.avatar} name={me.nome} size={26} />}
      <input value={comment} onChange={(event) => { setComment(event.target.value); setBlocked(null) }} placeholder="Escreva um comentário..." aria-label="Escreva um comentário" />
      <button type="submit" className="send-icon" aria-label="Comentar" disabled={!comment.trim()}><IoSend size={16} /></button>
    </form>
    {blocked && <BlockedNotice message={blocked} />}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>
}

// Card do feed conforme o protótipo: autor com selo do curso, texto, foto ou vídeo, curtir e comentar.
// O balão de comentários abre a conversa logo abaixo do post. O autor pode apagar o próprio post.
// Mostra sempre a versão mais recente do post (curtidas e comentários feitos em outra tela).
export function PostCard({ post: initial, linkAuthor = true, commentsOpen = false, openOnClick = true, onDeleted }: { post: Post; linkAuthor?: boolean; commentsOpen?: boolean; openOnClick?: boolean; onDeleted?: () => void }) {
  const { me, posts, deleted, toggleLike, deletePost } = useApp()
  const navigate = useNavigate()
  const post = posts[initial.id] ?? initial
  const [open, setOpen] = useState(commentsOpen)
  const [viewing, setViewing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  if (deleted.includes(post.id)) return null
  const own = post.autor.id === me?.id
  // Como no mobile (e no X): clicar em qualquer parte livre do card abre o post. Botões, links,
  // mídia, comentários e janelas mantêm a própria ação; selecionar texto não abre nada.
  // O link do texto continua sendo o caminho pelo teclado e pelo leitor de tela.
  const openPost = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement
    if (!openOnClick || target.closest('a, button, input, textarea, video, form, .comments, [role="dialog"], [role="alertdialog"]')) return
    if (window.getSelection()?.toString()) return
    navigate(`/post/${post.id}`)
  }
  const remove = async () => {
    setConfirming(false)
    try {
      await deletePost(post.id)
      onDeleted?.()
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : 'Não foi possível apagar.')
    }
  }
  const profile = `/u/${post.autor.usuario}`
  const avatar = <Avatar src={post.autor.avatar} name={post.autor.nome} size={40} />
  const byline = <span className="post-byline"><strong>{post.autor.nome}</strong><span>@{post.autor.usuario}</span><span>· {relativeTime(post.criado_em)}</span></span>

  return <article className={openOnClick ? 'post-card is-clickable' : 'post-card'} onClick={openPost}>
    {/* O avatar repete o link do nome; fica fora do leitor de tela para não duplicar. */}
    {linkAuthor ? <Link to={profile} className="post-avatar" aria-hidden="true" tabIndex={-1}>{avatar}</Link> : <span className="post-avatar">{avatar}</span>}
    <div className="post-body">
    <div className="post-head">
      {linkAuthor ? <Link to={profile} className="post-author" aria-label={`Ver perfil de ${post.autor.nome}`}>{byline}</Link> : <div className="post-author">{byline}</div>}
      {post.autor.curso && <CourseBadge course={post.autor.curso} />}
      {own && <button type="button" className="icon-button post-delete" aria-label="Apagar publicação" title="Apagar publicação" onClick={() => setConfirming(true)}><IoTrashOutline size={17} /></button>}
    </div>
    <Link to={`/post/${post.id}`} className="post-text">{post.conteudo}</Link>
    {post.midia && <PostMedia media={post.midia} onOpen={() => setViewing(true)} />}
    <div className="post-actions">
      <button type="button" className={post.curtido_por_mim ? 'is-liked' : ''} onClick={() => toggleLike(post.id)} aria-label={post.curtido_por_mim ? 'Remover curtida' : 'Curtir'} aria-pressed={post.curtido_por_mim}>
        {post.curtido_por_mim ? <IoHeart size={19} /> : <IoHeartOutline size={19} />}<span>{formatCount(post.curtidas)}</span>
      </button>
      <button type="button" className={open ? 'is-open' : ''} onClick={() => setOpen((value) => !value)} aria-label={`${post.comentarios} ${post.comentarios === 1 ? 'comentário' : 'comentários'}`} aria-expanded={open}>
        {open ? <IoChatbubble size={18} /> : <IoChatbubbleOutline size={18} />}<span>{formatCount(post.comentarios)}</span>
      </button>
    </div>
    {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
    {open && <Comments postId={post.id} />}
    </div>
    {viewing && post.midia && <MediaViewer media={post.midia} post={post} linkAuthor={linkAuthor} onClose={() => setViewing(false)} onComments={() => { setViewing(false); setOpen(true) }} />}
    {confirming && <ConfirmDialog title="Apagar publicação?" text="Ela sai do seu perfil e do feed dos seus amigos, junto com as curtidas e os comentários. Não dá para desfazer." confirmLabel="Apagar" onCancel={() => setConfirming(false)} onConfirm={remove} />}
  </article>
}

// Caixa de publicar, como no X: embutida no topo do feed e também na janela aberta pelo
// "Publicar" do menu (ou o "+" do celular). A moderação é feita pelo back (IA):
// se ele recusar o texto, o aviso aparece aqui e o texto continua na caixa.
export function Composer({ autoFocus, onPublished }: { autoFocus?: boolean; onPublished?: () => void }) {
  const { publish, me } = useApp()
  const [text, setText] = useState('')
  const [media, setMedia] = useState<{ preview: Media; file: File }>()
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  // Como na API, o texto é obrigatório; foto ou vídeo é opcional.
  const valid = text.trim().length > 0 && text.length <= 280 && !sending
  const submit = async () => {
    if (!valid) return
    setSending(true)
    setMediaError(null)
    setBlocked(null)
    try {
      await publish(text.trim(), media && { tipo: media.preview.tipo, file: media.file })
      setText('')
      setMedia(undefined)
      onPublished?.()
    } catch (reason) {
      if (isBlocked(reason)) setBlocked(reason.message)
      else setMediaError(reason instanceof Error ? reason.message : 'Não foi possível publicar.')
    } finally {
      setSending(false)
    }
  }

  return <form className="composer" onSubmit={(event) => { event.preventDefault(); submit() }}>
    {me && <Avatar src={me.avatar} name={me.nome} />}
    <div className="composer-body">
      <textarea aria-label="O que está acontecendo na Toledo?" placeholder="O que está acontecendo na Toledo?" autoFocus={autoFocus} maxLength={320} rows={text ? 3 : 1} value={text} onChange={(event) => { setText(event.target.value); setBlocked(null) }} />
      {media && <span className="image-preview">{media.preview.tipo === 'video' ? <video src={media.preview.url} controls aria-label="Vídeo anexado" /> : <img src={media.preview.url} alt="Imagem anexada" />}<button type="button" aria-label={media.preview.tipo === 'video' ? 'Remover vídeo' : 'Remover imagem'} onClick={() => setMedia(undefined)}><IoClose size={14} /></button></span>}
      {mediaError && <p className="form-error" role="alert">{mediaError}</p>}
      {blocked && <BlockedNotice message={blocked} />}
      <div className="composer-tools">
        <button type="button" className="icon-button is-accent" aria-label="Anexar foto ou vídeo" title="Foto ou vídeo" onClick={() => fileRef.current?.click()}><IoImageOutline size={20} /></button>
        <input ref={fileRef} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" hidden aria-label="Escolher foto ou vídeo" onChange={(event) => { setMediaError(null); readMedia(event, (preview, file) => setMedia({ preview, file }), setMediaError) }} />
        {text && <span className={text.length > 280 ? 'composer-count over-limit' : 'composer-count'}>{text.length}/280</span>}
        <button type="submit" className="primary-pill" disabled={!valid}>{sending ? 'Publicando…' : 'Publicar'}</button>
      </div>
    </div>
  </form>
}

function ComposeDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  return <div className="modal is-top" role="dialog" aria-modal="true" aria-label="Nova publicação">
    <div className="modal-backdrop" onClick={onClose} />
    <div className="modal-card">
      <header className="modal-header"><button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}><IoClose size={21} /></button><strong>Nova publicação</strong><span /></header>
      <Composer autoFocus onPublished={() => { onClose(); navigate('/') }} />
    </div>
  </div>
}

// Botões de amizade para uma pessoa, um para cada estado (os mesmos do back): adicionar,
// cancelar a solicitação enviada, aceitar ou recusar a recebida e desfazer a amizade.
// Chamam as rotas de /amizades; onChange recarrega quem mostra a relação.
export function FriendActions({ person, relation, friendshipId, onChange }: { person: Pick<Person, 'id' | 'nome'>; relation: FriendRelation; friendshipId: number | null; onChange: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (relation === 'eu_mesmo') return null

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChange()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível concluir.')
    } finally {
      setBusy(false)
    }
  }
  const id = friendshipId ?? 0
  const errorText = error && <small className="form-error" role="alert">{error}</small>

  if (relation === 'nenhuma') return <div className="friend-actions"><button type="button" className="pill-button is-primary" disabled={busy} onClick={() => run(() => api.sendFriendRequest(person.id))}><IoPersonAddOutline size={15} />Adicionar amigo</button>{errorText}</div>
  if (relation === 'pendente_enviada') return <div className="friend-actions"><span className="pill-button" role="status"><IoTimeOutline size={15} />Solicitação enviada</span><button type="button" className="pill-button is-outline" disabled={busy} onClick={() => run(() => api.removeFriendship(id))}>Cancelar</button>{errorText}</div>
  if (relation === 'pendente_recebida') return <div className="friend-actions"><button type="button" className="pill-button is-primary" disabled={busy} onClick={() => run(() => api.acceptFriendRequest(id))}><IoCheckmark size={15} />Aceitar</button><button type="button" className="pill-button" disabled={busy} onClick={() => run(() => api.rejectFriendRequest(id))}>Recusar</button>{errorText}</div>
  return <div className="friend-actions">
    <span className="pill-button" role="status"><IoPeopleOutline size={15} />Amigos</span>
    <button type="button" className="pill-button is-danger" disabled={busy} onClick={() => setConfirming(true)}>Desfazer amizade</button>
    {errorText}
    {confirming && <ConfirmDialog title={`Desfazer amizade com ${person.nome}?`} text="Vocês deixam de ver as publicações um do outro e não poderão trocar mensagens. Para voltar, será preciso enviar outra solicitação." confirmLabel="Desfazer" onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); run(() => api.removeFriendship(id)) }} />}
  </div>
}

export function EditProfileButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="pill-button is-outline" onClick={onClick}><IoCreateOutline size={15} />Editar perfil</button>
}
