# ─────────────────────────────────────────────────────────────────────────────
# Stage 1 — build the static site
# ─────────────────────────────────────────────────────────────────────────────
# Base images are pinned by digest, not just by tag. A tag is mutable, so
# "node:26-alpine" can silently become a different image between the build that
# was tested and the build that ships. Renovate keeps these digests current.
FROM node:26-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS build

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
FROM nginx:1-alpine@sha256:15306c4d74667b1bc983f3683fd35331b2eceb1325c860df6905b568b3a0ebbb AS serve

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
