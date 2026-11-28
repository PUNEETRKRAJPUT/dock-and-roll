# web

The page the public sees: a search form, the departures, a Book button. Plain JavaScript built by
Vite (the only dependency), and an nginx configuration for the proxy that serves it.
In the story the page is Gurleen's; the proxy is shared ground with Vandana.

Build: `npm ci`, then `npm run build`. The result is static files in `dist/`. Nothing in this folder
runs in production except the proxy.

The page calls `/api/...` on its own origin and nothing else. Whoever serves the page must pass
those calls to `search-api` with the `/api` prefix removed:

- **In production:** `proxy/nginx.conf`. It is a complete nginx configuration (it replaces
  `/etc/nginx/nginx.conf`). It listens on port 80, serves `/usr/share/nginx/html` (put the contents of
  `dist/` there), answers `GET /health` itself, and passes `/api/` to `http://search-api:3000/`.
  That host name and port are written in the file, not read from a variable.
- **While developing:** `npm run dev` starts Vite on port 5173 and passes `/api` to `API_URL`.

| Variable | Default | Meaning |
|---|---|---|
| `API_URL` | `http://localhost:3000` | Where `npm run dev` and `npm run preview` send `/api` calls. Not used by the build or by nginx |

Endpoints of the proxy: `GET /` and the built files, `GET /health`, `/api/*` (see `search-api`).
The proxy logs one JSON object per request on stdout and its errors on stderr.
