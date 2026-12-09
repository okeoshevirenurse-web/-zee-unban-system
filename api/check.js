// Vercel serverless function: POST /api/check
// Required environment variables:
//   BANCHECK_API_KEY
//   UPSTASH_REDIS_REST_URL
//   UPSTASH_REDIS_REST_TOKEN
//
// The API key stays on the server. Redis enforces a shared 2-hour cooldown
// across visitors and serverless instances.

const crypto = require("node:crypto");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.BANCHECK_API_KEY;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!apiKey || !redisUrl || !redisToken) {
    return res.status(503).json({
      error: "Checker is not configured. The administrator must add the API key and shared cooldown storage settings."
    });
  }

  const number = String((req.body && req.body.number) || "").trim();
  // E.164-style validation: plus sign followed by 8–15 digits, first digit nonzero.
  if (!/^\+[1-9]\d{7,14}$/.test(number)) {
    return res.status(400).json({
      error: "Enter a valid international phone number, including the + country code."
    });
  }

  const digest = crypto.createHash("sha256").update(number).digest("hex");
  const cooldownKey = `zee-unban:check:${digest}`;
  const redisEndpoint = redisUrl.replace(/\/$/, "");

  let cooldownReserved = false;
  try {
    // Atomic global cooldown: one successful reservation per number per 2 hours.
    const reserveResponse = await fetch(redisEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(["SET", cooldownKey, String(Date.now()), "EX", "7200", "NX"])
    });

    if (!reserveResponse.ok) {
      throw new Error("Cooldown storage request failed");
    }
    const reserveData = await reserveResponse.json();

    if (reserveData.result !== "OK") {
      return res.status(429).json({
        error: "This number was checked recently. Please wait 2 hours before checking it again."
      });
    }
    cooldownReserved = true;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let providerResponse;
    try {
      providerResponse = await fetch("https://baron0.com/api/v2/check", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ number }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    const providerBody = await providerResponse.json().catch(() => null);

    if (!providerResponse.ok) {
      throw new Error(`Status provider returned HTTP ${providerResponse.status}`);
    }

    if (!providerBody || typeof providerBody.banned !== "boolean") {
      throw new Error("Status provider returned an unrecognized response");
    }

    return res.status(200).json({
      banned: providerBody.banned,
      reason: typeof providerBody.reason === "string"
        ? providerBody.reason.slice(0, 300)
        : null
    });
  } catch (error) {
    // Do not consume the 2-hour cooldown when the provider/storage fails.
    if (cooldownReserved) {
      try {
        await fetch(redisEndpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${redisToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(["DEL", cooldownKey])
        });
      } catch (_) {}
    }

    return res.status(502).json({
      error: "The status check could not be completed. Please try again later."
    });
  }
};
  
