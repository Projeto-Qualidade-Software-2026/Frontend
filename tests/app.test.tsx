import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '../src/App'
import { criarApiFalsa, SENHA } from './apiFalsa'

// Fluxos completos de tela (React Router + estado + cliente HTTP) contra a API falsa.

function abrir(caminho: string) {
  window.history.pushState({}, '', caminho)
  return { usuario: userEvent.setup(), ...render(<App />) }
}

function logado(caminho: string, usuarioId = 1) {
  const api = criarApiFalsa()
  localStorage.setItem('tpost-token', api.emitirToken(usuarioId))
  return { api, ...abrir(caminho) }
}

describe('autenticação', () => {
  it('sem sessão, qualquer página interna leva ao login', async () => {
    criarApiFalsa()
    abrir('/profile')

    expect(await screen.findByRole('heading', { name: 'Entre na conversa.' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it('login por identificador entra no feed com o nome do usuário', async () => {
    criarApiFalsa()
    const { usuario } = abrir('/login')

    await usuario.type(screen.getByLabelText('E-mail ou identificador'), 'anasouza')
    await usuario.type(screen.getByLabelText('Senha'), SENHA)
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
    expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0)
    expect(localStorage.getItem('tpost-token')).not.toBeNull()
  })

  it('senha errada mostra a mensagem do back e não entra', async () => {
    criarApiFalsa()
    const { usuario } = abrir('/login')

    await usuario.type(screen.getByLabelText('E-mail ou identificador'), 'anasouza')
    await usuario.type(screen.getByLabelText('Senha'), 'errada')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail, identificador ou senha inválidos.')
    expect(window.location.pathname).toBe('/login')
  })

  it('cadastro só habilita com senha de 8+ e confirmação igual, e cria a conta', async () => {
    const { usuarios } = criarApiFalsa()
    const { usuario } = abrir('/signup')
    const criar = screen.getByRole('button', { name: 'Criar conta' })

    await usuario.type(screen.getByLabelText('Nome'), 'Gustavo Gestor')
    await usuario.type(screen.getByLabelText('Identificador público'), 'gustavo')
    await usuario.type(screen.getByLabelText('E-mail'), 'gustavo@tpost.com')
    await usuario.type(screen.getByLabelText('Senha'), 'curta')
    expect(criar).toBeDisabled()

    await usuario.clear(screen.getByLabelText('Senha'))
    await usuario.type(screen.getByLabelText('Senha'), SENHA)
    await usuario.type(screen.getByLabelText('Confirmar senha'), 'outra-senha')
    expect(criar).toBeDisabled()

    await usuario.clear(screen.getByLabelText('Confirmar senha'))
    await usuario.type(screen.getByLabelText('Confirmar senha'), SENHA)
    await usuario.click(criar)

    expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument()
    expect(usuarios.at(-1)).toMatchObject({ nome: 'Gustavo Gestor', identificador_publico: 'gustavo' })
  })

  it('cadastro com identificador repetido mostra o erro de validação', async () => {
    criarApiFalsa()
    const { usuario } = abrir('/signup')

    await usuario.type(screen.getByLabelText('Nome'), 'Outra Ana')
    await usuario.type(screen.getByLabelText('Identificador público'), 'anasouza')
    await usuario.type(screen.getByLabelText('E-mail'), 'outra@tpost.com')
    await usuario.type(screen.getByLabelText('Senha'), SENHA)
    await usuario.type(screen.getByLabelText('Confirmar senha'), SENHA)
    await usuario.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Este identificador público já está em uso.')
  })

  it('sessão salva é restaurada pelo GET /perfil ao recarregar', async () => {
    const { api } = await logado('/')

    expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument()
    expect(api.chamadas[0]).toMatchObject({ metodo: 'GET', caminho: '/perfil' })
  })

  it('token expirado ao abrir o app leva ao login', async () => {
    criarApiFalsa()
    localStorage.setItem('tpost-token', '99|expirado')
    abrir('/')

    expect(await screen.findByRole('heading', { name: 'Entre na conversa.' })).toBeInTheDocument()
    expect(localStorage.getItem('tpost-token')).toBeNull()
  })
})

describe('perfil', () => {
  it('mostra os dados reais e a quantidade de amigos', async () => {
    await logado('/profile')

    expect(await screen.findByRole('heading', { name: 'Ana Souza' })).toBeInTheDocument()
    expect(screen.getByText('@anasouza', { selector: '.profile-handle' })).toBeInTheDocument()
    expect(screen.getByText('ana@tpost.com', { exact: false })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('3', { selector: '.friendships-summary strong' })).toBeInTheDocument())
  })

  it('curso, ano e bio editados aparecem no perfil (só nesta sessão)', async () => {
    const { usuario } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const curso = screen.getByLabelText('Curso')
    await usuario.clear(curso)
    await usuario.type(curso, 'Engenharia de Software')
    await usuario.type(screen.getByLabelText('Bio'), ' Monitora de cálculo.')
    await usuario.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByLabelText('Curso: Engenharia de Software', { selector: '.profile-course .course-badge' })).toBeInTheDocument()
    expect(screen.getByText(/Monitora de cálculo\./)).toBeInTheDocument()
  })

  it('edita o perfil pelo PUT /perfil', async () => {
    const { usuario, api } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const nome = screen.getByLabelText('Nome')
    await usuario.clear(nome)
    await usuario.type(nome, 'Ana Dev')
    await usuario.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('heading', { name: 'Ana Dev' })).toBeInTheDocument()
    expect(api.chamadas.find((c) => c.metodo === 'PUT')).toMatchObject({ caminho: '/perfil', corpo: { nome: 'Ana Dev', identificador_publico: 'anasouza' } })
  })

  it('erro ao salvar o perfil fica na tela de edição', async () => {
    const { usuario } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const identificador = screen.getByLabelText('Identificador público')
    await usuario.clear(identificador)
    await usuario.type(identificador, 'brunolima')
    await usuario.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Este identificador público já está em uso.')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument()
  })

  it('troca a foto de perfil pelo POST /perfil/foto e salva curso, ano e bio no PUT /perfil', async () => {
    const { usuario, api } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    await usuario.upload(screen.getByLabelText('Escolher foto de perfil'), new File(['png'], 'eu.png', { type: 'image/png' }))
    await usuario.clear(screen.getByLabelText('Curso'))
    await usuario.type(screen.getByLabelText('Curso'), 'Psicologia')
    await usuario.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByLabelText('Curso: Psicologia', { selector: '.profile-course .course-badge' })).toBeInTheDocument()
    const envio = api.chamadas.find((c) => c.caminho === '/perfil/foto')
    expect(envio).toMatchObject({ metodo: 'POST' })
    expect((envio!.corpo as { foto: File }).foto.name).toBe('eu.png')
    expect(api.chamadas.some((c) => c.metodo === 'PUT' && c.caminho === '/perfil')).toBe(true)
    expect(api.usuarios.find((u) => u.id === 1)?.curso).toBe('Psicologia')
    // A foto devolvida pelo back aparece no perfil e no menu.
    const foto = api.usuarios.find((u) => u.id === 1)!.avatar_url
    expect(foto).toMatch(/^blob:/)
    expect(screen.getAllByRole('img', { name: 'Ana Souza' }).some((img) => img.getAttribute('src') === foto)).toBe(true)
  })

  it('recusa foto de perfil fora do formato antes de enviar', async () => {
    const { usuario, api } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    fireEvent.change(screen.getByLabelText('Escolher foto de perfil'), { target: { files: [new File(['gif'], 'eu.gif', { type: 'image/gif' })] } })

    expect(screen.getByRole('alert')).toHaveTextContent('A foto deve ser JPG, PNG ou WEBP.')
    expect(api.chamadas.some((c) => c.caminho === '/perfil/foto')).toBe(false)
  })

  it('sem conexão, as amizades mostram "Você está offline" e o "Tentar novamente" recupera', async () => {
    const { usuario, api } = await logado('/profile')
    // As três listas de amizade falham na primeira vez (sem rede), depois voltam.
    let falhas = 3
    const original = api.fetchFalso.getMockImplementation()!
    api.fetchFalso.mockImplementation(async (entrada, init) => {
      if (String(entrada).includes('/amizades') && falhas > 0) { falhas--; throw new TypeError('Failed to fetch') }
      return original(entrada, init)
    })

    expect(await screen.findByText('Você está offline')).toBeInTheDocument()
    expect(screen.getByText('Conecte-se à internet para ver suas amizades.')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { name: 'Amigos' })).toBeInTheDocument()
    expect(screen.queryByText('Você está offline')).not.toBeInTheDocument()
  })

  it('sair revoga o token e volta ao login', async () => {
    const { usuario, api } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Entre na conversa.' })).toBeInTheDocument()
    expect(api.tokens.size).toBe(0)
    expect(localStorage.getItem('tpost-token')).toBeNull()
  })
})

// As amizades ficam no próprio perfil, como no app mobile.
describe('amigos', () => {
  it('a antiga página de amigos leva ao perfil', async () => {
    await logado('/friends')

    expect(await screen.findByRole('heading', { name: 'Ana Souza' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/profile')
  })

  it('lista amigos e solicitações recebidas, e aceita uma solicitação', async () => {
    const { usuario } = await logado('/profile')

    const recebidas = (await screen.findByRole('heading', { name: 'Solicitações recebidas' })).closest('.friend-group') as HTMLElement
    expect(within(recebidas).getByText('Diego Rocha')).toBeInTheDocument()

    await usuario.click(within(recebidas).getByRole('button', { name: 'Aceitar' }))

    expect(await screen.findByText('Solicitação aceita.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Solicitações recebidas' })).not.toBeInTheDocument()
    const amigos = screen.getByRole('heading', { name: 'Amigos' }).closest('.friend-group') as HTMLElement
    expect(within(amigos).getByText('Bruno Lima')).toBeInTheDocument()
    expect(within(amigos).getByText('Diego Rocha')).toBeInTheDocument()
  })

  it('acha a pessoa pelo @ na busca normal e envia a solicitação de lá', async () => {
    const { usuario, api } = await logado('/', 2)

    await usuario.type(await screen.findByLabelText('Buscar pessoas e assuntos'), '@carla')
    await usuario.click(screen.getByRole('button', { name: 'Pesquisar' }))

    const pessoas = await screen.findByRole('region', { name: 'Pessoas encontradas' })
    expect(await within(pessoas).findByText('Carla Mendes')).toBeInTheDocument()
    expect(api.chamadas.find((c) => c.caminho.startsWith('/usuarios?'))).toMatchObject({ metodo: 'GET', caminho: '/usuarios?busca=%40carla' })

    await usuario.click(within(pessoas).getByRole('button', { name: 'Adicionar amigo' }))
    expect(await within(pessoas).findByText('Solicitação enviada')).toBeInTheDocument()
    expect(api.amizades.at(-1)).toMatchObject({ solicitante_id: 2, destinatario_id: 3, status: 'pendente' })
  })

  it('na busca, quem já é amigo aparece como amigo (a relação vem do back)', async () => {
    await logado('/explore?q=ana', 2)

    const pessoas = await screen.findByRole('region', { name: 'Pessoas encontradas' })
    expect(await within(pessoas).findByText('Ana Souza')).toBeInTheDocument()
    expect(within(pessoas).getByRole('button', { name: 'Desfazer amizade' })).toBeInTheDocument()
    expect(within(pessoas).queryByRole('button', { name: 'Adicionar amigo' })).not.toBeInTheDocument()
  })

  it('o perfil não tem mais o campo de adicionar pelo ID', async () => {
    await logado('/profile')

    expect(await screen.findByRole('heading', { name: 'Amigos' })).toBeInTheDocument()
    expect(screen.queryByLabelText('ID do usuário')).not.toBeInTheDocument()
  })

  it('recusa a solicitação recebida', async () => {
    const { usuario, api } = await logado('/profile')

    const recebidas = (await screen.findByRole('heading', { name: 'Solicitações recebidas' })).closest('.friend-group') as HTMLElement
    await usuario.click(within(recebidas).getByRole('button', { name: 'Recusar' }))

    expect(await screen.findByText('Solicitação recusada.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Solicitações recebidas' })).not.toBeInTheDocument()
    expect(api.chamadas.some((c) => c.metodo === 'POST' && c.caminho === '/amizades/2/recusar')).toBe(true)
    expect(api.amizades.find((a) => a.id === 2)).toBeUndefined()
  })

  it('cancela a solicitação enviada', async () => {
    const { usuario, api } = await logado('/profile')

    const enviadas = (await screen.findByRole('heading', { name: 'Solicitações enviadas' })).closest('.friend-group') as HTMLElement
    expect(within(enviadas).getByText('Fábio Nunes')).toBeInTheDocument()
    await usuario.click(within(enviadas).getByRole('button', { name: 'Cancelar' }))

    expect(await screen.findByText('Solicitação cancelada.')).toBeInTheDocument()
    expect(api.chamadas.some((c) => c.metodo === 'DELETE' && c.caminho === '/amizades/5')).toBe(true)
    expect(screen.queryByRole('heading', { name: 'Solicitações enviadas' })).not.toBeInTheDocument()
  })

  it('desfaz a amizade depois de confirmar', async () => {
    const { usuario, api } = await logado('/profile')

    const amigos = (await screen.findByRole('heading', { name: 'Amigos' })).closest('.friend-group') as HTMLElement
    const linhaDoBruno = (await within(amigos).findByText('Bruno Lima')).closest('.friend-row') as HTMLElement
    await usuario.click(within(linhaDoBruno).getByRole('button', { name: 'Desfazer' }))
    await usuario.click(within(screen.getByRole('alertdialog', { name: 'Desfazer amizade com Bruno Lima?' })).getByRole('button', { name: 'Desfazer' }))

    expect(await screen.findByText('Amizade desfeita.')).toBeInTheDocument()
    expect(within(amigos).queryByText('Bruno Lima')).not.toBeInTheDocument()
    expect(api.amizades.find((a) => a.id === 1)).toBeUndefined()
  })
})

// Publicar é feito no próprio feed, como no X; o "Publicar" do menu abre uma janela.
describe('feed e publicação', () => {
  async function caixaDoFeed() {
    const texto = await screen.findByLabelText('O que está acontecendo na Toledo?')
    return { texto, publicar: within(texto.closest('form')!).getByRole('button', { name: 'Publicar' }) }
  }

  it('publica direto no feed e o post aparece no topo com o autor logado', async () => {
    const { usuario } = await logado('/')
    const { texto, publicar } = await caixaDoFeed()

    await usuario.type(texto, 'Prova de cálculo adiada!')
    await usuario.click(publicar)

    const primeiro = (await screen.findAllByRole('article'))[0]
    expect(within(primeiro).getByText('Prova de cálculo adiada!')).toBeInTheDocument()
    expect(within(primeiro).getByText('Ana Souza')).toBeInTheDocument()
    expect(texto).toHaveValue('')
    expect(window.location.pathname).toBe('/')
  })

  it('o "Publicar" do menu abre uma janela sem sair da página atual', async () => {
    const { usuario } = await logado('/news')
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' })

    await usuario.click(within(menu).getByRole('button', { name: 'Publicar' }))
    const janela = screen.getByRole('dialog', { name: 'Nova publicação' })
    expect(window.location.pathname).toBe('/news')

    await usuario.type(within(janela).getByLabelText('O que está acontecendo na Toledo?'), 'Postado pela janela')
    await usuario.click(within(janela).getByRole('button', { name: 'Publicar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
    const novo = (await screen.findByText('Postado pela janela')).closest('article')
    expect(screen.getAllByRole('article')[0]).toBe(novo)
  })

  it('o endereço antigo /compose leva ao feed', async () => {
    await logado('/compose')

    expect(await screen.findByLabelText('O que está acontecendo na Toledo?')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it('texto recusado pela moderação do back mostra o aviso, mantém o texto e libera ao editar', async () => {
    const { usuario } = await logado('/')
    const { texto, publicar } = await caixaDoFeed()

    await usuario.type(texto, 'vou te matar')
    await usuario.click(publicar)

    const aviso = await screen.findByText('Sua publicação não foi enviada porque viola as regras da comunidade.')
    expect(aviso.closest('[role="alert"]')).toHaveTextContent('Conteúdo não enviado')
    expect(texto).toHaveValue('vou te matar')
    expect(publicar).toBeEnabled()

    await usuario.type(texto, ' de rir')
    expect(screen.queryByText('Conteúdo não enviado')).not.toBeInTheDocument()
  })

  it('o limite é de 280 caracteres', async () => {
    const { usuario } = await logado('/')
    const { texto, publicar } = await caixaDoFeed()

    await usuario.click(texto)
    await usuario.click(texto)
    await usuario.paste('a'.repeat(281))
    expect(publicar).toBeDisabled()
  })
})
