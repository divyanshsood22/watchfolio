import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated, requireSameOrigin } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";

type RewatchBody = {
  titleId?: unknown;
  watchedOn?: unknown;
  rating?: unknown;
  notes?: unknown;
};

function parseBody(req: VercelRequest): RewatchBody {
  if (req.body && typeof req.body === "object") return req.body as RewatchBody;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as RewatchBody;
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
    const body = parseBody(req);
    const titleId = typeof body.titleId === "string" ? body.titleId : "";
    const watchedOn =
      typeof body.watchedOn === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.watchedOn)
        ? body.watchedOn
        : new Date().toISOString().slice(0, 10);
    const rating = parseRating(body.rating);
    const notes =
      typeof body.notes === "string" && body.notes.trim()
        ? body.notes.trim().slice(0, 2000)
        : null;

    if (!titleId) {
      res.status(400).json({ error: "Missing title id" });
      return;
    }

    const supabase = getSupabaseAdmin();

    const { data: existing, error: existingError } = await supabase
      .from("titles")
      .select("id, media_type, rating")
      .eq("id", titleId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (!existing || existing.media_type !== "movie") {
      res.status(404).json({ error: "Movie not found" });
      return;
    }

    const { data: event, error: eventError } = await supabase
      .from("watch_events")
      .insert({
        title_id: existing.id,
        watched_on: watchedOn,
        rating,
        notes,
      })
      .select()
      .single();

    if (eventError) throw eventError;

    const { data: title, error: updateError } = await supabase
      .from("titles")
      .update({
        status: "watched",
        rating: rating ?? existing.rating,
      })
      .eq("id", existing.id)
      .select(
        "id, tmdb_id, media_type, slug, title, poster_path, release_date, status, rating, notes, number_of_seasons, number_of_episodes, updated_at",
      )
      .single();

    if (updateError) throw updateError;

    res.status(201).json({ event, title });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to add rewatch",
    });
  }
}