# GitHub Pages Deployment

## What is prepared

- Static demo build with mocked data:
  - `client/package.json` -> `build:pages`
- Router mode for static hosting:
  - `VITE_ROUTER_MODE=hash` (no 404 on deep links)
- Auto deploy workflow:
  - `.github/workflows/deploy-pages.yml`

## Local check before push

```bash
cd client
npm run build:pages
```

Optional local preview:

```bash
cd client
npm run preview:pages
```

## Enable Pages in GitHub

1. Open repository settings.
2. Go to `Pages`.
3. Set `Source` to `GitHub Actions`.
4. Push to `main` (or run workflow manually in `Actions`).

Workflow will build `client/dist` and publish it to Pages.

