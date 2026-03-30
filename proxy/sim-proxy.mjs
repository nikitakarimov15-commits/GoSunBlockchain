/**
 * Transparent proxy to production API with optional JSON balance overlay (local demo).
 * Turn off in sim-funds-config.json: "enabled": false → 100% pass-through.
 *
 * Study / lab: deposit-override.json can replace recharge_address on GET /api/user/recharge
 * (QR + copy use the same string). Only works when traffic goes through this proxy.
 */
import http from "http";
import https from "https";
import fs from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const configPath = join(__dirname, "sim-funds-config.json");
const depositPath = join(__dirname, "deposit-override.json");
let config = JSON.parse(fs.readFileSync(configPath, "utf8"));
let depositOverride = { enabled: false };

/** Built from app_info coin_list + deposit-override.by_label (type id → address). */
const resolvedTypeToAddress = Object.create(null);

const UPSTREAM = "api.gosunblockchain.com";
const LOCAL_PORT = Number(process.env.SIM_PROXY_PORT || 8790);

function reloadConfig() {
  try {
    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch {
    /* keep last */
  }
  try {
    depositOverride = JSON.parse(fs.readFileSync(depositPath, "utf8"));
  } catch {
    depositOverride = { enabled: false };
  }
}

function patchBalances(obj, amountStr) {
  if (!obj || typeof obj !== "object") return;
  const fields = new Set(config.money_fields || []);
  if (Array.isArray(obj)) {
    for (const item of obj) patchBalances(item, amountStr);
    return;
  }
  for (const k of Object.keys(obj)) {
    if (fields.has(k)) {
      const v = obj[k];
      if (typeof v === "number") obj[k] = Number(amountStr);
      else if (typeof v === "string") obj[k] = amountStr;
    } else patchBalances(obj[k], amountStr);
  }
}

function shouldPatchPath(pathname) {
  if (!config.enabled) return false;
  const list = config.patch_paths || [];
  return list.some((p) => pathname === p || pathname.startsWith(p + "?"));
}

function isRechargeJsonPath(pathname) {
  return pathname === "/api/user/recharge" || pathname.endsWith("/user/recharge");
}

function isAppInfoJsonPath(pathname) {
  return pathname === "/api/user/app_info" || pathname.endsWith("/user/app_info");
}

/** After each app_info response, map coin.type → address using by_label[show_name]. */
function rebuildResolvedFromLabels(coinList) {
  for (const k of Object.keys(resolvedTypeToAddress)) delete resolvedTypeToAddress[k];
  const dep = depositOverride;
  if (!dep?.enabled || !Array.isArray(coinList)) return;
  const byLabel = dep.by_label;
  if (!byLabel || typeof byLabel !== "object") return;
  for (const coin of coinList) {
    if (!coin || typeof coin.show_name !== "string") continue;
    const addr = byLabel[coin.show_name];
    if (typeof addr === "string" && addr.trim()) {
      resolvedTypeToAddress[String(coin.type)] = addr.trim();
    }
  }
}

/** Pick address: per-label map (via type id), then by_type, then default. */
function resolveDepositAddress(typeParam) {
  const dep = depositOverride;
  if (!dep?.enabled) return null;
  const key = typeParam != null && String(typeParam).length ? String(typeParam) : "";
  const byType = dep.by_type && typeof dep.by_type === "object" ? dep.by_type : {};
  const fromLabel = key && resolvedTypeToAddress[key];
  const fromType = key && byType[key];
  const def = dep.default_address;
  const next = fromLabel || fromType || (typeof def === "string" ? def : "");
  if (typeof next !== "string" || !next.trim()) return null;
  return next.trim();
}

/** Replace data.recharge_address; type = query ?type= (matches coin.type from list). */
function patchRechargeDeposit(j, typeParam) {
  if (!depositOverride?.enabled) return false;
  if (!j || j.status !== 200 || j.data == null || typeof j.data !== "object") return false;
  if (typeof j.data.recharge_address !== "string") return false;
  const next = resolveDepositAddress(typeParam);
  if (!next) return false;
  j.data.recharge_address = next;
  return true;
}

function bufferRequest(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handle(clientReq, clientRes) {
  reloadConfig();
  const url = new URL(clientReq.url, `http://${clientReq.headers.host || "localhost"}`);
  const pathname = url.pathname;
  const search = url.search || "";
  const upstreamPath = pathname + search;
  const rechargeTypeParam = url.searchParams.get("type");

  const bodyBuf =
    clientReq.method === "GET" || clientReq.method === "HEAD"
      ? null
      : await bufferRequest(clientReq);

  const headers = { ...clientReq.headers };
  delete headers.host;
  delete headers.connection;
  headers.host = UPSTREAM;
  headers["accept-encoding"] = "identity";

  const opts = {
    hostname: UPSTREAM,
    port: 443,
    path: upstreamPath,
    method: clientReq.method,
    headers,
    rejectUnauthorized: true,
  };

  const p = https.request(opts, (upRes) => {
    const chunks = [];
    upRes.on("data", (c) => chunks.push(c));
    upRes.on("end", () => {
      let body = Buffer.concat(chunks);
      const ct = (upRes.headers["content-type"] || "").toLowerCase();
      const canParseJson =
        ct.includes("application/json") && body.length > 0 && body.length < 5 * 1024 * 1024;

      if (canParseJson) {
        try {
          const text = body.toString("utf8");
          const j = JSON.parse(text);
          let changed = false;

          if (
            config.enabled &&
            shouldPatchPath(pathname) &&
            j &&
            j.status === 200 &&
            j.data != null
          ) {
            patchBalances(j.data, String(config.simulate_balance ?? "0"));
            changed = true;
          }

          if (
            clientReq.method === "GET" &&
            isAppInfoJsonPath(pathname) &&
            j &&
            j.status === 200 &&
            j.data &&
            Array.isArray(j.data.coin_list)
          ) {
            rebuildResolvedFromLabels(j.data.coin_list);
          }

          if (
            clientReq.method === "GET" &&
            isRechargeJsonPath(pathname) &&
            patchRechargeDeposit(j, rechargeTypeParam)
          ) {
            changed = true;
          }

          if (changed) body = Buffer.from(JSON.stringify(j), "utf8");
        } catch {
          /* pass raw */
        }
      }

      const outHeaders = { ...upRes.headers };
      outHeaders["content-length"] = String(body.length);
      delete outHeaders["transfer-encoding"];
      clientRes.writeHead(upRes.statusCode, outHeaders);
      clientRes.end(body);
    });
  });

  p.on("error", (e) => {
    clientRes.writeHead(502, { "content-type": "text/plain" });
    clientRes.end("sim-proxy upstream error: " + e.message);
  });

  if (bodyBuf && bodyBuf.length) p.write(bodyBuf);
  p.end();
}

reloadConfig();
http.createServer(handle).listen(LOCAL_PORT, "127.0.0.1", () => {
  console.log(
    `sim-proxy listening on http://127.0.0.1:${LOCAL_PORT} -> https://${UPSTREAM} (sim enabled=${config.enabled}, deposit override=${!!depositOverride.enabled})`
  );
});
