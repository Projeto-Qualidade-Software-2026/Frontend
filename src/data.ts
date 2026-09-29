export type Post = {
  id: string
  name: string
  handle: string
  time: string
  avatar: string
  text: string
  verified?: boolean
  image?: string
  likes: number
  comments: number
  reposts: number
}

export const seedPosts: Post[] = [
  {
    id: 'post-1', name: 'Marina Costa', handle: '@marinacosta', time: '18 min', verified: true,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&h=120&fit=crop&crop=faces',
    text: 'Às vezes, tudo o que a gente precisa é de uma mesa perto da janela, café quente e um pouco de silêncio.',
    image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&auto=format&fit=crop&q=85', likes: 248, comments: 18, reposts: 32,
  },
  {
    id: 'post-2', name: 'Rafael Nunes', handle: '@rafanunes', time: '42 min',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&h=120&fit=crop&crop=faces',
    text: 'Pequena vitória do dia: terminei aquele projeto que estava aberto em 17 abas desde segunda-feira.',
    likes: 86, comments: 9, reposts: 11,
  },
  {
    id: 'post-3', name: 'Lia Martins', handle: '@liamartins', time: '1 h', verified: true,
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=120&h=120&fit=crop&crop=faces',
    text: 'Uma cidade fica diferente quando a gente começa a reparar nos detalhes. São Paulo hoje estava especialmente bonita.',
    image: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1200&auto=format&fit=crop&q=85', likes: 512, comments: 41, reposts: 78,
  },
]

export type Topic = {
  title: string
  category: string
  detail: string
  count: string
  image: string
}

export const topics: Topic[] = [
  { title: 'React Native', category: 'Tecnologia', detail: 'Ideias e ferramentas para criar em qualquer tela.', count: '2.481 conversas', image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&auto=format&fit=crop&q=85' },
  { title: 'Cafés de bairro', category: 'Cidade', detail: 'Lugares pequenos, mesas na calçada e bons encontros.', count: '1.328 conversas', image: 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=900&auto=format&fit=crop&q=85' },
  { title: 'Cinema brasileiro', category: 'Cultura', detail: 'Novos filmes, diretores e histórias para descobrir.', count: '986 conversas', image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=900&auto=format&fit=crop&q=85' },
  { title: 'Caminhos ao ar livre', category: 'Bem-estar', detail: 'Trilhas, parques e pequenas pausas no dia.', count: '742 conversas', image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=900&auto=format&fit=crop&q=85' },
  { title: 'Design independente', category: 'Criatividade', detail: 'Projetos autorais e processos compartilhados.', count: '614 conversas', image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=900&auto=format&fit=crop&q=85' },
  { title: 'Lollapalooza', category: 'Cultura', detail: 'A programação e os sons que estão marcando a semana.', count: '8.304 conversas', image: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=900&auto=format&fit=crop&q=85' },
]

export const categories = ['Tudo', 'Cultura', 'Tecnologia', 'Cidade', 'Bem-estar', 'Criatividade']

export const suggestedPeople = [
  { name: 'Camila Rocha', handle: '@camilarocha', bio: 'Fotografia, café e dias de sol.', mutual: '12 amigos em comum', avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=160&h=160&fit=crop&crop=faces' },
  { name: 'Pedro Almeida', handle: '@pedroalmeida', bio: 'Designer de produto. Curioso por natureza.', mutual: '8 amigos em comum', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=160&h=160&fit=crop&crop=faces' },
  { name: 'Júlia Freitas', handle: '@juliafreitas', bio: 'Construindo coisas bonitas na internet.', mutual: '5 amigos em comum', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=160&h=160&fit=crop&crop=faces' },
]