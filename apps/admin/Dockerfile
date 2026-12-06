# Built from the repo root context so the @avyra/shared workspace is available.
FROM node:20-alpine AS build
WORKDIR /repo
COPY package.json ./
COPY apps/admin/package.json ./apps/admin/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN npm install --no-audit --no-fund
COPY packages/shared ./packages/shared
COPY apps/admin ./apps/admin
ARG VITE_API_URL
ARG VITE_API_BASE_URL
ENV VITE_API_URL=${VITE_API_URL:-/api/v1}
# @avyra/shared reads VITE_API_BASE_URL at build time
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL:-${VITE_API_URL:-/api/v1}}
RUN npm run build --workspace apps/admin

FROM nginx:alpine
COPY --from=build /repo/apps/admin/dist /usr/share/nginx/html
COPY --from=build /repo/apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
