import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App'
import { criarApiFalsa } from './apiFalsa'

// Interações locais da interface (explorar, curtidas, comentários, notícias, notificações,
// mensagens, perfis e tema), com usuário logado.

function abrirLogado(caminho: string) {
  const api = criarApiFalsa()
  localStorage.setItem('tpost-token', api.emitirToken(1))
  window.history.pushState({}, '', caminho)
  return { api, usuario: userEvent.setup(), ...render(<App />) }
}

async function cartaoCom(texto: string) {
  return (await screen.findByText(texto)).closest('article') as HTMLElement
}

describe('navegação', () => {
  it('a barra lateral tem as seções do protótipo, com os contadores de não lidas', async () => {
    abrirLogado('/')
    const lateral = await screen.findByRole('navigation', { name: 'Navegação principal' })

    for (const secao of ['Início', 'Mensagens', 'Notificações', 'Notícias', 'Perfil']) {
      expect(within(lateral).getByRole('link', { name: new RegExp(`^${secao}`) })).toBeInTheDocument()
    }
    await waitFor(() => expect(within(lateral).getByRole('link', { name: /^Mensagens/ })).toHaveTextContent('2'))
    expect(within(lateral).getByRole('link', { name: /^Notificações/ })).toHaveTextContent('2')
  })

  it('a coluna da direita mostra as Notícias da Toledo e leva à página de notícias', async () => {
    const { usuario } = abrirLogado('/')

    await usuario.click(await screen.findByRole('link', { name: 'Ver todas' }))

    expect(await screen.findByRole('heading', { name: 'Notícias da Toledo', level: 1 })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/news')
  })
})

describe('explorar', () => {
  it('filtra assuntos pela busca e limpa a busca', async () => {
    const { usuario } = abrirLogado('/explore')
    const busca = await screen.findByLabelText('Busque pessoas pelo @ ou assuntos')

    await usuario.type(busca, 'biblioteca')
    expect(screen.getByText('1 assuntos para explorar')).toBeInTheDocument()

    await usuario.type(busca, 'xyz-nada')
    expect(screen.getByText('Nenhum assunto encontrado.')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Limpar busca' }))
    expect(screen.getByRole('heading', { name: 'Assuntos em movimento' })).toBeInTheDocument()
  })

  it('filtra por categoria', async () => {
    const { usuario } = abrirLogado('/explore')

    await usuario.click(await screen.findByRole('button', { name: 'Carreira' }))

    const resultados = screen.getByText('1 assuntos para explorar').closest('section')!
    expect(within(resultados).getByText('Estágios')).toBeInTheDocument()
  })

  it('a busca da coluna lateral abre o explorar com o termo', async () => {
    const { usuario } = abrirLogado('/')

    await usuario.type(await screen.findByLabelText('Buscar pessoas e assuntos'), 'Design')
    await usuario.click(screen.getByRole('button', { name: 'Pesquisar' }))

    expect(window.location.pathname).toBe('/explore')
    expect(new URLSearchParams(window.location.search).get('q')).toBe('Design')
  })
})

describe('cartão de publicação', () => {
  it('mostra o selo do curso do autor e não tem republicar', async () => {
    abrirLogado('/')
    const cartao = await cartaoCom('Alguém recomenda um livro bom pra ler no fim de semana?')

    expect(within(cartao).getByLabelText('Curso: Medicina')).toBeInTheDocument()
    expect(within(cartao).queryByRole('button', { name: /Repostar|Republicar/ })).not.toBeInTheDocument()
  })

  it('curte e descurte atualizando a contagem', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Alguém recomenda um livro bom pra ler no fim de semana?')

    await usuario.click(within(cartao).getByRole('button', { name: 'Curtir' }))
    expect(within(cartao).getByRole('button', { name: 'Remover curtida' })).toHaveTextContent('46')

    await usuario.click(within(cartao).getByRole('button', { name: 'Remover curtida' }))
    expect(within(cartao).getByRole('button', { name: 'Curtir' })).toHaveTextContent('45')
  })

  it('comenta uma publicação', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Alguém recomenda um livro bom pra ler no fim de semana?')

    await usuario.click(within(cartao).getByRole('button', { name: '1 comentário' }))
    await usuario.type(within(cartao).getByLabelText('Escreva um comentário'), 'Dom Casmurro!')
    await usuario.click(within(cartao).getByRole('button', { name: 'Comentar' }))

    expect(await within(cartao).findByText('Dom Casmurro!')).toBeInTheDocument()
    expect(within(cartao).getByRole('button', { name: '2 comentários' })).toBeInTheDocument()
  })

  it('comentário recusado pela moderação mostra o aviso e mantém o texto', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Alguém recomenda um livro bom pra ler no fim de semana?')

    await usuario.click(within(cartao).getByRole('button', { name: '1 comentário' }))
    const campo = within(cartao).getByLabelText('Escreva um comentário')
    await usuario.type(campo, 'vou te matar')
    await usuario.click(within(cartao).getByRole('button', { name: 'Comentar' }))

    expect(await within(cartao).findByText('Seu comentário não foi enviado porque viola as regras da comunidade.')).toBeInTheDocument()
    expect(campo).toHaveValue('vou te matar')
    expect(within(cartao).getByRole('button', { name: '1 comentário' })).toBeInTheDocument()
  })

  it('a curtida feita no feed aparece no post aberto', async () => {
    const { usuario } = abrirLogado('/')
    const texto = 'Alguém recomenda um livro bom pra ler no fim de semana?'

    await usuario.click(within(await cartaoCom(texto)).getByRole('button', { name: 'Curtir' }))
    await usuario.click(screen.getByText(texto))

    expect(await screen.findByRole('heading', { name: 'Publicação' })).toBeInTheDocument()
    expect(within(await cartaoCom(texto)).getByRole('button', { name: 'Remover curtida' })).toHaveTextContent('46')
  })

  it('o nome do autor abre o perfil dele, com curso, posts e o botão de amizade', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Alguém recomenda um livro bom pra ler no fim de semana?')

    await usuario.click(within(cartao).getByRole('link', { name: 'Ver perfil de Carla Mendes' }))

    expect(window.location.pathname).toBe('/u/carlamendes')
    expect(await screen.findByRole('heading', { name: 'Carla Mendes', level: 2 })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Desfazer amizade' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Publicações (2)' })).toBeInTheDocument()
  })

  it('a foto do post abre em tela cheia e fecha com Esc', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Pôr do sol de hoje no campus ficou incrível.')

    await usuario.click(within(cartao).getByRole('button', { name: 'Abrir foto em tela cheia' }))
    expect(screen.getByRole('dialog', { name: 'Foto em tela cheia' })).toBeInTheDocument()

    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Foto em tela cheia' })).not.toBeInTheDocument()
  })

  it('clicar em qualquer parte livre do card abre o post, como no mobile', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Alguém recomenda um livro bom pra ler no fim de semana?')

    // Área vazia ao lado de curtir/comentar.
    await usuario.click(cartao.querySelector<HTMLElement>('.post-actions')!)

    expect(window.location.pathname).toBe('/post/2')
    expect(await screen.findByRole('heading', { name: 'Publicação' })).toBeInTheDocument()
  })

  it('curtir, abrir a foto e comentar não trocam de página', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Pôr do sol de hoje no campus ficou incrível.')

    await usuario.click(within(cartao).getByRole('button', { name: 'Curtir' }))
    await usuario.click(within(cartao).getByRole('button', { name: '2 comentários' }))
    await usuario.click(within(cartao).getByLabelText('Escreva um comentário'))
    await usuario.click(cartao.querySelector<HTMLElement>('.comments')!)
    await usuario.click(within(cartao).getByRole('button', { name: 'Abrir foto em tela cheia' }))
    await usuario.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }))

    expect(window.location.pathname).toBe('/')
  })

  it('a tela cheia mostra o autor, curte e abre os comentários, como no mobile', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Pôr do sol de hoje no campus ficou incrível.')

    await usuario.click(within(cartao).getByRole('button', { name: 'Abrir foto em tela cheia' }))
    const tela = screen.getByRole('dialog', { name: 'Foto em tela cheia' })
    expect(within(tela).getByRole('link', { name: 'Ver perfil de Bruno Lima' })).toHaveTextContent('@brunolima')

    await usuario.click(within(tela).getByRole('button', { name: 'Curtir' }))
    expect(within(tela).getByRole('button', { name: 'Remover curtida' })).toHaveTextContent('3,2 mil')
    // A curtida feita na tela cheia vale também para o card.
    expect(within(cartao.querySelector<HTMLElement>('.post-actions')!).getByRole('button', { name: 'Remover curtida' })).toBeInTheDocument()

    await usuario.click(within(tela).getByRole('button', { name: /^2 comentários/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(cartao).getByLabelText('Escreva um comentário')).toBeInTheDocument()
  })

  it('o vídeo do post abre em tela cheia com os controles e fecha no X', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = await cartaoCom('Resumo em vídeo da aula de anatomia de hoje.')

    await usuario.click(within(cartao).getByRole('button', { name: 'Abrir vídeo em tela cheia' }))
    const tela = screen.getByRole('dialog', { name: 'Vídeo em tela cheia' })
    expect(tela.querySelector('video')).toHaveAttribute('controls')

    await usuario.click(within(tela).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('o autor apaga o próprio post depois de confirmar; os dos outros não têm o botão', async () => {
    const { usuario } = abrirLogado('/')
    const meu = await cartaoCom('Café e código, a combinação perfeita.')
    expect(within(await cartaoCom('Pôr do sol de hoje no campus ficou incrível.')).queryByRole('button', { name: 'Apagar publicação' })).not.toBeInTheDocument()

    await usuario.click(within(meu).getByRole('button', { name: 'Apagar publicação' }))
    await usuario.click(within(screen.getByRole('alertdialog', { name: 'Apagar publicação?' })).getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('Café e código, a combinação perfeita.')).toBeInTheDocument()

    await usuario.click(within(meu).getByRole('button', { name: 'Apagar publicação' }))
    await usuario.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar' }))
    await waitFor(() => expect(screen.queryByText('Café e código, a combinação perfeita.')).not.toBeInTheDocument())
  })
})

// Não existe "Para você": o feed é só do próprio usuário e dos amigos aceitos.
describe('feed', () => {
  it('mostra só posts próprios e de amigos, do mais recente para o mais antigo', async () => {
    abrirLogado('/')
    await cartaoCom('Pôr do sol de hoje no campus ficou incrível.')

    // Diego só pediu amizade: o post dele não aparece.
    expect(screen.queryByText('Primeiro dia no novo estágio!')).not.toBeInTheDocument()
    const autores = screen.getAllByRole('article').map((cartao) => within(cartao).getByRole('link', { name: /^Ver perfil de/ }).getAttribute('aria-label'))
    expect(autores).toEqual(['Ver perfil de Bruno Lima', 'Ver perfil de Carla Mendes', 'Ver perfil de Carla Mendes', 'Ver perfil de Elisa Prado', 'Ver perfil de Ana Souza'])
  })

  it('aceitar o pedido de amizade faz os posts da pessoa aparecerem no perfil e no feed', async () => {
    const { usuario } = abrirLogado('/u/diegorocha')

    expect(await screen.findByText('Publicações só para amigos')).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Aceitar' }))

    expect(await screen.findByText('Primeiro dia no novo estágio!')).toBeInTheDocument()
    await usuario.click(screen.getAllByRole('link', { name: 'Início' })[0])
    expect(await screen.findByText('Primeiro dia no novo estágio!')).toBeInTheDocument()
  })

  it('o post de quem não é amigo não abre nem pelo endereço', async () => {
    abrirLogado('/post/3')

    expect(await screen.findByText('Publicação só para amigos')).toBeInTheDocument()
    expect(screen.queryByText('Primeiro dia no novo estágio!')).not.toBeInTheDocument()
  })
})

describe('amizade pelo perfil da pessoa', () => {
  it('recusar, cancelar, adicionar e desfazer mudam o botão', async () => {
    const { usuario } = abrirLogado('/u/diegorocha')
    await usuario.click(await screen.findByRole('button', { name: 'Recusar' }))
    expect(await screen.findByRole('button', { name: 'Adicionar amigo' })).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Adicionar amigo' }))
    expect(await screen.findByText('Solicitação enviada')).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('button', { name: 'Adicionar amigo' })).toBeInTheDocument()
  })

  it('desfazer amizade pede confirmação e esconde os posts', async () => {
    const { usuario } = abrirLogado('/u/brunolima')

    await usuario.click(await screen.findByRole('button', { name: 'Desfazer amizade' }))
    await usuario.click(within(screen.getByRole('alertdialog', { name: 'Desfazer amizade com Bruno Lima?' })).getByRole('button', { name: 'Desfazer' }))

    expect(await screen.findByRole('button', { name: 'Adicionar amigo' })).toBeInTheDocument()
    expect(await screen.findByText('Publicações só para amigos')).toBeInTheDocument()
  })
})

describe('publicar com mídia', () => {
  it('anexa um vídeo, mostra a prévia e publica com o vídeo', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:video-de-teste') }))
    const { usuario } = abrirLogado('/')
    const caixa = (await screen.findByLabelText('O que está acontecendo na Toledo?')).closest('form')!

    await usuario.upload(within(caixa).getByLabelText('Escolher foto ou vídeo'), new File(['v'], 'aula.mp4', { type: 'video/mp4' }))
    expect(within(caixa).getByLabelText('Vídeo anexado')).toBeInTheDocument()
    await usuario.type(within(caixa).getByLabelText('O que está acontecendo na Toledo?'), 'Aula gravada')
    await usuario.click(within(caixa).getByRole('button', { name: 'Publicar' }))

    const novo = await cartaoCom('Aula gravada')
    expect(within(novo).getByRole('button', { name: 'Abrir vídeo em tela cheia' })).toBeInTheDocument()
  })

  it('recusa arquivo que não é foto nem vídeo e exige texto', async () => {
    abrirLogado('/')
    const caixa = (await screen.findByLabelText('O que está acontecendo na Toledo?')).closest('form')!

    // O "accept" do campo já esconde outros arquivos na janela do sistema; aqui o arquivo chega mesmo assim.
    fireEvent.change(within(caixa).getByLabelText('Escolher foto ou vídeo'), { target: { files: [new File(['x'], 'notas.txt', { type: 'text/plain' })] } })

    expect(within(caixa).getByRole('alert')).toHaveTextContent('Escolha uma imagem ou um vídeo MP4, WEBM ou MOV.')
    expect(within(caixa).getByRole('button', { name: 'Publicar' })).toBeDisabled()
  })
})

describe('notificações', () => {
  it('marca todas como lidas e zera o contador', async () => {
    const { usuario } = abrirLogado('/notifications')

    expect(await screen.findByRole('button', { name: /Bruno Lima curtiu sua publicação\., não lida/ })).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Marcar todas como lidas' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: /não lida$/ })).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Marcar todas como lidas' })).not.toBeInTheDocument()
    const lateral = screen.getByRole('navigation', { name: 'Navegação principal' })
    await waitFor(() => expect(within(lateral).getByRole('link', { name: /^Notificações/ })).toHaveTextContent(/^Notificações$/))
  })

  it('"aceitou sua solicitação de amizade" abre o perfil de quem aceitou', async () => {
    const { usuario } = abrirLogado('/notifications')

    await usuario.click(await screen.findByRole('button', { name: /Elisa Prado aceitou sua solicitação de amizade/ }))

    expect(window.location.pathname).toBe('/u/elisaprado')
  })
})

describe('mensagens', () => {
  it('abre a conversa, zera as não lidas e envia uma mensagem', async () => {
    const { usuario } = abrirLogado('/messages')

    await usuario.click(await screen.findByRole('link', { name: 'Conversa com Bruno Lima, 2 não lidas' }))
    expect(await screen.findByText('Leva o livro de cálculo!')).toBeInTheDocument()

    await usuario.type(screen.getByLabelText('Escreva uma mensagem'), 'Levo sim!')
    await usuario.click(screen.getByRole('button', { name: 'Enviar mensagem' }))
    expect(await screen.findByText('Levo sim!')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('link', { name: 'Conversa com Bruno Lima' })).toHaveTextContent('Você: Levo sim!')
  })
})

describe('mensagens: amigos sem conversa', () => {
  // Na demonstração, Bruno, Carla e Elisa já conversam com a Ana; o Diego só pediu amizade.
  const aceitarDiego = (api: ReturnType<typeof criarApiFalsa>) => { api.amizades.find((a) => a.id === 2)!.status = 'aceita' }

  it('lista os amigos que ainda não têm conversa e abre a conversa ao tocar', async () => {
    const api = criarApiFalsa()
    aceitarDiego(api)
    localStorage.setItem('tpost-token', api.emitirToken(1))
    window.history.pushState({}, '', '/messages')
    const usuario = userEvent.setup()
    render(<App />)

    expect(await screen.findByText('Iniciar uma conversa')).toBeInTheDocument()
    // Quem já tem conversa não se repete na lista de amigos.
    expect(screen.queryByRole('link', { name: 'Enviar mensagem para Bruno Lima' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Conversa com Bruno Lima, 2 não lidas' })).toBeInTheDocument()

    const diego = screen.getByRole('link', { name: 'Enviar mensagem para Diego Rocha' })
    expect(diego).toHaveTextContent('@diegorocha · Administração')
    await usuario.click(diego)

    expect(window.location.pathname).toBe('/messages/4')
    expect(await screen.findByText('Nenhuma mensagem ainda. Diga oi!')).toBeInTheDocument()
    await usuario.type(screen.getByLabelText('Escreva uma mensagem'), 'Oi, Diego!')
    await usuario.click(screen.getByRole('button', { name: 'Enviar mensagem' }))
    expect(await screen.findByText('Oi, Diego!')).toBeInTheDocument()

    // Depois da primeira mensagem ele passa para as conversas.
    await usuario.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('link', { name: 'Conversa com Diego Rocha' })).toHaveTextContent('Você: Oi, Diego!')
    expect(screen.queryByText('Iniciar uma conversa')).toBeNull()
  })

  it('sem amigos novos, mostra só as conversas, sem a lista', async () => {
    abrirLogado('/messages')

    expect(await screen.findByRole('link', { name: 'Conversa com Carla Mendes' })).toBeInTheDocument()
    expect(screen.queryByText('Iniciar uma conversa')).toBeNull()
  })

  it('sem conversas nem amigos, explica como achar pessoas', async () => {
    const api = criarApiFalsa()
    api.amizades.length = 0
    localStorage.setItem('tpost-token', api.emitirToken(1))
    window.history.pushState({}, '', '/messages')
    const real = globalThis.fetch
    // Sem mensagens: o back falso responde só as conversas da Ana, então esvazia a lista pelo corpo.
    vi.stubGlobal('fetch', vi.fn(async (entrada: RequestInfo | URL, init?: RequestInit) => {
      const resposta = await real(entrada, init)
      return String(entrada).endsWith('/conversas') ? new Response(JSON.stringify({ conversas: [] }), { status: 200 }) : resposta
    }))
    render(<App />)

    expect(await screen.findByText(/Você ainda não tem amigos para conversar/)).toBeInTheDocument()
  })

  it('se a lista de amigos falhar, as conversas continuam aparecendo', async () => {
    const api = criarApiFalsa()
    localStorage.setItem('tpost-token', api.emitirToken(1))
    window.history.pushState({}, '', '/messages')
    const real = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (entrada: RequestInfo | URL, init?: RequestInit) => {
      if (String(entrada).endsWith('/amizades')) throw new TypeError('sem rede')
      return real(entrada, init)
    }))
    render(<App />)

    expect(await screen.findByRole('link', { name: 'Conversa com Bruno Lima, 2 não lidas' })).toBeInTheDocument()
    expect(screen.queryByText('Iniciar uma conversa')).toBeNull()
  })
})

describe('notícias', () => {
  it('mostra a notícia em destaque e as demais com a categoria', async () => {
    abrirLogado('/news')

    expect(await screen.findByRole('article', { name: /^Destaque: Toledo Prudente abre inscrições/ })).toBeInTheDocument()
    const lista = screen.getByRole('heading', { name: /Semana Acadêmica 2026/ }).closest('article') as HTMLElement
    expect(within(lista).getByText('Eventos')).toBeInTheDocument()
  })
})

describe('tema', () => {
  it('alterna entre escuro e claro e lembra a escolha', async () => {
    const { usuario, container } = abrirLogado('/')
    const raiz = container.querySelector('.app-root')!
    expect(raiz).toHaveAttribute('data-theme', 'dark')

    await usuario.click((await screen.findAllByRole('button', { name: 'Ativar modo claro' }))[0])

    expect(raiz).toHaveAttribute('data-theme', 'light')
    expect(localStorage.getItem('tpost-theme')).toBe('light')
  })
})
