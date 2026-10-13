import { render, screen, waitFor, within } from '@testing-library/react'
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

    expect(await screen.findByRole('heading', { name: 'O pulso do dia' })).toBeInTheDocument()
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

    expect(await screen.findByRole('heading', { name: 'O pulso do dia' })).toBeInTheDocument()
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

    expect(await screen.findByRole('heading', { name: 'O pulso do dia' })).toBeInTheDocument()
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
    await waitFor(() => expect(screen.getByText('1', { selector: '.profile-stats strong' })).toBeInTheDocument())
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

  it('sair revoga o token e volta ao login', async () => {
    const { usuario, api } = await logado('/profile')

    await usuario.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Entre na conversa.' })).toBeInTheDocument()
    expect(api.tokens.size).toBe(0)
    expect(localStorage.getItem('tpost-token')).toBeNull()
  })
})

describe('amigos', () => {
  it('lista amigos e solicitações recebidas, e aceita uma solicitação', async () => {
    const { usuario } = await logado('/friends')

    const recebidas = (await screen.findByRole('heading', { name: 'Solicitações recebidas' })).closest('section')!
    expect(within(recebidas).getByText('Carla Mendes')).toBeInTheDocument()

    await usuario.click(within(recebidas).getByRole('button', { name: 'Aceitar' }))

    expect(await screen.findByText('Solicitação aceita.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Solicitações recebidas' })).not.toBeInTheDocument()
    const amigos = screen.getByRole('heading', { name: 'Seus amigos' }).closest('section')!
    expect(within(amigos).getByText('Bruno Lima')).toBeInTheDocument()
    expect(within(amigos).getByText('Carla Mendes')).toBeInTheDocument()
  })

  it('envia solicitação pelo ID e mostra os erros do back', async () => {
    const { usuario, api } = await logado('/friends', 2)
    const campo = await screen.findByLabelText('ID do usuário')

    await usuario.type(campo, 'abc')
    await usuario.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o ID numérico do usuário.')

    await usuario.clear(campo)
    await usuario.type(campo, '1')
    await usuario.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma solicitação ou amizade entre esses usuários.')

    await usuario.clear(campo)
    await usuario.type(campo, '3')
    await usuario.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Solicitação de amizade enviada.')).toBeInTheDocument()
    expect(api.amizades.at(-1)).toMatchObject({ solicitante_id: 2, destinatario_id: 3, status: 'pendente' })
  })
})

describe('feed e publicação', () => {
  it('publicação nova aparece no topo com o autor logado', async () => {
    const { usuario } = await logado('/compose')

    await usuario.type(await screen.findByLabelText('O que está acontecendo?'), 'Prova de cálculo adiada!')
    await usuario.click(screen.getByRole('button', { name: 'Publicar' }))

    const primeiro = (await screen.findAllByRole('article'))[0]
    expect(within(primeiro).getByText('Prova de cálculo adiada!')).toBeInTheDocument()
    expect(within(primeiro).getByText('Ana Souza')).toBeInTheDocument()
  })

  it('moderação local bloqueia termos proibidos e o limite de 280 caracteres', async () => {
    const { usuario } = await logado('/compose')
    const texto = await screen.findByLabelText('O que está acontecendo?')

    await usuario.type(texto, 'vou te matar')
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    expect(screen.getByText('Revisão necessária')).toBeInTheDocument()

    await usuario.clear(texto)
    await usuario.click(texto)
    await usuario.paste('a'.repeat(281))
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
  })
})
