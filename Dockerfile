# IU Alumni: production image — ONE Dockerfile for `docker compose up` and for Render (Week 12).
# Builds the Next.js app as "standalone" output (next.config.ts: only the files the server needs, see
# node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md) and starts
# it with scripts/start.sh: migrations → admin (when ADMIN_EMAIL + ADMIN_PASSWORD are set) → the
# server on 0.0.0.0:$PORT (default 3000).
# The same image also runs the migrations, the seed and seed:admin on their own (docker-compose.yml).
# Node 24 LTS (ships npm 11, which matches package-lock.json); Next.js 16 needs Node >= 20.9.

# ---- 1. Build: install all dependencies and run `next build` ----
FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Install dependencies first, so Docker can reuse this layer when only the code changes
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Turnstile's public site key is built into the page's JavaScript (NEXT_PUBLIC_…), so `next build`
# needs it as a build argument: docker-compose.yml passes it, and Render passes every environment
# variable of the service to `docker build` as a build argument — this ARG lets it in (empty = no box)
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build

# ---- 2. Run: the standalone server + what the scripts need, nothing else ----
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# The server listens on every interface (a container must be reachable from outside) and on PORT:
# 3000 here, Render sets its own. scripts/start.sh sets both again, because Docker itself sets
# HOSTNAME to the container's id.
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# The standalone server: server.js, the traced node_modules (next, react, pg, bcryptjs, nodemailer…)
# and package.json. The static files are not in it and are copied next to it (the docs' way).
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
# Static files served as-is from the site root, e.g. /logo.png (the university logo in the header)
COPY --from=builder /app/public ./public

# Database migrations, the migration runner, the seed scripts, the factories and the start script
# (all in scripts/). They use only pg and bcryptjs, which the app uses too, so the standalone
# node_modules already holds them.
COPY migrations ./migrations
COPY scripts ./scripts

# Next.js writes its runtime cache (e.g. the optimized images of next/image) to .next/cache, and the
# error handler appends server errors to logs/error.log, so the "node" user must own both
# (everything copied above belongs to root)
RUN mkdir -p .next/cache logs && chown -R node:node .next/cache logs

# Run as the unprivileged "node" user that the official image provides
USER node

EXPOSE 3000
CMD ["sh", "scripts/start.sh"]
