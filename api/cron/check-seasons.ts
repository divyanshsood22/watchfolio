import type { VercelRequest, VercelResponse } from "@vercel/node";
import { runSeasonCheck } from "../_lib/season-check.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const cronSecret = process.env.CRON_SECRET;
  const authorization = req.headers.authorization;

  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const result = await runSeasonCheck();
    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error:
        error instanceof Error ? error.message : "Season check failed",
    });
  }
}