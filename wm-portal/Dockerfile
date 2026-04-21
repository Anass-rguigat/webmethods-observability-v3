# -----------------------------------------------------------------------------
# Stage 1 — production Angular bundle
# @angular/cli and build toolchain live in devDependencies; full `npm ci` is
# required here. The final image is nginx-only (no Node runtime).
# -----------------------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration=production

# -----------------------------------------------------------------------------
# Stage 2 — nginx (non-root). Listens on 8080 (unprivileged); map host 4200:8080.
# -----------------------------------------------------------------------------
FROM nginx:1.27-alpine
RUN apk add --no-cache curl
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/wm-portal/browser /usr/share/nginx/html
RUN chown -R 101:0 /usr/share/nginx/html \
    /var/cache/nginx \
    /var/log/nginx \
    /etc/nginx/conf.d \
  && chmod -R g=u /usr/share/nginx/html \
    /var/cache/nginx \
    /var/log/nginx \
    /etc/nginx/conf.d
USER 101
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
