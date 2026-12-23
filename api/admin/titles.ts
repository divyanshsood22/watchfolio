import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated, requireSameOrigin } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";
import {
  detailsToTitleRow,
  getTmdbDetails,
  type MediaType,
} from "../_lib/tmdb.js";

type AddTitleBody = {
  tmdbId?: unknown;
  mediaType?: unknown;
  status?: unknown;
  rating?: unknown;
  watchedOn?: unknown;
};

function parseBody(req: VercelRequest): AddTitleBody {
  if (req.body && typeof req.body === "object") return req.body as AddTitleBody;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as AddTitleBody;
    } catch {
      return {};
    }
  }
  return {};
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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
    const tmdbId = Number(body.tmdbId);
    const mediaType = body.mediaType as MediaType;
    const status = typeof body.status === "string" ? body.status : "watchlist";
    const rating = parseRating(body.rating);
    const watchedOn =
      typeof body.watchedOn === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.watchedOn)
        ? body.watchedOn
        : new Date().toISOString().slice(0, 10);

    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      res.status(400).json({ error: "Invalid TMDB id" });
      return;
    }

    if (mediaType !== "movie" && mediaType !== "tv") {
      res.status(400).json({ error: "Invalid media type" });
      return;
    }

    const allowedStatuses =
      mediaType === "movie"
        ? ["watchlist", "watched"]
        : ["watchlist", "watching", "completed"];

    if (!allowedStatuses.includes(status)) {
      res.status(400).json({ error: "Invalid status for this media type" });
      return;
    }

    const supabase = getSupabaseAdmin();

    const { data: existing, error: existingError } = await supabase
      .from("titles")
      .select("id, slug, status")
      .eq("media_type", mediaType)
      .eq("tmdb_id", tmdbId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      res.status(409).json({ error: "Already in Watchfolio", title: existing });
      return;
    }

    const details = await getTmdbDetails(mediaType, tmdbId);
    const row = detailsToTitleRow(details, mediaType);

    const baseSlug =
      slugify(row.title) || `${mediaType}-${tmdbId}`;
    const year = row.release_date?.slice(0, 4);
    let slug = baseSlug;

    for (let attempt = 0; attempt < 50; attempt += 1) {
      const { data: slugOwner, error: slugError } = await supabase
        .from("titles")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();

      if (slugError) throw slugError;
      if (!slugOwner) break;

      slug =
        attempt === 0 && year
          ? `${baseSlug}-${year}`
          : `${baseSlug}-${year ? `${year}-` : ""}${attempt + 2}`;
    }

    const { data: title, error: insertError } = await supabase
      .from("titles")
      .insert({ ...row, slug, status, rating })
      .select()
      .single();

    if (insertError) throw insertError;

    if (mediaType === "movie" && status === "watched") {
      const { error: eventError } = await supabase.from("watch_events").insert({
        title_id: title.id,
        watched_on: watchedOn,
        rating,
      });

      if (eventError) {
        await supabase.from("titles").delete().eq("id", title.id);
        throw eventError;
      }
    }

    res.status(201).json({ title });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to add title",
    });
  }
}