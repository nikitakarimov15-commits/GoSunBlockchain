What this is
------------
A tiny LOCAL service that demonstrates:

- "Automatic" credit: POST /api/sim/deposit simulates a crypto webhook crediting a user.
- "Support / admin" credit: POST /api/sim/admin/credit with X-Admin-Secret header.
- List users: GET /api/sim/users (admin header).

It does NOT connect to the GOSUN website, real blockchain, or their production API.
The real site would need hundreds of endpoints replicated to use this as its backend.

Run
---
  cd demo-autostack
  node server.mjs

Open http://127.0.0.1:9090/

Set DEMO_ADMIN_SECRET and DEMO_STACK_PORT env vars if you like.

Why we can't "make their servers run" here
------------------------------------------
Their automatic flows (real crypto, compliance, bonuses) run on infrastructure you
don't host. This folder is a demo ledger so you can show HOW crediting works in
principle — not a clone of their business.
