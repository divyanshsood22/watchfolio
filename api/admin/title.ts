import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated, requireSameOrigin } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";

type TitleBody = {
  id?: unknown;
  status?: unknown;
  rating?: unknown;
  notes?: unknown;
};

function parseBody(req: VercelRequest): TitleBody {
  if (req.body && typeof req.body === "object") return req.body as TitleBody;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as TitleBody;
    } catch {
      return {};
    }
  }
  return {};
}

function parseRating(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
    throw new Error("Rating must be between 0 and 10");
  }
  return Math.round(rating * 10) / 10;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "PATCH" && req.method !== "DELETE") {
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
    const id = typeof body.id === "string" ? body.id : "";

    if (!id) {
      res.status(400).json({ error: "Missing title id" });
      return;
    }

    const supabase = getSupabaseAdmin();

    if (req.method === "DELETE") {
      const { error } = await supabase.from("titles").delete().eq("id", id);
      if (error) throw error;
      res.status(200).json({ ok: true });
      return;
    }

    const { data: existing, error: existingError } = await supabase
      .from("titles")
      .select("id, media_type")
      .eq("id", id)
      .maybeSingle();

    if (existingError) throw existingError;

    if (!existing) {
      res.status(404).json({ error: "Title not found" });
      return;
    }

    const status = typeof body.status === "string" ? body.status : "";
    const allowedStatuses =
      existing.media_type === "movie"
        ? ["watchlist", "watched"]
        : ["watchlist", "watching", "completed"];

    if (!allowedStatuses.includes(status)) {
      res.status(400).json({ error: "Invalid status for this media type" });
      return;
    }

    const rating = parseRating(body.rating);
    const notes =
      typeof body.notes === "string" && body.notes.trim()
        ? body.notes.trim().slice(0, 5000)
        : null;

    const { data: title, error: updateError } = await supabase
      .from("titles")
      .update({ status, rating, notes })
      .eq("id", id)
      .select(
        "id, tmdb_id, media_type, slug, title, poster_path, release_date, status, rating, notes, number_of_seasons, number_of_episodes, updated_at",
      )
      .single();

    if (updateError) throw updateError;

    res.status(200).json({ title });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to update title",
    });
  }
}