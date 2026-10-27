# TPost

Aplicação web feita com React, TypeScript e Vite, inspirada em conversas sociais e voltada à comunidade estudantil.

## Executar

```powershell
npm run dev
```

## Páginas

- Feed com abas, curtidas, respostas e reposts.
- Explorar com busca, categorias e assuntos em destaque.
- Amizades com ações de seguir.
- Perfil e publicações do usuário.
- Login, cadastro e composição com moderação demonstrativa.
- Tema escuro padrão e alternância para tema claro.

Sem configuração, o feed usa dados demonstrativos locais. Para conectar uma API, crie um arquivo `.env.local` com `VITE_API_URL=http://localhost:3000` e reinicie o Vite.

A API deve oferecer `GET /posts`, retornando uma lista de publicações ou `{ "posts": [...] }`, e `POST /posts`, recebendo `{ "text": "..." }` e retornando a publicação criada. O formato da publicação segue o tipo `Post` em `src/data.ts`. Se a API estiver indisponível ou responder em formato inválido, o feed continua com dados locais. Curtidas, respostas, reposts, autenticação, amizades e moderação ainda são demonstrativos no frontend.

## Versão desktop (Windows)

O mesmo app roda como programa de desktop com [Electron](https://www.electronjs.org/). O build do Vite (`dist/`) é aberto numa janela própria, servido pelo protocolo `app://tpost/` (ver `electron/main.mjs`), e conversa com a API de produção (`VITE_API_URL` do `.env.desktop`).

```powershell
npm run desktop        # builda e abre o app em uma janela
npm run desktop:dev    # abre o app apontando para o `npm run dev` (http://localhost:5173)
npm run desktop:pack   # gera os instaladores em release/
```

`desktop:pack` cria `release/TPost-Setup-<versão>.exe` (instalador) e `release/TPost-Portatil-<versão>.exe` (roda sem instalar). Sem certificado de assinatura de código, o Windows mostra o aviso do SmartScreen na primeira execução: clique em **Mais informações > Executar assim mesmo**.

Para publicar uma versão, crie e envie uma tag (`git tag v1.0.0 && git push origin v1.0.0`). O workflow **Desktop** builda no Windows e anexa os instaladores à página de Releases do repositório. Ele também pode ser executado à mão em **Actions > Desktop > Run workflow**.

> Se o terminal ou o editor definir `ELECTRON_RUN_AS_NODE` (o VS Code faz isso), o Electron roda como Node puro e não abre a janela. Remova a variável antes: `Remove-Item Env:ELECTRON_RUN_AS_NODE`.

## Verificar

```powershell
npm run lint
npm run build
```
