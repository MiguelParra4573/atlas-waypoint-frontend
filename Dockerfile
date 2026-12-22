# syntax=docker/dockerfile:1
# Frontend de Atlas Waypoint: build con Node y estaticos servidos por nginx.
FROM docker.io/library/node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
# --ignore-scripts: "prepare" configura hooks de git, que aqui no existen.
RUN npm ci --ignore-scripts
COPY . .
# URL publica del backend, fijada en el build (Vite la incrusta en el bundle).
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM docker.io/library/nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
