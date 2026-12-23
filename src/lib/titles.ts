import { supabase } from "@/lib/supabase";

export type MediaType = "movie" | "tv";
export type TitleStatus = "watchlist" | "watching" | "watched" | "completed";

export type TitleRow = {
  id: string;
  tmdb_id: number;
  media_type: MediaType;
  slug: string;
  title: string;
  original_title: string | null;
  overview: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string | null;
  genres: string[];
  original_language: string | null;
  tmdb_vote_average: number | string | null;
  status: TitleStatus;
  rating: number | string | null;
  notes: string | null;
  runtime_minutes: number | null;
  number_of_seasons: number | null;
  number_of_episodes: number | null;
  tmdb_status: string | null;
  created_at: string;
  updated_at: string;
};

export async function fetchTitles(): Promise<TitleRow[]> {
  const { data, error } = await supabase
    .from("titles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as TitleRow[];
}

export function imageUrl(
  path: string | null,
  size: "w342" | "w500" | "w780" | "w1280" = "w500",
): string | null {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}

export function yearOf(title: TitleRow): number | null {
  return title.release_date ? Number(title.release_date.slice(0, 4)) : null;
}

export function numericRating(
  value: number | string | null,
): number | null {
  if (value === null) return null;
  const rating = Number(value);
  return Number.isFinite(rating) ? rating : null;
}

export function statusLabel(status: TitleStatus): string {
  switch (status) {
    case "watchlist":
      return "Watchlist";
    case "watching":
      return "Watching";
    case "watched":
      return "Watched";
    case "completed":
      return "Completed";
  }
}

export type WatchEventRow = {
  id: string;
  title_id: string;
  watched_on: string;
  rating: number | string | null;
  notes: string | null;
  created_at: string;
};

export type EpisodeWatchRow = {
  id: string;
  title_id: string;
  season_number: number;
  episode_number: number;
  episode_name: string | null;
  air_date: string | null;
  watched_on: string;
  rating: number | string | null;
  notes: string | null;
  created_at: string;
};

export async function fetchTitleBySlug(
  mediaType: MediaType,
  slug: string,
): Promise<TitleRow | null> {
  const { data, error } = await supabase
    .from("titles")
    .select("*")
    .eq("media_type", mediaType)
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw error;
  return (data as TitleRow | null) ?? null;
}

export async function fetchWatchEvents(
  titleId: string,
): Promise<WatchEventRow[]> {
  const { data, error } = await supabase
    .from("watch_events")
    .select("*")
    .eq("title_id", titleId)
    .order("watched_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as WatchEventRow[];
}

export async function fetchEpisodeWatches(
  titleId: string,
): Promise<EpisodeWatchRow[]> {
  const { data, error } = await supabase
    .from("episode_watches")
    .select("*")
    .eq("title_id", titleId)
    .order("season_number", { ascending: true })
    .order("episode_number", { ascending: true });

  if (error) throw error;
  return (data ?? []) as EpisodeWatchRow[];
}

export function formatDate(value: string | null): string {
  if (!value) return "Unknown date";
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatRuntime(minutes: number | null): string | null {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes}m`;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}m`;
}