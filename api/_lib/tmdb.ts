const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export type MediaType = "movie" | "tv";

export type TmdbSearchResult = {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string | null;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  year: number | null;
  voteAverage: number | null;
  popularity: number;
};

type TmdbRawSearchItem = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  popularity?: number;
};

export type TmdbDetails = {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  genres?: { id: number; name: string }[];
  original_language?: string;
  vote_average?: number;
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
};

function getToken(): string {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error("TMDB_READ_ACCESS_TOKEN is not configured");
  return token;
}

async function tmdbFetch<T>(path: string): Promise<T> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(`${TMDB_BASE_URL}${path}`, {
        headers: {
          Authorization: `Bearer ${getToken()}`,
          Accept: "application/json",
        },
      });

      if (response.ok) {
        return (await response.json()) as T;
      }

      const retryable = [429, 500, 502, 503, 504].includes(response.status);
      if (!retryable || attempt === 3) {
        throw new Error(
          `TMDB request failed with status ${response.status}`,
        );
      }

      const retryAfter = Number(response.headers.get("retry-after"));
      const delayMs =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 3000)
          : attempt * 600;

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } catch (error) {
      lastError = error;
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 600));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("TMDB request failed");
}

function validDate(value: string | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function roundRating(value: number | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(value * 10) / 10
    : null;
}

export async function searchTmdb(query: string): Promise<TmdbSearchResult[]> {
  const params = new URLSearchParams({
    query,
    include_adult: "false",
    language: "en-US",
    page: "1",
  });

  const data = await tmdbFetch<{ results?: TmdbRawSearchItem[] }>(
    `/search/multi?${params.toString()}`,
  );

  return (data.results ?? [])
    .filter(
      (item): item is TmdbRawSearchItem & { media_type: MediaType } =>
        item.media_type === "movie" || item.media_type === "tv",
    )
    .map((item) => {
      const releaseDate = validDate(item.release_date ?? item.first_air_date);
      return {
        tmdbId: item.id,
        mediaType: item.media_type,
        title: item.title ?? item.name ?? "Untitled",
        originalTitle: item.original_title ?? item.original_name ?? null,
        overview: item.overview || null,
        posterPath: item.poster_path ?? null,
        backdropPath: item.backdrop_path ?? null,
        releaseDate,
        year: releaseDate ? Number(releaseDate.slice(0, 4)) : null,
        voteAverage: roundRating(item.vote_average),
        popularity: item.popularity ?? 0,
      };
    })
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 20);
}

export async function getTmdbDetails(
  mediaType: MediaType,
  tmdbId: number,
): Promise<TmdbDetails> {
  return tmdbFetch<TmdbDetails>(`/${mediaType}/${tmdbId}?language=en-US`);
}

export function detailsToTitleRow(details: TmdbDetails, mediaType: MediaType) {
  const releaseDate = validDate(details.release_date ?? details.first_air_date);

  return {
    tmdb_id: details.id,
    media_type: mediaType,
    title: details.title ?? details.name ?? "Untitled",
    original_title: details.original_title ?? details.original_name ?? null,
    overview: details.overview || null,
    poster_path: details.poster_path ?? null,
    backdrop_path: details.backdrop_path ?? null,
    release_date: releaseDate,
    genres: (details.genres ?? []).map((genre) => genre.name).filter(Boolean),
    original_language: details.original_language ?? null,
    tmdb_vote_average: roundRating(details.vote_average),
    runtime_minutes:
      mediaType === "movie"
        ? (details.runtime ?? null)
        : (details.episode_run_time?.[0] ?? null),
    number_of_seasons:
      mediaType === "tv" ? (details.number_of_seasons ?? null) : null,
    number_of_episodes:
      mediaType === "tv" ? (details.number_of_episodes ?? null) : null,
    tmdb_status: details.status ?? null,
    last_tmdb_checked_at: new Date().toISOString(),
  };
}

export type TmdbEpisode = {
  episodeNumber: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  runtime: number | null;
  stillPath: string | null;
  voteAverage: number | null;
};

export type TmdbSeason = {
  seasonNumber: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  posterPath: string | null;
  episodes: TmdbEpisode[];
};

type TmdbRawSeason = {
  season_number: number;
  name?: string;
  overview?: string;
  air_date?: string;
  poster_path?: string | null;
  episodes?: {
    episode_number: number;
    name?: string;
    overview?: string;
    air_date?: string;
    runtime?: number | null;
    still_path?: string | null;
    vote_average?: number;
  }[];
};

const seasonCache = new Map<
  string,
  { expiresAt: number; season: TmdbSeason }
>();

export async function getTmdbSeason(
  tmdbId: number,
  seasonNumber: number,
): Promise<TmdbSeason> {
  const cacheKey = `${tmdbId}:${seasonNumber}`;
  const cached = seasonCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.season;
  }

  const data = await tmdbFetch<TmdbRawSeason>(
    `/tv/${tmdbId}/season/${seasonNumber}?language=en-US`,
  );

  const season: TmdbSeason = {
    seasonNumber: data.season_number,
    name: data.name ?? `Season ${seasonNumber}`,
    overview: data.overview || null,
    airDate: validDate(data.air_date ?? undefined),
    posterPath: data.poster_path ?? null,
    episodes: (data.episodes ?? [])
      .map((episode) => ({
        episodeNumber: episode.episode_number,
        name: episode.name ?? `Episode ${episode.episode_number}`,
        overview: episode.overview || null,
        airDate: validDate(episode.air_date ?? undefined),
        runtime: episode.runtime ?? null,
        stillPath: episode.still_path ?? null,
        voteAverage: roundRating(episode.vote_average),
      }))
      .sort((a, b) => a.episodeNumber - b.episodeNumber),
  };

  seasonCache.set(cacheKey, {
    season,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  return season;
}

type TmdbVideo = {
  key?: string;
  site?: string;
  type?: string;
  official?: boolean;
  published_at?: string;
};

type TmdbVideosResponse = {
  results?: TmdbVideo[];
};

function pickTrailerUrl(videos: TmdbVideo[]): string | null {
  const youtubeVideos = videos.filter(
    (video) => video.site === "YouTube" && video.key,
  );

  const ranked = [...youtubeVideos].sort((a, b) => {
    const score = (video: TmdbVideo) =>
      (video.type === "Trailer" ? 4 : video.type === "Teaser" ? 2 : 0) +
      (video.official ? 1 : 0);

    return score(b) - score(a);
  });

  const trailer = ranked[0];
  return trailer?.key
    ? `https://www.youtube.com/watch?v=${trailer.key}`
    : null;
}

export async function getSeasonTrailerUrl(
  tmdbId: number,
  seasonNumber: number,
): Promise<string | null> {
  try {
    const seasonVideos = await tmdbFetch<TmdbVideosResponse>(
      `/tv/${tmdbId}/season/${seasonNumber}/videos?language=en-US`,
    );

    const seasonTrailer = pickTrailerUrl(seasonVideos.results ?? []);
    if (seasonTrailer) return seasonTrailer;
  } catch {
    // Fall through to show-level videos.
  }

  try {
    const showVideos = await tmdbFetch<TmdbVideosResponse>(
      `/tv/${tmdbId}/videos?language=en-US`,
    );

    return pickTrailerUrl(showVideos.results ?? []);
  } catch {
    return null;
  }
}