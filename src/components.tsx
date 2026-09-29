import { BadgeCheck, Compass, Heart, House, MessageCircle, Moon, MoreHorizontal, Repeat2, Search, Sun, Users, type LucideIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { useApp } from './useApp'
import type { Post } from './data'

const avatarAlex = 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&h=120&fit=crop&crop=faces'

function Avatar({ src, alt, size = 'medium' }: { src: string; alt: string; size?: 'small' | 'medium' | 'large' }) {
  return <img className={`avatar avatar-${size}`} src={src} alt={alt} />
}

export function ThemeButton() {
  const { theme, toggleTheme } = useApp()
  const Icon = theme === 'light' ? Moon : Sun
  return <button className="icon-button theme-button" type="button" onClick={toggleTheme} aria-label={theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'} title={theme === 'light' ? 'Modo escuro' : 'Modo claro'}>
    <Icon size={19} />
  </button>
}

export function AppShell() {
  const { theme } = useApp()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const navItems: { to: string; label: string; icon: LucideIcon }[] = [
    { to: '/', label: 'Início', icon: House },
    { to: '/explore', label: 'Explorar', icon: Compass },
    { to: '/friends', label: 'Amigos', icon: Users },
    { to: '/profile', label: 'Perfil', icon: Heart },
  ]
  const submitSearch = () => {
    if (search.trim()) navigate(`/explore?q=${encodeURIComponent(search.trim())}`)
  }

  return <div className="app-frame" data-theme={theme}>
    <div className="app-layout">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="TPost, início"><span className="brand-symbol">T</span><span>Post</span></Link>
        <nav className="primary-nav" aria-label="Navegação principal">
          {navItems.map(({ to, label, icon: Icon }) => <NavLink key={label} to={to} end={to === '/'} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}><Icon size={21} strokeWidth={1.8} /><span>{label}</span></NavLink>)}
        </nav>
        <Link to="/compose" className="publish-button"><span>Escrever</span><span className="publish-plus">+</span></Link>
        <div className="sidebar-bottom"><ThemeButton /><span className="theme-label">{theme === 'light' ? 'Tema claro' : 'Tema escuro'}</span>
          <Link to="/profile" className="account-chip"><Avatar src={avatarAlex} alt="Alex Oliveira" size="small" /><span className="account-copy"><strong>Alex Oliveira</strong><small>@alexoliveira</small></span><MoreHorizontal size={18} /></Link>
        </div>
      </aside>

        <header className="mobile-header"><Link to="/" className="brand"><span className="brand-symbol">T</span><span>Post</span></Link><Link to="/profile" aria-label="Abrir perfil"><Avatar src={avatarAlex} alt="Alex Oliveira" size="small" /></Link></header>
      <header className="mobile-header"><Link to="/" className="brand"><span className="brand-symbol">T</span><span>Post</span></Link><div className="mobile-header-actions"><ThemeButton /><Link to="/profile" className="mobile-profile" aria-label="Abrir perfil"><Avatar src={avatarAlex} alt="Alex Oliveira" size="small" /></Link></div></header>

      <main className="main-column"><Outlet /></main>

      <aside className="right-rail">
        <form className="search-field" onSubmit={(event) => { event.preventDefault(); submitSearch() }}>
          <Search size={18} /><input aria-label="Buscar assuntos" placeholder="Buscar no TPost" value={search} onChange={(event) => setSearch(event.target.value)} /><button type="submit" aria-label="Pesquisar"><Search size={17} /></button>
        </form>
        <section className="rail-panel trend-panel"><div className="rail-heading"><h2>Em movimento</h2><span className="live-dot" /></div>
          <Link to="/explore?q=React%20Native" className="trend-item"><small>TECNOLOGIA · BRASIL</small><strong>React Native</strong><span>2.481 conversas</span></Link>
          <Link to="/explore?q=Lollapalooza" className="trend-item"><small>CULTURA · EM ALTA</small><strong>Lollapalooza</strong><span>8.304 conversas</span></Link>
          <Link to="/explore?q=Design%20independente" className="trend-item"><small>CRIATIVIDADE · BRASIL</small><strong>Design independente</strong><span>614 conversas</span></Link>
          <Link to="/explore" className="rail-link">Explorar assuntos <span>↗</span></Link>
        </section>
        <section className="rail-note"><span className="note-mark">p.</span><p>Um espaço para ideias em movimento.</p></section>
        <p className="rail-legal">Sobre · Privacidade · Termos · © 2026 TPost</p>
      </aside>
    </div>

    <nav className="mobile-nav" aria-label="Navegação móvel">{navItems.map(({ to, label, icon: Icon }) => <NavLink key={label} to={to} end={to === '/'} className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`}><Icon size={21} strokeWidth={1.9} /><span>{label}</span></NavLink>)}</nav>
    <Link to="/compose" className="mobile-compose" aria-label="Escrever publicação">+</Link>
  </div>
}

export function AvatarImage({ src, alt, size = 'medium' }: { src: string; alt: string; size?: 'small' | 'medium' | 'large' }) {
  return <Avatar src={src} alt={alt} size={size} />
}

export function PageHeader({ eyebrow, title, detail, action }: { eyebrow?: string; title: ReactNode; detail?: string; action?: ReactNode }) {
  return <header className="page-header"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{detail && <p>{detail}</p>}</div>{action}</header>
}

export function PostCard({ post }: { post: Post }) {
  const [liked, setLiked] = useState(false)
  const [reposted, setReposted] = useState(false)
  const [replyOpen, setReplyOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [replies, setReplies] = useState<string[]>([])
  const addReply = () => { if (reply.trim()) { setReplies((current) => [...current, reply.trim()]); setReply('') } }

  return <article className="post-card">
    <Avatar src={post.avatar} alt={post.name} />
    <div className="post-content">
      <div className="post-byline"><strong>{post.name}</strong>{post.verified && <BadgeCheck size={16} className="verified-mark" aria-label="Conta verificada" />}<span>{post.handle} · {post.time}</span><button className="quiet-icon" type="button" aria-label="Mais opções"><MoreHorizontal size={18} /></button></div>
      <p className="post-text">{post.text}</p>
      {post.image && <img className="post-media" src={post.image} alt="" />}
      <div className="post-actions">
        <button type="button" onClick={() => setReplyOpen((open) => !open)} aria-label={`${post.comments + replies.length} respostas`}><MessageCircle size={17} /><span>{post.comments + replies.length}</span></button>
        <button type="button" className={reposted ? 'is-reposted' : ''} onClick={() => setReposted((value) => !value)} aria-label="Repostar"><Repeat2 size={17} /><span>{post.reposts + Number(reposted)}</span></button>
        <button type="button" className={liked ? 'is-liked' : ''} onClick={() => setLiked((value) => !value)} aria-label={liked ? 'Remover curtida' : 'Curtir'}><Heart size={17} fill={liked ? 'currentColor' : 'none'} /><span>{post.likes + Number(liked)}</span></button>
        <button type="button" aria-label="Compartilhar" onClick={() => navigator.clipboard?.writeText(window.location.href)}><span className="share-glyph">↗</span></button>
      </div>
      {replyOpen && <div className="reply-thread">{replies.map((item, index) => <p className="reply-item" key={`${index}-${item}`}><strong>Você</strong> {item}</p>)}<form className="reply-form" onSubmit={(event) => { event.preventDefault(); addReply() }}><input value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Escreva uma resposta" aria-label="Escreva uma resposta" /><button className="text-action" type="submit" disabled={!reply.trim()}>Responder</button></form></div>}
    </div>
  </article>
}