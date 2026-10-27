// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { resolverArquivo } from '../electron/caminho.mjs'

// O app desktop serve o dist/ por app://tpost/. Aqui só se testa a tradução URL -> arquivo,
// que decide o que a janela pode ler (nada fora do build).

let dist: string

beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), 'tpost-dist-'))
  mkdirSync(join(dist, 'assets'))
  writeFileSync(join(dist, 'index.html'), '<div id="root"></div>')
  writeFileSync(join(dist, 'assets', 'app.js'), '')
  writeFileSync(join(dist, 'assets', 'logo tpost.svg'), '')
})

describe('app desktop: arquivos do build', () => {
  it('serve o arquivo que existe, inclusive com espaço no nome', () => {
    expect(resolverArquivo(dist, '/assets/app.js')).toBe(join(dist, 'assets', 'app.js'))
    expect(resolverArquivo(dist, '/assets/logo%20tpost.svg')).toBe(join(dist, 'assets', 'logo tpost.svg'))
    expect(resolverArquivo(dist, '/')).toBe(join(dist, 'index.html'))
  })

  it('rotas do app (sem extensão) caem no index.html, como no web', () => {
    expect(resolverArquivo(dist, '/messages/12')).toBe(join(dist, 'index.html'))
    expect(resolverArquivo(dist, '/u/anasouza')).toBe(join(dist, 'index.html'))
  })

  it('arquivo com extensão que não existe é 404 (null), não index.html', () => {
    expect(resolverArquivo(dist, '/assets/sumiu.js')).toBeNull()
  })

  it('não sai da pasta do build', () => {
    // Com ".." o caminho é reduzido para dentro do dist (nunca lê fora dele).
    expect(resolverArquivo(dist, '/../package.json')).toBeNull()
    expect(resolverArquivo(dist, '/%2e%2e/%2e%2e/etc/passwd')).toBe(join(dist, 'index.html'))
    expect(resolverArquivo(dist, '/..%5c..%5csegredo.txt')).toBeNull()
    // Escape de URL inválido não derruba o app.
    expect(resolverArquivo(dist, '/%E0%A4%A')).toBeNull()
  })
})
