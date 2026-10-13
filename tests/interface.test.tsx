import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App'
import { criarApiFalsa } from './apiFalsa'

// Interações locais da interface (explorar, curtidas, respostas, tema), com usuário logado.

function abrirLogado(caminho: string) {
  const api = criarApiFalsa()
  localStorage.setItem('tpost-token', api.emitirToken(1))
  window.history.pushState({}, '', caminho)
  return { usuario: userEvent.setup(), ...render(<App />) }
}

describe('explorar', () => {
  it('filtra assuntos pela busca e limpa a busca', async () => {
    const { usuario } = abrirLogado('/explore')
    const busca = await screen.findByLabelText('Busque um assunto ou interesse')

    await usuario.type(busca, 'cinema')
    expect(screen.getByText('1 assuntos para explorar')).toBeInTheDocument()
    expect(screen.getByText('Cinema brasileiro')).toBeInTheDocument()

    await usuario.type(busca, 'xyz-nada')
    expect(screen.getByText('Nenhum assunto encontrado.')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Limpar busca' }))
    expect(screen.getByRole('heading', { name: 'Assuntos em movimento' })).toBeInTheDocument()
  })

  it('filtra por categoria', async () => {
    const { usuario } = abrirLogado('/explore')

    await usuario.click(await screen.findByRole('button', { name: 'Tecnologia' }))

    const resultados = screen.getByText('1 assuntos para explorar').closest('section')!
    expect(within(resultados).getByText('React Native')).toBeInTheDocument()
  })

  it('a busca da barra lateral abre o explorar com o termo', async () => {
    const { usuario } = abrirLogado('/')

    await usuario.type(await screen.findByLabelText('Buscar assuntos'), 'Design')
    await usuario.click(screen.getByRole('button', { name: 'Pesquisar' }))

    expect(window.location.pathname).toBe('/explore')
    expect(new URLSearchParams(window.location.search).get('q')).toBe('Design')
  })
})

describe('cartão de publicação', () => {
  it('curte, descurte e reposta atualizando as contagens', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = (await screen.findAllByRole('article'))[0]

    await usuario.click(within(cartao).getByRole('button', { name: 'Curtir' }))
    expect(within(cartao).getByRole('button', { name: 'Remover curtida' })).toHaveTextContent('249')

    await usuario.click(within(cartao).getByRole('button', { name: 'Remover curtida' }))
    expect(within(cartao).getByRole('button', { name: 'Curtir' })).toHaveTextContent('248')

    await usuario.click(within(cartao).getByRole('button', { name: 'Repostar' }))
    expect(within(cartao).getByRole('button', { name: 'Repostar' })).toHaveTextContent('33')
  })

  it('responde uma publicação', async () => {
    const { usuario } = abrirLogado('/')
    const cartao = (await screen.findAllByRole('article'))[0]

    await usuario.click(within(cartao).getByRole('button', { name: '18 respostas' }))
    await usuario.type(within(cartao).getByLabelText('Escreva uma resposta'), 'Concordo!')
    await usuario.click(within(cartao).getByRole('button', { name: 'Responder' }))

    expect(within(cartao).getByText('Concordo!')).toBeInTheDocument()
    expect(within(cartao).getByRole('button', { name: '19 respostas' })).toBeInTheDocument()
  })

  it('compartilhar copia o link', async () => {
    const { usuario } = abrirLogado('/')
    const copiar = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: copiar }, configurable: true })

    await usuario.click((await screen.findAllByRole('button', { name: 'Compartilhar' }))[0])

    expect(copiar).toHaveBeenCalledWith(window.location.href)
  })

  it('a aba "Seguindo" mostra estado vazio quando os amigos não publicaram', async () => {
    const { usuario } = abrirLogado('/')

    await usuario.click(await screen.findByRole('tab', { name: 'Seguindo' }))

    expect(screen.getByRole('heading', { name: 'Seu círculo está começando.' })).toBeInTheDocument()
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
