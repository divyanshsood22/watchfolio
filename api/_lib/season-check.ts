import { sendPushToAll } from "./push.js";
import { getSupabaseAdmin } from "./supabase.js";
import { getSeasonTrailerUrl, getTmdbDetails } from "./tmdb.js";

type SeasonCheckResult = {
  checked: number;
  notified: Array<{
    title: string;
    slug: string;
    seasonNumber: number;
    trailerUrl: string | null;
    sent: number;
  }>;
  errors: Array<{ title: string; error: string }>;
};

export async function runSeasonCheck(): Promise<SeasonCheckResult> {
  const supabase = getSupabaseAdmin();

  const { data: titles, error } = await supabase
    .from("titles")
    .select("id, tmdb_id, slug, title, status, number_of_seasons")
    .eq("media_type", "tv")
    .in("status", ["watching", "completed"])
    .order("updated_at", { ascending: true })
    .limit(50);

  if (error) throw error;

  const result: SeasonCheckResult = {
    checked: 0,
    notified: [],
    errors: [],
  };

  for (const title of titles ?? []) {
    try {
      const details = (await getTmdbDetails("tv", title.tmdb_id)) as {
        number_of_seasons?: number | null;
        number_of_episodes?: number | null;
        status?: string | null;
      };

      const latestSeason = details.number_of_seasons ?? null;
      const knownSeason = title.number_of_seasons ?? null;
      result.checked += 1;

      if (
        latestSeason !== null &&
        knownSeason !== null &&
        latestSeason > knownSeason
      ) {
        const { data: existingNotification } = await supabase
          .from("season_notifications")
          .select("id")
          .eq("title_id", title.id)
          .eq("season_number", latestSeason)
          .maybeSingle();

        if (!existingNotification) {
          const trailerUrl = await getSeasonTrailerUrl(
            title.tmdb_id,
            latestSeason,
          );

          const pushResult = await sendPushToAll({
            title: `${title.title} — Season ${latestSeason}`,
            body: trailerUrl
              ? `A new season has been announced. Tap to watch the trailer.`
              : `A new season has been announced.`,
            url: trailerUrl ?? `/tv/${title.slug}`,
            icon: "/icons/icon-192.png",
          });

          await supabase.from("season_notifications").insert({
            title_id: title.id,
            season_number: latestSeason,
            trailer_url: trailerUrl,
          });

          result.notified.push({
            title: title.title,
            slug: title.slug,
            seasonNumber: latestSeason,
            trailerUrl,
            sent: pushResult.sent,
          });
        }
      }

      await supabase
        .from("titles")
        .update({
          number_of_seasons: latestSeason ?? knownSeason,
          number_of_episodes: details.number_of_episodes ?? null,
          tmdb_status: details.status ?? null,
          last_tmdb_check_at: new Date().toISOString(),
        })
        .eq("id", title.id);
    } catch (checkError) {
      result.errors.push({
        title: title.title,
        error:
          checkError instanceof Error
            ? checkError.message
            : "Unknown season check error",
      });
    }
  }

  return result;
}