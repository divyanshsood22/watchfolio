import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";
import { searchTmdb } from "../_lib/tmdb.js";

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

  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2) {
    res.status(400).json({ error: "Search query is too short" });
    return;
  }

  try {
    const results = await searchTmdb(query);

    const existingByKey = new Map<string, { slug: string; status: string }>();

    if (results.length > 0) {
      const { data, error } = await getSupabaseAdmin()
        .from("titles")
        .select("tmdb_id, media_type, slug, status")
        .in("tmdb_id", results.map((result) => result.tmdbId));

      if (error) throw error;

      for (const row of data ?? []) {
        existingByKey.set(`${row.media_type}:${row.tmdb_id}`, {
          slug: row.slug,
          status: row.status,
        });
      }
    }

    res.status(200).json({
      results: results.map((result) => ({
        ...result,
        existing:
          existingByKey.get(`${result.mediaType}:${result.tmdbId}`) ?? null,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Search failed" });
  }
}