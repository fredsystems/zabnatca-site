# ─────────────────────────────────────────────────────────────────────────────
# Stage 1 — build the static site
# ─────────────────────────────────────────────────────────────────────────────
# Base images are pinned by digest, not just by tag. A tag is mutable, so
# "node:24-alpine" can silently become a different image between the build that
# was tested and the build that ships. Renovate keeps these digests current.
FROM node:24-alpine@sha256:d32cdf619f63fe0471182d08996dd516c6275bb5fd31ae06e55a570bd9e1ad43 AS build

WORKDIR /app

# Manifests first, so the dependency layer is reused whenever only site content
# changed — which is the common case for this repo.
COPY package.json package-lock.json ./

# `npm ci` installs exactly what the lockfile pins and fails if the lockfile is
# out of date with package.json.
#
# It also runs zero package install scripts: package.json declares
# `allowScripts` with esbuild and @parcel/watcher explicitly denied. Both were
# verified unnecessary — esbuild ships a statically linked binary via its
# platform optional-dependency, and @parcel/watcher only matters to `sass
# --watch`, which the build never uses. No arbitrary postinstall code executes
# in this image.
RUN npm ci

COPY astro.config.mjs tsconfig.json ./
COPY src/ ./src/
COPY public/ ./public/

# `npm run build` is `astro check && astro build`, so a type error or a
# content file that violates the Zod schema fails the image build rather than
# deploying a broken page.
RUN npm run build

# ─────────────────────────────────────────────────────────────────────────────
# Stage 2 — serve
# ─────────────────────────────────────────────────────────────────────────────
FROM nginx:1-alpine@sha256:4a73073bd557c65b759505da037898b61f1be6cbcc3c2c3aeac22d2a470c1752 AS serve

# Only the built output crosses the stage boundary. Node, npm, node_modules and
# the entire source tree stay behind in the build stage, so the shipped image
# contains no toolchain and no application source — just static files and nginx.
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

# The container holds no state: no database, no uploads directory, no writable
# application path. It is safe to run with a read-only root filesystem and all
# capabilities dropped except NET_BIND_SERVICE.
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["/bin/sh", "-c", "wget --quiet --tries=1 --spider http://localhost/healthz || exit 1"]

CMD ["nginx", "-g", "daemon off;"]
