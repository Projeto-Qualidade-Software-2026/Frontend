import { ArrowUpRight, Mail, Search, Sparkles, UserPlus, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AvatarImage, PageHeader, PostCard, ThemeButton } from './components'
import { categories, suggestedPeople, topics } from './data'
import * as api from './api'
import { useApp } from './useApp'

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Algo deu errado. Tente novamente.'
}

export function FeedPage() {
  const { posts, following, user } = useApp()
  const [tab, setTab] = useState<'Para você' | 'Seguindo'>('Para você')
  const feedPosts = tab === 'Para você' ? posts : posts.filter((post) => following.includes(post.handle))
  const name = user?.nome ?? ''
  return <>
    <PageHeader eyebrow="SEU CÍRCULO" title="O pulso do dia" detail="Ideias boas começam com conversas melhores." />
    <p className="data-mode-note">{api.hasApi ? 'API conectada · o feed ainda é demonstrativo (publicações não estão na API)' : 'Modo demonstração · dados locais'}</p>
    <div className="feed-switch" role="tablist" aria-label="Tipo de feed">
      {(['Para você', 'Seguindo'] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'selected' : ''} type="button" onClick={() => setTab(item)}>{item}</button>)}
    </div>
    <Link to="/compose" className="feed-composer"><AvatarImage src="" alt={name} /><span>Compartilhe uma ideia com seu círculo…</span><span className="composer-arrow"><ArrowUpRight size={17} /></span></Link>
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

// Amizades reais (GET /amizades, GET /amizades/solicitacoes, POST /amizades e /aceitar).
function useFriendships() {
  const { user, setFollowing } = useApp()
  const [friends, setFriends] = useState<api.Friendship[]>([])
  const [requests, setRequests] = useState<api.Friendship[]>([])
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    if (!api.hasApi || !user) return Promise.resolve()
    return Promise.all([api.listFriends(), api.listFriendRequests()]).then(([accepted, pending]) => {
      setFriends(accepted)
      setRequests(pending)
      // A aba "Seguindo" do feed mostra quem é amigo.
      setFollowing(accepted.map((friendship) => `@${api.friendOf(friendship, user)?.identificador_publico}`))
    }, (reason) => setError(errorText(reason)))
  }, [user, setFollowing])

  useEffect(() => { reload() }, [reload])
  return { friends, requests, error, setError, reload }
}

export function FriendsPage() {
  const { following, toggleFollow, user } = useApp()
  const { friends, requests, error, setError, reload } = useFriendships()
  const [friendId, setFriendId] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  if (!api.hasApi) return <>
    <PageHeader eyebrow="GENTE BOA, IDEIAS BOAS" title="Encontre seu círculo" detail="Siga pessoas que fazem seus dias renderem conversa." />
    <p className="data-mode-note">Modo demonstração · configure VITE_API_URL para usar as amizades da API</p>
    <section className="friends-section"><div className="section-heading"><div><h2>Pessoas para conhecer</h2><p>Escolhidas a partir dos seus interesses</p></div><Users size={20} /></div>
      <div className="people-list">{suggestedPeople.map((person) => { const isFollowing = following.includes(person.handle); return <article key={person.handle} className="person-card"><AvatarImage src={person.avatar} alt={person.name} size="large" /><div className="person-details"><div className="person-title"><strong>{person.name}</strong><span>{person.handle}</span></div><p>{person.bio}</p><small>{person.mutual}</small></div><button type="button" className={isFollowing ? 'follow-button following' : 'follow-button'} onClick={() => toggleFollow(person.handle)}>{isFollowing ? 'Seguindo' : 'Seguir'}</button></article> })}</div>
    </section>
  </>

  const run = async (action: () => Promise<unknown>, success: string) => {
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice(success)
      await reload()
      return true
    } catch (reason) {
      setError(errorText(reason))
      return false
    }
  }

  const sendRequest = async () => {
    const id = Number(friendId)
    if (!Number.isInteger(id) || id <= 0) { setError('Informe o ID numérico do usuário.'); return }
    if (await run(() => api.sendFriendRequest(id), 'Solicitação de amizade enviada.')) setFriendId('')
  }

  return <>
    <PageHeader eyebrow="GENTE BOA, IDEIAS BOAS" title="Encontre seu círculo" detail="Amizades começam com uma solicitação." />
    <section className="friends-section">
      <div className="section-heading"><div><h2>Adicionar amigo</h2><p>Seu ID é <strong>{user?.id}</strong>. Compartilhe para receber solicitações.</p></div><UserPlus size={20} /></div>
      {/* O back ainda não tem busca de usuários: a solicitação vai pelo ID. */}
      <form className="inline-form" onSubmit={(event) => { event.preventDefault(); sendRequest() }}>
        <input inputMode="numeric" aria-label="ID do usuário" placeholder="ID do usuário" value={friendId} onChange={(event) => setFriendId(event.target.value)} />
        <button type="submit" className="follow-button" disabled={!friendId.trim()}>Enviar</button>
      </form>
      {notice && <p className="form-notice">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
    {requests.length > 0 && <section className="friends-section"><div className="section-heading"><div><h2>Solicitações recebidas</h2><p>{requests.length} aguardando resposta</p></div><Mail size={20} /></div>
      <div className="people-list">{requests.map((request) => <article key={request.id} className="person-card"><AvatarImage src="" alt={request.solicitante?.name ?? 'Usuário'} size="large" /><div className="person-details"><div className="person-title"><strong>{request.solicitante?.name}</strong><span>@{request.solicitante?.identificador_publico}</span></div></div><button type="button" className="follow-button" onClick={() => run(() => api.acceptFriendRequest(request.id), 'Solicitação aceita.')}>Aceitar</button></article>)}</div>
    </section>}
    <section className="friends-section"><div className="section-heading"><div><h2>Seus amigos</h2><p>{friends.length} {friends.length === 1 ? 'amizade' : 'amizades'}</p></div><Users size={20} /></div>
      {friends.length ? <div className="people-list">{friends.map((friendship) => { const friend = user ? api.friendOf(friendship, user) : undefined; return <article key={friendship.id} className="person-card"><AvatarImage src="" alt={friend?.name ?? 'Usuário'} size="large" /><div className="person-details"><div className="person-title"><strong>{friend?.name}</strong><span>@{friend?.identificador_publico}</span></div><small>ID {friend?.id}</small></div><span className="follow-button following">Amigos</span></article> })}</div> : <div className="empty-state"><Users size={23} /><strong>Nenhuma amizade ainda.</strong><span>Envie uma solicitação pelo ID de um colega.</span></div>}
    </section>
  </>
}

export function ProfilePage() {
  const { posts, user, updateProfile, logout } = useApp()
  const { friends } = useFriendships()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [handle, setHandle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  if (!user) return null
  const ownPosts = posts.filter((post) => post.handle === `@${user.identificador_publico}`)

  const startEditing = () => { setName(user.nome); setHandle(user.identificador_publico); setError(null); setEditing(true) }
  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await updateProfile({ nome: name.trim(), identificador_publico: handle.trim() })
      setEditing(false)
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setSaving(false)
    }
  }

  return <>
    <PageHeader eyebrow="SEU ESPAÇO" title="Perfil" />
    <div className="profile-cover"><img src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1400&auto=format&fit=crop&q=85" alt="Montanhas e lago" /></div>
    <section className="profile-details"><div className="profile-avatar"><AvatarImage src="" alt={user.nome} size="large" /></div>
      {editing ? <form className="profile-edit" onSubmit={(event) => { event.preventDefault(); save() }}>
        <label>Nome<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Identificador público<input value={handle} onChange={(event) => setHandle(event.target.value)} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="profile-edit-actions"><button type="button" className="outline-button" onClick={() => setEditing(false)}>Cancelar</button><button type="submit" className="follow-button" disabled={saving || !name.trim() || !handle.trim()}>{saving ? 'Salvando…' : 'Salvar'}</button></div>
      </form> : <>
        <button type="button" className="outline-button" onClick={startEditing}>Editar perfil</button>
        <h2>{user.nome}</h2><span className="profile-handle">@{user.identificador_publico}</span>
        <div className="profile-meta">{user.email && <span><Mail size={15} /> {user.email}</span>}<span>ID {user.id}</span></div>
        <div className="profile-stats"><span><strong>{friends.length}</strong> {friends.length === 1 ? 'amigo' : 'amigos'}</span><button type="button" className="text-action" onClick={async () => { await logout(); navigate('/login') }}>Sair</button></div>
      </>}
    </section>
    <div className="profile-tab">Publicações</div>
    {ownPosts.length ? ownPosts.map((post) => <PostCard key={post.id} post={post} />) : <div className="empty-state profile-empty"><span className="empty-monogram">T</span><strong>Seu primeiro post começa aqui.</strong><span>Compartilhe uma ideia com seu círculo.</span><Link to="/compose" className="inline-link">Escrever publicação <ArrowUpRight size={15} /></Link></div>}
  </>
}

const flaggedTerms = /\b(ameaç[ao]|violência|ódio|hate|kill|matar|ofensivo)\b/i

export function ComposePage() {
  const { publish, user } = useApp()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const flagged = flaggedTerms.test(text)
  const valid = text.trim().length > 0 && text.length <= 280 && !flagged
  const name = user?.nome ?? ''
  return <>
    <PageHeader eyebrow="IDEIA NOVA" title="Escrever publicação" detail="Uma boa conversa pode começar com uma frase." />
    <form className="compose-form" onSubmit={async (event) => { event.preventDefault(); if (valid) { await publish(text.trim()); navigate('/') } }}>
      <div className="compose-author"><AvatarImage src="" alt={name} /><strong>{name}</strong><span>@{user?.identificador_publico}</span></div>
      <textarea aria-label="O que está acontecendo?" autoFocus maxLength={320} value={text} onChange={(event) => setText(event.target.value)} placeholder="O que está acontecendo?" />
      <div className="audience-pill"><Users size={15} /> Todos podem responder</div>
      <div className={`moderation-box${flagged ? ' needs-review' : text ? ' approved' : ''}`}><strong>{flagged ? 'Revisão necessária' : text ? 'Tudo certo para publicar' : 'Moderação ativa'}</strong><span>{flagged ? 'Encontramos termos que podem violar as regras da comunidade. Revise o texto.' : text ? 'Não encontramos conteúdo que viole as regras da comunidade.' : 'Seu texto será analisado antes de ser publicado.'}</span><small>Análise demonstrativa no dispositivo · a publicação fica só nesta sessão</small></div>
      <div className="compose-footer"><span className={text.length > 280 ? 'over-limit' : ''}>{text.length}/280</span><button type="submit" className="publish-button" disabled={!valid}>Publicar</button></div>
    </form>
  </>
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

  return <main className="auth-page"><header className="auth-header"><Link to="/" className="brand"><span className="brand-symbol">T</span><span>Post</span></Link><div className="auth-header-actions"><span>Um espaço para boas ideias.</span><ThemeButton /></div></header>
    <section className="auth-layout"><div className="auth-art"><img src="https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=1400&auto=format&fit=crop&q=85" alt="Pessoas conversando ao ar livre" /><div className="auth-art-copy"><span>ENCONTROS QUE MOVEM</span><h1>Ideias boas ganham força quando circulam.</h1></div></div>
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
        {!api.hasApi && <p className="form-notice">Modo demonstração: sem VITE_API_URL, qualquer login entra com dados locais.</p>}
      </form>
    </section><footer className="auth-footer">Sobre · Privacidade · Termos · © 2026 TPost</footer>
  </main>
}
