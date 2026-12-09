# Cloudflare Edge Integration Guide

When deploying DevGuard behind a custom domain proxied through Cloudflare:

1. **DNS & Free SSL:**
   - Point your custom domain `CNAME` to `cname.vercel-dns.com` with Cloudflare Proxy enabled (orange cloud).
   - Set **SSL/TLS Encryption Mode** to **Full (Strict)** and enable **Always Use HTTPS** + **HSTS** (`max-age=63072000; includeSubDomains`).

2. **Unmetered DDoS Protection & Smart Firewall (WAF):**
   - Cloudflare provides unmetered L3/L4/L7 DDoS mitigation automatically when proxied.
   - Add a WAF rate-limiting rule on `POST /api/try` and `POST /api/github/sync` (complementing DevGuard's in-app Upstash Redis rate limiter).
   - Do **not** challenge or block `POST /api/webhooks/github` (GitHub webhook deliveries verify HMAC-SHA256 in-app) or `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, `/opengraph-image`.

3. **Edge Caching & Cache Safety (`next.config.mjs`):**
   - `/api/*` and `/dashboard/*` emit `Cache-Control: private, no-store, max-age=0` so Cloudflare never caches tenant or authenticated responses.
   - `/llms.txt` and `/llms-full.txt` emit `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`.
