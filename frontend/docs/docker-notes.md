# 🐳 Docker notes: frontend (FFD-50)

My learning notes from containerising the React app. **Open in preview** (VS Code: `⇧⌘V`, or view on GitHub) and click any ▶ row to expand its explanation.

> Updated as I learn. Status: FFD-50 done ✅ (image, nginx, compose) · next: FFD-44 Cloud Run hosting → see [cloud-run-notes.md](cloud-run-notes.md)

**Contents**
1. [Core ideas](#1-core-ideas)
2. [Commands I've used](#2-commands-ive-used)
3. [Dockerfile, line by line](#3-dockerfile-line-by-line)
4. [.dockerignore](#4-dockerignore)
5. [nginx config, line by line](#5-nginx-config-line-by-line)
5b. [Docker Compose](#5b-docker-compose)
6. [Checking it works (curl)](#6-checking-it-works-curl)
7. [Gotchas I hit](#7-gotchas-i-hit)
8. [Quiz yourself](#8-quiz-yourself)

---

## 1. Core ideas

| Term | One-line meaning | Kitchen analogy |
|---|---|---|
| **Image** | A read-only package: an OS, tools and app files | The recipe plus all the packed ingredients |
| **Container** | A running (or stopped) instance of an image | Actually cooking the dish |
| **Layer** | Each Dockerfile step adds one layer; an image is a stack of them | Each step of the recipe, saved separately |
| **Registry** | Where images are stored and shared (Docker Hub, Google Artifact Registry) | The recipe library |
| **Build context** | The folder sent to Docker when you build (`.` = current folder) | What you put on the counter before cooking |
| **Cache** | Docker reuses a step's saved result if the step and its inputs are unchanged | Not re-soaking lentils if only the garnish changed |

<details>
<summary><b>Why Docker at all? Why not just run <code>npm run build</code>?</b></summary>

The image contains *everything* needed to run the app (nginx, config, built files) on a fixed Linux. It runs the same on my Mac, on a friend's laptop and on Cloud Run, with no "works on my machine" problems.
</details>

<details>
<summary><b>Why can a Mac run Linux containers?</b></summary>

Containers share the host's **Linux** kernel. macOS isn't Linux, so Docker Desktop runs a small hidden Linux VM and the containers run inside it. That's also why paths in errors look like `/host_mnt/Users/...`: that's how the VM sees my Mac's files.
</details>

<details>
<summary><b>arm64 vs amd64</b></summary>

My Mac (Apple Silicon) is **arm64**, and most cloud servers are **amd64** (Intel/AMD). An image built on my Mac is arm64 by default. For the cloud, build with `--platform linux/amd64`, or let the cloud build it.
</details>

<details>
<summary><b>The cache rule: the most important idea</b></summary>

Docker goes top to bottom. At each step it asks: *"Same instruction and same input files as last time?"*
- Yes → reuse ♻️
- No → run it again 🔄, **and every step below it runs again too**, even if those steps didn't need the change.

Docker can't see inside a `RUN` command. It doesn't know that `npm ci` only reads `package.json`; it only knows whether the step above changed.

➡️ **Order steps from "slow and rarely changes" to "changes often".** Copy `package*.json` and run `npm ci` *before* `COPY . .`.

| I changed… | Steps that rerun (in my Dockerfile) |
|---|---|
| A `.tsx` file | `COPY . .` and `npm run build` |
| `package.json` | `COPY package*.json`, `npm ci`, `COPY . .`, `npm run build` |
| Only a code comment | Same as `.tsx`, but `COPY --from=build` is **CACHED**: minification removes comments, so `dist/` came out byte-for-byte identical |
</details>

<details>
<summary><b>Layers are forever (security)</b></summary>

Deleting a file in a later step doesn't remove it from the earlier layer. Anyone with the image can extract every layer. **A secret copied into an image is leaked, even if it's deleted afterwards.** Keep `.env` files out with `.dockerignore`. If a build ever needs a secret, use `RUN --mount=type=secret` (it never lands in a layer).
</details>

<details>
<summary><b>Content size vs disk usage</b></summary>

| Image | Content (compressed download) | Disk (unpacked) |
|---|---|---|
| `node:24-alpine` | 62.7 MB | 239 MB |
| **`ffd-web`** | **29 MB** | **105 MB** |

`ffd-web` is smaller than Node by itself because of the **multi-stage build**: Node and `node_modules` stay in stage 1, which is never shipped.
</details>

---

## 2. Commands I've used

### Basics and inspecting

<details>
<summary><code>docker --version</code>: is Docker installed?</summary>

Prints the Docker CLI version (mine: 29.x). A quick check that the install worked.
</details>

<details>
<summary><code>docker run hello-world</code>: my first container</summary>

- `run` = create a container from an image and start it.
- `hello-world` = the image name. It isn't on my machine yet, so Docker **pulls** it from Docker Hub first, runs it, it prints a message, and the container **exits**.
</details>

<details>
<summary><code>docker pull node:24-alpine</code>: download an image without running it</summary>

- `node` = the image name. `24-alpine` = the **tag** (version and variant): Node 24 on Alpine Linux, a tiny distro.
- No tag means `:latest`. Always pin a tag so builds don't change under you.
</details>

<details>
<summary><code>docker images</code> / <code>docker images ffd-web</code>: list images</summary>

Shows the images on my machine: REPOSITORY, TAG, IMAGE ID, size. Add a name to filter the list.
</details>

<details>
<summary><code>docker ps</code> vs <code>docker ps -a</code>: list containers</summary>

- `docker ps` = **running** containers only.
- `-a` = **all** containers, including stopped ones (`Exited (0)` means it finished normally).
- `hello-world` showed up only with `-a`, because it had already exited.
</details>

<details>
<summary><code>docker container prune</code>: delete stopped containers</summary>

Stopped containers stay around (using disk) until removed. This removes **all** stopped ones. It asks for confirmation.
</details>

<details>
<summary><code>docker rmi ctx-test</code>: delete an image</summary>

`rmi` = remove image. I used it to remove the throwaway test images I built while checking `.dockerignore`.
</details>

<details>
<summary><code>docker history ffd-web</code>: see an image's layers</summary>

Lists every layer, the Dockerfile step that created it, and its size. Useful for "why is my image big?"
</details>

<details>
<summary><code>docker system df</code>: how much disk is Docker using?</summary>

A breakdown of images, containers, volumes and **build cache**. The build cache is where stage 1 (Node and `node_modules`) lives after a multi-stage build.
</details>

### Building

<details>
<summary><code>docker build -t ffd-web .</code>: build my image</summary>

| Part | Meaning |
|---|---|
| `build` | Read the `Dockerfile` and create an image |
| `-t ffd-web` | **Tag** (name) the image `ffd-web` (`:latest` implied) |
| `.` | **Build context** = this folder (minus `.dockerignore`). Run it from `frontend/` |

From the repo root instead: `docker build -t ffd-web ./frontend`.
In the output, `CACHED` = step reused, no `CACHED` = step ran again.
</details>

<details>
<summary><code>docker build -f Dockerfile.test -t ctx-test --progress=plain --no-cache .</code>: debug build</summary>

| Flag | Meaning |
|---|---|
| `-f Dockerfile.test` | Use a different Dockerfile (`-f -` = read it from stdin) |
| `--progress=plain` | Show the full output of every step (default output collapses it) |
| `--no-cache` | Ignore the cache and run every step fresh |

I used this to list what actually got into the build context and prove that `.env` was excluded.
</details>

<details>
<summary><code>docker build --platform linux/amd64 -t ffd-web .</code>: build for cloud servers</summary>

Builds an amd64 image on my arm64 Mac (slower, emulated). Needed if I push an image built locally to an amd64 host.
</details>

### Running

<details>
<summary><code>docker run --rm -p 8080:80 --name ffd ffd-web</code>: run my app</summary>

| Part | Meaning |
|---|---|
| `--rm` | Delete the container automatically when it stops (no clutter for `prune`) |
| `-p 8080:80` | **Port mapping** `MAC:CONTAINER`. Requests to `localhost:8080` on my Mac go to port 80 inside the container |
| `--name ffd` | Give it a name so other commands can use `ffd` instead of a random ID |
| `ffd-web` | The image to run |

Stop it with `Ctrl+C`.
`EXPOSE` in the Dockerfile does **not** open ports; it's documentation. `-p` is what actually connects them.
</details>

<details>
<summary><code>docker run --rm -p 8080:80 --name ffd -v "$(pwd)/nginx/default.conf:/etc/nginx/conf.d/default.conf:ro" ffd-web</code>: test a config without rebuilding</summary>

| Part | Meaning |
|---|---|
| `-v MAC_PATH:CONTAINER_PATH` | **Bind mount**: the container sees my Mac's file at that path, hiding the image's own copy |
| `"$(pwd)/..."` | `-v` needs an **absolute** path; `$(pwd)` = current folder. The quotes protect spaces |
| `:ro` | Read-only: the container can't modify my file |

Great for experimenting. nginx reads config only at startup, so **restart the container after each edit**. Later the config gets baked into the image with `COPY` instead.
⚠️ See [gotcha: typo creates a folder](#7-gotchas-i-hit).
</details>

<details>
<summary><code>docker run -it --rm alpine sh</code>: a throwaway Linux shell</summary>

- `-i` = keep input open, `-t` = give me a terminal. Together `-it` = an interactive session.
- `sh` = the command to run instead of the image's default.
- Try `cat /etc/os-release` (Alpine Linux, on my Mac!) and `uname -m` (aarch64 = arm64). `exit` to leave; `--rm` cleans up.
</details>

<details>
<summary><code>docker run --rm -e PORT=9090 -p 9090:9090 --name ffd ffd-web</code>: pass an environment variable</summary>

| Part | Meaning |
|---|---|
| `-e PORT=9090` | Set an environment variable inside the container. Cloud Run does exactly this with `PORT` |
| `-p 9090:9090` | nginx now listens on 9090 *inside*, so map 9090 → 9090 |

`-e` **overrides** the image's `ENV PORT=8080` default for this one container.
Without any `PORT` (before `ENV` was added) → `host not found in "${PORT}"`: nginx read the literal text as a hostname.
</details>

### Looking inside a running container

<details>
<summary><code>docker exec ffd cat /etc/nginx/conf.d/default.conf</code>: run a command inside it</summary>

- `exec` = run an extra command in an **already running** container (`ffd`).
- Here: print the nginx config it's actually using.
</details>

<details>
<summary><code>docker exec ffd ls /usr/share/nginx/html/assets</code>: list the built files</summary>

Shows the hashed files (`index-Bx7k2a.js`) that Vite produced and nginx serves.
</details>

<details>
<summary><code>docker exec -it ffd sh</code>: open a shell inside it</summary>

Like SSH into the container. Look around, then `exit`. The container keeps running.
</details>

---

## 3. Dockerfile, line by line

```dockerfile
# ---------- Stage 1: build ----------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- Stage 2: serve ----------
FROM nginx:alpine
ENV PORT=8080
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
```

<details>
<summary><code>FROM node:24-alpine AS build</code></summary>

- `FROM` = start from this base image (every Dockerfile begins with one).
- `AS build` = name this stage `build` so a later stage can copy from it.
- Node is needed only to **build** (Vite), not to serve.
</details>

<details>
<summary><code>WORKDIR /app</code></summary>

Create `/app` if needed and `cd` into it for all the following steps. Relative paths like `./` now mean `/app`.
</details>

<details>
<summary><code>COPY package.json package-lock.json ./</code></summary>

Copy **only** the dependency list first (from build context → `/app`). This layer changes only when dependencies change, so the slow `npm ci` below stays cached when only code changes. See [the cache rule](#1-core-ideas).
</details>

<details>
<summary><code>RUN npm ci</code></summary>

- `RUN` = execute a command **at build time** and save the result as a layer.
- `npm ci` = clean install, exactly as in `package-lock.json` (unlike `npm install`, which may update the lock). It installs **Linux** versions of native packages, which is why my Mac's `node_modules` is excluded.
</details>

<details>
<summary><code>COPY . .</code></summary>

Copy the whole build context (minus `.dockerignore`) into `/app`. Any source change invalidates this step and everything after it.
</details>

<details>
<summary><code>RUN npm run build</code></summary>

`tsc -b && vite build` → produces `/app/dist` (`index.html` plus hashed `assets/`).
</details>

<details>
<summary><code>FROM nginx:alpine</code> (second FROM = new stage)</summary>

A second `FROM` starts a **brand-new, empty image**. Nothing from stage 1 comes along unless it's copied explicitly. This is the **multi-stage build**: the final image has only nginx and my files (~29 MB), with no Node and no `node_modules`.
</details>

<details>
<summary><code>COPY --from=build /app/dist /usr/share/nginx/html</code></summary>

- `--from=build` = copy from the stage named `build`, not from my Mac.
- `/usr/share/nginx/html` = the folder the nginx image serves by default.
</details>

<details>
<summary><code>ENV PORT=8080</code></summary>

Bakes a **default** environment variable into the image, so the container works even if nobody passes `-e PORT`.

| | Where it's set | When |
|---|---|---|
| `ENV` in Dockerfile | Inside the image | The default, for every container |
| `-e` in `docker run` | Command line / Cloud Run | Overrides the default for this one container |
</details>

<details>
<summary><code>COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template</code></summary>

The permanent version of the `-v` bind mount: the file now lives **inside the image** (Cloud Run can't see my Mac). It copies from the **build context**, not `--from=build`.
It goes **before** the `dist` copy because config rarely changes and `dist` changes on every build (the cache rule).
Can't add `nginx/` to `.dockerignore`: it applies to the **whole build, all stages**, so this COPY would fail. Side effect: editing the config also reruns stage 1's `COPY . .` (the folder is in the context).
</details>

<details>
<summary><code>EXPOSE 8080</code></summary>

**Documentation only**: "this container listens on 8080." It opens nothing; `docker run -p` does the real mapping.
</details>

---

## 4. .dockerignore

Files listed here are **not sent** to Docker as the build context, so `COPY . .` can't copy them.

```gitignore
node_modules/        # the image installs its own Linux copies (npm ci)
dist/                # the image builds its own
.env*                # secrets: anything COPY'd stays in a layer forever…
!.env.example        # …except the example file (! = "don't ignore")
Dockerfile*          # the image doesn't need its own recipe
.dockerignore
.claude/  .vscode/  .idea/   # editor and AI-assistant noise
docs/                # these notes: editing them shouldn't trigger a rebuild
**/.DS_Store         # macOS junk, at any depth
**/*.log
```

<details>
<summary><b>How is it different from <code>.gitignore</code>?</b></summary>

- Patterns are matched from the **context root**. `.DS_Store` only matches the top level; `**/.DS_Store` matches at any depth.
- A trailing `/` means "folders only", so `.DS_Store/` would **not** match the file.
- Order matters for `!`: the exception must come **after** the rule it overrides.
</details>

<details>
<summary><b>Why it matters (two reasons)</b></summary>

1. **Speed**: my build context went from **239 MB → 2 MB** after adding it (no `node_modules`).
2. **Safety**: `.env` with real keys never enters an image layer.
3. Bonus: changes to ignored files (like these notes) don't invalidate the `COPY . .` cache.
</details>

---

## 5. nginx config, line by line

File: `frontend/nginx/default.conf.template` (copied into the image at `/etc/nginx/templates/`)

```nginx
server {
    listen      ${PORT};
    server_name _;
    root        /usr/share/nginx/html;
    index       index.html;

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files  $uri =404;
    }

    location / {
        add_header Cache-Control "no-cache";
        try_files  $uri $uri/ /index.html;
    }
}
```

<details>
<summary><b>The problem it solves: 404 on refresh</b></summary>

- **Clicking a link**: React Router changes the URL *inside the browser*. No server request.
- **Refreshing `/expenses`**: the browser asks **nginx** for `/expenses`. The default config looks for the file `/usr/share/nginx/html/expenses`, doesn't find it, and returns **404**.
- Fix: "if no such file exists, send `index.html` and let React Router decide."
</details>

<details>
<summary><code>server { ... }</code></summary>

One website. Everything inside it is that site's settings.
</details>

<details>
<summary><code>listen ${PORT};</code> and the <code>.template</code> trick (step 4.5)</summary>

Cloud Run chooses the port and passes it as the env var `PORT`; if nothing listens there, the deploy fails. nginx **can't read env vars**, so the nginx image has a helper (`20-envsubst-on-templates.sh`, visible in the startup log):

```
/etc/nginx/templates/default.conf.template   (has ${PORT})
        ▼  at container start: ${PORT} → value of the PORT env var
/etc/nginx/conf.d/default.conf               (what nginx reads; replaces the built-in default)
```

**Two different moments:**

| When | Who | Replaces |
|---|---|---|
| Once, at container start | template helper (`envsubst`) | Only names that **exist as env vars**: `PORT` ✅, `uri` ❌ (left alone) |
| On every request | nginx | Its own variables: `$uri` = the path *this* request asked for |

Check what nginx actually got: `docker exec ffd cat /etc/nginx/conf.d/default.conf`
</details>

<details>
<summary><code>server_name _;</code></summary>

Which domain names this block answers for. `_` is a placeholder meaning "any".
</details>

<details>
<summary><code>root /usr/share/nginx/html;</code></summary>

The folder files are served from. A URL `/favicon.svg` → file `/usr/share/nginx/html/favicon.svg`. It's placed at `server` level so every `location` shares it.
</details>

<details>
<summary><code>index index.html;</code></summary>

When a **folder** is requested (like `/`), serve its `index.html`. That's why `/` worked even with the default config.
</details>

<details>
<summary><code>location /assets/ { ... }</code> and <code>location / { ... }</code>: how nginx picks one</summary>

A `location` = rules for URLs that start with that prefix. For prefix locations nginx compares **all** of them and picks the **longest match**, so **order in the file doesn't matter**.
`/assets/index-Bx7k2a.js` matches `/` (1 char) and `/assets/` (8 chars) → `/assets/` wins.
(Regex locations `~ ...` *are* checked in file order. I don't use any.)
</details>

<details>
<summary><code>try_files $uri $uri/ /index.html;</code>: the SPA fallback</summary>

`$uri` = nginx variable holding the requested path. `try_files A B C` = try each in order and use the first that exists.
For `/expenses`:
1. file `expenses`? ❌
2. folder `expenses/`? ❌
3. → serve `/index.html` ✅ React reads `/expenses` and shows that page.

Real files (`/favicon.svg`) still match at step 1.
**Side effect:** nginx now returns **200 for every URL**, so "page not found" becomes React's job. `/banana` shows a blank page because the app has no `path="*"` route.
</details>

<details>
<summary><code>try_files $uri =404;</code> (in /assets/)</summary>

For assets: serve the file, or return a **real 404**. No fallback to `index.html`. Otherwise an old tab asking for a deleted JS file would receive HTML pretending to be JS → a confusing "MIME type" error.
</details>

<details>
<summary><code>add_header Cache-Control "public, max-age=31536000, immutable";</code></summary>

| Part | Meaning |
|---|---|
| `public` | Any cache (browser, CDN) may store it |
| `max-age=31536000` | Fresh for 1 year (in seconds). Use it without asking the server |
| `immutable` | Don't re-check it **even when the user presses Reload** |

**Why it's safe:** Vite puts a content hash in the name. New content means a **new name**. The browser cache is keyed by URL, so a new build's `index-BBB.js` is a cache miss and gets downloaded; the old `index-AAA.js` just sits unused.
</details>

<details>
<summary><code>add_header Cache-Control "no-cache";</code> (for index.html)</summary>

`no-cache` ≠ "don't cache". It means **"keep a copy, but check with me before every use."** The check is cheap (usually `304 Not Modified`).
`index.html` never changes name, and it's the "menu" listing the current hashed files, so it must always be checked. If it were cached forever, users would never see a new build.
</details>

<details>
<summary><code>gzip on;</code> and friends (step 4.4)</summary>

```nginx
gzip            on;        # compress responses
gzip_min_length 1024;      # skip files < 1 KB (not worth it)
gzip_types      text/css application/javascript application/json image/svg+xml;
```
The browser sends `Accept-Encoding: gzip` ("I can unzip"). nginx replies with `Content-Encoding: gzip`. Text shrinks by about 70%. `text/html` is always included. PNG/JPG are already compressed, so they're left out.
**My results:** `AIInsights.page-*.js` went from 6,173 → 2,419 bytes (**−61%**). Small files shrink less, because there's less repetition; big bundles like `index-*.js` (~422 KB) shrink ~70%.

**Content negotiation:** without `Accept-Encoding: gzip` in the request, nginx sends the file **uncompressed** and no `Content-Encoding` header. The client says what it can handle; the server adapts. Browsers always ask for it.
</details>

---

## 5b. Docker Compose

File: `frontend/compose.yaml` (listed in `.dockerignore`, so editing it doesn't rebuild)

```yaml
services:
  frontend:          # service name (my choice)
    build: .         # = docker build .
    image: ffd-web   # = -t ffd-web
    ports:
      - "8080:8080"  # = -p 8080:8080   (quotes: stop YAML misreading the colon)
    environment:
      PORT: "8080"   # = -e PORT=8080
```

**Why:** settings live in a file instead of a long command, and one file can run **several containers together** (frontend + backend + db) on a shared network. YAML: indentation matters, spaces only.

| Command | What it does |
|---|---|
| `docker compose up --build` | Build if changed, then start **all** services. Terminal shows logs; Ctrl+C stops them |
| `docker compose up -d` | **Detached**: start in the background and give the terminal back |
| `docker compose logs -f [service]` | Follow logs (Ctrl+C stops *watching*, not the container) |
| `docker compose ps` | Like `docker ps`, but only this project's containers |
| `docker compose stop` | Stop; containers and network **stay** (quick restart) |
| `docker compose down` | **Delete** containers and network (image is kept). Needed because compose has no `--rm` |
| `docker compose up web` | Start one service **plus whatever it `depends_on`** |

<details>
<summary><b>Why is my container called <code>frontend-frontend-1</code>?</b></summary>

`<project>-<service>-<number>`. Project = **folder name** (`frontend/`), service = `frontend` from the file, number = copy (`--scale frontend=3` → -1, -2, -3). Set a top-level `name: ffd` to get `ffd-frontend-1`.
</details>

<details>
<summary><b>Many services: which one starts?</b></summary>

`up` starts **all** of them. `up <name>` starts that one plus its `depends_on` chain. `depends_on` only waits for the container to *start*, not to be *ready* (that needs a `healthcheck`). `profiles: [tools]` makes a service optional (`--profile tools up`).
Services reach each other **by service name** on the project network: `http://api:4000`, `mongodb://db:27017`.
</details>

<details>
<summary><b>Ctrl+C vs <code>down</code></b></summary>

`docker run --rm` deleted containers automatically when they stopped. Compose has no `--rm`: Ctrl+C only **stops**, leaving an `Exited` container and the `frontend_default` network (see `docker ps -a`, `docker network ls`). `docker compose down` removes both.
</details>

## 6. Checking it works (curl)

| Command | Checks | Expected |
|---|---|---|
| `curl -sI http://localhost:8080/expenses \| head -1` | SPA fallback | `HTTP/1.1 200 OK` ✅ |
| `curl -sI http://localhost:8080/ \| grep -i cache-control` | index.html caching | `no-cache` ✅ |
| `curl -sI http://localhost:8080/assets/$JS \| grep -i cache-control` | asset caching | `max-age=31536000, immutable` ✅ |
| `curl -sI http://localhost:8080/assets/nope.js \| head -1` | missing asset | `404 Not Found` ✅ |
| `curl -sI -H "Accept-Encoding: gzip" …/assets/$JS \| grep -i content-encoding` | gzip on | `Content-Encoding: gzip` ✅ |
| same, **without** `-H "Accept-Encoding: gzip"` | negotiation | prints nothing (sent uncompressed) ✅ |
| `curl -s -H "Accept-Encoding: gzip" …/assets/$JS \| wc -c` | bytes over the wire | smaller than without `-H` |

Helper: `JS=$(docker exec ffd ls /usr/share/nginx/html/assets | grep '\.js$' | head -1)` stores the name of one built JS file in `$JS`.

<details>
<summary><b>curl flags</b></summary>

- `-s` = silent (no progress bar).
- `-I` = fetch **headers only** (a HEAD request).
- `-H "Accept-Encoding: gzip"` = send a request header, pretending to be a browser that can unzip.
- `| head -1` = only the first line (the status). `| grep -i x` = only lines containing x, case-insensitive.
</details>

---

## 7. Gotchas I hit

<details>
<summary>❌ <b><code>host not found in "${PORT}" of the "listen" directive</code></b></summary>

Ran the container without `-e PORT`. The template helper only replaces env vars that exist, so `${PORT}` stayed as literal text; `listen` accepts `host:port`, so nginx tried to look up a host called `${PORT}`. Fixed with `ENV PORT=8080` in the Dockerfile (a default that `-e` can override).
</details>

<details>
<summary>❌ <b>"Are you trying to mount a directory onto a file?"</b></summary>

My file was named `default.config`, but I mounted `default.conf`. When a `-v` source path **doesn't exist**, Docker silently **creates an empty folder** there and mounts that. Fix: `rmdir nginx/default.conf` (removes only empty folders), rename the file, run again.
**Lesson:** a typo in `-v` = a mystery folder. Check with `ls -la` (`d` at the start = directory).
</details>

<details>
<summary>❌ <b><code>.Ds_Store/</code> in .dockerignore didn't work</b></summary>

Wrong case, and a trailing `/` means folders only. Correct: `**/.DS_Store`.
</details>

<details>
<summary>❌ <b>Refresh on <code>/expenses</code> gave 404</b></summary>

The default nginx config doesn't know about client-side routing. Fixed with `try_files … /index.html` (section 5).
</details>

---

## 8. Quiz yourself

<details><summary>Q: I closed the terminal after <code>docker compose up</code>. Is the app still running? And after <code>up -d</code>?</summary>
Without <code>-d</code> it stops with the terminal. With <code>-d</code> it keeps running in the background until <code>stop</code>/<code>down</code>.
</details>

<details><summary>Q: Why does the template helper replace <code>${PORT}</code> but not <code>$uri</code>?</summary>
It only replaces names that exist as environment variables when the container starts. <code>$uri</code> is an nginx variable that gets a value on each request.
</details>

<details><summary>Q: I set <code>ENV PORT=8080</code> and run with <code>-e PORT=9090</code>. Which port?</summary>
9090. <code>-e</code> overrides the image's default.
</details>

<details><summary>Q: I only edited <code>nginx/default.conf.template</code>. Why did <code>npm run build</code> rerun?</summary>
The <code>nginx/</code> folder is in the build context, so stage 1's <code>COPY . .</code> sees a change, and everything below it reruns.
</details>

<details><summary>Q: I edit <code>Button.tsx</code>. Which steps rerun?</summary>
<code>COPY . .</code> and <code>npm run build</code>. <code>npm ci</code> stays cached.
</details>

<details><summary>Q: Why is <code>ffd-web</code> smaller than <code>node:24-alpine</code>?</summary>
Multi-stage: the final stage starts from nginx and copies only <code>dist/</code>. Node stays in stage 1.
</details>

<details><summary>Q: I <code>COPY .env</code> then <code>RUN rm .env</code>. Is it safe?</summary>
No. The file still exists in the earlier layer and can be extracted.
</details>

<details><summary>Q: Does <code>EXPOSE 80</code> let me open localhost:80?</summary>
No. It's documentation. You need <code>-p HOST:CONTAINER</code>.
</details>

<details><summary>Q: If assets are cached forever, how do users get a new build?</summary>
<code>index.html</code> is <code>no-cache</code>, so it's always re-checked and points to the new hashed names, which aren't in the cache yet.
</details>

<details><summary>Q: Does it matter whether <code>location /assets/</code> comes before <code>location /</code>?</summary>
No. nginx picks the longest matching prefix, whatever the order.
</details>
