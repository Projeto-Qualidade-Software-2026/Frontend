import { act, renderHook, waitFor } from '@testing-library/react'
import type { ChangeEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Page } from '../src/api'
import { clockTime, formatCount, relativeTime, shortDate } from '../src/format'
import { readMedia, readProfilePhoto } from '../src/mediaFile'
import { useApp } from '../src/useApp'
import { usePaged } from '../src/usePaged'

// Funções de apoio das telas: formatação, leitura de arquivos, lista paginada.

describe('formatação', () => {
  const now = new Date(2026, 9, 26, 12, 0, 0)
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

  it('tempo relativo: agora, minutos, horas, dias e data', () => {
    expect(relativeTime(ago(30_000), now)).toBe('agora')
    expect(relativeTime(ago(5 * 60_000), now)).toBe('5min')
    expect(relativeTime(ago(2 * 3_600_000), now)).toBe('2h')
    expect(relativeTime(ago(3 * 86_400_000), now)).toBe('3d')
    expect(relativeTime(new Date(2026, 2, 12).toISOString(), now)).toBe('12 mar')
    expect(relativeTime(new Date(2024, 2, 12).toISOString(), now)).toBe('12 mar 2024')
  })

  it('contagens abreviadas truncam em vez de arredondar', () => {
    expect(formatCount(950)).toBe('950')
    expect(formatCount(1999)).toBe('1,9 mil')
    expect(formatCount(2000)).toBe('2 mil')
    expect(formatCount(1_250_000)).toBe('1,2 mi')
    expect(formatCount(3_400_000_000)).toBe('3,4 bi')
  })

  it('hora e data curta', () => {
    expect(clockTime(new Date(2026, 0, 1, 9, 5).toISOString())).toBe('09:05')
    expect(shortDate(new Date(2026, 8, 2).toISOString())).toBe('02 Set 2026')
  })
})

describe('leitura de arquivos', () => {
  const evento = (file?: File) => ({ target: { files: file ? [file] : [], value: 'antigo' } }) as unknown as ChangeEvent<HTMLInputElement>
  const arquivo = (tipo: string, tamanho = 10) => new File([new Uint8Array(tamanho)], 'arquivo', { type: tipo })

  it('mídia: ignora a escolha vazia e recusa tipo e tamanho inválidos', () => {
    const done = vi.fn()
    const fail = vi.fn()

    const vazio = evento()
    readMedia(vazio, done, fail)
    expect(vazio.target.value).toBe('')

    readMedia(evento(arquivo('application/pdf')), done, fail)
    expect(fail).toHaveBeenLastCalledWith('Escolha uma imagem ou um vídeo MP4, WEBM ou MOV.')
    readMedia(evento(arquivo('image/png', 5 * 1024 * 1024 + 1)), done, fail)
    expect(fail).toHaveBeenLastCalledWith('A imagem não pode ultrapassar 5 MB.')
    readMedia(evento(arquivo('video/mp4', 50 * 1024 * 1024 + 1)), done, fail)
    expect(fail).toHaveBeenLastCalledWith('O vídeo não pode ultrapassar 50 MB.')
    expect(done).not.toHaveBeenCalled()
  })

  it('mídia: vídeo vira endereço temporário e imagem vira data URL', async () => {
    URL.createObjectURL = () => 'blob:video'
    const done = vi.fn()

    readMedia(evento(arquivo('video/mp4')), done, vi.fn())
    expect(done).toHaveBeenCalledWith({ tipo: 'video', url: 'blob:video' }, expect.any(File))

    readMedia(evento(arquivo('image/png')), done, vi.fn())
    await waitFor(() => expect(done).toHaveBeenLastCalledWith({ tipo: 'imagem', url: expect.stringMatching(/^data:image\/png/) }, expect.any(File)))
  })

  it('foto de perfil: só JPG, PNG ou WEBP de até 2 MB', async () => {
    const done = vi.fn()
    const fail = vi.fn()

    readProfilePhoto(evento(), done, fail)
    readProfilePhoto(evento(arquivo('image/gif')), done, fail)
    expect(fail).toHaveBeenLastCalledWith('A foto deve ser JPG, PNG ou WEBP.')
    readProfilePhoto(evento(arquivo('image/png', 2 * 1024 * 1024 + 1)), done, fail)
    expect(fail).toHaveBeenLastCalledWith('A foto não pode ultrapassar 2 MB.')
    expect(done).not.toHaveBeenCalled()

    readProfilePhoto(evento(arquivo('image/webp')), done, fail)
    await waitFor(() => expect(done).toHaveBeenCalledWith(expect.any(File), expect.stringMatching(/^data:image\/webp/)))
  })
})

describe('useApp', () => {
  it('fora do AppProvider avisa o erro de uso', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useApp())).toThrow('useApp deve ser usado dentro de AppProvider.')
  })
})

describe('usePaged', () => {
  const pagina = (page: number, hasMore: boolean): Page<number> => ({ items: [page * 10, page * 10 + 1], page, hasMore })

  it('carrega a primeira página e acrescenta as seguintes', async () => {
    const load = vi.fn(async (page: number) => pagina(page, page < 2))
    const { result } = renderHook(() => usePaged(load))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toEqual([10, 11])
    expect(result.current.hasMore).toBe(true)

    await act(async () => result.current.loadMore())
    await waitFor(() => expect(result.current.items).toEqual([10, 11, 20, 21]))
    expect(result.current.hasMore).toBe(false)

    await act(async () => result.current.loadMore())
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('falha ao paginar não apaga a lista; falha na primeira página dá erro e "tentar de novo" recarrega', async () => {
    let falhar = false
    const load = vi.fn(async (page: number) => {
      if (falhar) throw new Error('caiu')
      return pagina(page, true)
    })
    const { result } = renderHook(() => usePaged(load))
    await waitFor(() => expect(result.current.loading).toBe(false))

    falhar = true
    await act(async () => result.current.loadMore())
    await waitFor(() => expect(result.current.moreError).toBeInstanceOf(Error))
    expect(result.current.items).toEqual([10, 11])

    act(() => result.current.reload())
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error))
    expect(result.current.loading).toBe(false)

    falhar = false
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.error).toBeNull())
    expect(result.current.items).toEqual([10, 11])
  })
})
