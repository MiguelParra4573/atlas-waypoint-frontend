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
# Proveedor de mapa (opcional, se incrusta en el bundle; ver .env.example).
ARG VITE_MAPA_TESELAS_URL
ARG VITE_MAPA_CLAVE
ARG VITE_MAPA_ATRIBUCION
ARG VITE_MAPA_TAMANO_TESELA
ARG VITE_MAPA_ZOOM_MAXIMO
ARG VITE_MAPA_TRAFICO_URL
ARG VITE_MAPA_TRAFICO_ATRIBUCION
ENV VITE_MAPA_TESELAS_URL=$VITE_MAPA_TESELAS_URL \
    VITE_MAPA_CLAVE=$VITE_MAPA_CLAVE \
    VITE_MAPA_ATRIBUCION=$VITE_MAPA_ATRIBUCION \
    VITE_MAPA_TAMANO_TESELA=$VITE_MAPA_TAMANO_TESELA \
    VITE_MAPA_ZOOM_MAXIMO=$VITE_MAPA_ZOOM_MAXIMO \
    VITE_MAPA_TRAFICO_URL=$VITE_MAPA_TRAFICO_URL \
    VITE_MAPA_TRAFICO_ATRIBUCION=$VITE_MAPA_TRAFICO_ATRIBUCION
RUN npm run build

FROM docker.io/library/nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
