api-server — simulated platform API
====================================

Run: npm install && npm start   (port 8788, see .env.example)

- Supabase: real users (email/password). Set SUPABASE_URL + SUPABASE_ANON_KEY.
- Simulated balances: data/ledger.json (auto-created per user id).
- deposit-override.json in ../proxy drives crypto deposit addresses when enabled.
- Unhandled /api routes return safe JSON stubs so the SPA does not hard-fail.
- Optional PROXY_UPSTREAM=true forwards unmatched traffic to UPSTREAM_ORIGIN
  (will not mix with Supabase session on protected upstream routes).

Point Caddy api.* to 127.0.0.1:8788 (see ../proxy/Caddyfile).
