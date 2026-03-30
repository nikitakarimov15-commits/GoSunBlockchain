/**
 * Simulated full-stack API for the mirrored SPA + Supabase real users.
 * - Auth: Supabase email/password
 * - Balances: persisted JSON (data/ledger.json) per user
 * - Unmatched /api routes: safe JSON stubs (no 500s on navigation)
 */
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createProxyMiddleware } from "http-proxy-middleware";
import { envelope } from "./lib/envelope.mjs";
import { stubForApiPath } from "./lib/stubs.mjs";
import { ensureLedgerUser, getSimulatedBalance } from "./lib/ledger.mjs";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT || 8788);
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const PROXY_UPSTREAM = process.env.PROXY_UPSTREAM === "true";
const UPSTREAM_ORIGIN = process.env.UPSTREAM_ORIGIN || "https://api.gosunblockchain.com";

const DEPOSIT_OVERRIDE = path.join(__dirname, "deposit-override.json");

function readJsonSafe(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return fallback;
  }
}

const appInfoData = readJsonSafe(path.join(__dirname, "stubs/app-info.data.json"), {});
const indexInfoTemplate = readJsonSafe(path.join(__dirname, "stubs/index-info.data.json"), {});

function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

function resolveRechargeAddress(typeParam) {
  const dep = readJsonSafe(DEPOSIT_OVERRIDE, { enabled: false });
  if (!dep.enabled) return null;
  const key = typeParam != null ? String(typeParam) : "";
  const byType = dep.by_type && typeof dep.by_type === "object" ? dep.by_type : {};
  const byLabel = dep.by_label && typeof dep.by_label === "object" ? dep.by_label : {};
  const list = appInfoData.coin_list || [];
  for (const c of list) {
    if (String(c.type) === key && c.show_name && byLabel[c.show_name]) {
      const a = byLabel[c.show_name];
      if (typeof a === "string" && a.trim()) return a.trim();
    }
  }
  const fromType = key && byType[key];
  const def = dep.default_address;
  const next = fromType || (typeof def === "string" ? def : "");
  return typeof next === "string" && next.trim() ? next.trim() : null;
}

function buildUserPayload(user) {
  ensureLedgerUser(user.id);
  const b = getSimulatedBalance(user.id);
  const email = user.email || "";
  return {
    account: email,
    base_money: b.base_money,
    available_money: b.available_money,
    brokerage_money: "0",
    financial_money: "0",
    user_energy: "0",
    experience_money: "0",
    recharge_money: "0",
    withdrawal_money: "0",
    invitation_code: String(user.id || "").slice(0, 8),
    short_url: "",
    language: "en",
    level: 0,
    add_time: Math.floor(Date.now() / 1000),
    level_valid_time: 0,
    level_valid_type: 1,
    level_start_time: 0,
    level_end_time: 0,
    level_name: "",
    mining: "0",
    income: "0",
    total_money: b.total_money,
    task_plan_id: 0,
    kyc_status: 0,
    image: "",
    avatar: user.user_metadata?.avatar_url || "",
    is_invite_do_task: 0,
    invite_do_task_num: 0,
    invite_do_task_money: "0",
    tg_invite_url: "",
    is_pwd: 1,
    recharge_list: [],
  };
}

async function getUserFromBearer(req) {
  const auth = req.headers.authorization || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.auth.getUser(m[1]);
  if (error || !data.user) return null;
  return data.user;
}

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, supabase: !!getSupabase() });
});

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

app.get("/api/user/login_verify", (_req, res) => {
  res.setHeader("Content-Type", "image/png");
  res.send(PNG_1X1);
});

app.post("/api/user/login", async (req, res) => {
  const sb = getSupabase();
  if (!sb) return res.json(envelope(null, 500, "Set SUPABASE_URL and SUPABASE_ANON_KEY in .env"));
  const raw = req.body || {};
  const email =
    raw.email ||
    (String(raw.account || "").includes("@") ? raw.account : null) ||
    raw.phone;
  const password = raw.password;
  if (!email || !password) {
    return res.json(envelope(null, 400, "email/account and password required"));
  }
  const { data, error } = await sb.auth.signInWithPassword({
    email: String(email).trim(),
    password: String(password),
  });
  if (error) return res.json(envelope(null, 400, error.message));
  ensureLedgerUser(data.user.id);
  const session = data.session;
  return res.json(
    envelope({
      token: session.access_token,
      expires_time: session.expires_at,
      is_pwd: 1,
    })
  );
});

app.post("/api/user/register", async (req, res) => {
  const sb = getSupabase();
  if (!sb) return res.json(envelope(null, 500, "Set SUPABASE_URL and SUPABASE_ANON_KEY in .env"));
  const raw = req.body || {};
  const email = raw.email || raw.account;
  const password = raw.password;
  if (!email || !password) {
    return res.json(envelope(null, 400, "email and password required"));
  }
  const { data, error } = await sb.auth.signUp({
    email: String(email).trim(),
    password: String(password),
  });
  if (error) return res.json(envelope(null, 400, error.message));
  if (data.user) ensureLedgerUser(data.user.id);
  if (data.session) {
    return res.json(
      envelope({
        token: data.session.access_token,
        expires_time: data.session.expires_at,
        is_pwd: 1,
      })
    );
  }
  return res.json(envelope({ need_confirm_email: true }, 200, "check email if confirmation"));
});

app.post("/api/user/login_info", (_req, res) => {
  res.json(
    envelope({
      login_type: ["1", "2"],
      register_type: ["1", "2"],
      is_register: true,
      is_captcha: "false",
      register_need_code: "false",
    })
  );
});

app.get("/api/user/app_info", (_req, res) => {
  res.json(envelope(appInfoData));
});

app.get("/api/user/user_info", async (req, res) => {
  const user = await getUserFromBearer(req);
  if (!user) return res.json(envelope(null, 401, "unauthorized"));
  res.json(envelope(buildUserPayload(user)));
});

app.get("/api/public/index_info", async (req, res) => {
  const user = await getUserFromBearer(req);
  const idx = structuredClone(indexInfoTemplate);
  if (user) {
    idx.index = idx.index || {};
    idx.index.user = buildUserPayload(user);
  }
  res.json(envelope(idx));
});

app.get("/api/user/recharge", async (req, res) => {
  const user = await getUserFromBearer(req);
  if (!user) return res.json(envelope(null, 401, "unauthorized"));
  const type = req.query.type;
  const addr = resolveRechargeAddress(type);
  if (!addr) {
    return res.json(
      envelope({
        recharge_address: "CONFIGURE_DEPOSIT_IN_PROXY",
        recharge_type: "1",
        recharge_brokerage_account: "false",
        note: "",
        channel: null,
      })
    );
  }
  return res.json(
    envelope({
      recharge_address: addr,
      recharge_type: "1",
      recharge_brokerage_account: "false",
      note: "",
      channel: null,
    })
  );
});

if (PROXY_UPSTREAM) {
  app.use(
    "/api",
    createProxyMiddleware({
      target: UPSTREAM_ORIGIN,
      changeOrigin: true,
      secure: true,
    })
  );
} else {
  app.use("/api", (req, res) => {
    const stub = stubForApiPath(req.originalUrl, req.method);
    if (stub) return res.json(stub);
    res.json(envelope({}));
  });
}

app.use((req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json(envelope(null, 404, "not found"));
  }
  res.status(404).send("not found");
});

if (process.env.VERCEL !== "1") {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(
      `api-server http://127.0.0.1:${PORT} (supabase=${!!getSupabase()}, proxy=${PROXY_UPSTREAM})`
    );
  });
}

export default app;
