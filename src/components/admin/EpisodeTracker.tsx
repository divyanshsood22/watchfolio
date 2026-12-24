import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ListChecks, RefreshCw, Star, Tv } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, imageUrl } from "@/lib/titles";

type LibraryTitle = {
  id: string;
  media_type: "movie" | "tv";
  slug: string;
  title: string;
  status: string;
  number_of_seasons: number | null;
};

type Episode = {
  episodeNumber: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  runtime: number | null;
  stillPath: string | null;
  voteAverage: number | null;
  watched: boolean;
  watch: {
    watchedOn: string;
    rating: number | null;
    notes: string | null;
  } | null;
};

type SeasonData = {
  title: {
    id: string;
    slug: string;
    title: string;
    status: string;
    numberOfSeasons: number | null;
  };
  season: {
    seasonNumber: number;
    name: string;
    overview: string | null;
    airDate: string | null;
    posterPath: string | null;
  };
  episodes: Episode[];
};

const selectClassName =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function EpisodeTracker() {
  const [series, setSeries] = useState<LibraryTitle[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [seasonNumber, setSeasonNumber] = useState(1);
  const [seasonData, setSeasonData] = useState<SeasonData | null>(null);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [loadingSeason, setLoadingSeason] = useState(false);
  const [savingEpisode, setSavingEpisode] = useState<number | null>(null);
  const [savingSeason, setSavingSeason] = useState(false);
  const [confirmingSeason, setConfirmingSeason] = useState(false);
  const [watchedOn, setWatchedOn] = useState(todayLocal());
  const [ratings, setRatings] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    setError("");

    try {
      const response = await fetch("/api/admin/library");
      const data = (await response.json().catch(() => ({}))) as {
        titles?: LibraryTitle[];
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "Failed to load library");

      const tvTitles = (data.titles ?? []).filter(
        (title) => title.media_type === "tv",
      );
      setSeries(tvTitles);
      setSelectedSlug((current) => current || tvTitles[0]?.slug || "");
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load library",
      );
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  const loadSeason = useCallback(async () => {
    if (!selectedSlug) {
      setSeasonData(null);
      return;
    }

    setLoadingSeason(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/season?slug=${encodeURIComponent(selectedSlug)}&season=${seasonNumber}`,
      );
      const data = (await response.json().catch(() => ({}))) as SeasonData & {
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "Failed to load season");

      setSeasonData(data);
      setRatings(
        Object.fromEntries(
          data.episodes.map((episode) => [
            episode.episodeNumber,
            episode.watch?.rating?.toString() ?? "",
          ]),
        ),
      );
    } catch (loadError) {
      setSeasonData(null);
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load season",
      );
    } finally {
      setLoadingSeason(false);
    }
  }, [seasonNumber, selectedSlug]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    void loadSeason();
  }, [loadSeason]);

  const selectedSeries = useMemo(
    () => series.find((title) => title.slug === selectedSlug) ?? null,
    [selectedSlug, series],
  );

  const seasonCount =
    selectedSeries?.number_of_seasons ??
    seasonData?.title.numberOfSeasons ??
    1;

  const watchedCount =
    seasonData?.episodes.filter((episode) => episode.watched).length ?? 0;
  const episodeCount = seasonData?.episodes.length ?? 0;
  const progress =
    episodeCount === 0 ? 0 : Math.round((watchedCount / episodeCount) * 100);

  async function saveEpisode(episode: Episode, watched: boolean) {
    if (!seasonData) return;

    setSavingEpisode(episode.episodeNumber);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/episodes", {
        method: watched ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleId: seasonData.title.id,
          seasonNumber,
          episodeNumber: episode.episodeNumber,
          watchedOn,
          rating:
            watched && ratings[episode.episodeNumber]
              ? Number(ratings[episode.episodeNumber])
              : undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to save episode");
      }

      setMessage(
        watched
          ? `Marked S${seasonNumber} E${episode.episodeNumber} as watched.`
          : `Removed S${seasonNumber} E${episode.episodeNumber} from watched.`,
      );
      await loadSeason();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Failed to save episode",
      );
    } finally {
      setSavingEpisode(null);
    }
  }

  async function markSeasonWatched() {
    if (!seasonData) return;

    const unwatched = seasonData.episodes.filter(
      (episode) => !episode.watched,
    );
    if (unwatched.length === 0) return;

    if (!confirmingSeason) {
      setConfirmingSeason(true);
      setMessage(
        `Click "Confirm mark season" to mark all ${unwatched.length} unwatched episodes in Season ${seasonNumber} as watched on ${watchedOn}.`,
      );
      return;
    }

    setConfirmingSeason(false);
    setSavingSeason(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleId: seasonData.title.id,
          seasonNumber,
          watchedOn,
          markSeason: true,
          ratings,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        count?: number;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to mark season watched");
      }

      setSeasonData((current) =>
        current
          ? {
            ...current,
            episodes: current.episodes.map((episode) => ({
              ...episode,
              watched: true,
              watch: episode.watch ?? {
                watchedOn,
                rating: ratings[episode.episodeNumber]
                  ? Number(ratings[episode.episodeNumber])
                  : null,
                notes: null,
              },
            })),
          }
          : current,
      );

      setMessage(
        `Season ${seasonNumber} marked as watched (${data.count ?? seasonData.episodes.length} episodes).`,
      );
      await loadSeason();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Failed to mark season watched",
      );
    } finally {
      setSavingSeason(false);
    }
  }

  return (
    <Card className="glass-panel rounded-3xl">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-5 w-5" />
              Episode tracker
            </CardTitle>
            <CardDescription>
              Log episodes season by season, with dates and ratings.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadLibrary()}
            disabled={loadingLibrary}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh series
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {loadingLibrary && (
          <p className="text-sm text-muted-foreground">Loading series…</p>
        )}

        {!loadingLibrary && series.length === 0 && (
          <div className="flex items-center gap-3 rounded-xl border px-4 py-3 text-sm text-muted-foreground">
            <Tv className="h-5 w-5" />
            Add a series above first, then track its episodes here.
          </div>
        )}

        {series.length > 0 && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="tracker-series">Series</Label>
                <select
                  id="tracker-series"
                  className={selectClassName}
                  value={selectedSlug}
                  onChange={(event) => {
                    setSelectedSlug(event.target.value);
                    setSeasonNumber(1);
                    setConfirmingSeason(false);
                    setMessage("");
                  }}
                >
                  {series.map((title) => (
                    <option key={title.id} value={title.slug}>
                      {title.title} · {title.status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tracker-season">Season</Label>
                <select
                  id="tracker-season"
                  className={selectClassName}
                  value={seasonNumber}
                  onChange={(event) => {
                    setSeasonNumber(Number(event.target.value));
                    setConfirmingSeason(false);
                    setMessage("");
                  }}
                >
                  {Array.from({ length: seasonCount }, (_, index) => index + 1).map(
                    (season) => (
                      <option key={season} value={season}>
                        Season {season}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tracker-watched-on">Watched on</Label>
                <Input
                  id="tracker-watched-on"
                  type="date"
                  value={watchedOn}
                  onChange={(event) => setWatchedOn(event.target.value)}
                />
              </div>
            </div>

            {loadingSeason && (
              <p className="text-sm text-muted-foreground">
                Loading episodes…
              </p>
            )}

            {seasonData && !loadingSeason && (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      {seasonData.title.title} · {seasonData.season.name} —{" "}
                      {watchedCount} of {episodeCount} episodes watched
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingSeason || watchedCount === episodeCount}
                      onClick={() => void markSeasonWatched()}
                    >
                      <Check className="mr-2 h-4 w-4" />
                      {savingSeason
                        ? "Saving…"
                        : confirmingSeason
                          ? "Confirm mark season"
                          : "Mark season watched"}
                    </Button>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {seasonData.episodes.map((episode) => {
                    const still = imageUrl(episode.stillPath, "w342");
                    const isSaving = savingEpisode === episode.episodeNumber;

                    return (
                      <article
                        key={episode.episodeNumber}
                        className={`grid gap-4 rounded-2xl border p-3 sm:grid-cols-[180px_1fr] ${episode.watched ? "bg-emerald-500/5" : ""
                          }`}
                      >
                        {still ? (
                          <img
                            src={still}
                            alt=""
                            className="aspect-video w-full rounded-xl object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-muted text-muted-foreground">
                            <Tv className="h-8 w-8" />
                          </div>
                        )}

                        <div className="space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="font-semibold">
                                E{episode.episodeNumber} · {episode.name}
                              </h3>
                              <p className="mt-1 text-sm text-muted-foreground">
                                {formatDate(episode.airDate)}
                                {episode.runtime
                                  ? ` · ${episode.runtime}m`
                                  : ""}
                                {episode.voteAverage !== null
                                  ? ` · TMDB ${episode.voteAverage.toFixed(1)}`
                                  : ""}
                              </p>
                            </div>

                            {episode.watched && (
                              <Badge>
                                <Check className="mr-1 h-3 w-3" />
                                Watched
                              </Badge>
                            )}
                          </div>

                          {episode.overview && (
                            <p className="line-clamp-2 text-sm text-muted-foreground">
                              {episode.overview}
                            </p>
                          )}

                          {episode.watched && episode.watch && (
                            <p className="text-sm text-muted-foreground">
                              Logged {formatDate(episode.watch.watchedOn)}
                              {episode.watch.rating !== null
                                ? ` · Your rating ${episode.watch.rating.toFixed(1)} / 10`
                                : ""}
                            </p>
                          )}

                          <div className="flex flex-wrap items-end gap-3">
                            {!episode.watched && (
                              <div className="space-y-1">
                                <Label
                                  htmlFor={`episode-rating-${episode.episodeNumber}`}
                                >
                                  Rating
                                </Label>
                                <Input
                                  id={`episode-rating-${episode.episodeNumber}`}
                                  type="number"
                                  min="0"
                                  max="10"
                                  step="0.1"
                                  placeholder="8.5"
                                  className="w-24"
                                  value={ratings[episode.episodeNumber] ?? ""}
                                  onChange={(event) =>
                                    setRatings((current) => ({
                                      ...current,
                                      [episode.episodeNumber]:
                                        event.target.value,
                                    }))
                                  }
                                />
                              </div>
                            )}

                            <Button
                              type="button"
                              variant={episode.watched ? "outline" : "default"}
                              disabled={isSaving || savingSeason}
                              onClick={() =>
                                void saveEpisode(episode, !episode.watched)
                              }
                            >
                              {episode.watched ? (
                                "Unmark watched"
                              ) : (
                                <>
                                  <Star className="mr-2 h-4 w-4" />
                                  {isSaving ? "Saving…" : "Mark watched"}
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        {message && (
          <p className="flex items-center gap-2 text-sm text-amber-300">
            <Check className="h-4 w-4" />
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}