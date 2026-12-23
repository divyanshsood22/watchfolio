import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";
import { getTmdbSeason } from "../_lib/tmdb.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!isAuthenticated(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const slug = typeof req.query.slug === "string" ? req.query.slug : "";
  const seasonNumber = Number(req.query.season ?? "1");

  if (!slug || !Number.isInteger(seasonNumber) || seasonNumber < 0) {
    res.status(400).json({ error: "Invalid slug or season" });
    return;
  }

  try {
    const supabase = getSupabaseAdmin();

    const { data: title, error: titleError } = await supabase
      .from("titles")
      .select("id, tmdb_id, slug, title, status, number_of_seasons")
      .eq("media_type", "tv")
      .eq("slug", slug)
      .maybeSingle();

    if (titleError) throw titleError;

    if (!title) {
      res.status(404).json({ error: "Series not found" });
      return;
    }

    const [season, watchesResult] = await Promise.all([
      getTmdbSeason(title.tmdb_id, seasonNumber),
      supabase
        .from("episode_watches")
        .select("episode_number, watched_on, rating, notes")
        .eq("title_id", title.id)
        .eq("season_number", seasonNumber),
    ]);

    if (watchesResult.error) throw watchesResult.error;

    const watchByEpisode = new Map(
      (watchesResult.data ?? []).map((watch) => [
        watch.episode_number,
        {
          watchedOn: watch.watched_on,
          rating:
            watch.rating === null ? null : Number(watch.rating),
          notes: watch.notes,
        },
      ]),
    );

    res.status(200).json({
      title: {
        id: title.id,
        slug: title.slug,
        title: title.title,
        status: title.status,
        numberOfSeasons: title.number_of_seasons,
      },
      season: {
        seasonNumber: season.seasonNumber,
        name: season.name,
        overview: season.overview,
        airDate: season.airDate,
        posterPath: season.posterPath,
      },
      episodes: season.episodes.map((episode) => ({
        ...episode,
        watched: watchByEpisode.has(episode.episodeNumber),
        watch: watchByEpisode.get(episode.episodeNumber) ?? null,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load season" });
  }
}