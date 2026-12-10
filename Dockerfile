FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run check

FROM nginx:stable-alpine
COPY --from=build /app/dist/ /usr/share/nginx/html/
ARG SOURCE_COMMIT
RUN test -n "$SOURCE_COMMIT" && printf '%s\n' "$SOURCE_COMMIT" > /usr/share/nginx/html/revision.txt
