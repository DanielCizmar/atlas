FROM node:24-bookworm-slim
WORKDIR /workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN npm install -g "$(node -p 'require("./package.json").packageManager')" \
    && chown -R node:node /workspace
USER node
RUN pnpm install --frozen-lockfile
COPY apps/web/index.html apps/web/tsconfig.json apps/web/vite.config.ts apps/web/
COPY apps/web/src apps/web/src
COPY apps/web/public apps/web/public
ENV DOCKER_DEV=1
EXPOSE 5173
CMD ["pnpm", "--filter", "@atlas/web", "dev", "--host", "0.0.0.0"]
