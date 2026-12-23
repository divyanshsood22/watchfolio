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

import SiteHeader from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
      <SiteHeader />

      {loading && (
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-24 sm:px-8 lg:px-12">
          <Skeleton className="h-[68svh] w-full rounded-3xl" />
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <Skeleton className="h-48 w-full rounded-3xl" />
            <Skeleton className="h-48 w-full rounded-3xl" />
          </div>
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading title…
          </p>
        </div>
      )}

      {!loading && error && (
        <div className="mx-auto w-full max-w-3xl px-4 pt-32 sm:px-8">
          <Card className="glass-panel">
            <CardContent className="py-12 text-center">
              <p className="text-lg font-semibold text-destructive">
                Couldn’t load this title
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && !error && !title && (
        <div className="mx-auto w-full max-w-3xl px-4 pt-32 sm:px-8">
          <Card className="glass-panel">
            <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
              {mediaType === "movie" ? (
                <Film className="h-11 w-11 text-amber-400" />
              ) : (
                <Tv className="h-11 w-11 text-amber-400" />
              )}
              <div>
                <h1 className="text-2xl font-extrabold">Title not found</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  This {mediaType === "movie" ? "movie" : "series"} isn’t in
                  Watchfolio yet.
                </p>
              </div>
              <Link
                to="/"
                className={buttonVariants({
                  className: "h-11 rounded-full px-6 font-semibold",
                })}
              >
                Browse archive
              </Link>
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && !error && title && (
        <>
          <section className="relative flex min-h-[94svh] items-end overflow-hidden">
            {backdrop && (
              <img
                src={backdrop}
                alt=""
                className="animate-hero-zoom absolute inset-0 h-full w-full object-cover object-[center_18%]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-black/92 via-black/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-black/40" />

            <div className="animate-fade-up relative mx-auto grid w-full max-w-[1600px] items-end gap-8 px-4 pt-36 pb-20 sm:px-8 lg:px-12 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr]">
              <div className="hidden md:block">
                {poster ? (
                  <img
                    src={poster}
                    alt={`${title.title} poster`}
                    className="w-full rounded-2xl object-cover shadow-[0_32px_70px_rgba(0,0,0,0.75)] ring-1 ring-amber-400/45"
                  />
                ) : (
                  <div className="flex aspect-[2/3] w-full items-center justify-center rounded-2xl bg-zinc-900 text-amber-400 ring-1 ring-amber-400/35">
                    {title.media_type === "movie" ? (
                      <Film className="h-14 w-14" />
                    ) : (
                      <Tv className="h-14 w-14" />
                    )}
                  </div>
                )}
              </div>

              <div className="max-w-4xl">
                <Link
                  to="/"
                  className="mb-6 inline-flex items-center gap-2 rounded-full bg-black/45 px-4 py-2 text-sm font-medium text-white/85 backdrop-blur transition hover:bg-black/65 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to archive
                </Link>

                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black tracking-[0.16em] text-black uppercase">
                    {title.media_type === "movie" ? "Movie" : "Series"}
                  </span>
                  <span className="rounded-full bg-white/12 px-3 py-1 text-[11px] font-bold tracking-[0.16em] text-white uppercase backdrop-blur">
                    {statusLabel(title.status)}
                  </span>
                  {tmdbRating !== null && (
                    <span className="rounded-full bg-black/50 px-3 py-1 text-[11px] font-bold tracking-[0.16em] text-white/85 uppercase backdrop-blur">
                      TMDB {tmdbRating.toFixed(1)}
                    </span>
                  )}
                </div>

                <h1 className="text-5xl leading-[0.95] font-extrabold tracking-tight text-balance text-white drop-shadow-2xl sm:text-7xl lg:text-8xl">
                  {title.title}
                </h1>

                {title.original_title &&
                  title.original_title !== title.title && (
                    <p className="mt-3 text-lg text-white/65">
                      {title.original_title}
                    </p>
                  )}

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm font-medium text-white/85 sm:text-base">
                  {personalRating !== null && (
                    <span className="inline-flex items-center gap-1.5 text-lg font-extrabold text-amber-300">
                      <Star className="h-5 w-5 fill-amber-300" />
                      {personalRating.toFixed(1)}
                      <span className="text-sm font-semibold text-white/65">
                        / 10 · Mr. Sood rating
                      </span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-amber-400" />
                    {formatDate(title.release_date)}
                  </span>
                  {runtime && (
                    <span className="inline-flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-amber-400" />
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
                  {title.tmdb_status && (
                    <span className="text-white/65">{title.tmdb_status}</span>
                  )}
                </div>

                {title.genres.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {title.genres.map((genre) => (
                      <span
                        key={genre}
                        className="rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[13px] font-medium text-white/85 backdrop-blur"
                      >
                        {genre}
                      </span>
                    ))}
                  </div>
                )}

                {title.overview && (
                  <p className="mt-6 line-clamp-4 max-w-3xl text-base leading-7 text-white/88 sm:text-lg sm:leading-8">
                    {title.overview}
                  </p>
                )}

                <Button
                  type="button"
                  className="mt-8 h-12 rounded-full bg-amber-400 px-7 text-base font-bold text-black shadow-[0_16px_44px_rgba(245,176,65,0.4)] transition hover:scale-[1.03] hover:bg-amber-300"
                  onClick={copyShareLink}
                >
                  {copied ? (
                    <Check className="mr-2 h-5 w-5" />
                  ) : (
                    <Share2 className="mr-2 h-5 w-5" />
                  )}
                  {copied ? "Link copied" : "Copy share link"}
                </Button>
              </div>
            </div>
          </section>

          <div className="relative z-10 mx-auto w-full max-w-[1600px] space-y-6 px-4 pb-4 sm:px-8 lg:px-12">
            {poster && (
              <img
                src={poster}
                alt={`${title.title} poster`}
                className="-mt-10 w-36 rounded-2xl object-cover shadow-[0_24px_50px_rgba(0,0,0,0.7)] ring-1 ring-amber-400/45 md:hidden"
              />
            )}

            {title.notes && (
              <Card className="glass-panel rounded-3xl">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold">
                    My <span className="gold-text">notes</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="leading-7 whitespace-pre-wrap text-muted-foreground">
                    {title.notes}
                  </p>
                </CardContent>
              </Card>
            )}

            {title.media_type === "movie" && (
              <Card className="glass-panel rounded-3xl">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold">
                    Watch <span className="gold-text">history</span>
                  </CardTitle>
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
                        Watched{" "}
                        <span className="font-bold text-amber-300">
                          {watchEvents.length} time
                          {watchEvents.length === 1 ? "" : "s"}
                        </span>
                        {yearOf(title) ? ` · Released ${yearOf(title)}` : ""}
                      </p>
                      {watchEvents.map((event) => {
                        const eventRating = numericRating(event.rating);
                        return (
                          <div
                            key={event.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3.5 transition hover:border-amber-400/35 hover:bg-amber-400/[0.04]"
                          >
                            <span className="inline-flex items-center gap-2.5 font-semibold">
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400/12 text-amber-300">
                                <CalendarDays className="h-4 w-4" />
                              </span>
                              {formatDate(event.watched_on)}
                            </span>
                            {eventRating !== null && (
                              <Badge className="bg-amber-400 font-bold text-black">
                                <Star className="mr-1 h-3 w-3 fill-black" />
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
              <Card className="glass-panel rounded-3xl">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold">
                    Episode <span className="gold-text">progress</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {episodeWatches.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No episodes logged yet.
                    </p>
                  ) : (
                    <div className="space-y-8">
                      <p className="text-sm text-muted-foreground">
                        <span className="font-bold text-amber-300">
                          {episodeWatches.length} episode
                          {episodeWatches.length === 1 ? "" : "s"}
                        </span>{" "}
                        watched
                        {title.number_of_episodes
                          ? ` of ${title.number_of_episodes}`
                          : ""}
                      </p>

                      {title.number_of_episodes !== null &&
                        title.number_of_episodes > 0 && (
                          <div className="h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-amber-300 transition-all"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (episodeWatches.length /
                                      title.number_of_episodes) *
                                      100,
                                  ),
                                )}%`,
                              }}
                            />
                          </div>
                        )}

                      {episodesBySeason.map(([seasonNumber, episodes]) => (
                        <section key={seasonNumber} className="space-y-3">
                          <h2 className="flex items-center gap-3 text-lg font-extrabold">
                            Season {seasonNumber}
                            <span className="h-px flex-1 bg-gradient-to-r from-amber-400/50 to-transparent" />
                            <span className="text-sm font-medium text-muted-foreground">
                              {episodes.length} watched
                            </span>
                          </h2>
                          <div className="grid gap-2.5 lg:grid-cols-2">
                            {episodes.map((episode) => {
                              const episodeRating = numericRating(
                                episode.rating,
                              );
                              return (
                                <div
                                  key={episode.id}
                                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3.5 transition hover:border-amber-400/35 hover:bg-amber-400/[0.04]"
                                >
                                  <span className="flex min-w-0 items-center gap-3 font-semibold">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400/12 text-amber-300">
                                      <Check className="h-4 w-4" />
                                    </span>
                                    <span className="truncate">
                                      E{episode.episode_number}
                                      {episode.episode_name
                                        ? ` · ${episode.episode_name}`
                                        : ""}
                                    </span>
                                  </span>
                                  <span className="flex items-center gap-2.5">
                                    <span className="text-sm text-muted-foreground">
                                      {formatDate(episode.watched_on)}
                                    </span>
                                    {episodeRating !== null && (
                                      <Badge className="bg-amber-400 font-bold text-black">
                                        <Star className="mr-1 h-3 w-3 fill-black" />
                                        {episodeRating.toFixed(1)} / 10
                                      </Badge>
                                    )}
                                  </span>
                                  {episode.notes && (
                                    <p className="w-full text-sm text-muted-foreground">
                                      {episode.notes}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <footer className="border-t border-white/8 pt-8 pb-10 text-center">
              <img
                src="/logo.jpg"
                alt=""
                className="mx-auto h-12 w-12 rounded-full object-cover ring-1 ring-amber-400/50"
              />
              <p className="mt-4 text-sm font-medium text-muted-foreground">
                Every story Mr.Sood watched, remembered.
              </p>
            </footer>
          </div>
        </>
      )}
    </main>
  );
}
