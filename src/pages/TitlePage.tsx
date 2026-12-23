import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock3,
  Film,
  Share2,
  Star,
  Tv,
} from "lucide-react";
import { Link, useParams } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  fetchEpisodeWatches,
  fetchTitleBySlug,
  fetchWatchEvents,
  formatDate,
  formatRuntime,
  imageUrl,
  numericRating,
  statusLabel,
  yearOf,
  type EpisodeWatchRow,
  type MediaType,
  type TitleRow,
  type WatchEventRow,
} from "@/lib/titles";

export default function TitlePage({ mediaType }: { mediaType: MediaType }) {
  const { slug = "" } = useParams();
  const [title, setTitle] = useState<TitleRow | null>(null);
  const [watchEvents, setWatchEvents] = useState<WatchEventRow[]>([]);
  const [episodeWatches, setEpisodeWatches] = useState<EpisodeWatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadTitle() {
      setLoading(true);
      setError("");

      try {
        const foundTitle = await fetchTitleBySlug(mediaType, slug);
        if (cancelled) return;

        setTitle(foundTitle);

        if (foundTitle) {
          if (foundTitle.media_type === "movie") {
            setWatchEvents(await fetchWatchEvents(foundTitle.id));
          } else {
            setEpisodeWatches(await fetchEpisodeWatches(foundTitle.id));
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Failed to load this title",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadTitle();
    return () => {
      cancelled = true;
    };
  }, [mediaType, slug]);

  useEffect(() => {
    if (!title) return;
    const previousTitle = document.title;
    document.title = `${title.title} · Watchfolio`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);

  const episodesBySeason = useMemo(() => {
    const grouped = new Map<number, EpisodeWatchRow[]>();
    for (const episode of episodeWatches) {
      const season = grouped.get(episode.season_number) ?? [];
      season.push(episode);
      grouped.set(episode.season_number, season);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [episodeWatches]);

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const backdrop = title ? imageUrl(title.backdrop_path, "w1280") : null;
  const poster = title ? imageUrl(title.poster_path, "w500") : null;
  const personalRating = title ? numericRating(title.rating) : null;
  const tmdbRating = title ? numericRating(title.tmdb_vote_average) : null;
  const runtime = title ? formatRuntime(title.runtime_minutes) : null;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <img
              src="/logo.jpg"
              alt="Watchfolio"
              className="h-11 w-11 rounded-xl object-cover"
            />
            <span className="text-xl font-bold tracking-tight">Watchfolio</span>
          </Link>

          <Link to="/admin" className={buttonVariants({ variant: "outline" })}>
            Admin
          </Link>
        </header>

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to archive
        </Link>

        {loading && (
          <p className="py-20 text-center text-sm text-muted-foreground">
            Loading title…
          </p>
        )}

        {!loading && error && (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="font-medium text-destructive">
                Couldn’t load this title
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            </CardContent>
          </Card>
        )}

        {!loading && !error && !title && (
          <Card>
            <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
              {mediaType === "movie" ? (
                <Film className="h-10 w-10 text-muted-foreground" />
              ) : (
                <Tv className="h-10 w-10 text-muted-foreground" />
              )}
              <div>
                <h1 className="text-2xl font-bold">Title not found</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  This {mediaType === "movie" ? "movie" : "series"} isn’t in
                  Watchfolio yet.
                </p>
              </div>
              <Link to="/" className={buttonVariants()}>
                Browse archive
              </Link>
            </CardContent>
          </Card>
        )}

        {!loading && !error && title && (
          <>
            <section className="relative overflow-hidden rounded-3xl border">
              {backdrop && (
                <img
                  src={backdrop}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/20" />

              <div className="relative grid gap-8 p-6 sm:p-10 md:grid-cols-[220px_1fr] md:items-end">
                {poster ? (
                  <img
                    src={poster}
                    alt={`${title.title} poster`}
                    className="w-44 rounded-2xl border object-cover shadow-2xl md:w-full"
                  />
                ) : (
                  <div className="flex aspect-[2/3] w-44 items-center justify-center rounded-2xl border bg-muted text-muted-foreground md:w-full">
                    {title.media_type === "movie" ? (
                      <Film className="h-12 w-12" />
                    ) : (
                      <Tv className="h-12 w-12" />
                    )}
                  </div>
                )}

                <div>
                  <div className="mb-4 flex flex-wrap gap-2">
                    <Badge>
                      {title.media_type === "movie" ? "Movie" : "Series"}
                    </Badge>
                    <Badge variant="secondary">
                      {statusLabel(title.status)}
                    </Badge>
                    {personalRating !== null && (
                      <Badge variant="outline" className="bg-background/60">
                        <Star className="mr-1 h-3 w-3" />
                        Mr. Sood rating {personalRating.toFixed(1)} / 10
                      </Badge>
                    )}
                    {tmdbRating !== null && (
                      <Badge variant="outline" className="bg-background/60">
                        TMDB {tmdbRating.toFixed(1)}
                      </Badge>
                    )}
                  </div>

                  <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
                    {title.title}
                  </h1>

                  {title.original_title &&
                    title.original_title !== title.title && (
                      <p className="mt-2 text-muted-foreground">
                        {title.original_title}
                      </p>
                    )}

                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <CalendarDays className="h-4 w-4" />
                      {formatDate(title.release_date)}
                    </span>
                    {runtime && (
                      <span className="inline-flex items-center gap-2">
                        <Clock3 className="h-4 w-4" />
                        {runtime}
                        {title.media_type === "tv" ? " per episode" : ""}
                      </span>
                    )}
                    {title.media_type === "tv" &&
                      title.number_of_seasons !== null && (
                        <span>
                          {title.number_of_seasons} season
                          {title.number_of_seasons === 1 ? "" : "s"}
                          {title.number_of_episodes !== null
                            ? ` · ${title.number_of_episodes} episodes`
                            : ""}
                        </span>
                      )}
                    {title.tmdb_status && <span>{title.tmdb_status}</span>}
                  </div>

                  {title.genres.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      {title.genres.map((genre) => (
                        <Badge key={genre} variant="outline" className="bg-background/60">
                          {genre}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {title.overview && (
                    <p className="mt-6 max-w-3xl leading-7 text-foreground/90">
                      {title.overview}
                    </p>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    className="mt-7 bg-background/60"
                    onClick={copyShareLink}
                  >
                    {copied ? (
                      <Check className="mr-2 h-4 w-4" />
                    ) : (
                      <Share2 className="mr-2 h-4 w-4" />
                    )}
                    {copied ? "Link copied" : "Copy share link"}
                  </Button>
                </div>
              </div>
            </section>

            {title.notes && (
              <Card>
                <CardHeader>
                  <CardTitle>My notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap leading-7 text-muted-foreground">
                    {title.notes}
                  </p>
                </CardContent>
              </Card>
            )}

            {title.media_type === "movie" && (
              <Card>
                <CardHeader>
                  <CardTitle>Watch history</CardTitle>
                </CardHeader>
                <CardContent>
                  {watchEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {title.status === "watchlist"
                        ? "On the watchlist — not watched yet."
                        : "No watch dates logged yet."}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Watched {watchEvents.length} time
                        {watchEvents.length === 1 ? "" : "s"}
                        {yearOf(title) ? ` · Released ${yearOf(title)}` : ""}
                      </p>
                      {watchEvents.map((event) => {
                        const eventRating = numericRating(event.rating);
                        return (
                          <div
                            key={event.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
                          >
                            <span className="inline-flex items-center gap-2 font-medium">
                              <CalendarDays className="h-4 w-4 text-muted-foreground" />
                              {formatDate(event.watched_on)}
                            </span>
                            {eventRating !== null && (
                              <Badge>
                                <Star className="mr-1 h-3 w-3" />
                                {eventRating.toFixed(1)} / 10
                              </Badge>
                            )}
                            {event.notes && (
                              <p className="w-full text-sm text-muted-foreground">
                                {event.notes}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {title.media_type === "tv" && (
              <Card>
                <CardHeader>
                  <CardTitle>Episode progress</CardTitle>
                </CardHeader>
                <CardContent>
                  {episodeWatches.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No episodes logged yet.
                    </p>
                  ) : (
                    <div className="space-y-6">
                      <p className="text-sm text-muted-foreground">
                        {episodeWatches.length} episode
                        {episodeWatches.length === 1 ? "" : "s"} watched
                      </p>

                      {episodesBySeason.map(([seasonNumber, episodes]) => (
                        <section key={seasonNumber} className="space-y-3">
                          <h2 className="font-semibold">
                            Season {seasonNumber}
                          </h2>
                          {episodes.map((episode) => {
                            const episodeRating = numericRating(episode.rating);
                            return (
                              <div
                                key={episode.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
                              >
                                <span className="font-medium">
                                  S{seasonNumber} E{episode.episode_number}
                                  {episode.episode_name
                                    ? ` · ${episode.episode_name}`
                                    : ""}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                  {formatDate(episode.watched_on)}
                                </span>
                                {episodeRating !== null && (
                                  <Badge>
                                    <Star className="mr-1 h-3 w-3" />
                                    {episodeRating.toFixed(1)} / 10
                                  </Badge>
                                )}
                                {episode.notes && (
                                  <p className="w-full text-sm text-muted-foreground">
                                    {episode.notes}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </section>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <footer className="pb-4 text-center text-sm text-muted-foreground">
              Every story Mr.Sood watched, remembered.
            </footer>
          </>
        )}
      </div>
    </main>
  );
}