// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Regras de arquitetura do front, verificadas lendo o código de src/.

const raiz = join(__dirname, '..', 'src')

function arquivos(pasta = raiz): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
    const caminho = join(pasta, item.name)
    if (item.isDirectory()) return arquivos(caminho)
    return /\.(ts|tsx)$/.test(item.name) ? [caminho] : []
  })
}

const codigo = arquivos().map((caminho) => ({ arquivo: relative(raiz, caminho).replaceAll('\\', '/'), texto: readFileSync(caminho, 'utf8') }))

describe('arquitetura do front', () => {
  it('só src/api.ts faz requisições HTTP', () => {
    const fora = codigo.filter(({ arquivo, texto }) => arquivo !== 'api.ts' && /\b(fetch|XMLHttpRequest|axios)\s*\(/.test(texto))
    expect(fora.map((item) => item.arquivo)).toEqual([])
  })

  it('a URL da API vem só de import.meta.env em api.ts (nada de endereço fixo)', () => {
    const fixos = codigo.filter(({ texto }) => /https?:\/\/(localhost|127\.0\.0\.1|[\w-]+\.fly\.dev)/.test(texto))
    expect(fixos.map((item) => item.arquivo)).toEqual([])
    expect(codigo.filter(({ texto }) => texto.includes('import.meta.env')).map((item) => item.arquivo)).toEqual(['api.ts'])
  })

  it('o token só é lido e gravado pelo cliente da API', () => {
    const fora = codigo.filter(({ arquivo, texto }) => arquivo !== 'api.ts' && texto.includes('tpost-token'))
    expect(fora.map((item) => item.arquivo)).toEqual([])
  })

  it('componentes e páginas não importam o cliente pela porta dos fundos', () => {
    // Páginas usam o estado (useApp) ou as funções exportadas de api.ts; nunca o localStorage do token.
    for (const { arquivo, texto } of codigo.filter((item) => ['pages.tsx', 'components.tsx'].includes(item.arquivo))) {
      expect(texto, arquivo).not.toMatch(/localStorage\.(getItem|setItem|removeItem)\('tpost-token'/)
    }
  })

  it('sem console.log, debugger ou segredos esquecidos', () => {
    for (const { arquivo, texto } of codigo) {
      expect(texto, arquivo).not.toMatch(/console\.log\(|\bdebugger\b/)
      expect(texto, arquivo).not.toMatch(/sk-ant-[\w-]{10,}|AKIA[0-9A-Z]{16}/)
    }
  })
})
