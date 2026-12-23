import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated, requireSameOrigin } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";

type SubscribeBody = {
  subscription?: {
    endpoint?: unknown;
    keys?: {
      p256dh?: unknown;
      auth?: unknown;
    };
  };
  endpoint?: unknown;
};

function parseBody(req: VercelRequest): SubscribeBody {
  if (req.body && typeof req.body === "object") return req.body as SubscribeBody;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as SubscribeBody;
    } catch {
      return {};
    }
  }
  return {};
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST" && req.method !== "DELETE") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!requireSameOrigin(req, res)) return;

  if (!isAuthenticated(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const body = parseBody(req);
    const supabase = getSupabaseAdmin();

    if (req.method === "DELETE") {
      const endpoint =
        typeof body.endpoint === "string" ? body.endpoint : "";

      if (!endpoint) {
        res.status(400).json({ error: "Missing endpoint" });
        return;
      }

      const { error } = await supabase
        .from("push_subscriptions")
        .delete()
        .eq("endpoint", endpoint);

      if (error) throw error;

      res.status(200).json({ ok: true });
      return;
    }

    const endpoint = body.subscription?.endpoint;
    const p256dh = body.subscription?.keys?.p256dh;
    const auth = body.subscription?.keys?.auth;

    if (
      typeof endpoint !== "string" ||
      typeof p256dh !== "string" ||
      typeof auth !== "string"
    ) {
      res.status(400).json({ error: "Invalid push subscription" });
      return;
    }

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        endpoint,
        p256dh,
        auth_key: auth,
        user_agent: req.headers["user-agent"] ?? null,
      },
      { onConflict: "endpoint" },
    );

    if (error) throw error;

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Failed to save push subscription",
    });
  }
}