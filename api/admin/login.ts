import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  requireSameOrigin,
  setSessionCookie,
  verifyAdminPassword,
} from "../_lib/auth.js";

const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress ?? "unknown";
}

function getPassword(req: VercelRequest): string {
  if (typeof req.body?.password === "string") return req.body.password;

  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body) as { password?: unknown };
      if (typeof parsed.password === "string") return parsed.password;
    } catch {
      return "";
    }
  }

  return "";
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!requireSameOrigin(req, res)) return;

  const ip = getClientIp(req);
  const now = Date.now();
  const attempt = failedAttempts.get(ip);

  if (attempt && attempt.resetAt > now && attempt.count >= MAX_FAILED_ATTEMPTS) {
    res.status(429).json({ error: "Too many attempts. Try again later." });
    return;
  }

  try {
    if (!verifyAdminPassword(getPassword(req))) {
      const current =
        attempt && attempt.resetAt > now
          ? attempt
          : { count: 0, resetAt: now + WINDOW_MS };

      current.count += 1;
      failedAttempts.set(ip, current);

      await new Promise((resolve) => setTimeout(resolve, 400));
      res.status(401).json({ error: "Incorrect password" });
      return;
    }

    failedAttempts.delete(ip);
    setSessionCookie(res);
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Admin login is not configured correctly" });
  }
}