import { existsSync, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'

/**
 * Traduz o caminho de uma URL `app://tpost/...` no arquivo do build (`dist/`).
 * - Rotas do app (sem extensão, como /messages) caem no index.html, como o nginx do web faz.
 * - Arquivo que não existe, mas tem extensão, devolve null (404 de verdade).
 * - Caminho que tenta sair da pasta (../) devolve null.
 * @param {string} pastaDist pasta absoluta do build
 * @param {string} caminhoUrl pathname da URL (já com %xx)
 * @returns {string | null}
 */
export function resolverArquivo(pastaDist, caminhoUrl) {
  let relativo
  try {
    relativo = normalize(decodeURIComponent(caminhoUrl))
  } catch {
    return null
  }
  const arquivo = join(pastaDist, relativo)
  if (arquivo !== pastaDist && !arquivo.startsWith(pastaDist + sep)) return null
  if (existsSync(arquivo) && statSync(arquivo).isFile()) return arquivo
  return extname(relativo) ? null : join(pastaDist, 'index.html')
}
