/**
 * Local DEMO only: simulated ledger + "webhook" deposit + admin credit.
 * Not connected to gosunblockchain.com or real blockchain. For learning / pitch demos.
 */
import http from "http";
import fs from "fs";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = join(__dirname, "ledger.json");
const PORT = process.env.DEMO_STACK_PORT || 9090;
const ADMIN_SECRET = process.env.DEMO_ADMIN_SECRET || "change-me-in-production";

function load() {
  try {
    return JSON.parse(fs.readFileSync(DATA, "utf8"));
  } catch {
    return { users: {}, ledger: [] };
  }
}

function save(state) {
  fs.writeFileSync(DATA, JSON.stringify(state, null, 2), "utf8");
}

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Secret",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Demo ledger (local)</title>
<style>body{font-family:system-ui;max-width:720px;margin:40px auto;padding:0 16px}code{background:#eee;padding:2px 6px} table{border-collapse:collapse;width:100%} th,td{border:1px solid #ccc;padding:8px;text-align:left} .muted{color:#666;font-size:14px}</style></head><body>
<h1>Demo auto-stack (local only)</h1>
<p class="muted">This is not the live GOSUN API. It shows how <strong>webhook → credit</strong> and <strong>admin credit</strong> work in principle.</p>
<h2>Users & balances</h2>
<div id="out">Loading…</div>
<h2>Try (curl)</h2>
<pre>curl -s -X POST http://127.0.0.1:${PORT}/api/sim/register -H "Content-Type: application/json" -d "{\\"label\\":\\"alice\\"}"
curl -s -X POST http://127.0.0.1:${PORT}/api/sim/deposit -H "Content-Type: application/json" -d "{\\"userId\\":\\"USER_ID\\",\\"amount\\":\\"100\\",\\"memo\\":\\"fake-tx\\"}"
curl -s http://127.0.0.1:${PORT}/api/sim/balance/USER_ID
curl -s -H "X-Admin-Secret: ${ADMIN_SECRET}" http://127.0.0.1:${PORT}/api/sim/users</pre>
<script>
fetch('/api/sim/users',{headers:{'X-Admin-Secret':'${ADMIN_SECRET}'}}).then(r=>r.json()).then(d=>{
  if(!d.users||!d.users.length){document.getElementById('out').innerHTML='<p>No users yet. Register via API.</p>';return;}
  document.getElementById('out').innerHTML='<table><tr><th>User</th><th>Balance</th><th>ID</th></tr>'+
  d.users.map(u=>'<tr><td>'+u.label+'</td><td>'+u.balance+' USDT</td><td><code>'+u.id+'</code></td></tr>').join('')+'</table>';
}).catch(e=>document.getElementById('out').textContent=e.message);
</script></body></html>`;

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, X-Admin-Secret",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      });
      return res.end();
    }

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    try {
      if (req.method === "POST" && url.pathname === "/api/sim/register") {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const state = load();
        const id = randomUUID();
        state.users[id] = {
          id,
          label: body.label || "user",
          balance: "0.00",
          created: new Date().toISOString(),
        };
        save(state);
        return json(res, 200, { ok: true, userId: id, user: state.users[id] });
      }

      if (req.method === "POST" && url.pathname === "/api/sim/deposit") {
        /** Simulates a payment webhook (e.g. chain watcher → POST here). */
        const body = JSON.parse(await readBody(req));
        const { userId, amount, memo } = body;
        if (!userId || amount == null) return json(res, 400, { ok: false, error: "userId and amount required" });
        const state = load();
        const u = state.users[userId];
        if (!u) return json(res, 404, { ok: false, error: "unknown user" });
        const add = Number(amount);
        if (Number.isNaN(add) || add <= 0) return json(res, 400, { ok: false, error: "bad amount" });
        const prev = Number(u.balance);
        u.balance = (prev + add).toFixed(2);
        state.ledger.push({
          t: new Date().toISOString(),
          type: "deposit",
          userId,
          amount: add.toFixed(2),
          memo: memo || "",
        });
        save(state);
        return json(res, 200, { ok: true, balance: u.balance, event: "credited_as_if_webhook" });
      }

      if (req.method === "POST" && url.pathname === "/api/sim/admin/credit") {
        const secret = req.headers["x-admin-secret"];
        if (secret !== ADMIN_SECRET) return json(res, 403, { ok: false, error: "forbidden" });
        const body = JSON.parse(await readBody(req));
        const { userId, amount, reason } = body;
        if (!userId || amount == null) return json(res, 400, { ok: false, error: "userId and amount required" });
        const state = load();
        const u = state.users[userId];
        if (!u) return json(res, 404, { ok: false, error: "unknown user" });
        const add = Number(amount);
        if (Number.isNaN(add)) return json(res, 400, { ok: false, error: "bad amount" });
        u.balance = (Number(u.balance) + add).toFixed(2);
        state.ledger.push({
          t: new Date().toISOString(),
          type: "admin_credit",
          userId,
          amount: add.toFixed(2),
          memo: reason || "",
        });
        save(state);
        return json(res, 200, { ok: true, balance: u.balance });
      }

      if (req.method === "GET" && url.pathname.startsWith("/api/sim/balance/")) {
        const userId = decodeURIComponent(url.pathname.slice("/api/sim/balance/".length));
        const state = load();
        const u = state.users[userId];
        if (!u) return json(res, 404, { ok: false, error: "unknown user" });
        return json(res, 200, { ok: true, userId, balance: u.balance });
      }

      if (req.method === "GET" && url.pathname === "/api/sim/users") {
        const secret = req.headers["x-admin-secret"];
        if (secret !== ADMIN_SECRET) return json(res, 403, { ok: false, error: "set X-Admin-Secret" });
        const state = load();
        const users = Object.values(state.users).map((u) => ({
          id: u.id,
          label: u.label,
          balance: u.balance,
        }));
        return json(res, 200, { ok: true, users });
      }

      if (req.method === "GET" && url.pathname === "/api/sim/ledger") {
        const secret = req.headers["x-admin-secret"];
        if (secret !== ADMIN_SECRET) return json(res, 403, { ok: false, error: "forbidden" });
        const state = load();
        return json(res, 200, { ok: true, entries: state.ledger.slice(-100) });
      }

      json(res, 404, { ok: false, error: "not found" });
    } catch (e) {
      json(res, 500, { ok: false, error: String(e.message) });
    }
  })
  .listen(PORT, "127.0.0.1", () => {
    console.log(`Demo stack: http://127.0.0.1:${PORT}/`);
    console.log(`Admin secret (set DEMO_ADMIN_SECRET to override): ${ADMIN_SECRET}`);
  });
