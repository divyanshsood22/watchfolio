import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clearSessionCookie, requireSameOrigin } from "../_lib/auth.js";

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!requireSameOrigin(req, res)) return;

  clearSessionCookie(res);
  res.status(200).json({ ok: true });
}