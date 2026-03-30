/**
 * Simulated balances per Supabase user id (local JSON persistence).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LEDGER_FILE =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "gosun-sim-ledger.json")
    : path.join(__dirname, "../data/ledger.json");

const DEFAULT_BALANCE = process.env.DEMO_BALANCE ?? "1000.00";

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(LEDGER_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeAll(obj) {
  const dir = path.dirname(LEDGER_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(LEDGER_FILE, JSON.stringify(obj, null, 2), "utf8");
}

export function ensureLedgerUser(userId) {
  const id = String(userId);
  const all = readAll();
  if (!all[id]) {
    all[id] = {
      base_money: String(DEFAULT_BALANCE),
      available_money: String(DEFAULT_BALANCE),
      total_money: Number(DEFAULT_BALANCE) || 0,
      updated_at: Date.now(),
    };
    writeAll(all);
  }
  return all[id];
}

export function getSimulatedBalance(userId) {
  const row = ensureLedgerUser(userId);
  return {
    base_money: row.base_money,
    available_money: row.available_money,
    total_money: row.total_money,
  };
}
