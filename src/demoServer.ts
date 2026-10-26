import { DEMO_PASSWORD, demoComments, demoFriendships, demoMessages, demoNews, demoNotifications, demoPosts, demoUsers, type DemoUser } from './data'

// Servidor de demonstração: responde às mesmas rotas do back (Laravel, routes/api.php) e no
// mesmo formato JSON dos controllers, com os dados de data.ts em memória. É usado quando não
// há VITE_API_URL e nos testes. As regras repetem as do back: feed só de amigos aceitos e do
// próprio usuário, mensagens só entre amigos, notificações geradas pelas ações, paginação
// do Laravel (data, current_page, last_page...) e as mesmas mensagens de erro.

export type DemoResponse = { status: number; body: unknown }
type Body = Record<string, unknown>

const TEXTOS: Record<string, string> = {
  curtida: 'curtiu sua publicação.',
  comentario: 'comentou sua publicação.',
  amizade_solicitada: 'enviou uma solicitação de amizade.',
  amizade_aceita: 'aceitou sua solicitação de amizade.',
}

// "IA" do modo demonstração: recusa estes termos como o back recusa o que a moderação bloqueia (403).
const termosBloqueados = /\b(vou te matar|ameaç[ao]|ódio|kill|ofensivo)\b/i
const bloqueado = (origem: 'publicacao' | 'comentario', texto: string) => termosBloqueados.test(texto)
  ? json({ mensagem: `${origem === 'publicacao' ? 'Sua publicação não foi enviada' : 'Seu comentário não foi enviado'} porque viola as regras da comunidade.`, bloqueado: true, origem }, 403)
  : null

const agora = () => new Date().toISOString()
const json = (body: unknown, status = 200): DemoResponse => ({ status, body })
const mensagem = (texto: string, status: number) => json({ mensagem: texto }, status)
const validacao = (errors: Record<string, string[]>) => json({ message: Object.values(errors)[0][0], errors }, 422)

// Endereço para mostrar o arquivo enviado nesta sessão (no back, é a URL do disco público).
function urlDoArquivo(arquivo: File) {
  return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(arquivo) : `blob:demo/${arquivo.name}`
}

export function createDemoServer() {
  const db = {
    usuarios: demoUsers(),
    amizades: demoFriendships(),
    publicacoes: demoPosts(),
    comentarios: demoComments(),
    notificacoes: demoNotifications(),
    mensagens: demoMessages(),
    noticias: demoNews(),
    tokens: new Map<string, number>(),
  }
  let proximoToken = 1
  const proximoId = (lista: { id: number }[]) => Math.max(0, ...lista.map((item) => item.id)) + 1

  const usuario = (id: number) => db.usuarios.find((u) => u.id === id)
  const publico = (u: DemoUser) => ({ id: u.id, nome: u.nome, identificador_publico: u.identificador_publico, email: u.email })
  const perfil = (u: DemoUser) => ({ ...publico(u), curso: u.curso, ano: u.ano, bio: u.bio, avatar_url: u.avatar_url })
  // Usuário como vem nas relações (usuario, solicitante, autor...): "name", sem e-mail.
  const autor = (id: number) => { const u = usuario(id)!; return { id: u.id, name: u.nome, identificador_publico: u.identificador_publico, curso: u.curso, avatar_url: u.avatar_url } }
  const emitirToken = (id: number) => { const token = `${proximoToken++}|token${id}`; db.tokens.set(token, id); return token }

  const entre = (a: number, b: number) => db.amizades.find((x) => (x.solicitante_id === a && x.destinatario_id === b) || (x.solicitante_id === b && x.destinatario_id === a))
  const amigosDe = (id: number) => db.amizades.filter((x) => x.status === 'aceita' && (x.solicitante_id === id || x.destinatario_id === id)).map((x) => (x.solicitante_id === id ? x.destinatario_id : x.solicitante_id))
  const podeVer = (visitante: number, dono: number) => visitante === dono || entre(visitante, dono)?.status === 'aceita'
  const relacao = (visitante: number, outro: number) => {
    if (visitante === outro) return 'eu_mesmo'
    const amizade = entre(visitante, outro)
    if (!amizade) return 'nenhuma'
    if (amizade.status === 'aceita') return 'aceita'
    return amizade.solicitante_id === visitante ? 'pendente_enviada' : 'pendente_recebida'
  }
  const comRelacao = (visitante: number, id: number) => ({ ...autor(id), amizade: relacao(visitante, id), amizade_id: entre(visitante, id)?.id ?? null })

  const notificar = (para: number, de: number, tipo: string, publicacao_id: number | null = null) => {
    if (para !== de) db.notificacoes.push({ id: proximoId(db.notificacoes), usuario_id: para, autor_id: de, tipo, publicacao_id, lida_em: null, criado_em: agora() })
  }

  function paginar<T>(itens: T[], pagina: number, porPagina: number) {
    const last_page = Math.max(1, Math.ceil(itens.length / porPagina))
    const current_page = Math.min(Math.max(1, pagina || 1), last_page)
    const data = itens.slice((current_page - 1) * porPagina, current_page * porPagina)
    return { current_page, data, last_page, per_page: porPagina, total: itens.length, from: data.length ? (current_page - 1) * porPagina + 1 : null, to: data.length ? (current_page - 1) * porPagina + data.length : null }
  }

  const recentes = <T extends { criado_em: string; id: number }>(a: T, b: T) => b.criado_em.localeCompare(a.criado_em) || b.id - a.id

  const publicacao = (p: (typeof db.publicacoes)[number], visitante: number) => ({
    id: p.id, usuario_id: p.usuario_id, conteudo: p.conteudo, imagem_url: p.imagem_url, video_url: p.video_url,
    created_at: p.criado_em, updated_at: p.criado_em,
    curtidas_count: p.curtidas_base + p.curtido_por.length,
    comentarios_count: db.comentarios.filter((c) => c.publicacao_id === p.id).length,
    repostagens_count: 0,
    curtido_por_mim: p.curtido_por.includes(visitante),
    usuario: autor(p.usuario_id),
  })
  const comentario = (c: (typeof db.comentarios)[number]) => ({ id: c.id, usuario_id: c.usuario_id, publicacao_id: c.publicacao_id, conteudo: c.conteudo, created_at: c.criado_em, usuario: autor(c.usuario_id) })
  const mensagemJson = (m: (typeof db.mensagens)[number]) => ({ id: m.id, remetente_id: m.remetente_id, destinatario_id: m.destinatario_id, conteudo: m.conteudo, imagem_url: m.imagem_url, lida_em: m.lida_em, created_at: m.criado_em })
  const amizadeJson = (a: (typeof db.amizades)[number], incluir: ('solicitante' | 'destinatario')[] = []) => ({
    id: a.id, solicitante_id: a.solicitante_id, destinatario_id: a.destinatario_id, status: a.status, created_at: a.criado_em, updated_at: a.criado_em,
    ...(incluir.includes('solicitante') ? { solicitante: autor(a.solicitante_id) } : {}),
    ...(incluir.includes('destinatario') ? { destinatario: autor(a.destinatario_id) } : {}),
  })

  function handle(metodo: string, endereco: string, corpoBruto: Body | FormData | undefined, token: string | null): DemoResponse {
    const [caminho, busca = ''] = endereco.split('?')
    const query = new URLSearchParams(busca)
    const pagina = Number(query.get('page')) || 1
    const corpo: Body = corpoBruto instanceof FormData ? Object.fromEntries(corpoBruto) : corpoBruto ?? {}
    const rota = (verbo: string, padrao: RegExp) => (metodo === verbo ? caminho.match(padrao) : null)

    if (metodo === 'POST' && caminho === '/login') {
      const errors: Record<string, string[]> = {}
      if (!corpo.login) errors.login = ['Informe seu e-mail ou identificador público.']
      if (!corpo.senha) errors.senha = ['O campo senha é obrigatório.']
      if (Object.keys(errors).length) return validacao(errors)
      const u = db.usuarios.find((x) => x.email === corpo.login || x.identificador_publico === corpo.login)
      if (!u || u.senha !== corpo.senha) return mensagem('E-mail, identificador ou senha inválidos.', 401)
      return json({ mensagem: 'Login realizado com sucesso.', usuario: publico(u), token: emitirToken(u.id) })
    }
    if (metodo === 'POST' && caminho === '/register') {
      const errors: Record<string, string[]> = {}
      if (!corpo.nome) errors.nome = ['O campo nome é obrigatório.']
      if (!corpo.identificador_publico) errors.identificador_publico = ['O identificador público é obrigatório.']
      else if (db.usuarios.some((x) => x.identificador_publico === corpo.identificador_publico)) errors.identificador_publico = ['Este identificador público já está em uso.']
      if (db.usuarios.some((x) => x.email === corpo.email)) errors.email = ['Este e-mail já está cadastrado.']
      if (String(corpo.senha ?? '').length < 8) errors.senha = ['A senha deve ter pelo menos 8 caracteres.']
      else if (corpo.senha !== corpo.confirmacao_senha) errors.senha = ['A confirmação da senha não corresponde.']
      if (Object.keys(errors).length) return validacao(errors)
      const novo: DemoUser = { id: proximoId(db.usuarios), nome: String(corpo.nome), identificador_publico: String(corpo.identificador_publico), email: String(corpo.email), senha: String(corpo.senha), curso: null, ano: null, bio: null, avatar_url: null, criado_em: agora() }
      db.usuarios.push(novo)
      return json({ mensagem: 'Usuário cadastrado com sucesso.', usuario: publico(novo), token: emitirToken(novo.id) }, 201)
    }

    // Daqui para baixo: rotas com auth:sanctum.
    const euId = token ? db.tokens.get(token) : undefined
    const eu = euId ? usuario(euId) : undefined
    if (!eu) return json({ message: 'Unauthenticated.' }, 401)

    // ---------- Sessão e perfil ----------
    if (metodo === 'POST' && caminho === '/logout') { db.tokens.delete(token!); return mensagem('Logout realizado com sucesso.', 200) }
    if (metodo === 'GET' && caminho === '/perfil') return json({ usuario: perfil(eu) })
    if (metodo === 'PUT' && caminho === '/perfil') {
      if ('nome' in corpo && !corpo.nome) return validacao({ nome: ['O campo nome é obrigatório.'] })
      if (db.usuarios.some((x) => x.identificador_publico === corpo.identificador_publico && x.id !== eu.id)) return validacao({ identificador_publico: ['Este identificador público já está em uso.'] })
      if (typeof corpo.bio === 'string' && corpo.bio.length > 160) return validacao({ bio: ['A bio não pode ultrapassar 160 caracteres.'] })
      if (typeof corpo.nome === 'string') eu.nome = corpo.nome
      if (typeof corpo.identificador_publico === 'string') eu.identificador_publico = corpo.identificador_publico
      for (const campo of ['curso', 'ano', 'bio'] as const) if (campo in corpo) eu[campo] = (corpo[campo] as string | null) || null
      return json({ mensagem: 'Perfil atualizado com sucesso.', usuario: perfil(eu) })
    }
    if (metodo === 'POST' && caminho === '/perfil/foto') {
      const foto = corpo.foto
      if (!(foto instanceof File)) return validacao({ foto: ['Envie uma foto.'] })
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(foto.type)) return validacao({ foto: ['A foto deve ser JPG, PNG ou WEBP.'] })
      eu.avatar_url = urlDoArquivo(foto)
      return json({ mensagem: 'Foto atualizada com sucesso.', usuario: perfil(eu) })
    }

    // ---------- Usuários ----------
    if (metodo === 'GET' && caminho === '/usuarios') {
      const termo = (query.get('busca') ?? '').trim().replace(/^@+/, '').toLowerCase()
      if (!termo) return validacao({ busca: ['Informe o @ ou o nome para buscar.'] })
      const ordem = (u: DemoUser) => { const h = u.identificador_publico.toLowerCase(); return h === termo ? 0 : h.startsWith(termo) ? 1 : 2 }
      const achados = db.usuarios
        .filter((u) => `${u.identificador_publico} ${u.nome}`.toLowerCase().includes(termo))
        .sort((a, b) => ordem(a) - ordem(b) || a.identificador_publico.localeCompare(b.identificador_publico))
      const resultado = paginar(achados, pagina, 20)
      return json({ ...resultado, data: resultado.data.map((u) => comRelacao(eu.id, u.id)) })
    }
    if (metodo === 'GET' && caminho === '/usuarios/sugestoes') {
      const sugestoes = db.usuarios.filter((u) => u.id !== eu.id && !entre(eu.id, u.id)).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, 3)
      return json({ usuarios: sugestoes.map((u) => comRelacao(eu.id, u.id)) })
    }
    const perfilDe = rota('GET', /^\/usuarios\/([^/]+)$/)
    if (perfilDe) {
      const u = db.usuarios.find((x) => x.identificador_publico === decodeURIComponent(perfilDe[1]))
      if (!u) return mensagem('Usuário não encontrado.', 404)
      return json({ usuario: {
        id: u.id, nome: u.nome, identificador_publico: u.identificador_publico, curso: u.curso, ano: u.ano, bio: u.bio, avatar_url: u.avatar_url,
        total_publicacoes: db.publicacoes.filter((p) => p.usuario_id === u.id).length, total_amigos: amigosDe(u.id).length,
        amizade: relacao(eu.id, u.id), amizade_id: entre(eu.id, u.id)?.id ?? null,
      } })
    }
    const postsDe = rota('GET', /^\/usuarios\/([^/]+)\/publicacoes$/)
    if (postsDe) {
      const u = db.usuarios.find((x) => x.identificador_publico === decodeURIComponent(postsDe[1]))
      if (!u) return mensagem('Usuário não encontrado.', 404)
      if (!podeVer(eu.id, u.id)) return mensagem('Apenas amigos podem ver as publicações deste usuário.', 403)
      const resultado = paginar(db.publicacoes.filter((p) => p.usuario_id === u.id).sort(recentes), pagina, 20)
      return json({ ...resultado, data: resultado.data.map((p) => publicacao(p, eu.id)) })
    }

    // ---------- Amizades ----------
    if (metodo === 'GET' && caminho === '/amizades') {
      const lista = db.amizades.filter((a) => a.status === 'aceita' && (a.solicitante_id === eu.id || a.destinatario_id === eu.id))
      return json({ amizades: lista.map((a) => amizadeJson(a, ['solicitante', 'destinatario'])) })
    }
    if (metodo === 'GET' && caminho === '/amizades/solicitacoes') return json({ solicitacoes: db.amizades.filter((a) => a.status === 'pendente' && a.destinatario_id === eu.id).map((a) => amizadeJson(a, ['solicitante'])) })
    if (metodo === 'GET' && caminho === '/amizades/enviadas') return json({ solicitacoes: db.amizades.filter((a) => a.status === 'pendente' && a.solicitante_id === eu.id).map((a) => amizadeJson(a, ['destinatario'])) })
    if (metodo === 'POST' && caminho === '/amizades') {
      const para = Number(corpo.destinatario_id)
      if (!usuario(para)) return validacao({ destinatario_id: ['The selected destinatario id is invalid.'] })
      if (para === eu.id) return mensagem('Você não pode enviar uma solicitação para si mesmo.', 422)
      if (entre(eu.id, para)) return mensagem('Já existe uma solicitação ou amizade entre esses usuários.', 409)
      const nova = { id: proximoId(db.amizades), solicitante_id: eu.id, destinatario_id: para, status: 'pendente' as const, criado_em: agora() }
      db.amizades.push(nova)
      notificar(para, eu.id, 'amizade_solicitada')
      return json({ mensagem: 'Solicitação de amizade enviada.', amizade: amizadeJson(nova) }, 201)
    }
    const aceitar = rota('POST', /^\/amizades\/(\d+)\/aceitar$/)
    if (aceitar) {
      const a = db.amizades.find((x) => x.id === Number(aceitar[1]) && x.destinatario_id === eu.id && x.status === 'pendente')
      if (!a) return mensagem('Solicitação não encontrada ou não pode ser aceita.', 404)
      a.status = 'aceita'
      notificar(a.solicitante_id, eu.id, 'amizade_aceita')
      return json({ mensagem: 'Solicitação de amizade aceita.', amizade: amizadeJson(a) })
    }
    // Recusar ou cancelar apaga a solicitação e o aviso que ela gerou.
    const apagarSolicitacao = (a: (typeof db.amizades)[number]) => {
      db.notificacoes = db.notificacoes.filter((n) => !(n.usuario_id === a.destinatario_id && n.autor_id === a.solicitante_id && n.tipo === 'amizade_solicitada'))
      db.amizades = db.amizades.filter((x) => x !== a)
    }
    const recusar = rota('POST', /^\/amizades\/(\d+)\/recusar$/)
    if (recusar) {
      const a = db.amizades.find((x) => x.id === Number(recusar[1]) && x.destinatario_id === eu.id && x.status === 'pendente')
      if (!a) return mensagem('Solicitação não encontrada ou não pode ser recusada.', 404)
      apagarSolicitacao(a)
      return mensagem('Solicitação de amizade recusada.', 200)
    }
    const remover = rota('DELETE', /^\/amizades\/(\d+)$/)
    if (remover) {
      const a = db.amizades.find((x) => x.id === Number(remover[1]) && (x.solicitante_id === eu.id || x.destinatario_id === eu.id))
      if (!a) return mensagem('Amizade ou solicitação não encontrada.', 404)
      if (a.status === 'aceita') { db.amizades = db.amizades.filter((x) => x !== a); return mensagem('Amizade desfeita.', 200) }
      if (a.solicitante_id !== eu.id) return mensagem('Só quem enviou a solicitação pode cancelá-la. Para não aceitar, recuse.', 403)
      apagarSolicitacao(a)
      return mensagem('Solicitação de amizade cancelada.', 200)
    }

    // ---------- Publicações ----------
    if (metodo === 'GET' && caminho === '/feed') {
      const permitidos = [eu.id, ...amigosDe(eu.id)]
      const resultado = paginar(db.publicacoes.filter((p) => permitidos.includes(p.usuario_id)).sort(recentes), pagina, 20)
      return json({ ...resultado, data: resultado.data.map((p) => publicacao(p, eu.id)) })
    }
    if (metodo === 'POST' && caminho === '/publicacoes') {
      const conteudo = typeof corpo.conteudo === 'string' ? corpo.conteudo : ''
      if (!conteudo) return validacao({ conteudo: ['The conteudo field is required.'] })
      if (conteudo.length > 280) return validacao({ conteudo: ['The conteudo field must not be greater than 280 characters.'] })
      const recusada = bloqueado('publicacao', conteudo)
      if (recusada) return recusada
      const imagem = corpo.imagem instanceof File ? corpo.imagem : null
      const video = corpo.video instanceof File ? corpo.video : null
      if (imagem && video) return validacao({ imagem: ['Envie uma imagem ou um vídeo, não os dois.'] })
      if (video && !['video/mp4', 'video/webm', 'video/quicktime'].includes(video.type)) return validacao({ video: ['O vídeo deve ser MP4, WEBM ou MOV.'] })
      const nova = { id: proximoId(db.publicacoes), usuario_id: eu.id, conteudo, imagem_url: imagem ? urlDoArquivo(imagem) : null, video_url: video ? urlDoArquivo(video) : null, criado_em: agora(), curtidas_base: 0, curtido_por: [] }
      db.publicacoes.push(nova)
      return json({ mensagem: 'Publicação criada com sucesso.', publicacao: publicacao(nova, eu.id) }, 201)
    }
    const umaPublicacao = caminho.match(/^\/publicacoes\/(\d+)(\/curtida|\/comentarios)?$/)
    if (umaPublicacao) {
      const p = db.publicacoes.find((x) => x.id === Number(umaPublicacao[1]))
      if (!p) return json({ message: 'No query results for model [App\\Models\\Publicacao].' }, 404)
      const sufixo = umaPublicacao[2]
      if (!sufixo && metodo === 'GET') {
        if (!podeVer(eu.id, p.usuario_id)) return mensagem('Apenas o autor e os amigos dele podem ver esta publicação.', 403)
        return json({ publicacao: publicacao(p, eu.id) })
      }
      if (!sufixo && metodo === 'DELETE') {
        if (p.usuario_id !== eu.id) return mensagem('Você só pode apagar as suas publicações.', 403)
        db.publicacoes = db.publicacoes.filter((x) => x !== p)
        db.comentarios = db.comentarios.filter((c) => c.publicacao_id !== p.id)
        db.notificacoes = db.notificacoes.filter((n) => n.publicacao_id !== p.id)
        return mensagem('Publicação apagada.', 200)
      }
      if (sufixo === '/curtida' && (metodo === 'PUT' || metodo === 'DELETE')) {
        const jaCurtiu = p.curtido_por.includes(eu.id)
        if (metodo === 'PUT' && !jaCurtiu) { p.curtido_por.push(eu.id); notificar(p.usuario_id, eu.id, 'curtida', p.id) }
        if (metodo === 'DELETE') p.curtido_por = p.curtido_por.filter((id) => id !== eu.id)
        return json({ mensagem: metodo === 'PUT' ? 'Publicação curtida.' : 'Curtida removida.', curtidas: p.curtidas_base + p.curtido_por.length, curtido_por_mim: metodo === 'PUT' })
      }
      if (sufixo === '/comentarios' && metodo === 'GET') return json({ comentarios: db.comentarios.filter((c) => c.publicacao_id === p.id).sort((a, b) => a.criado_em.localeCompare(b.criado_em) || a.id - b.id).map(comentario) })
      if (sufixo === '/comentarios' && metodo === 'POST') {
        const conteudo = typeof corpo.conteudo === 'string' ? corpo.conteudo : ''
        if (!conteudo || conteudo.length > 280) return validacao({ conteudo: ['The conteudo field is required.'] })
        const recusado = bloqueado('comentario', conteudo)
        if (recusado) return recusado
        const novo = { id: proximoId(db.comentarios), usuario_id: eu.id, publicacao_id: p.id, conteudo, criado_em: agora() }
        db.comentarios.push(novo)
        notificar(p.usuario_id, eu.id, 'comentario', p.id)
        return json({ mensagem: 'Comentário criado com sucesso.', comentario: comentario(novo) }, 201)
      }
    }

    // ---------- Notificações ----------
    if (metodo === 'GET' && caminho === '/notificacoes') {
      const minhas = db.notificacoes.filter((n) => n.usuario_id === eu.id).sort(recentes)
      return json({
        notificacoes: minhas.slice(0, 50).map((n) => ({ id: n.id, usuario_id: n.usuario_id, autor_id: n.autor_id, tipo: n.tipo, publicacao_id: n.publicacao_id, lida_em: n.lida_em, created_at: n.criado_em, texto: TEXTOS[n.tipo] ?? 'interagiu com você.', autor: autor(n.autor_id) })),
        nao_lidas: minhas.filter((n) => !n.lida_em).length,
      })
    }
    if (metodo === 'POST' && caminho === '/notificacoes/lidas') {
      const naoLidas = db.notificacoes.filter((n) => n.usuario_id === eu.id && !n.lida_em)
      naoLidas.forEach((n) => { n.lida_em = agora() })
      return json({ mensagem: 'Notificações marcadas como lidas.', atualizadas: naoLidas.length })
    }
    const lida = rota('POST', /^\/notificacoes\/(\d+)\/lida$/)
    if (lida) {
      const n = db.notificacoes.find((x) => x.id === Number(lida[1]) && x.usuario_id === eu.id)
      if (!n) return mensagem('Notificação não encontrada.', 404)
      n.lida_em ??= agora()
      return json({ mensagem: 'Notificação marcada como lida.', notificacao: n })
    }

    // ---------- Mensagens (a conversa é identificada pelo id do outro usuário) ----------
    if (metodo === 'GET' && caminho === '/conversas') {
      const minhas = db.mensagens.filter((m) => m.remetente_id === eu.id || m.destinatario_id === eu.id).sort(recentes)
      const porPessoa = new Map<number, typeof minhas>()
      for (const m of minhas) {
        const outro = m.remetente_id === eu.id ? m.destinatario_id : m.remetente_id
        porPessoa.set(outro, [...(porPessoa.get(outro) ?? []), m])
      }
      return json({ conversas: [...porPessoa].map(([outro, lista]) => ({ participante: autor(outro), ultima_mensagem: mensagemJson(lista[0]), nao_lidas: lista.filter((m) => m.destinatario_id === eu.id && !m.lida_em).length })) })
    }
    const conversa = rota('GET', /^\/conversas\/(\d+)$/)
    if (conversa) {
      const outro = usuario(Number(conversa[1]))
      if (!outro) return mensagem('Usuário não encontrado.', 404)
      const lista = db.mensagens.filter((m) => (m.remetente_id === eu.id && m.destinatario_id === outro.id) || (m.remetente_id === outro.id && m.destinatario_id === eu.id)).sort(recentes)
      lista.filter((m) => m.destinatario_id === eu.id && !m.lida_em).forEach((m) => { m.lida_em = agora() })
      const resultado = paginar(lista, pagina, 30)
      return json({ participante: autor(outro.id), mensagens: { ...resultado, data: resultado.data.map(mensagemJson) } })
    }
    const enviar = rota('POST', /^\/conversas\/(\d+)\/mensagens$/)
    if (enviar) {
      const conteudo = typeof corpo.conteudo === 'string' && corpo.conteudo ? corpo.conteudo : null
      const imagem = corpo.imagem instanceof File ? corpo.imagem : null
      if (!conteudo && !imagem) return validacao({ conteudo: ['Escreva uma mensagem ou envie uma imagem.'] })
      const outro = usuario(Number(enviar[1]))
      if (!outro) return mensagem('Usuário não encontrado.', 404)
      if (outro.id === eu.id || !podeVer(eu.id, outro.id)) return mensagem('Você só pode enviar mensagens para seus amigos.', 403)
      const nova = { id: proximoId(db.mensagens), remetente_id: eu.id, destinatario_id: outro.id, conteudo, imagem_url: imagem ? urlDoArquivo(imagem) : null, lida_em: null, criado_em: agora() }
      db.mensagens.push(nova)
      return json({ mensagem: 'Mensagem enviada.', enviada: mensagemJson(nova) }, 201)
    }

    // ---------- Notícias ----------
    if (metodo === 'GET' && caminho === '/noticias') return json(paginar([...db.noticias].sort((a, b) => b.publicado_em.localeCompare(a.publicado_em)), pagina, 10))

    return json({ message: 'Not Found' }, 404)
  }

  return { db, handle, emitirToken }
}

export type DemoServer = ReturnType<typeof createDemoServer>
export { DEMO_PASSWORD }
