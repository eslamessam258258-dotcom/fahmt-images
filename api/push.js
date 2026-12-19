module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const appId = process.env.ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_KEY;
  if (!appId || !apiKey) return res.status(500).json({ error: "Missing OneSignal env vars" });
  try {
    const { receiverId, title, message, url } = req.body || {};
    if (!message) return res.status(400).json({ error: "Missing message" });
    const payload = {
      app_id: appId,
      target_channel: "push",
      headings: { en: title || "ELG" },
      contents: { en: message },
      url: url || "https://fahmt-images.vercel.app",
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
