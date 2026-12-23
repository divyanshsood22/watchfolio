import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthenticated } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase.js";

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

  try {
    const { data, error } = await getSupabaseAdmin()
      .from("titles")
      .select(
        "id, tmdb_id, media_type, slug, title, poster_path, release_date, status, rating, notes, number_of_seasons, number_of_episodes, updated_at",
      )
      .order("updated_at", { ascending: false });

    if (error) throw error;

    res.status(200).json({ titles: data ?? [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load library" });
  }
}