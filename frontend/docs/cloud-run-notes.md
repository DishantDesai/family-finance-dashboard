# ☁️ Google Cloud & Cloud Run notes (FFD-44 hosting · FFD-43 `/api` proxy)

My learning notes from hosting the frontend image on Google Cloud Run. **Open in preview** (VS Code: `⇧⌘V`, or on GitHub) and click any ▶ row to expand it.
Docker basics are in [docker-notes.md](docker-notes.md).

> Status: 1 account ✅ · 2 budget ✅ · 3 gcloud ✅ · 4 registry ✅ · 5 build & push ✅ · 6 deploy ✅ · 7 `/api` proxy ✅ (password + Secret Manager) · 8 phone test ✅ (works; mobile UI needs work → FFD-46/47) · CORS removed ✅ (FFD-43 done) · OAuth ⏳ (FFD-41/51)

**My values** (not secret: they appear in URLs)

| Thing | Value |
|---|---|
| Project ID | `ffd-frontend-517100-s8` |
| Region | `us-east1` (South Carolina, next to AWS `us-east-1` where the API lives) |
| Registry repo | `ffd-frontend` |
| Image | `us-east1-docker.pkg.dev/ffd-frontend-517100-s8/ffd-frontend/ffd-web:<tag>` |
| Service URL | https://ffd-web-763485942788.us-east1.run.app (`<service>-<project number>.<region>.run.app`) |
| Runtime identity | `ffd-web-runner@ffd-frontend-517100-s8.iam.gserviceaccount.com` (zero roles) |
| Budget | `ffd-1-dollar` (monthly, $1, alerts at 50% / 100% actual + 100% forecasted) |

**Contents**
1. [Core ideas](#1-core-ideas)
2. [Account, project, billing](#2-account-project-billing)
3. [gcloud CLI](#3-gcloud-cli)
4. [Artifact Registry](#4-artifact-registry)
5. [Build for amd64 and push](#5-build-for-amd64-and-push)
5b. [Deploy](#5b-deploy)
5c. [The /api proxy](#5c-the-api-proxy)
6. [Gotchas I hit](#6-gotchas-i-hit)
7. [Quiz yourself](#7-quiz-yourself)

---

## 1. Core ideas

| Term | One-line meaning |
|---|---|
| **Cloud Run** | **Container hosting**: give it an image, it runs it and gives back a public HTTPS URL |
| **Scale to zero** | No visitors → no container running → no cost. First visitor waits ~1 s (**cold start**) |
| **Project** | A folder for everything you create in Google Cloud; delete it and everything inside goes |
| **Billing account** | Your card; can pay for several projects |
| **API (service)** | Every Google Cloud product is an API, **disabled by default** in each project |
| **Artifact Registry** | Google's private image library (like Docker Hub) |
| **Region** | Where in the world it runs (`us-east1`) |

<details>
<summary><b>Kinds of hosting: where Cloud Run fits</b></summary>

| Type | You give it | Examples |
|---|---|---|
| Static hosting | Just files (`dist/`) | Netlify, Vercel, GitHub Pages, S3 + CloudFront |
| **Container hosting** | A Docker image | **Cloud Run**, Render, Fly.io, AWS App Runner |
| Serverless functions | Individual functions | AWS Lambda (my backend) |
| Full server (VM) | Nothing: you set up everything | EC2, DigitalOcean |

We use container hosting **because I wanted to learn Docker**. A static host would also work (and Netlify/Vercel can proxy `/api` too); the Docker route means **I** write the server rules (nginx) and they work anywhere.
</details>

<details>
<summary><b>Local Docker vs Cloud Run</b></summary>

| On my Mac | On Cloud Run |
|---|---|
| `docker build -t ffd-web .` | Same image, pushed to Artifact Registry |
| `docker run -p 8080:8080 ffd-web` | Cloud Run runs it for me |
| `http://localhost:8080` | `https://ffd-web-….run.app`, HTTPS included free |
| I choose the port (`-p`) | **Cloud Run chooses** and passes `PORT`; if nothing listens there, the deploy fails |
</details>

<details>
<summary><b>The planned architecture, and why the <code>/api</code> proxy</b></summary>

```
Phone ──► https://ffd-web-….run.app
            │  Cloud Run (nginx container)
            ├─ /, /expenses, /assets/…  → served from the image
            └─ /api/…  → nginx forwards ──► AWS API Gateway + Lambda
```

**CORS alone could be solved** by whitelisting `run.app` in the backend. The proxy is for the **login cookie**:
- A cookie belongs to the server that set it. **First party** = the site in the **address bar**; anything else the page calls in the background is **third party**, even my own API.
- iPhone Safari (and every iOS browser) **blocks third-party cookies**: it can't tell my API from an ad tracker. So a cookie from `amazonaws.com` on a `run.app` page gets thrown away → the next API call has no cookie → **401 Unauthorized**.
- With the proxy, the browser only sees `run.app`, so the cookie is first party and kept.

**When is a proxy needed?** Only if the frontend and backend are on **different sites**, **and** login uses **cookies**, **and** you can't put both under one domain. Companies usually buy one domain (`app.x.com` + `api.x.com` = same site). I'm using free hosting with two unrelated domains, so the proxy replaces a ~$12/yr domain.

**Why not a token in localStorage?** It works across sites, but any JavaScript (XSS, a bad npm package) can read it. An `HttpOnly` cookie can't be read by JS.
</details>

---

## 2. Account, project, billing

<details>
<summary><b>Project ID is permanent</b></summary>

Globally unique and **can never be changed**. It appears in image names, URLs and commands. The project *name* is just a label.
</details>

<details>
<summary><b>Free Trial: why a card if it's free?</b></summary>

The card stops fake mass sign-ups. I got **$427 credit** (Free Trial). During the trial Google **doesn't auto-charge**: I'd have to choose "upgrade to paid" myself. Without a trial, an account is a normal paid one and can be charged automatically.
</details>

<details>
<summary><b>Budget = an alarm, not a cap</b></summary>

- ✅ It emails me when spending reaches a threshold.
- ❌ It **doesn't stop** anything. Real protection: Cloud Run `--max-instances 1` (step 6).
- ⏱️ Billing data arrives **hours late**, so keep the threshold tiny.
- **Actual** = already spent. **Forecasted** = Google predicts it by month end (early warning).

Console: **☰ → Billing → Budgets & alerts**.
</details>

<details>
<summary><b>Which "Savings" boxes to untick in the budget</b></summary>

The budget measures cost **minus the ticked credits**. With trial credit, usage is paid by credit → spend shows 0 → the alarm never fires.

| Box | Real free money? | Setting |
|---|---|---|
| Free tier credits | ✅ permanent free allowance | **Keep ticked** (otherwise free usage = false alarms) |
| **Promotional credits** | ⚠️ trial credit that runs out | **Untick** → budget shows real usage |
| CUDs, SUDs, spending-based, subscription, others | Big-customer discounts | Doesn't matter |
</details>

---

## 3. gcloud CLI

`gcloud` is to Google Cloud what `docker` is to Docker. Commands are **repeatable** (they can go in CI), unlike clicks in the console.

<details>
<summary><code>brew install --cask google-cloud-sdk</code>: install</summary>

Then open a **new terminal** so `gcloud` is on the PATH. `gcloud --version` → mine: `Google Cloud SDK 594.0.1`.
</details>

<details>
<summary><code>gcloud init</code>: log in and choose a default project</summary>

Opens the browser to log in, then asks for a project (`ffd-frontend-517100-s8`). It saves **login + defaults** in `~/.config/gcloud/` (contains login tokens: never commit or share).
Every command then runs **as me, on that project**, unless overridden with `--project` (same idea as `ENV` default vs `-e`).
</details>

<details>
<summary><code>gcloud config list</code>: show current defaults</summary>

Shows `account`, `project`, and any defaults like region.
</details>

<details>
<summary><code>gcloud services enable artifactregistry.googleapis.com run.googleapis.com</code>: turn on APIs</summary>

Every API is **off by default** per project (safer, and nothing unexpected can bill). Enable only what's used:
- `artifactregistry`: the image library
- `run`: Cloud Run

`gcloud services list --enabled` shows what's on (Google adds a few automatically).
</details>

---

## 4. Artifact Registry

<details>
<summary><code>gcloud artifacts repositories create ffd-frontend --repository-format=docker --location=us-east1 --description="…"</code></summary>

| Part | Meaning |
|---|---|
| `ffd-frontend` | Repository name; holds several images |
| `--repository-format=docker` | Stores Docker images (it can also store npm, Python, … packages) |
| `--location=us-east1` | Same region as Cloud Run, next to AWS `us-east-1` → faster `/api` proxying |

`gcloud artifacts repositories list` shows it. About 0.5 GB/month storage is free; the image is ~29 MB. (TODO: add a cleanup policy so old images don't pile up.)
</details>

<details>
<summary><code>gcloud auth configure-docker us-east1-docker.pkg.dev</code>: let Docker log in</summary>

Adds a **credential helper** to `~/.docker/config.json`:
```json
"credHelpers": { "us-east1-docker.pkg.dev": "gcloud" }
```
= "when pushing or pulling from this host, ask `gcloud` for my login." No separate password.
</details>

<details>
<summary><b>How registry image names work</b></summary>

```
us-east1-docker.pkg.dev / ffd-frontend-517100-s8 / ffd-frontend / ffd-web : v1
└─ registry host ──────┘ └─ project ────────────┘ └─ repo ────┘ └ image ┘ └tag┘
```
Docker Hub images get short names (`nginx:alpine`); every other registry puts its **address in the name**. `docker push` reads the name to know **where** to upload.
</details>

---

## 5. Build for amd64 and push

<details>
<summary><code>docker image inspect ffd-web --format '{{.Os}}/{{.Architecture}}'</code>: which CPU is it for?</summary>

The local image is `linux/arm64` (Apple Silicon). Cloud Run machines are **amd64**. Pushing an arm64 image → the container fails with `exec format error` (the CPU can't read the instructions).
`--format '{{…}}'` picks fields out of the big JSON that `inspect` prints.
</details>

<details>
<summary><code>time docker build --platform linux/amd64 -t us-east1-docker.pkg.dev/…/ffd-web:v1 .</code></summary>

| Part | Meaning |
|---|---|
| `time` | Print how long the command took (`real` = wall-clock time) |
| `--platform linux/amd64` | Build for the cloud's CPU. The Mac **emulates** amd64, so it's slower (especially `npm ci`) |
| `-t <full name>` | Full registry name, so `push` knows where to go |
| `:v1` | Explicit version. **Avoid `:latest` for deploys**: I always know what's running, and rollback = deploy the old tag |

My build time (everything emulated): **1:42** → with `$BUILDPLATFORM` (below): **1:14**.
zsh `time` prints `user`/`system` (CPU used by the *docker CLI itself*: tiny, it only waits) and `total` (wall-clock). The real work happens in the Docker VM, so only `total` matters here.
</details>

<details>
<summary><code>docker push us-east1-docker.pkg.dev/…/ffd-web:v1</code>: upload</summary>

Uploads **layer by layer**. Layers the registry already has show `Layer already exists` / `Mounted from …` and aren't uploaded again.
Pushing `v2` after `v1`: only **3** layers were uploaded and the rest said `Layer already exists`. The registry stores layers by **content hash** and shares them between tags, so the unchanged nginx base layers are stored once.
Check: `gcloud artifacts docker images list us-east1-docker.pkg.dev/ffd-frontend-517100-s8/ffd-frontend`, or console **☰ → Artifact Registry**.
</details>

<details>
<summary><code>FROM --platform=$BUILDPLATFORM node:24-alpine AS build</code>: build natively, ship amd64</summary>

| Stage | Output | Depends on CPU? | Runs as |
|---|---|---|---|
| 1, build | `dist/` (HTML/JS/CSS run in the browser) | No | `$BUILDPLATFORM` = my Mac, **native arm64**, fast |
| 2, serve | the nginx program | Yes | `$TARGETPLATFORM` = `--platform linux/amd64` |

- `$BUILDPLATFORM` = the machine **doing** the build. `$TARGETPLATFORM` = what `--platform` asked for. Docker fills both in automatically.
- Stage 2 has only `COPY` (no `RUN`), so no emulation is needed there.
- The final image is still `linux/amd64`: it's **stage 2 only**, built on the amd64 `nginx:alpine`. Stage 1 isn't part of it.
- On CI (amd64 machines) `$BUILDPLATFORM` = amd64, so it stays correct.
- `--no-cache` = run every step fresh, for a fair time comparison.
</details>

---

## 5b. Deploy

<details>
<summary><code>gcloud iam service-accounts create ffd-web-runner --display-name="…"</code>: an identity for the container</summary>

A **service account** = an identity for a *program*. The container runs as it, and its roles decide what it can do inside Google Cloud.
Default = the **default compute service account** (created automatically when I enabled Cloud Run), which has the **Editor** role: far too much. nginx needs **no** Google Cloud permissions, so `ffd-web-runner` has **zero roles** (**least privilege**).
`gcloud iam service-accounts list` shows both. `763485942788` in the default one = my **project number** (numeric ID, next to the project ID I chose). Don't delete the default one; just don't use it.
</details>

<details>
<summary><code>gcloud run deploy ffd-web --image=… --region=us-east1 --service-account=… --allow-unauthenticated --max-instances=1 --port=8080</code></summary>

| Part | Meaning |
|---|---|
| `run deploy ffd-web` | Create or update the **service** `ffd-web` (part of the URL) |
| `--image=…:v2` | Image from my registry |
| `--service-account=ffd-web-runner@…` | Run as the zero-permission identity |
| `--allow-unauthenticated` | Anyone on the internet can open the URL (the app's own login comes in FFD-44) |
| `--max-instances=1` | At most 1 container = the real **cost cap**. One nginx handles ~80 requests at the same time |
| `--port=8080` | The `PORT` Cloud Run passes in and sends traffic to (8080 is the default) |

- **Image pull** is done by Google's **Cloud Run service agent**, not my runtime identity. That's why a zero-permission runtime still works.
- **Revision** = an unchanging snapshot of image + settings (`ffd-web-00001-qlt`). Each deploy makes a new one; rollback = send traffic to an older one, nothing is rebuilt.
</details>

<details>
<summary><b>HTTPS and HTTP/2 come free</b></summary>

```
Browser ──HTTPS (HTTP/2)──► Google front end ──plain HTTP──► container :8080 (nginx)
```
Google handles certificates, so nginx only needs `listen ${PORT};`. curl shows `HTTP/2 200`.
</details>

<details>
<summary><code>gcloud run services logs read ffd-web --region=us-east1 --limit=20</code>: logs</summary>

The requests nginx handled. Console: **☰ → Cloud Run → ffd-web → Logs**.
</details>

<details>
<summary><b>Cold start</b></summary>

After about 15 idle minutes Cloud Run scales to zero. The next visit starts a container, so the first load is slower; after that it's fast.
</details>

---

## 5c. The /api proxy

**Safety decision (logged on FFD-43; cleanup checklist for when OAuth ships is on FFD-41):** the backend has no login yet, so the proxy only goes to Cloud Run **behind a password** (nginx basic auth, 7.3), with the password file in Secret Manager (7.4). The AWS address is **never committed** (public repo): it comes from the `API_UPSTREAM` env var.

<details>
<summary><b>7.1 Frontend calls the relative <code>/api</code></b></summary>

- `client.ts`: `const BASE_URL = "/api";` → `apiClient.get("/expenses")` = `/api/expenses` on **whatever site I'm on**. One image works anywhere; nothing is baked in.
- `VITE_API_BASE_URL` removed from `.env` (still possible as an override).
- Dev proxy in `vite.config.ts`:
```ts
proxy: {
  "/api": {
    target: "http://localhost:4000",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ""),   // backend routes have no /api
  },
},
```
**CORS no longer matters:** CORS is a **browser-only** rule. The browser only sees `localhost:5173` → same origin. Vite → backend is server-to-server: no CORS.
</details>

<details>
<summary><b>The <code>Host</code> header ("address on the envelope") and <code>changeOrigin</code></b></summary>

Every request carries `Host: <site>`, because one server machine can host many sites and reads it to pick one.
A proxy forwarding the request must **re-address the envelope** to the target:
- Vite: opt-in with `changeOrigin: true`.
- nginx: does it **by default** (`Host` = the host in `proxy_pass`).

Locally it doesn't matter (serverless offline hosts one API). On AWS it does: API Gateway serves thousands of APIs and uses `Host` to find mine. Wrong envelope → 403/404.
</details>

<details>
<summary><b>7.2 nginx config</b></summary>

```nginx
location /api/ {
    resolver              8.8.8.8 valid=60s ipv6=off;
    set                   $api_upstream ${API_UPSTREAM};
    rewrite               ^/api/(.*)$ /$1 break;
    proxy_pass            $api_upstream;
    proxy_ssl_server_name on;
    proxy_set_header      X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

| Line | Meaning |
|---|---|
| `resolver 8.8.8.8 valid=60s ipv6=off` | Which DNS to ask; trust an answer for 60 s; IPv4 only (Cloud Run egress has no IPv6 by default) |
| `set $api_upstream ${API_UPSTREAM}` | Both moments: `${…}` filled at container start, `$api_upstream` used per request |
| `rewrite ^/api/(.*)$ /$1 break` | Strip `/api` (query string kept). `break` = stop rewriting, stay in this block |
| `proxy_pass $api_upstream` | Forward. A variable means DNS happens **at request time** |
| `proxy_ssl_server_name on` | **SNI** = the HTTPS envelope: tells AWS which certificate to present. **Off by default**; without it AWS refuses the connection |
| `X-Forwarded-For $proxy_add_x_forwarded_for` | Note for the backend: the original caller's IP (**appends** to the existing chain) |

**First version** (simpler, but with a hidden bug): `proxy_pass ${API_UPSTREAM}/;`. The trailing `/` makes nginx **replace** the matched `/api/` with `/`. Without it → AWS gets `/api/…` → **Not Found** (I tested this).
</details>

<details>
<summary><b>Why the resolver + variable (DNS caching)</b></summary>

A fixed hostname in `proxy_pass` → nginx looks up the IP **once at startup** and keeps it forever. AWS changes API Gateway IPs, and a container can live for days → `/api` breaks with 502s.
nginx **doesn't evaluate variables until a request arrives**, so with `proxy_pass $var` it can't resolve at startup → it resolves at request time via `resolver`. (The `rewrite` itself runs per request regardless; it's only needed because the trailing-`/` trick doesn't work with variables.)
`valid=60s`: a cached answer is reused for 60 s; the first request **after** that triggers a new lookup. It's not a background timer: no traffic means no lookups.

| | Fixed hostname | Variable + resolver |
|---|---|---|
| Lookup | Once at startup | At request time, at most once per 60 s |
| AWS changes IPs | Broken until restart | Picked up within ~60 s |
| Fake host at startup | nginx **won't start** (`host not found in upstream`) | Starts; only `/api` → **502** (tested ✅) |
</details>

<details>
<summary><b>X-Forwarded-For vs X-Forwarded-Proto (why Proto was removed)</b></summary>

A proxied request looks like it comes from the proxy (like a receptionist forwarding a call). X-Forwarded headers are the receptionist's **note**: the original caller's IP (`-For`) and protocol (`-Proto`). They're hints, not proof (clients can fake them).

```
Phone ──https──► Google front end ──http──► nginx ──https──► AWS
                 writes: Proto=https, For=<phone IP>
```
- `X-Forwarded-Proto $scheme` would **overwrite** Google's correct note with nginx's own hop (`http`) ❌. Without the line, nginx passes Google's note through unchanged (incoming headers are forwarded by default) ✅.
- `$proxy_add_x_forwarded_for` **appends** (`<phone IP>, <Google IP>`) ✅.

**Rule: with several proxies in a row, add to the notes, don't overwrite them.**
</details>

<details>
<summary><b>Passing the secret address: compose + <code>frontend/.env</code></b></summary>

`compose.yaml`:
```yaml
    environment:
      API_UPSTREAM: ${API_UPSTREAM}   # compose fills this from frontend/.env
```
Compose automatically reads `.env` **next to compose.yaml** for `${…}`. `frontend/.env` is gitignored ✅ and dockerignored ✅. Vite ignores variables without the `VITE_` prefix.
Value: `https://<api-id>.execute-api.us-east-1.amazonaws.com` (no trailing slash, no path).
Check what nginx got: `docker compose exec frontend cat /etc/nginx/conf.d/default.conf`
</details>

<details>
<summary><b>7.3 Basic auth: how it works</b></summary>

1. Browser → nginx: `GET /`
2. nginx → **`401`** + `WWW-Authenticate: Basic realm="Family Finance"` → the browser shows its login popup
3. Browser resends with `Authorization: Basic ZGlzaGFudDpzZWNyZXQ=`, and keeps adding it to **every** request to this site

- Server **asks** with `WWW-Authenticate`; browser **answers** with `Authorization`.
- That value is **base64** = encoding, not encryption (decodes to `dishant:secret`) → only safe over **HTTPS** (Cloud Run ✅).
- nginx stores **hashes**, not passwords, in an **htpasswd** file: one `user:hash` line per person.

```nginx
# server level → applies to every location (pages, /assets/, /api/)
auth_basic           "Family Finance";            # realm = a label
auth_basic_user_file /etc/nginx/auth/htpasswd;

# inside location /api/
proxy_set_header      Authorization "";           # don't forward my password to AWS
```
**Rule: don't pass credentials further than they need to go.**
</details>

<details>
<summary><b>Creating the htpasswd file (outside the repo: <code>~/.ffd/htpasswd</code>)</b></summary>

```bash
mkdir -p ~/.ffd
docker run --rm -it -v ~/.ffd:/work httpd:alpine htpasswd -B -c /work/htpasswd dishant   # FIRST user only
docker run --rm -it -v ~/.ffd:/work httpd:alpine htpasswd -B    /work/htpasswd jhanvi    # add more: no -c
cut -d: -f1 ~/.ffd/htpasswd      # list usernames only
chmod 600 ~/.ffd/htpasswd        # only my Mac user can read it
```
| Flag | Meaning |
|---|---|
| `httpd:alpine` | Borrow Apache's `htpasswd` tool: **run a tool without installing it** |
| `-v ~/.ffd:/work` | The tool writes straight into my Mac's folder |
| `-B` | bcrypt: a deliberately slow hash, so guessing is expensive |
| `-c` | **Create a new file, erasing the old one.** Use only the first time! Without `-c`: add a user, or change their password |

Strong password: e.g. 4 random words (`maple-rocket-tunnel-lime`).
</details>

<details>
<summary><b>compose: mount the FOLDER, not the file</b></summary>

```yaml
    volumes:
      - ~/.ffd:/etc/nginx/auth:ro
```
Mounts are set up when the container is **created** → `docker compose down` + `up` after changing them.
Test: `curl -sI http://localhost:8080/ | head -1` → 401 · `curl -sI -u dishant http://localhost:8080/ | head -1` → 200 · `/api/…` without a password → 401.
</details>

<details>
<summary><b>7.4 Secret Manager: store the htpasswd file</b></summary>

A vault: encrypted, **access per secret**, every read logged, **versioned**. Free: 6 active versions + 10K reads/month. Cloud Run reads it **once per container start** (it becomes a file on the container's disk), not per request.

```bash
gcloud services enable secretmanager.googleapis.com
gcloud secrets create ffd-htpasswd --replication-policy=automatic --data-file="$HOME/.ffd/htpasswd"
gcloud secrets versions list ffd-htpasswd
gcloud secrets add-iam-policy-binding ffd-htpasswd \
  --member="serviceAccount:ffd-web-runner@ffd-frontend-517100-s8.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
gcloud secrets get-iam-policy ffd-htpasswd
```
- `--data-file` reads from the file → nothing on the command line or in shell history. `~` = `$HOME` = `/Users/dishantdesai` (dot-folders are hidden in Finder: ⌘⇧.).
- The binding is on **this one secret** → `ffd-web-runner` goes from zero permissions to exactly one ("read ffd-htpasswd").
- I'm not listed in the secret's policy: permissions are **inherited** (I'm project Owner). The policy only shows the extra access.
- `etag` = a fingerprint of the policy, so two edits at once can't silently overwrite each other.
- Change a password: update the local file (no `-c`!) → `gcloud secrets versions add ffd-htpasswd --data-file=…` → redeploy.
- **Temporary:** deleted when OAuth ships. The skill carries over: backend OAuth secrets go to AWS SSM / Secrets Manager.
</details>

<details>
<summary><b>7.4 Check the image for secrets before deploying</b></summary>

```bash
docker run --rm --entrypoint sh IMAGE -c 'grep -rl "execute-api" /usr/share/nginx/html /etc/nginx || echo "✅ clean"'
docker run --rm --entrypoint sh IMAGE -c 'ls -la /etc/nginx/auth/ 2>&1'    # → No such file or directory ✅
```
`--entrypoint sh` = run a shell instead of nginx, to look around. Search **specific folders** only: `grep -r /` hangs on `/sys` (live kernel data, not real files).
</details>

<details>
<summary><b>7.4 Deploy v3 with the secret + env var</b></summary>

```bash
grep -c '^API_UPSTREAM=' .env      # must print 1
gcloud run deploy ffd-web \
  --image=us-east1-docker.pkg.dev/ffd-frontend-517100-s8/ffd-frontend/ffd-web:v3 \
  --region=us-east1 \
  --set-secrets=/etc/nginx/auth/htpasswd=ffd-htpasswd:latest \
  --set-env-vars="API_UPSTREAM=$(grep '^API_UPSTREAM=' .env | cut -d= -f2-)"
```
| Part | Meaning |
|---|---|
| `--set-secrets=PATH=SECRET:VERSION` | Mount the secret as a file (the Cloud Run version of the compose `volumes:` line). `:latest` = newest version for new containers; `:1` would pin it |
| `--set-env-vars=…` | **Saved in the service's settings** (Google side), given to every container at start. Never in the image |
| `$(grep … \| cut -d= -f2-)` | **My shell** runs it first and swaps in the value; gcloud only sees the final text. Keeps the address out of shell history |

- Settings from earlier deploys (service account, `--allow-unauthenticated`, `--max-instances`, `--port`) **carry over**; pass only what changed.
- The value lives in 3 places: image ❌ (placeholder only) · my `frontend/.env` ✅ (source) · Cloud Run settings ✅ (saved copy). Later, GitHub secrets (FFD-52).
- If `API_UPSTREAM` were missing → `${API_UPSTREAM}` stays as text → nginx: `unknown "API_UPSTREAM" variable` → the revision fails → **traffic stays on the old revision** (safe).
- See it: Console → Cloud Run → ffd-web → Revisions → Variables & Secrets, or `gcloud run services describe ffd-web --region=us-east1`.
- Change without rebuilding: `gcloud run services update ffd-web --region=us-east1 --update-env-vars=API_UPSTREAM=…`
</details>

<details>
<summary><b>Revisions, digests and rollback</b></summary>

```bash
gcloud run revisions list --service=ffd-web --region=us-east1
gcloud run services update-traffic ffd-web --region=us-east1 --to-revisions=ffd-web-00001-qlt=100   # instant rollback
```
| Revision | Image | Traffic |
|---|---|---|
| `ffd-web-00002-6s8` | v3 (proxy + basic auth) | 100% |
| `ffd-web-00001-qlt` | v2 (UI shell) | 0% |

Cloud Run shows the image as `ffd-web@sha256:…`: it **locks the tag to its digest** at deploy time, so re-pushing `:v3` can't change a running revision.
</details>

<details>
<summary><b>Moving tags: <code>nginx:alpine</code> changes over time</b></summary>

The v3 push uploaded 10 of 12 layers: the `nginx:alpine` base had most likely been republished (new version / security fix). Upside: fixes arrive automatically. Downside: two builds of the same code can differ. Teams **pin** (`nginx:1.31-alpine`) or use a **digest** (`nginx:alpine@sha256:…`) and update deliberately (e.g. Dependabot). Revisit in CI (FFD-52).
</details>

<details>
<summary><b>Step 8: phone test</b></summary>

✅ Login popup, data loads, refresh works. Safari can save the password. It may ask again after Safari has been closed for a while, or as a home-screen app; OAuth fixes that.
❌ The mobile UI is hard to use (cramped expense list, hard to add an expense) → saved to FFD-47: separate mobile layout, skip charts on mobile.
</details>

<details>
<summary><b>FFD-43 step 5: removing CORS from the backend</b></summary>

**CORS is not a lock.** curl, Postman and scripts ignore it. It protects **people in browsers**: when I'm logged in and visit `evil-site.com`, the browser asks my API "may evil-site read your response?" `Access-Control-Allow-Origin: *` = "yes, everyone".
Since the `/api` proxy, every browser call is **same-origin**, so no site needs permission → removed CORS entirely:
- `backend/serverless.yml`: deleted `provider.httpApi.cors` (API Gateway's CORS answers)
- `backend/src/utils/response.ts`: removed the `Access-Control-*` headers (`CORS_HEADERS` → `JSON_HEADERS`)

**Testing CORS:**
```bash
curl -s -D - -o /dev/null -H "Origin: https://evil.example" "$API/dashboard/summary?month=2026-12" | grep -i access-control || echo "✅ none"
```
`-H "Origin: …"` = pretend to be a cross-site browser request. `-D -` = print response headers. The status is still **200**: the **server** answers; the **browser** refuses to give the data to the page.
Real test: on example.com → Console → `fetch("<AWS address>/…")` → **blocked by CORS policy** ✅. On the live site, the Network tab shows **no `OPTIONS` (preflight)** requests.

⚠️ **The emulator isn't production:** `serverless-offline` v13 adds CORS by itself (`corsAllowOrigin: "*"`, echoing the `Origin`), whatever `serverless.yml` says. Locally, example.com *could* read localhost:4000. Test CORS against real AWS.

The deploy (`npm run deploy`) shipped everything waiting in `backend/`, including FFD-42 (✏️ Edit in Telegram). The API URL didn't change, so `API_UPSTREAM` stayed the same.
</details>

<details>
<summary><b>Status codes from a proxy</b></summary>

| Status | Means | Fault |
|---|---|---|
| 401 | "Who are you?" Log in (browser shows the popup) | Missing or wrong credentials |
| 403 | "I won't let you in" | Here: nginx couldn't read the htpasswd file |
| 404 | No such page | The URL |
| 502 Bad Gateway | The server behind me is broken or unreachable | Upstream / DNS |
| 504 Gateway Timeout | The server behind me was too slow | Upstream |

Debug: `docker compose logs frontend | grep -i resolve` → `could not be resolved (3: Host not found)`.
</details>

---

## 6. Gotchas I hit

<details>
<summary>⚠️ <b>Deployed site loads but no data: API calls go to <code>http://localhost:4000</code></b></summary>

`client.ts`: `baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000"`. `.dockerignore` keeps `.env` out of the image (Vite ignores `.env.example`), so the variable is undefined → fallback to localhost. On a phone, `localhost` = **the phone itself**.

**Key idea: Vite env vars are baked in at BUILD time.** `import.meta.env.X` gets replaced by its value inside the JS during `npm run build`. Setting `-e VITE_API_BASE_URL=…` on `docker run` or Cloud Run does **nothing**: the JS is already built.
Fix (step 7): call the **relative** `/api`, so the same image works anywhere and nginx forwards it at **run time**.
</details>

<details>
<summary>⚠️ <b><code>gcloud init</code> printed "Compute Engine API has not been used … SERVICE_DISABLED"</b></summary>

Not a failure (the last line said "configured and ready to use!"). `init` optionally tried to suggest a default VM zone using the Compute Engine API, which is disabled (APIs are off by default). It skipped that part. **Don't** enable Compute Engine: no VMs are needed.
`~/.boto` was also created: a settings file for the old `gsutil` tool, harmless.
</details>

<details>
<summary>❌ <b>Prompt didn't appear: <code>docker run -it … htpasswd -nB dishant >> ~/.ffd/htpasswd</code></b></summary>

With `-t`, Docker sends **all** output down one stream, including the `New password:` prompt. `>>` redirected that stream into the file, so the prompt was invisible and junk went into the file. Fix: let htpasswd write the file itself through a folder bind mount (`-v ~/.ffd:/work`).
</details>

<details>
<summary>❌ <b>Only one user in htpasswd</b></summary>

I ran the command with `-c` again, which **recreates** the file. Use `-c` only for the first user.
</details>

<details>
<summary>❌ <b>403 after entering the password: <code>open() "/etc/nginx/auth/htpasswd" failed (2: No such file or directory)</code></b></summary>

A **single-file bind mount** is attached to that specific file, not its name. Deleting and recreating it (`rm`, `htpasswd -c`) left the container pointing at the old, deleted file. nginx couldn't check passwords → 403.
Fix: **mount the folder** (`~/.ffd:/etc/nginx/auth`); folders are looked up by name each time. (Cloud Run secrets also mount as a folder.) Found via `docker compose logs frontend`.
</details>

<details>
<summary>❌ <b><code>invalid number of arguments in "proxy_set_header"</code></b></summary>

I merged two headers into one line. `proxy_set_header` takes exactly **name + value**, then `;`. nginx reads until the `;`, not the end of the line. The line number in the error is for the generated `conf.d/default.conf`, which matches the template line (the helper only swaps `${…}`).
</details>

---

## 7. Quiz yourself

<details><summary>Q: Which header makes the browser show the login popup?</summary>
<code>WWW-Authenticate: Basic realm="…"</code>, sent by the server with a 401. The browser answers with <code>Authorization</code>.
</details>

<details><summary>Q: Why <code>proxy_set_header Authorization "";</code> in <code>/api/</code>?</summary>
The browser sends the base64 password on every request. nginx has already checked it, so there's no reason to leak it to AWS (or into its logs).
</details>

<details><summary>Q: Why mount <code>~/.ffd</code> instead of <code>~/.ffd/htpasswd</code>?</summary>
A file mount stays attached to the original file; if it's replaced, the container loses it. A folder mount finds files by name.
</details>


<details><summary>Q: Does a $1 budget stop my app when it costs $1?</summary>
No. It only emails. Hard limits come from settings like <code>--max-instances</code>.
</details>

<details><summary>Q: Why untick "Promotional credits" but keep "Free tier credits"?</summary>
Trial credit hides real usage (spend shows 0). The free tier is permanently free, so counting it would cause false alarms.
</details>

<details><summary>Q: Why can't I just push the image I built on my Mac?</summary>
It's arm64; Cloud Run is amd64 → <code>exec format error</code>.
</details>

<details><summary>Q: How does <code>docker push</code> know to upload to Google, not Docker Hub?</summary>
The registry host is the first part of the image name (<code>us-east1-docker.pkg.dev/…</code>).
</details>

<details><summary>Q: Why can the build stage run as arm64 when the image must be amd64?</summary>
Stage 1 only produces browser files (CPU-independent), and only stage 2 ends up in the image.
</details>

<details><summary>Q: Does the backend's CORS setting matter when the browser calls <code>/api</code> through a proxy?</summary>
No. CORS is enforced only by browsers, and the browser only sees one origin. Proxy → backend is server-to-server.
</details>

<details><summary>Q: I removed the trailing <code>/</code> from <code>proxy_pass ${API_UPSTREAM}/;</code>. What happens?</summary>
AWS receives <code>/api/…</code>, which isn't a backend route → 404 Not Found.
</details>

<details><summary>Q: Why is the AWS address in an env var and not in the template?</summary>
The repo is public and the API has no login yet; its address is the only thing protecting it.
</details>

<details><summary>Q: Where is <code>API_UPSTREAM</code> stored for Cloud Run?</summary>
In the Cloud Run service's settings (Google side), sent once with <code>--set-env-vars</code>. Not in the image.
</details>

<details><summary>Q: How does <code>ffd-web-runner</code> read the secret but no other secret?</summary>
<code>secretAccessor</code> was granted on that one secret, not on the project.
</details>

<details><summary>Q: v3 is broken in production. Fastest fix?</summary>
<code>gcloud run services update-traffic … --to-revisions=&lt;old revision&gt;=100</code>: instant, no rebuild.
</details>

<details><summary>Q: I removed CORS. Can curl still call my AWS API?</summary>
Yes. CORS is enforced only by browsers. The real lock will be OAuth (FFD-41).
</details>

<details><summary>Q: Locally, example.com could read localhost:4000 even after removing CORS. Why?</summary>
serverless-offline adds <code>*</code> CORS headers by default. Emulators differ from production, so test on AWS.
</details>

<details><summary>Q: Why did I pick <code>us-east1</code>?</summary>
nginx forwards every <code>/api</code> call to AWS <code>us-east-1</code> (Virginia), and South Carolina is next door, so each call is faster.
</details>
