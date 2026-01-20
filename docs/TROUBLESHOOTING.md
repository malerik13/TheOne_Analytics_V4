# Dashboard Troubleshooting & Safety Protocols

## 1. Environment Safety ("The Silent Killer")
**Problem:** `client/.env.local` files can override network settings (like `VITE_API_BASE`) and are often ignored by Git. They persist across `git reset` and can break the app silently.

**Protocol:**
- **Avoid** creating `.env.local` in `client/` unless debugging specific cross-origin issues.
- **Always Check:** Before blaming code, check for cached config:
  ```bash
  ls -la client/.env*
  ```
- **The Safe Config:** Use the proxy in `vite.config.js` (default behavior) instead of hardcoding URLs in `.env`.

## 2. Hard Reset & Clean Start
If the dashboard "hangs" or behaves erratically after an update, perform a **Clean Start**.

**Command:**
```bash
# 1. Kill stale processes (prevents port conflicts)
lsof -ti:8002,5173 | xargs kill -9 2>/dev/null

# 2. Reset Code (Optional - only if rolling back)
# git reset --hard <COMMIT_HASH>
# git clean -fd

# 3. Clean Install (If dependencies changed)
# cd client && rm -rf node_modules && npm install && cd ..

# 4. Start Fresh
export PYTHONPATH=$PYTHONPATH:$(pwd)
python3 -m uvicorn server.main:app --host 0.0.0.0 --port 8002 --reload &
cd client && npm run dev
```

## 3. "Frozen" Loading State
**Symptoms:** Page loads but data stays in "Loading..." or skeleton state forever.
**Causes & Fixes:**
1.  **Frontend/Backend Mismatch:** Check `http://localhost:8002/health`.
2.  **Proxy Bypass:** Ensure `client/vite.config.js` has the correct proxy and NO `.env.local` overrides it.
3.  **Browser Cache:** Open in Incognito window to rule out bad JS bundle caching.
