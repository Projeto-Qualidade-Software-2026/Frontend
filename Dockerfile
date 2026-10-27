# Imagem de produção do front (Fly.io): build do Vite + nginx servindo os arquivos estáticos.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# O Electron (app desktop) é só de desenvolvimento: não baixa o binário dele na imagem web.
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
RUN npm ci --no-audit --no-fund
COPY . .
# A URL da API entra no bundle no momento do build (variável VITE_ do Vite).
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN test -n "$VITE_API_URL" || (echo "Defina o build arg VITE_API_URL" && exit 1)
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
