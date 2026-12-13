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
# nginx's official unprivileged variant, not the stock `nginx` image. The stock
# image starts its master process as root, which needs CHOWN, SETUID and SETGID
# to set up its cache and drop to the worker user, so it cannot run with
# capabilities dropped. This one runs entirely as UID 101 (`nginx`) with no
# capabilities at all, keeps its pid file and temp paths in /tmp, and listens
# on 8080 because a non-root process conventionally avoids ports below 1024.
#
# It is `nginx/nginx-unprivileged`, not the older `nginxinc/nginx-unprivileged`:
# the project moved, and the old name stopped receiving builds at nginx 1.31.7.
FROM nginx/nginx-unprivileged:1-alpine@sha256:0f745d7ec5cb09d75655840bbb697623f07feff3a35c5d9125c2275639c5bf55 AS serve

# Only the built output crosses the stage boundary. Node, npm, node_modules and
# the entire source tree stay behind in the build stage, so the shipped image
# contains no toolchain and no application source — just static files and nginx.
# Copied root-owned and read-only to UID 101, so the server cannot modify the
# site it serves.
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

# The base image already runs as 101. Stated again so that a base image change
# can never silently put this container back on root.
USER 101

# The container holds no state: no database, no uploads directory, no writable
# application path. Run it with a read-only root filesystem, a tmpfs on /tmp
# (nginx's pid file and temp files), and every capability dropped:
#
#   docker run --read-only --tmpfs /tmp --cap-drop ALL \
#     --security-opt no-new-privileges -p 80:8080 <image>
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["/bin/sh", "-c", "wget --quiet --tries=1 --spider http://localhost:8080/healthz || exit 1"]

CMD ["nginx", "-g", "daemon off;"]
