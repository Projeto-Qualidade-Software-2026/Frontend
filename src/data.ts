// Tipos da tela e dados de demonstração.
// Os dados abaixo são as "tabelas" do servidor de demonstração (demoServer.ts), usado quando
// não há VITE_API_URL e nos testes. Com a API, tudo vem do back (Laravel).

export type Person = {
  id: number
  nome: string
  usuario: string
  avatar: string | null
  // Selo ao lado do nome ("Direito", "Docente"), como no protótipo.
  curso: string | null
}

// Foto ou vídeo anexado a um post (imagem_url / video_url no back).
export type Media = { tipo: 'imagem' | 'video'; url: string }

export type Post = {
  id: number
  autor: Person
  conteudo: string
  criado_em: string
  midia?: Media
  curtidas: number
  curtido_por_mim: boolean
  comentarios: number
}

export type Comment = {
  id: number
  autor: Person
  conteudo: string
  criado_em: string
}

// Relação de quem está vendo com um perfil: decide o botão de amizade (como no back).
export type FriendRelation = 'nenhuma' | 'pendente_enviada' | 'pendente_recebida' | 'aceita' | 'eu_mesmo'

// Perfil de uma pessoa (GET /usuarios/{identificador}).
export type Profile = Person & {
  ano: string | null
  bio: string
  total_publicacoes: number
  total_amigos: number
  amizade: FriendRelation
  amizade_id: number | null
}

// Pessoa na busca e nas sugestões, já com a relação de amizade.
export type PersonResult = Person & { amizade: FriendRelation; amizade_id: number | null }

export type News = {
  id: number
  titulo: string
  resumo: string
  imagem: string | null
  // Pesquisa, Eventos, Biblioteca, Conquistas, Estágios.
  categoria: string
  publicado_em: string
}

// curtida, comentario, amizade_solicitada ou amizade_aceita.
export type NotificationType = string

export type AppNotification = {
  id: number
  tipo: NotificationType
  usuario: Person
  // Complemento depois do nome, vindo do back: "curtiu sua publicação."
  texto: string
  criado_em: string
  lida: boolean
  // Curtida e comentário levam ao post; amizade leva ao perfil.
  post_id: number | null
}

export type Message = {
  id: number
  conteudo: string
  midia?: Media
  criado_em: string
  // true quando quem está logado enviou (balão azul, à direita).
  de_mim: boolean
}

// Uma conversa por pessoa (GET /conversas); o id da conversa é o do outro usuário.
export type Conversation = {
  participante: Person
  ultima: Message | null
  nao_lidas: number
}

// ---------- Tabelas do servidor de demonstração ----------

// Senha de todos os usuários da demonstração.
export const DEMO_PASSWORD = '12345678'

const MINUTO = 60_000
export const haMinutos = (minutos: number) => new Date(Date.now() - minutos * MINUTO).toISOString()

export type DemoUser = { id: number; nome: string; identificador_publico: string; email: string; senha: string; curso: string | null; ano: string | null; bio: string | null; avatar_url: string | null; criado_em: string }

export function demoUsers(): DemoUser[] {
  const u = (id: number, nome: string, identificador_publico: string, curso: string, ano: string, bio: string | null, foto: number | null, dias: number): DemoUser => ({
    id, nome, identificador_publico, email: `${identificador_publico.replace(/(souza|lima|mendes|rocha|prado|nunes|alves)$/, '')}@tpost.com`, senha: DEMO_PASSWORD,
    curso, ano, bio, avatar_url: foto ? `https://i.pravatar.cc/150?img=${foto}` : null, criado_em: haMinutos(60 * 24 * dias),
  })
  return [
    u(1, 'Ana Souza', 'anasouza', 'Direito', '4º Ano', 'Designer e fotógrafa nas horas vagas.', 47, 90),
    u(2, 'Bruno Lima', 'brunolima', 'Engenharia Civil', '3º Ano', 'Dev front-end.', 12, 80),
    u(3, 'Carla Mendes', 'carlamendes', 'Medicina', '2º Ano', null, null, 70),
    u(4, 'Diego Rocha', 'diegorocha', 'Administração', '5º Ano', null, 33, 60),
    u(5, 'Elisa Prado', 'elisaprado', 'Docente', 'Professora', null, 5, 50),
    u(6, 'Fábio Nunes', 'fabionunes', 'Psicologia', '1º Ano', 'Calouro curioso.', 14, 20),
    u(7, 'Gabriela Alves', 'gabialves', 'Arquitetura', '3º Ano', 'Maquetes e café.', 45, 10),
  ]
}

export type DemoFriendship = { id: number; solicitante_id: number; destinatario_id: number; status: 'pendente' | 'aceita'; criado_em: string }

// Vistas pela Ana (1): Bruno, Carla e Elisa são amigos; Diego pediu amizade; ela pediu ao
// Fábio; Gabriela, nada.
export function demoFriendships(): DemoFriendship[] {
  const a = (id: number, de: number, para: number, status: DemoFriendship['status']): DemoFriendship => ({ id, solicitante_id: de, destinatario_id: para, status, criado_em: haMinutos(60 * 24 * 3) })
  return [a(1, 1, 2, 'aceita'), a(2, 4, 1, 'pendente'), a(3, 1, 3, 'aceita'), a(4, 5, 1, 'aceita'), a(5, 1, 6, 'pendente')]
}

// Vídeo público de exemplo, o mesmo do mock do app mobile.
const VIDEO_EXEMPLO = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'

// curtidas_base: curtidas de pessoas fora da demonstração, para os números parecerem reais.
export type DemoPost = { id: number; usuario_id: number; conteudo: string; imagem_url: string | null; video_url: string | null; criado_em: string; curtidas_base: number; curtido_por: number[] }

export function demoPosts(): DemoPost[] {
  const p = (id: number, autor: number, conteudo: string, minutos: number, curtidas_base: number, midia: Partial<Pick<DemoPost, 'imagem_url' | 'video_url'>> = {}, curtido_por: number[] = []): DemoPost => ({
    id, usuario_id: autor, conteudo, imagem_url: midia.imagem_url ?? null, video_url: midia.video_url ?? null, criado_em: haMinutos(minutos), curtidas_base, curtido_por,
  })
  return [
    p(1, 2, 'Pôr do sol de hoje no campus ficou incrível.', 5, 3201, { imagem_url: 'https://picsum.photos/seed/post1/800/500' }),
    p(2, 3, 'Alguém recomenda um livro bom pra ler no fim de semana?', 42, 45),
    // Diego ainda não é amigo da Ana: este post não aparece para ela.
    p(3, 4, 'Primeiro dia no novo estágio!', 120, 979, {}, [1]),
    p(4, 3, 'Resumo em vídeo da aula de anatomia de hoje.', 180, 230, { video_url: VIDEO_EXEMPLO }),
    p(5, 5, 'Lembrete: as inscrições para a Semana Acadêmica vão até sexta. Não deixem para a última hora!', 60 * 26, 15400, { imagem_url: 'https://picsum.photos/seed/post4/800/500' }),
    p(6, 1, 'Café e código, a combinação perfeita.', 60 * 24 * 3, 12),
  ]
}

export type DemoComment = { id: number; usuario_id: number; publicacao_id: number; conteudo: string; criado_em: string }

export function demoComments(): DemoComment[] {
  const c = (id: number, autor: number, post: number, conteudo: string, minutos: number): DemoComment => ({ id, usuario_id: autor, publicacao_id: post, conteudo, criado_em: haMinutos(minutos) })
  return [c(1, 3, 1, 'Muito bom!', 4), c(2, 5, 1, 'Que legal, parabéns!', 2), c(3, 5, 2, 'Concordo totalmente.', 30), c(4, 2, 5, 'Obrigado por avisar, professora!', 60 * 25)]
}

export type DemoNotification = { id: number; usuario_id: number; autor_id: number; tipo: string; publicacao_id: number | null; lida_em: string | null; criado_em: string }

export function demoNotifications(): DemoNotification[] {
  const n = (id: number, autor: number, tipo: string, post: number | null, minutos: number, lida: boolean): DemoNotification => ({ id, usuario_id: 1, autor_id: autor, tipo, publicacao_id: post, lida_em: lida ? haMinutos(minutos - 1) : null, criado_em: haMinutos(minutos) })
  return [n(1, 2, 'curtida', 6, 5, false), n(2, 3, 'comentario', 6, 60 * 23, false), n(3, 4, 'amizade_solicitada', null, 60 * 24 * 2, true), n(4, 5, 'amizade_aceita', null, 60 * 24 * 3, true)]
}

export type DemoMessage = { id: number; remetente_id: number; destinatario_id: number; conteudo: string | null; imagem_url: string | null; lida_em: string | null; criado_em: string }

export function demoMessages(): DemoMessage[] {
  let id = 0
  const m = (de: number, para: number, conteudo: string, minutos: number, lida = true): DemoMessage => ({ id: ++id, remetente_id: de, destinatario_id: para, conteudo, imagem_url: null, lida_em: lida ? haMinutos(minutos) : null, criado_em: haMinutos(minutos) })
  return [
    m(1, 2, 'Oi Bruno! Você vai à aula de hoje?', 50),
    m(2, 1, 'Oi! Vou sim. Podemos estudar juntos depois?', 45),
    m(1, 2, 'Claro! Vamos às 14h na biblioteca?', 43),
    // As duas últimas do Bruno a Ana ainda não leu.
    m(2, 1, 'Tudo certo! Nos vemos na biblioteca.', 10, false),
    m(2, 1, 'Leva o livro de cálculo!', 9, false),
    m(1, 3, 'Carla! Vi que você foi ao plantão. Como foi?', 130),
    m(3, 1, 'Foi incrível! Aprendi muito sobre triagem.', 125),
    m(3, 1, 'Amei o TCC! Quando você defende?', 120),
    m(1, 5, 'Professora, tenho uma dúvida sobre o trabalho.', 60 * 25),
    m(5, 1, 'Claro! Pode mandar.', 60 * 24 + 30),
    m(1, 5, 'Obrigada, até semana que vem!', 60 * 24),
  ]
}

const imagemNoticia = (id: string) => `https://images.unsplash.com/${id}?w=700&h=380&fit=crop&auto=format`

// As mesmas do seeder do back (NoticiaSeeder).
export function demoNews(): (Omit<News, 'imagem'> & { imagem_url: string | null })[] {
  return [
    { id: 1, titulo: 'Toledo Prudente abre inscrições para Iniciação Científica 2026', resumo: 'As inscrições para o PIBIC 2026 estão abertas até 30 de setembro. São 150 vagas com bolsas de R$ 600/mês para alunos de todos os cursos.', imagem_url: imagemNoticia('photo-1541339907198-e08756dedf3f'), categoria: 'Pesquisa', publicado_em: '2026-09-02T12:00:00Z' },
    { id: 2, titulo: 'Semana Acadêmica 2026 terá mais de 80 palestras e workshops', resumo: 'O evento ocorre de 15 a 20 de setembro e contará com especialistas nacionais e internacionais em diversas áreas.', imagem_url: imagemNoticia('photo-1540575467063-178a50c2df87'), categoria: 'Eventos', publicado_em: '2026-09-01T12:00:00Z' },
    { id: 3, titulo: 'Biblioteca amplia acervo digital com 50 mil novos títulos', resumo: 'A biblioteca virtual da Toledo Prudente agora conta com mais de 200 mil títulos disponíveis gratuitamente.', imagem_url: null, categoria: 'Biblioteca', publicado_em: '2026-08-29T12:00:00Z' },
    { id: 4, titulo: 'Alunos de Medicina conquistam 1º lugar no Congresso Paulista de Saúde', resumo: 'Equipe venceu a categoria de pesquisa clínica com trabalho inovador sobre diabetes tipo 2 em populações jovens.', imagem_url: imagemNoticia('photo-1576091160550-2173dba999ef'), categoria: 'Conquistas', publicado_em: '2026-08-27T12:00:00Z' },
    { id: 5, titulo: 'Nova parceria amplia estágios remunerados para Direito', resumo: 'Mais de 30 vagas de estágio disponíveis para estudantes do 4º ao 5º ano a partir de outubro.', imagem_url: null, categoria: 'Estágios', publicado_em: '2026-08-25T12:00:00Z' },
  ]
}

// ---------- Conteúdo fixo da tela Explorar (não vem do back) ----------

export const topics = [
  { title: 'Semana Acadêmica', category: 'Eventos', detail: 'Palestras, workshops e a programação completa.', count: '2.481 conversas', image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=900&auto=format&fit=crop&q=85' },
  { title: 'Iniciação Científica', category: 'Pesquisa', detail: 'Editais, bolsas e grupos de pesquisa abertos.', count: '1.328 conversas', image: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=900&auto=format&fit=crop&q=85' },
  { title: 'Estágios', category: 'Carreira', detail: 'Vagas, parcerias e dicas para o primeiro estágio.', count: '986 conversas', image: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=900&auto=format&fit=crop&q=85' },
  { title: 'Biblioteca', category: 'Campus', detail: 'Acervo digital, horários e salas de estudo.', count: '742 conversas', image: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=900&auto=format&fit=crop&q=85' },
  { title: 'Atlética', category: 'Campus', detail: 'Treinos, jogos e campeonatos universitários.', count: '614 conversas', image: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=900&auto=format&fit=crop&q=85' },
  { title: 'Calouros', category: 'Eventos', detail: 'Acolhimento, tour pelo campus e dúvidas comuns.', count: '508 conversas', image: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=900&auto=format&fit=crop&q=85' },
]

export const categories = ['Tudo', 'Eventos', 'Pesquisa', 'Carreira', 'Campus']
