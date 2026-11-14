# Production image for the Node services (api, workers). Build context: repository root.
#   docker build -f docker/node-service.Dockerfile --build-arg PACKAGE=@resqyn/api --build-arg ENTRY=dist/main.js .
FROM node:26-alpine AS build
RUN corepack enable
WORKDIR /repo
ENV HUSKY=0 CI=true
COPY . .
RUN pnpm install --frozen-lockfile
ARG PACKAGE
# Build the package and the workspace packages it depends on, then copy only what it needs to run.
RUN pnpm --filter "${PACKAGE}..." build
RUN pnpm --filter "${PACKAGE}" deploy --legacy --prod /out

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
ARG ENTRY
ENV ENTRY=${ENTRY}
USER node
CMD ["sh", "-c", "exec node $ENTRY"]
