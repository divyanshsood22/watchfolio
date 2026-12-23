import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated, requireSameOrigin } from "../_lib/auth.js";
import { sendPushToAll } from "../_lib/push.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!requireSameOrigin(req, res)) return;

  if (!isAuthenticated(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const result = await sendPushToAll({
      title: "Watchfolio",
      body: "Push notifications are working. New-season alerts will land here.",
      url: "/admin",
      icon: "/icons/icon-192.png",
    });

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error:
        error instanceof Error ? error.message : "Failed to send test push",
    });
  }
}