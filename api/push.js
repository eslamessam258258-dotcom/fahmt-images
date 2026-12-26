const URL_ = "https://sfqudfkivgfexjpswuex.supabase.co";
const KEY = "sb_publishable_RcXPF4Efvp6zmiQ5ft5WxQ_4-eNjUUQ";
const hits = new Map(); // best effort: resets when the server instance restarts

async function requireUser(req, res, bucket, perMinute) {
  const auth = req.headers.authorization || "";
  const r = auth.startsWith("Bearer ") && await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: auth } });
  if (!r || !r.ok) { res.status(401).json({ error: "سجل الدخول الأول" }); return null; }
  const user = await r.json();
  const k = bucket + user.id, now = Date.now();
  const recent = (hits.get(k) || []).filter(t => now - t < 60000);
  if (recent.length >= perMinute) { res.status(429).json({ error: "استنى دقيقة وحاول تاني" }); return null; }
  hits.set(k, [...recent, now]);
  return user;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const appId = process.env.ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_KEY;
  if (!appId || !apiKey) return res.status(500).json({ error: "Missing OneSignal env vars" });
  try {
    const user = await requireUser(req, res, "push", 20);
    if (!user) return;
    const { receiverId, message } = req.body || {};
    const name = String(user.user_metadata?.full_name || "طالب").slice(0, 40);
    if (receiverId && !/^[0-9a-f-]{36}$/i.test(receiverId)) return res.status(400).json({ error: "Bad receiver" });
    if (!message) return res.status(400).json({ error: "Missing message" });
    const payload = {
      app_id: appId,
      target_channel: "push",
      headings: { en: receiverId ? name : `${name} (شات المنصة)` },
      contents: { en: String(message).slice(0, 200) },
      url: "https://fahmt-images.vercel.app",
      ...(receiverId ? { include_aliases: { external_id: [receiverId] } } : { included_segments: ["Subscribed Users"] })
    };
    const authHeader = apiKey.startsWith("os_") ? `Key ${apiKey}` : `Basic ${apiKey}`;
    const r = await fetch("https://api.onesignal.com/notifications?c=push", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": authHeader },
      body: JSON.stringify(payload)
    });
    const data = await r.json();
    return res.status(r.ok ? 200 : r.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
