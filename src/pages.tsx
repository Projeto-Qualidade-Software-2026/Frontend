import { ArrowUpRight, BadgeCheck, CalendarDays, MapPin, Search, Sparkles, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AvatarImage, PageHeader, PostCard, ThemeButton } from './components'
import { categories, suggestedPeople, topics } from './data'
import { useApp } from './useApp'

const avatarAlex = 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=180&h=180&fit=crop&crop=faces'

export function FeedPage() {
  const { posts, following, dataMode } = useApp()
  const [tab, setTab] = useState<'Para você' | 'Seguindo'>('Para você')
  const feedPosts = tab === 'Para você' ? posts : posts.filter((post) => following.includes(post.handle))
  return <>
    <PageHeader eyebrow="SEU CÍRCULO" title="O pulso do dia" detail="Ideias boas começam com conversas melhores." />
    <p className="data-mode-note">{dataMode === 'demo' ? 'Modo demonstração · dados locais' : dataMode === 'connecting' ? 'Conectando à API…' : dataMode === 'connected' ? 'API conectada' : 'API indisponível · usando dados locais'}</p>
    <div className="feed-switch" role="tablist" aria-label="Tipo de feed">
      {(['Para você', 'Seguindo'] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'selected' : ''} type="button" onClick={() => setTab(item)}>{item}</button>)}
    </div>
    <Link to="/compose" className="feed-composer"><AvatarImage src={avatarAlex} alt="Alex Oliveira" /><span>Compartilhe uma ideia com seu círculo…</span><span className="composer-arrow"><ArrowUpRight size={17} /></span></Link>
    {feedPosts.length ? <div className="post-list">{feedPosts.map((post) => <PostCard key={post.id} post={post} />)}</div> : <div className="empty-following"><Users size={25} /><h2>Seu círculo está começando.</h2><p>Siga pessoas para ver as conversas delas por aqui.</p><Link to="/friends" className="inline-link">Encontrar pessoas <ArrowUpRight size={15} /></Link></div>}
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
    <PageHeader eyebrow="TPOST · DESCOBERTAS" title={<>O que desperta<br />sua curiosidade?</>} detail="Assuntos, lugares e ideias em movimento agora." />
    <label className="explore-search"><Search size={18} /><input aria-label="Busque um assunto ou interesse" placeholder="Busque um assunto ou interesse" value={query} onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })} />{query && <button type="button" aria-label="Limpar busca" onClick={() => setParams({}, { replace: true })}>×</button>}</label>
    <div className="category-strip" aria-label="Categorias">{categories.map((item) => <button type="button" key={item} className={category === item ? 'category-chip is-selected' : 'category-chip'} onClick={() => setCategory(item)}>{item}</button>)}</div>
    {!query && category === 'Tudo' && <Link to="/explore?q=Cidade" className="feature-story"><img src="https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1400&auto=format&fit=crop&q=85" alt="Luzes da cidade ao anoitecer" /><span className="feature-shade" /><span className="feature-copy"><small>EM FOCO · HOJE</small><strong>A cidade também é feita de encontros.</strong><span>Histórias locais que aproximam pessoas e lugares.</span></span><span className="feature-mark"><ArrowUpRight size={20} /></span></Link>}
    <section className="topic-section"><div className="section-heading"><div><h2>{query || category !== 'Tudo' ? 'Resultados da busca' : 'Assuntos em movimento'}</h2><p>{filtered.length} assuntos para explorar</p></div><Sparkles size={20} /></div>
      {filtered.length ? <div className="topic-grid">{filtered.map((topic, index) => <button key={topic.title} type="button" className={`topic-card topic-card-${index % 3}`} onClick={() => setParams({ q: topic.title })}><span className="topic-image"><img src={topic.image} alt="" /><span className="topic-category">{topic.category}</span><span className="topic-open"><ArrowUpRight size={17} /></span></span><span className="topic-copy"><strong>{topic.title}</strong><span>{topic.detail}</span><small>{topic.count}</small></span></button>)}</div> : <div className="empty-state"><Search size={23} /><strong>Nenhum assunto encontrado.</strong><span>Tente outra palavra ou escolha uma categoria diferente.</span></div>}
    </section>
  </>
}

export function FriendsPage() {
  const { following, toggleFollow } = useApp()
  return <>
    <PageHeader eyebrow="GENTE BOA, IDEIAS BOAS" title="Encontre seu círculo" detail="Siga pessoas que fazem seus dias renderem conversa." />
    <section className="friends-section"><div className="section-heading"><div><h2>Pessoas para conhecer</h2><p>Escolhidas a partir dos seus interesses</p></div><Users size={20} /></div>
      <div className="people-list">{suggestedPeople.map((person) => { const isFollowing = following.includes(person.handle); return <article key={person.handle} className="person-card"><AvatarImage src={person.avatar} alt={person.name} size="large" /><div className="person-details"><div className="person-title"><strong>{person.name}</strong><span>{person.handle}</span></div><p>{person.bio}</p><small>{person.mutual}</small></div><button type="button" className={isFollowing ? 'follow-button following' : 'follow-button'} onClick={() => toggleFollow(person.handle)}>{isFollowing ? 'Seguindo' : 'Seguir'}</button></article> })}</div>
    </section>
  </>
}

export function ProfilePage() {
  const { posts } = useApp()
  const ownPosts = posts.filter((post) => post.handle === '@alexoliveira')
  return <>
    <PageHeader eyebrow="SEU ESPAÇO" title="Perfil" />
    <div className="profile-cover"><img src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1400&auto=format&fit=crop&q=85" alt="Montanhas e lago" /></div>
    <section className="profile-details"><div className="profile-avatar"><AvatarImage src={avatarAlex} alt="Alex Oliveira" size="large" /></div><button type="button" className="outline-button">Editar perfil</button>
      <h2>Alex Oliveira <BadgeCheck size={17} /></h2><span className="profile-handle">@alexoliveira</span><p>Produto digital, boas conversas e café sem pressa.</p>
      <div className="profile-meta"><span><MapPin size={15} /> São Paulo, Brasil</span><span><CalendarDays size={15} /> Desde maio de 2024</span></div>
      <div className="profile-stats"><span><strong>284</strong> seguindo</span><span><strong>1.208</strong> seguidores</span></div>
    </section>
    <div className="profile-tab">Publicações</div>
    {ownPosts.length ? ownPosts.map((post) => <PostCard key={post.id} post={post} />) : <div className="empty-state profile-empty"><span className="empty-monogram">T</span><strong>Seu primeiro post começa aqui.</strong><span>Compartilhe uma ideia com seu círculo.</span><Link to="/compose" className="inline-link">Escrever publicação <ArrowUpRight size={15} /></Link></div>}
  </>
}

const flaggedTerms = /\b(ameaç[ao]|violência|ódio|hate|kill|matar|ofensivo)\b/i

export function ComposePage() {
  const { publish } = useApp()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const flagged = flaggedTerms.test(text)
  const valid = text.trim().length > 0 && text.length <= 280 && !flagged
  return <>
    <PageHeader eyebrow="IDEIA NOVA" title="Escrever publicação" detail="Uma boa conversa pode começar com uma frase." />
    <form className="compose-form" onSubmit={async (event) => { event.preventDefault(); if (valid) { await publish(text.trim()); navigate('/') } }}>
      <div className="compose-author"><AvatarImage src={avatarAlex} alt="Alex Oliveira" /><strong>Alex Oliveira</strong><span>@alexoliveira</span></div>
      <textarea aria-label="O que está acontecendo?" autoFocus maxLength={320} value={text} onChange={(event) => setText(event.target.value)} placeholder="O que está acontecendo?" />
      <div className="audience-pill"><Users size={15} /> Todos podem responder</div>
      <div className={`moderation-box${flagged ? ' needs-review' : text ? ' approved' : ''}`}><strong>{flagged ? 'Revisão necessária' : text ? 'Tudo certo para publicar' : 'Moderação ativa'}</strong><span>{flagged ? 'Encontramos termos que podem violar as regras da comunidade. Revise o texto.' : text ? 'Não encontramos conteúdo que viole as regras da comunidade.' : 'Seu texto será analisado antes de ser publicado.'}</span><small>Análise demonstrativa no dispositivo</small></div>
      <div className="compose-footer"><span className={text.length > 280 ? 'over-limit' : ''}>{text.length}/280</span><button type="submit" className="publish-button" disabled={!valid}>Publicar</button></div>
    </form>
  </>
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const signup = mode === 'signup'
  const valid = email.includes('@') && password.length >= 6 && (!signup || name.trim().length > 1)
      return <main className="auth-page"><header className="auth-header"><Link to="/" className="brand"><span className="brand-symbol">T</span><span>Post</span></Link><div className="auth-header-actions"><span>Um espaço para boas ideias.</span><ThemeButton /></div></header>
    <section className="auth-layout"><div className="auth-art"><img src="https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=1400&auto=format&fit=crop&q=85" alt="Pessoas conversando ao ar livre" /><div className="auth-art-copy"><span>ENCONTROS QUE MOVEM</span><h1>Ideias boas ganham força quando circulam.</h1></div></div>
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); if (valid) navigate('/') }}><span className="eyebrow">{signup ? 'COMECE POR AQUI' : 'BEM-VINDO DE VOLTA'}</span><h2>{signup ? 'Crie seu espaço.' : 'Entre na conversa.'}</h2><p>{signup ? 'Seu próximo círculo começa com uma conta.' : 'Continue de onde sua conversa parou.'}</p>
        {signup && <label>Nome<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Como podemos chamar você?" /></label>}
        <label>E-mail<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" /></label>
        <label>Senha<input type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={signup ? 'Pelo menos 6 caracteres' : 'Sua senha'} /></label>
        <button type="submit" className="auth-submit" disabled={!valid}>{signup ? 'Criar conta' : 'Entrar'}</button>
        <div className="auth-switch">{signup ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'} <Link to={signup ? '/login' : '/signup'}>{signup ? 'Entrar' : 'Criar conta'}</Link></div>
      </form>
    </section><footer className="auth-footer">Sobre · Privacidade · Termos · © 2026 TPost</footer>
  </main>
}