import { useCallback, useEffect, useRef, useState } from 'react'
import type { Page } from './api'

// Lista paginada da API (feed, publicações de um perfil, notícias, mensagens), como as
// telas do mobile: carrega a primeira página, "carregar mais" pede a próxima e uma falha
// ao paginar não apaga o que já está na tela.
export function usePaged<T>(load: (page: number) => Promise<Page<T>>) {
  const [items, setItems] = useState<T[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [moreError, setMoreError] = useState<unknown>(null)
  // Cada recarga invalida páginas que ainda estejam a caminho.
  const generation = useRef(0)

  // Primeira página. Na abertura o "carregando" já começa ligado; só "tentar de novo" religa.
  const fetchFirst = useCallback(() => {
    const mine = ++generation.current
    load(1).then((result) => {
      if (mine !== generation.current) return
      setItems(result.items)
      setPage(result.page)
      setHasMore(result.hasMore)
      setError(null)
    }, (reason) => { if (mine === generation.current) setError(reason) })
      .finally(() => { if (mine === generation.current) setLoading(false) })
  }, [load])

  const reload = useCallback(() => {
    setLoading(true)
    setError(null)
    fetchFirst()
  }, [fetchFirst])

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return
    const mine = generation.current
    setLoadingMore(true)
    setMoreError(null)
    load(page + 1).then((result) => {
      if (mine !== generation.current) return
      setItems((current) => [...current, ...result.items])
      setPage(result.page)
      setHasMore(result.hasMore)
    }, (reason) => { if (mine === generation.current) setMoreError(reason) })
      .finally(() => { if (mine === generation.current) setLoadingMore(false) })
  }, [hasMore, load, loadingMore, page])

  useEffect(() => { fetchFirst() }, [fetchFirst])

  return { items, setItems, hasMore, loading, loadingMore, error, moreError, loadMore, reload }
}
