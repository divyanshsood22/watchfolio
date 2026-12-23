import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Clapperboard,
  Film,
  LibraryBig,
  Play,
  Search,
  Sparkles,
  Star,
  Tv,
} from "lucide-react";
import { Link } from "react-router";

import { Button, buttonVariants } from "@/components/ui/button";
import SiteHeader from "@/components/site-header";
import TitleCard from "@/components/title-card";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  fetchTitles,
  imageUrl,
  numericRating,
  statusLabel,
  yearOf,
  type TitleRow,
} from "@/lib/titles";

const selectClassName =
  "flex h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-foreground outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/25";

type SortOption = "recent" | "rating" | "release" | "title";

export default function HomePage() {
  const [titles, setTitles] = useState<TitleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [mediaType, setMediaType] = useState("all");
  const [status, setStatus] = useState("all");
  const [genre, setGenre] = useState("all");
  const [year, setYear] = useState("all");
  const [minRating, setMinRating] = useState("0");
  const [sort, setSort] = useState<SortOption>("recent");

  useEffect(() => {
    let cancelled = false;

    async function loadTitles() {
      try {
        const data = await fetchTitles();
        if (!cancelled) setTitles(data);
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Failed to load titles",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadTitles();
    return () => {
      cancelled = true;
    };
  }, []);

  const genres = useMemo(
    () =>
      Array.from(new Set(titles.flatMap((title) => title.genres))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [titles],
  );

  const years = useMemo(
    () =>
      Array.from(
        new Set(
          titles
            .map(yearOf)
            .filter((value): value is number => value !== null),
        ),
      ).sort((a, b) => b - a),
    [titles],
  );

  const featured = useMemo(() => {
    const candidates = titles.filter(
      (title) =>
        title.backdrop_path &&
        (title.status === "watched" || title.status === "completed"),
    );

    return (
      [...candidates].sort((a, b) => {
        const ratingDifference =
          (numericRating(b.rating) ?? 0) - (numericRating(a.rating) ?? 0);
        if (ratingDifference !== 0) return ratingDifference;
        return b.created_at.localeCompare(a.created_at);
      })[0] ??
      titles[0] ??
      null
    );
  }, [titles]);

  const filteredTitles = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const minimumRating = Number(minRating);

    const filtered = titles.filter((title) => {
      const matchesQuery =
        !normalizedQuery ||
        title.title.toLowerCase().includes(normalizedQuery) ||
        (title.original_title ?? "").toLowerCase().includes(normalizedQuery);

      const matchesMedia =
        mediaType === "all" || title.media_type === mediaType;
      const matchesStatus = status === "all" || title.status === status;
      const matchesGenre = genre === "all" || title.genres.includes(genre);
      const matchesYear = year === "all" || yearOf(title) === Number(year);
      const matchesRating =
        minimumRating === 0 ||
        (numericRating(title.rating) ?? 0) >= minimumRating;

      return (
        matchesQuery &&
        matchesMedia &&
        matchesStatus &&
        matchesGenre &&
        matchesYear &&
        matchesRating
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "rating":
          return (
            (numericRating(b.rating) ?? -1) -
            (numericRating(a.rating) ?? -1)
          );
        case "release":
          return (b.release_date ?? "").localeCompare(a.release_date ?? "");
        case "title":
          return a.title.localeCompare(b.title);
        case "recent":
        default:
          return b.created_at.localeCompare(a.created_at);
      }
    });
  }, [genre, mediaType, minRating, query, sort, status, titles, year]);

  const stats = useMemo(
    () => [
      { label: "Titles", value: titles.length, icon: LibraryBig },
      {
        label: "Movies watched",
        value: titles.filter(
          (title) => title.media_type === "movie" && title.status === "watched",
        ).length,
        icon: Film,
      },
      {
        label: "Series",
        value: titles.filter((title) => title.media_type === "tv").length,
        icon: Tv,
      },
      {
        label: "Watchlist",
        value: titles.filter((title) => title.status === "watchlist").length,
        icon: Bookmark,
      },
    ],
    [titles],
  );

  const topRated = useMemo(
    () =>
      [...titles]
        .filter((title) => numericRating(title.rating) !== null)
        .sort(
          (a, b) =>
            (numericRating(b.rating) ?? 0) - (numericRating(a.rating) ?? 0),
        )
        .slice(0, 10),
    [titles],
  );

  const hasActiveFilters =
    query.trim() !== "" ||
    mediaType !== "all" ||
    status !== "all" ||
    genre !== "all" ||
    year !== "all" ||
    minRating !== "0";

  function clearFilters() {
    setQuery("");
    setMediaType("all");
    setStatus("all");
    setGenre("all");
    setYear("all");
    setMinRating("0");
  }

  const featuredBackdrop = featured
    ? imageUrl(featured.backdrop_path, "w1280")
    : null;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      {loading && (
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-24 sm:px-8 lg:px-12">
          <Skeleton className="h-[62svh] w-full rounded-3xl" />
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="aspect-[2/3] w-full rounded-2xl" />
            ))}
          </div>
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading your archive…
          </p>
        </div>
      )}

      {!loading && error && (
        <div className="mx-auto w-full max-w-3xl px-4 pt-32 sm:px-8">
          <Card className="glass-panel">
            <CardContent className="py-12 text-center">
              <p className="text-lg font-semibold text-destructive">
                Couldn’t load Watchfolio
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && !error && titles.length === 0 && (
        <section className="relative flex min-h-svh items-center justify-center overflow-hidden px-4">
          <img
            src="/banner.png"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-black/40" />
          <div className="glass-panel animate-fade-up relative w-full max-w-lg rounded-3xl px-6 py-14 text-center">
            <img
              src="/logo.jpg"
              alt="Watchfolio"
              className="mx-auto h-20 w-20 rounded-full object-cover ring-2 ring-amber-400/60"
            />
            <h1 className="mt-6 text-3xl font-extrabold tracking-tight">
              Nothing here <span className="gold-text">yet</span>
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Add the first movie or series from the admin panel.
            </p>
            <Link
              to="/admin"
              className={buttonVariants({
                className:
                  "mt-7 h-11 rounded-full px-6 font-semibold shadow-[0_12px_36px_rgba(245,176,65,0.35)]",
              })}
            >
              <Clapperboard className="mr-2 h-4 w-4" />
              Open admin
            </Link>
          </div>
        </section>
      )}

      {!loading && !error && titles.length > 0 && (
        <>
          {featured && (
            <section className="relative flex min-h-[92svh] items-end overflow-hidden">
              {featuredBackdrop && (
                <img
                  src={featuredBackdrop}
                  alt=""
                  className="animate-hero-zoom absolute inset-0 h-full w-full object-cover object-[center_20%]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/45 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-black/35" />

              <div className="animate-fade-up relative mx-auto w-full max-w-[1600px] px-4 pt-36 pb-24 sm:px-8 sm:pb-28 lg:px-12">
                <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-black/45 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.22em] text-amber-300 uppercase backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5" />
                  Featured in the archive
                </p>

                <h1 className="max-w-4xl text-5xl leading-[0.95] font-extrabold tracking-tight text-balance text-white drop-shadow-2xl sm:text-7xl lg:text-8xl">
                  {featured.title}
                </h1>

                <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium text-white/85 sm:text-base">
                  {numericRating(featured.rating) !== null && (
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                      <Star className="h-4 w-4 fill-amber-300" />
                      {numericRating(featured.rating)?.toFixed(1)} / 10
                    </span>
                  )}
                  <span>{yearOf(featured) ?? "Year unknown"}</span>
                  <span className="rounded border border-white/35 px-1.5 py-0.5 text-[11px] font-bold tracking-wider uppercase">
                    {featured.media_type === "movie" ? "Movie" : "Series"}
                  </span>
                  <span className="text-amber-200">
                    {statusLabel(featured.status)}
                  </span>
                  {featured.genres.length > 0 && (
                    <span className="text-white/70">
                      {featured.genres.join(" · ")}
                    </span>
                  )}
                </div>

                {featured.overview && (
                  <p className="mt-5 line-clamp-3 max-w-2xl text-base leading-7 text-white/85 sm:text-lg sm:leading-8">
                    {featured.overview}
                  </p>
                )}

                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to={`/${featured.media_type}/${featured.slug}`}
                    className="inline-flex h-12 items-center rounded-full bg-amber-400 px-7 text-base font-bold text-black shadow-[0_16px_44px_rgba(245,176,65,0.4)] transition hover:scale-[1.03] hover:bg-amber-300"
                  >
                    <Play className="mr-2 h-5 w-5 fill-black" />
                    View details
                  </Link>
                  <a
                    href="#archive"
                    className="inline-flex h-12 items-center rounded-full bg-white/12 px-7 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
                  >
                    Browse archive
                  </a>
                </div>
              </div>
            </section>
          )}

          <div className="relative z-10 mx-auto w-full max-w-[1600px] space-y-14 px-4 sm:px-8 lg:px-12">
            <section
              className={`grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 ${featured ? "-mt-14" : "pt-28"}`}
            >
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="glass-panel rounded-2xl px-5 py-5 transition hover:border-amber-400/35"
                >
                  <stat.icon className="h-5 w-5 text-amber-400" />
                  <p className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">
                    {stat.label}
                  </p>
                </div>
              ))}
            </section>

            {topRated.length > 0 && (
              <section>
                <div className="mb-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.24em] text-amber-400 uppercase">
                      Mr. Sood’s picks
                    </p>
                    <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                      Top rated
                    </h2>
                  </div>
                  <span className="hidden text-sm text-muted-foreground sm:block">
                    Scroll →
                  </span>
                </div>
                <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
                  {topRated.map((title, index) => (
                    <div
                      key={title.id}
                      className="relative w-[46vw] max-w-[240px] min-w-[168px] shrink-0 snap-start sm:w-[220px]"
                    >
                      <span className="gold-text pointer-events-none absolute -top-5 -left-1 z-10 text-6xl font-black italic drop-shadow-[0_6px_18px_rgba(0,0,0,0.8)]">
                        {index + 1}
                      </span>
                      <div className="pt-7 pl-7">
                        <TitleCard title={title} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section id="archive" className="scroll-mt-24 space-y-6">
              <div>
                <p className="text-[11px] font-bold tracking-[0.24em] text-amber-400 uppercase">
                  Every story, remembered
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Browse the archive
                </h2>
              </div>

              <div className="glass-panel rounded-3xl p-4 sm:p-6">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2 xl:col-span-2">
                    <Label htmlFor="public-search">Search the archive</Label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-amber-400" />
                      <Input
                        id="public-search"
                        type="search"
                        placeholder="Search titles…"
                        className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-10 focus-visible:border-amber-400/60 focus-visible:ring-amber-400/25"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="media-filter">Type</Label>
                    <select
                      id="media-filter"
                      className={selectClassName}
                      value={mediaType}
                      onChange={(event) => setMediaType(event.target.value)}
                    >
                      <option value="all">All types</option>
                      <option value="movie">Movies</option>
                      <option value="tv">Series</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="status-filter">Status</Label>
                    <select
                      id="status-filter"
                      className={selectClassName}
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                    >
                      <option value="all">All statuses</option>
                      <option value="watched">Watched</option>
                      <option value="watching">Watching</option>
                      <option value="completed">Completed</option>
                      <option value="watchlist">Watchlist</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="genre-filter">Genre</Label>
                    <select
                      id="genre-filter"
                      className={selectClassName}
                      value={genre}
                      onChange={(event) => setGenre(event.target.value)}
                    >
                      <option value="all">All genres</option>
                      {genres.map((genreOption) => (
                        <option key={genreOption} value={genreOption}>
                          {genreOption}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="year-filter">Year</Label>
                    <select
                      id="year-filter"
                      className={selectClassName}
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                    >
                      <option value="all">All years</option>
                      {years.map((yearOption) => (
                        <option key={yearOption} value={yearOption}>
                          {yearOption}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="rating-filter">Mr. Sood rating</Label>
                    <select
                      id="rating-filter"
                      className={selectClassName}
                      value={minRating}
                      onChange={(event) => setMinRating(event.target.value)}
                    >
                      <option value="0">Any rating</option>
                      <option value="7">7.0 and above</option>
                      <option value="8">8.0 and above</option>
                      <option value="9">9.0 and above</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sort-filter">Sort by</Label>
                    <select
                      id="sort-filter"
                      className={selectClassName}
                      value={sort}
                      onChange={(event) =>
                        setSort(event.target.value as SortOption)
                      }
                    >
                      <option value="recent">Recently added</option>
                      <option value="rating">Highest rated</option>
                      <option value="release">Newest release</option>
                      <option value="title">Title A–Z</option>
                    </select>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
                  <p className="text-sm text-muted-foreground">
                    Showing{" "}
                    <span className="font-bold text-amber-300">
                      {filteredTitles.length}
                    </span>{" "}
                    of {titles.length} titles
                  </p>
                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-amber-300 hover:bg-amber-400/10 hover:text-amber-200"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              </div>

              {filteredTitles.length === 0 ? (
                <div className="glass-panel rounded-3xl px-6 py-16 text-center">
                  <Search className="mx-auto h-9 w-9 text-amber-400/80" />
                  <p className="mt-4 font-semibold">No titles match those filters.</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try a different search or clear the filters.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                  {filteredTitles.map((title) => (
                    <TitleCard key={title.id} title={title} />
                  ))}
                </div>
              )}
            </section>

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
