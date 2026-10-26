import { describe, expect, it, vi } from 'vitest'
import * as api from '../src/api'
import { criarApiFalsa, SENHA } from './apiFalsa'

// Cliente HTTP (src/api.ts) contra a API falsa no formato do Laravel.

describe('cliente da API', () => {
  it('chama a URL com o prefixo /api e os headers JSON', async () => {
    const { fetchFalso } = criarApiFalsa()

    await api.login('anasouza', SENHA)

    expect(fetchFalso).toHaveBeenCalledWith('http://api.tpost.test/api/login', expect.objectContaining({ method: 'POST' }))
    const headers = fetchFalso.mock.calls[0][1]!.headers as Record<string, string>
    expect(headers.Accept).toBe('application/json')
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers.Authorization).toBeUndefined()
  })

  it('login guarda o token e as rotas protegidas mandam Bearer', async () => {
    const { chamadas } = criarApiFalsa()

    const usuario = await api.login('ana@tpost.com', SENHA)
    expect(usuario).toEqual({ id: 1, nome: 'Ana Souza', identificador_publico: 'anasouza', email: 'ana@tpost.com' })
    expect(api.getToken()).toMatch(/\|token1$/)

    await api.getProfile()
    expect(chamadas.at(-1)).toMatchObject({ metodo: 'GET', caminho: '/perfil', token: api.getToken() })
  })

  it('cadastro devolve o usuário já logado', async () => {
    criarApiFalsa()

    const usuario = await api.register({ nome: 'Gustavo', identificador_publico: 'gustavo', email: 'g@tpost.com', senha: SENHA, confirmacao_senha: SENHA })

    expect(usuario.identificador_publico).toBe('gustavo')
    expect((await api.getProfile()).email).toBe('g@tpost.com')
  })

  it('erro de validação (422) usa a primeira mensagem de errors', async () => {
    criarApiFalsa()

    await expect(api.register({ nome: 'X', identificador_publico: 'anasouza', email: 'ana@tpost.com', senha: SENHA, confirmacao_senha: SENHA }))
      .rejects.toMatchObject({ status: 422, message: 'Este identificador público já está em uso.' })
  })

  it('erro dos controllers usa { mensagem }', async () => {
    criarApiFalsa()

    await expect(api.login('anasouza', 'errada')).rejects.toMatchObject({ status: 401, message: 'E-mail, identificador ou senha inválidos.' })
  })

  it('401 numa rota protegida apaga o token e avisa a aplicação', async () => {
    criarApiFalsa()
    localStorage.setItem('tpost-token', '99|expirado')
    const aoExpirar = vi.fn()
    api.setUnauthorizedHandler(aoExpirar)

    await expect(api.getProfile()).rejects.toMatchObject({ status: 401, message: 'Sua sessão expirou. Entre novamente.' })
    expect(api.getToken()).toBeNull()
    expect(aoExpirar).toHaveBeenCalledOnce()
  })

  it('401 no login não dispara a expiração de sessão', async () => {
    criarApiFalsa()
    const aoExpirar = vi.fn()
    api.setUnauthorizedHandler(aoExpirar)

    await expect(api.login('anasouza', 'errada')).rejects.toThrow()
    expect(aoExpirar).not.toHaveBeenCalled()
  })

  it('sem rede vira mensagem amigável', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(api.login('a', 'b')).rejects.toMatchObject({ status: 0, message: 'Não foi possível conectar à API. Verifique sua conexão.' })
  })

  it('resposta que não é JSON vira erro genérico com o status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>erro</html>', { status: 502 })))

    await expect(api.login('a', 'b')).rejects.toMatchObject({ status: 502, message: 'Erro inesperado do servidor (502).' })
  })

  it('logout revoga no servidor e limpa o token mesmo se a chamada falhar', async () => {
    const { tokens } = criarApiFalsa()
    await api.login('anasouza', SENHA)
    expect(tokens.size).toBe(1)

    await api.logout()
    expect(tokens.size).toBe(0)
    expect(api.getToken()).toBeNull()

    localStorage.setItem('tpost-token', '1|qualquer')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await api.logout()
    expect(api.getToken()).toBeNull()
  })

  it('amizades: enviar, listar recebidas, aceitar e listar amigos', async () => {
    criarApiFalsa()
    const ana = await api.login('anasouza', SENHA)

    const [pedido] = await api.listFriendRequests()
    expect(pedido.solicitante?.name).toBe('Diego Rocha')

    await api.acceptFriendRequest(pedido.id)
    const amigos = (await api.listFriends()).map((amizade) => api.friendOf(amizade, ana)?.name)
    expect(amigos).toEqual(['Bruno Lima', 'Diego Rocha', 'Carla Mendes', 'Elisa Prado'])

    await expect(api.sendFriendRequest(2)).rejects.toMatchObject({ status: 409 })
  })

  it('feed: só próprios e de amigos, mais recentes primeiro, convertidos para a tela', async () => {
    criarApiFalsa()
    await api.login('anasouza', SENHA)

    const feed = await api.getFeed()

    expect(feed.items.map((post) => post.autor.usuario)).toEqual(['brunolima', 'carlamendes', 'carlamendes', 'elisaprado', 'anasouza'])
    expect(feed.items[0]).toMatchObject({ conteudo: 'Pôr do sol de hoje no campus ficou incrível.', midia: { tipo: 'imagem' }, comentarios: 2, curtido_por_mim: false })
    expect(feed.items[2].midia?.tipo).toBe('video')
    expect(feed).toMatchObject({ page: 1, hasMore: false })
  })

  it('curtida idempotente devolve o total do back', async () => {
    criarApiFalsa()
    await api.login('anasouza', SENHA)

    expect(await api.like(2)).toMatchObject({ curtidas: 46, curtido_por_mim: true })
    expect(await api.like(2)).toMatchObject({ curtidas: 46, curtido_por_mim: true })
    expect(await api.unlike(2)).toMatchObject({ curtidas: 45, curtido_por_mim: false })
  })

  it('publicação com foto vai em multipart (conteudo + imagem)', async () => {
    const { chamadas } = criarApiFalsa()
    await api.login('anasouza', SENHA)

    const post = await api.createPost('Com foto', { tipo: 'imagem', file: new File(['png'], 'foto.png', { type: 'image/png' }) })

    expect(post).toMatchObject({ conteudo: 'Com foto', midia: { tipo: 'imagem' } })
    const envio = chamadas.find((c) => c.caminho === '/publicacoes')!
    expect((envio.corpo as { imagem: File }).imagem.name).toBe('foto.png')
  })

  it('conversa: mensagens das mais recentes para as mais antigas, e "de_mim" pelo remetente', async () => {
    criarApiFalsa()
    await api.login('anasouza', SENHA)

    const { participante, messages } = await api.getConversation(2)

    expect(participante.nome).toBe('Bruno Lima')
    expect(messages.items[0]).toMatchObject({ conteudo: 'Leva o livro de cálculo!', de_mim: false })
    expect(messages.items.at(-1)).toMatchObject({ conteudo: 'Oi Bruno! Você vai à aula de hoje?', de_mim: true })
    await expect(api.sendMessage(4, 'oi')).rejects.toMatchObject({ status: 403, message: 'Você só pode enviar mensagens para seus amigos.' })
  })

  it('moderação: 403 com "bloqueado" vira ApiError.blocked; outro 403 não', async () => {
    criarApiFalsa()
    await api.login('anasouza', SENHA)

    const erro = await api.createPost('vou te matar').catch((reason) => reason)
    expect(api.isBlocked(erro)).toBe(true)
    expect(erro).toMatchObject({ status: 403, blocked: true, message: 'Sua publicação não foi enviada porque viola as regras da comunidade.' })

    const comentario = await api.addComment(1, 'kill').catch((reason) => reason)
    expect(comentario).toMatchObject({ status: 403, blocked: true, message: 'Seu comentário não foi enviado porque viola as regras da comunidade.' })

    const amigos = await api.sendMessage(4, 'oi').catch((reason) => reason)
    expect(api.isBlocked(amigos)).toBe(false)
    await expect(api.createPost('Bom dia!')).resolves.toMatchObject({ conteudo: 'Bom dia!' })
  })

  it('atualiza o perfil', async () => {
    criarApiFalsa()
    await api.login('anasouza', SENHA)

    expect(await api.updateProfile({ nome: 'Ana S.' })).toMatchObject({ nome: 'Ana S.', identificador_publico: 'anasouza' })
  })
})

describe('modo demonstração (sem VITE_API_URL)', () => {
  it('o servidor de demonstração responde no formato do back, sem tocar na rede', async () => {
    vi.stubEnv('VITE_API_URL', '')
    vi.resetModules()
    const fetchEspiao = vi.fn()
    vi.stubGlobal('fetch', fetchEspiao)

    const demo = await import('../src/api')

    expect(demo.hasApi).toBe(false)
    await expect(demo.getProfile()).rejects.toMatchObject({ status: 401 })
    await demo.login('anasouza', '12345678')
    expect((await demo.getProfile()).curso).toBe('Direito')
    expect((await demo.getFeed()).items.length).toBeGreaterThan(0)
    expect(fetchEspiao).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })
})
