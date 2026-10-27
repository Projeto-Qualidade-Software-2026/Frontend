import { app, BrowserWindow, net, protocol, shell } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolverArquivo } from './caminho.mjs'

// O app roda sobre o build do Vite (dist/), servido por um protocolo próprio (app://tpost/).
// Assim o BrowserRouter e os caminhos absolutos (/assets/...) funcionam como na web, e a origem
// "app://tpost" é uma origem de verdade (localStorage do token, CORS da API).
const ESQUEMA = 'app'
const ORIGEM = `${ESQUEMA}://tpost`
const pastaDist = join(app.getAppPath(), 'dist')
// Em desenvolvimento (npm run desktop:dev) abre o servidor do Vite no lugar do build.
const urlDev = process.env.ELECTRON_START_URL

protocol.registerSchemesAsPrivileged([
  { scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

// Uma janela só: abrir o app de novo traz a que já existe para a frente.
if (!app.requestSingleInstanceLock()) app.quit()

/** @type {BrowserWindow | null} */
let janela = null

function criarJanela() {
  janela = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'TPost',
    icon: join(app.getAppPath(), 'build', 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  janela.on('closed', () => { janela = null })

  // Links externos (notícias, sites) abrem no navegador, nunca dentro do app.
  const externo = (url) => /^https?:\/\//.test(url) && !url.startsWith(urlDev ?? ORIGEM)
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (externo(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  janela.webContents.on('will-navigate', (evento, url) => {
    if (!externo(url)) return
    evento.preventDefault()
    shell.openExternal(url)
  })

  janela.loadURL(urlDev ?? `${ORIGEM}/`)
}

app.whenReady().then(() => {
  protocol.handle(ESQUEMA, (requisicao) => {
    const arquivo = resolverArquivo(pastaDist, new URL(requisicao.url).pathname)
    if (!arquivo) return new Response('Não encontrado', { status: 404 })
    return net.fetch(pathToFileURL(arquivo).toString())
  })
  criarJanela()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) criarJanela() })
})

app.on('second-instance', () => {
  if (!janela) return
  if (janela.isMinimized()) janela.restore()
  janela.focus()
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
