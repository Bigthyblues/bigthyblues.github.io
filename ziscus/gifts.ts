import { giftColors } from "../src/lib/gift-colors";

interface GiftEnv {
  DB: D1Database;
  ALLOWED_ORIGINS: string;
  ADMIN_SECRET?: string;
}

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export async function gifts(request: Request, env: GiftEnv) {
  const url = new URL(request.url);
  const local = ["localhost","127.0.0.1"].includes(url.hostname);
  const headers = new Headers({
    "Cache-Control":"no-store", "Vary":"Origin", "X-Robots-Tag":"noindex, nofollow",
    "X-Content-Type-Options":"nosniff", "Referrer-Policy":"no-referrer",
  });
  const reply = (data: unknown,status = 200) => Response.json(data,{status,headers});
  const origin = request.headers.get("Origin");
  const db = env.DB;
  const now = Date.now();
  if (origin) {
    let host;
    try { host = new URL(origin); } catch { return reply({},403); }
    const allowed = local ? ["localhost","127.0.0.1"] : env.ALLOWED_ORIGINS.split(",").map(h=>h.trim()).filter(h=>!["localhost","127.0.0.1"].includes(h));
    if (!allowed.includes(host.hostname) || (!local && host.protocol !== "https:")) return reply({},403);
    headers.set("Access-Control-Allow-Origin",origin);
  }
  if (request.method === "POST") {
    if (!origin || !env.ADMIN_SECRET) return reply({},403);
    if (Number(request.headers.get("Content-Length") ?? Infinity) > 16000) return reply({},413);
    const form = await request.formData().catch(()=>null);
    const value = (key:string) => {
      const field = form?.get(key);
      return typeof field === "string" ? field.trim() : "";
    };
    const author = value("author") || "Anonymous";
    const body = value("body"), color = value("color"), id = value("id");
    if (!uuid.test(id) || !body || body.length > 2000 || author.length > 60 || !Object.hasOwn(giftColors,color))
      return reply({},400);
    const ip = request.headers.get("CF-Connecting-IP") || "local";
    const bytes = new TextEncoder().encode(env.ADMIN_SECRET + ":gift:" + ip);
    const sender = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))));
    const inserted = await db.prepare(
      "INSERT OR IGNORE INTO christmas_gifts(id,author,body,color,sender,received) " +
      "SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM christmas_gifts WHERE sender=? AND received>?) < 10"
    ).bind(id,author,body,color,sender,now,sender,now-3600000).run();
    if (!inserted.meta.changes && !await db.prepare("SELECT 1 FROM christmas_gifts WHERE id=? AND sender=?").bind(id,sender).first())
      return reply({},429);
  } else if (request.method !== "GET") return reply({},405);
  return reply(await db.prepare("SELECT COUNT(*) AS count FROM christmas_gifts").first());
}
