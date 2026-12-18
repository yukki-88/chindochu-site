// 旅の記録：note と YouTube「ゆっきーを追え」の新着を読み、新しい順に返す
const NOTE_RSS = "https://note.com/chindochu/rss";
const YT_FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=UCFXcQ69AXc3hVcmLhvQWRaw";
const LIMIT = 9;

const decode = (s = "") =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
   .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
   .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
   .replace(/&amp;/g, "&");
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]).trim() : ""; };
const blocks = (xml, name) => xml.match(new RegExp(`<${name}[\\s>][\\s\\S]*?</${name}>`, "g")) || [];

async function getText(url) {
  const r = await fetch(url, { headers: { "user-agent": "chindochu-site/1.0 (+https://www.instagram.com/chin.do.chu_/)" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(url + " " + r.status);
  return r.text();
}

async function note() {
  const xml = await getText(NOTE_RSS);
  return blocks(xml, "item").map((it) => {
    const url = tag(it, "link");
    const text = tag(it, "description").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const excerpt = text ? Array.from(text).slice(0, 60).join("") + "……" : "";
    return { kind: "note", title: tag(it, "title"), url, ts: Date.parse(tag(it, "pubDate")), excerpt };
  }).filter((x) => /^https:\/\/note\.com\//.test(x.url) && x.ts);
}

async function youtube() {
  const xml = await getText(YT_FEED);
  return blocks(xml, "entry").map((it) => {
    const id = tag(it, "yt:videoId");
    const href = (it.match(/<link[^>]*href="([^"]+)"/) || [])[1] || "";
    return { kind: "youtube", title: tag(it, "title"), url: "https://www.youtube.com/watch?v=" + id, ts: Date.parse(tag(it, "published")), excerpt: "", long: /\/watch\?v=/.test(href) };
  }).filter((x) => x.long && /^[\w-]{6,}$/.test(x.url.split("v=")[1]) && x.ts).map(({ long, ...x }) => x);
}

export default async () => {
  const results = await Promise.allSettled([note(), youtube()]);
  const items = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => b.ts - a.ts).slice(0, LIMIT);
  if (!items.length) return new Response(JSON.stringify({ items: [] }), { status: 502, headers: { "content-type": "application/json" } });
  return new Response(JSON.stringify({ items, checkedAt: new Date().toISOString() }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "netlify-cdn-cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};

export const config = { path: "/api/log" };
