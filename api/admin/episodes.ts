import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated, requireSameOrigin } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";
import { getTmdbSeason } from "../_lib/tmdb.js";

type EpisodeBody = {
  titleId?: unknown;
  seasonNumber?: unknown;
  episodeNumber?: unknown;
  watchedOn?: unknown;
  rating?: unknown;
  notes?: unknown;
  markSeason?: unknown;
  ratings?: unknown;
};

function parseBody(req: VercelRequest): EpisodeBody {
  if (req.body && typeof req.body === "object") return req.body as EpisodeBody;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as EpisodeBody;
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

function parseWatchedOn(value: unknown): string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : new Date().toISOString().slice(0, 10);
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
    const titleId = typeof body.titleId === "string" ? body.titleId : "";
    const seasonNumber = Number(body.seasonNumber);
    const episodeNumber = Number(body.episodeNumber);
    const markSeason = body.markSeason === true;

    if (
      !titleId ||
      !Number.isInteger(seasonNumber) ||
      seasonNumber < 0 ||
      (!markSeason &&
        (!Number.isInteger(episodeNumber) || episodeNumber <= 0))
    ) {
      res.status(400).json({ error: "Invalid episode details" });
      return;
    }

    const supabase = getSupabaseAdmin();

    if (req.method === "DELETE") {
      const { error } = await supabase
        .from("episode_watches")
        .delete()
        .eq("title_id", titleId)
        .eq("season_number", seasonNumber)
        .eq("episode_number", episodeNumber);

      if (error) throw error;

      res.status(200).json({ ok: true });
      return;
    }

    const watchedOn = parseWatchedOn(body.watchedOn);

    const { data: title, error: titleError } = await supabase
      .from("titles")
      .select("id, tmdb_id, media_type, status")
      .eq("id", titleId)
      .maybeSingle();

    if (titleError) throw titleError;

    if (!title || title.media_type !== "tv") {
      res.status(404).json({ error: "Series not found" });
      return;
    }

    const season = await getTmdbSeason(title.tmdb_id, seasonNumber);

    if (markSeason) {
      const ratings =
        body.ratings && typeof body.ratings === "object"
          ? (body.ratings as Record<string, unknown>)
          : {};

      const rows = season.episodes.map((episode) => ({
        title_id: title.id,
        season_number: seasonNumber,
        episode_number: episode.episodeNumber,
        episode_name: episode.name,
        air_date: episode.airDate,
        watched_on: watchedOn,
        rating: parseRating(ratings[String(episode.episodeNumber)]),
        notes: null,
      }));

      const { data: watches, error: upsertError } = await supabase
        .from("episode_watches")
        .upsert(rows, {
          onConflict: "title_id,season_number,episode_number",
        })
        .select();

      if (upsertError) throw upsertError;

      if (title.status === "watchlist") {
        await supabase
          .from("titles")
          .update({ status: "watching" })
          .eq("id", title.id);
      }

      res.status(200).json({ watches, count: rows.length });
      return;
    }

    const rating = parseRating(body.rating);
    const notes =
      typeof body.notes === "string" && body.notes.trim()
        ? body.notes.trim().slice(0, 2000)
        : null;

    const episode = season.episodes.find(
      (item) => item.episodeNumber === episodeNumber,
    );

    if (!episode) {
      res.status(404).json({ error: "Episode not found on TMDB" });
      return;
    }

    const { data: watch, error: upsertError } = await supabase
      .from("episode_watches")
      .upsert(
        {
          title_id: title.id,
          season_number: seasonNumber,
          episode_number: episodeNumber,
          episode_name: episode.name,
          air_date: episode.airDate,
          watched_on: watchedOn,
          rating,
          notes,
        },
        { onConflict: "title_id,season_number,episode_number" },
      )
      .select()
      .single();

    if (upsertError) throw upsertError;

    if (title.status === "watchlist") {
      await supabase
        .from("titles")
        .update({ status: "watching" })
        .eq("id", title.id);
    }

    res.status(200).json({ watch });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to save episode",
    });
  }
}