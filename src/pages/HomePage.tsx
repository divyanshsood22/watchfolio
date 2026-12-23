import { useEffect, useMemo, useState } from "react";
import { Clapperboard, Film, Search, Star, Tv } from "lucide-react";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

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
      { label: "Titles", value: titles.length },
      {
        label: "Movies watched",
        value: titles.filter(
          (title) => title.media_type === "movie" && title.status === "watched",
        ).length,
      },
      {
        label: "Series",
        value: titles.filter((title) => title.media_type === "tv").length,
      },
      {
        label: "Watchlist",
        value: titles.filter((title) => title.status === "watchlist").length,
      },
    ],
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

          <Link
            to="/admin"
            className={buttonVariants({ variant: "outline" })}
          >
            Admin
          </Link>
        </header>

        {loading && (
          <p className="py-20 text-center text-sm text-muted-foreground">
            Loading your archive…
          </p>
        )}

        {!loading && error && (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="font-medium text-destructive">
                Couldn’t load Watchfolio
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            </CardContent>
          </Card>
        )}

        {!loading && !error && titles.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
              <Clapperboard className="h-10 w-10 text-muted-foreground" />
              <div>
                <h1 className="text-2xl font-bold">Nothing here yet</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Add the first movie or series from the admin panel.
                </p>
              </div>
              <Link to="/admin" className={buttonVariants()}>
                Open admin
              </Link>
            </CardContent>
          </Card>
        )}

        {!loading && !error && titles.length > 0 && (
          <>
            {featured && (
              <section className="relative overflow-hidden rounded-3xl border">
                {featuredBackdrop && (
                  <img
                    src={featuredBackdrop}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/10" />

                <div className="relative flex min-h-[420px] flex-col justify-end p-6 sm:p-10">
                  <div className="mb-4 flex flex-wrap gap-2">
                    <Badge>
                      {featured.media_type === "movie" ? "Movie" : "Series"}
                    </Badge>
                    <Badge variant="secondary">
                      {statusLabel(featured.status)}
                    </Badge>
                    {numericRating(featured.rating) !== null && (
                      <Badge variant="outline" className="bg-background/60">
                        <Star className="mr-1 h-3 w-3" />
                        {numericRating(featured.rating)?.toFixed(1)} / 10
                      </Badge>
                    )}
                  </div>

                  <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
                    {featured.title}
                  </h1>

                  <p className="mt-3 text-sm text-muted-foreground">
                    {yearOf(featured) ?? "Year unknown"}
                    {featured.genres.length > 0
                      ? ` · ${featured.genres.join(" · ")}`
                      : ""}
                  </p>

                  {featured.overview && (
                    <p className="mt-4 line-clamp-3 max-w-2xl text-sm leading-6 text-foreground/85 sm:text-base">
                      {featured.overview}
                    </p>
                  )}
                  <Link
                    to={`/${featured.media_type}/${featured.slug}`}
                    className={buttonVariants({ className: "mt-6 w-fit" })}
                  >
                    View details
                  </Link>
                </div>
              </section>
            )}

            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {stats.map((stat) => (
                <Card key={stat.label}>
                  <CardContent className="py-5 text-center">
                    <p className="text-3xl font-bold">{stat.value}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {stat.label}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </section>

            <Card>
              <CardContent className="space-y-4 pt-6">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2 xl:col-span-2">
                    <Label htmlFor="public-search">Search the archive</Label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="public-search"
                        type="search"
                        placeholder="Search titles…"
                        className="pl-9"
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

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    Showing {filteredTitles.length} of {titles.length} titles
                  </p>
                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {filteredTitles.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No titles match those filters.
              </p>
            ) : (
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredTitles.map((title) => {
                  const poster = imageUrl(title.poster_path, "w500");
                  const personalRating = numericRating(title.rating);
                  const tmdbRating = numericRating(title.tmdb_vote_average);

                  return (
                    <Link
                      key={title.id}
                      to={`/${title.media_type}/${title.slug}`}
                      className="block"
                    >
                      <Card className="h-full gap-0 overflow-hidden py-0 transition-transform duration-200 hover:-translate-y-1">
                        {poster ? (
                          <img
                            src={poster}
                            alt={`${title.title} poster`}
                            className="aspect-[2/3] w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex aspect-[2/3] w-full items-center justify-center bg-muted text-muted-foreground">
                            {title.media_type === "movie" ? (
                              <Film className="h-10 w-10" />
                            ) : (
                              <Tv className="h-10 w-10" />
                            )}
                          </div>
                        )}

                        <CardContent className="space-y-3 p-4">
                          <div>
                            <h2 className="font-semibold leading-tight">
                              {title.title}
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {yearOf(title) ?? "Year unknown"}
                              {title.genres.length > 0
                                ? ` · ${title.genres.slice(0, 2).join(" · ")}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Badge variant="secondary">
                              {title.media_type === "movie" ? "Movie" : "Series"}
                            </Badge>
                            <Badge variant="outline">
                              {statusLabel(title.status)}
                            </Badge>
                            {personalRating !== null ? (
                              <Badge>
                                <Star className="mr-1 h-3 w-3" />
                                {personalRating.toFixed(1)}
                              </Badge>
                            ) : tmdbRating !== null ? (
                              <Badge variant="outline">
                                TMDB {tmdbRating.toFixed(1)}
                              </Badge>
                            ) : null}
                          </div>

                          {title.overview && (
                            <p className="line-clamp-3 text-sm text-muted-foreground">
                              {title.overview}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </section>
            )
            }

            <footer className="pb-4 pt-2 text-center text-sm text-muted-foreground">
              Every story Mr.Sood watched, remembered.
            </footer>
          </>
        )}
      </div>
    </main>
  );
}