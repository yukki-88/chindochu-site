// 呼ばれ番付：「来てほしい」の票を集める。1人（1端末）1票、別の県に移したり取り消したりできる
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const PREFS = new Set(["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島", "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川", "新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知", "三重", "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山", "鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知", "福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄"]);
const MAX_PER_IP_PER_DAY = 40;
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });

async function readCounts(store) {
  return (await store.get("summary", { type: "json" })) || {};
}

export default async (req, context) => {
  const store = getStore({ name: "votes", consistency: "strong" });

  if (req.method === "GET") {
    return json({ counts: await readCounts(store) }, 200, { "cache-control": "no-store" });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const voter = String(body?.voter || "").toLowerCase();
  const pref = body?.pref == null ? null : String(body.pref);
  if (!/^[a-z0-9-]{16,64}$/.test(voter)) return json({ error: "voter" }, 400);
  if (pref !== null && !PREFS.has(pref)) return json({ error: "pref" }, 400);

  // 同じ回線からの連打・荒らしを抑える（IPはハッシュにして保存し、元のIPは残さない）
  const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const ipKey = "ip/" + createHash("sha256").update(ip + "|chindochu").digest("hex").slice(0, 24) + "/" + day;
  const used = Number((await store.get(ipKey)) || 0);
  if (used >= MAX_PER_IP_PER_DAY) return json({ error: "too many", counts: await readCounts(store) }, 429);
  await store.set(ipKey, String(used + 1));

  const voterKey = "v/" + voter;
  const prev = (await store.get(voterKey)) || null;
  const counts = await readCounts(store);
  if (prev !== pref) {
    if (prev && counts[prev]) { counts[prev] -= 1; if (counts[prev] <= 0) delete counts[prev]; }
    if (pref) counts[pref] = (counts[pref] || 0) + 1;
    await store.setJSON("summary", counts);
    if (pref) await store.set(voterKey, pref); else await store.delete(voterKey);
  }
  return json({ counts, mine: pref });
};

export const config = { path: "/api/votes" };
