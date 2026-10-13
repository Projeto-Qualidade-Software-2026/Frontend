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

## Verificar

```powershell
npm run lint
npm run build
```
