/**
 * Safe default API payloads so the SPA axios interceptor (status===200) succeeds.
 */
import { envelope } from "./envelope.mjs";

export function stubForApiPath(apiPath, method) {
  const p = apiPath.split("?")[0].replace(/^\/api/, "") || "/";

  if (p === "/public/get_lang_json" || p.includes("get_lang_json")) {
    return envelope({ en: {}, "zh-TW": {} });
  }

  if (p.includes("/message/list") || p.includes("/bill") || p.includes("/team_user")) {
    return envelope([]);
  }

  if (p.includes("/notice") && method === "GET" && !p.includes("detail")) {
    return envelope([]);
  }

  if (
    p.includes("/news") ||
    p.includes("/activity") ||
    p.includes("/help_list") ||
    p.includes("/whitepaper") ||
    p.includes("/plate") ||
    p.includes("/union") ||
    p.includes("/avatar_list") ||
    p.includes("/level_list") ||
    p.includes("/coupon_receive_record") ||
    p.includes("/user_share_list") ||
    p.includes("/vip_level_record")
  ) {
    return envelope([]);
  }

  if (p.includes("/task/list") || p.includes("/share_task_list") || p.includes("/task_center")) {
    return envelope([]);
  }

  if (p.includes("/do_task") || p.includes("/distribute") || p.includes("/increase_distribute")) {
    return envelope({ ok: true });
  }

  if (p.includes("/message/pop_list")) {
    return envelope([]);
  }

  if (p.includes("/invite_give") && !p.includes("receive")) {
    return envelope({});
  }

  if (p.includes("/team_recharge")) {
    return envelope({});
  }

  if (p.includes("/get_lottery_prize")) {
    return envelope({
      prize: [],
      spread_recharge_give_lottery: "",
      note: { content: "" },
      lottery_num: 0,
    });
  }

  if (p.includes("/sign_info")) {
    return envelope({
      user_sign_day: 0,
      sign_info: [],
      sign_give_account: "",
      sign_type: "1",
    });
  }

  if (p.includes("/kyc") && method === "GET") {
    return envelope({ status: 0, real_name: "", id_card: "" });
  }

  if (p.includes("/transfer_info") || p.includes("/withdraw_info")) {
    return envelope({
      min_money: "10",
      max_money: "100000",
      fee: "0",
      channels: [],
    });
  }

  if (p.includes("/invite_info")) {
    return envelope({
      invite_code: "",
      invite_url: "",
      spread: [],
    });
  }

  if (p.includes("/vip_config_info")) {
    return envelope({
      level_upgrade_skip: "0",
      level_info: [],
    });
  }

  if (p.includes("/user/mine")) {
    return envelope({});
  }

  if (p.includes("/user_rank")) {
    return envelope([]);
  }

  if (p.includes("/user_share_info") && method === "GET") {
    return envelope({});
  }

  if (p.includes("/share_config")) {
    return envelope({});
  }

  if (p.includes("/task/task_count") || p.includes("/task/task_info") || p.includes("/task/user_task_plan") || p.includes("/task/fetch_plan_task")) {
    return envelope({});
  }

  if (p.includes("/task/share_task_detail") || p.includes("/task/detail/") || p.includes("/task_center_detail")) {
    return envelope({});
  }

  if (p.includes("/get_google_secret")) {
    return envelope({ secret: "", qr: "" });
  }

  if (p.includes("/recharge_complete") || p.includes("/public/reset")) {
    return envelope({ ok: true });
  }

  if (method === "POST" || method === "PUT") {
    return envelope({ ok: true, order_no: `sim-${Date.now()}`, id: 1 });
  }

  if (method === "GET") {
    return envelope({});
  }

  return envelope({});
}
