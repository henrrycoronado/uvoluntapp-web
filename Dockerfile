# Portal web: compilación con Node y publicación estática con nginx sin privilegios.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine AS final
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY --chmod=755 docker/entrypoint.sh /entrypoint.sh
USER root
# Parches de seguridad del sistema base publicados después de la imagen (escaneo Trivy de la CD).
RUN apk upgrade --no-cache && chown -R nginx:nginx /usr/share/nginx/html
USER nginx
EXPOSE 8080
ENTRYPOINT ["/entrypoint.sh"]
