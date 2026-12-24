import { useEffect, useState, type FormEvent } from "react";
import {
  Bell,
  Check,
  Film,
  Library,
  ListChecks,
  Lock,
  LogOut,
  Plus,
  Search,
  Star,
  Tv,
} from "lucide-react";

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
import EpisodeTracker from "@/components/admin/EpisodeTracker";
import LibraryManager from "@/components/admin/LibraryManager";
import NotificationSettings from "@/components/admin/NotificationSettings";

type AuthState = "loading" | "locked" | "unlocked";
type MediaType = "movie" | "tv";
type AdminTab = "add" | "library" | "episodes" | "settings";

type SearchResult = {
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
  existing: { slug: string; status: string } | null;
};

function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function posterUrl(path: string | null): string | null {
  return path ? `https://image.tmdb.org/t/p/w342${path}` : null;
}

export default function AdminPage() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [status, setStatus] = useState("watched");
  const [rating, setRating] = useState("");
  const [watchedOn, setWatchedOn] = useState(todayLocal());
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<AdminTab>("add");

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch("/api/admin/me");
        if (!response.ok) throw new Error("Session check failed");

        const data = (await response.json()) as { authenticated: boolean };
        if (!cancelled) {
          setAuthState(data.authenticated ? "unlocked" : "locked");
        }
      } catch {
        if (!cancelled) {
          setAuthState("locked");
          setError("Admin API unavailable. Run the app with npx vercel dev.");
        }
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "Login failed");

      setPassword("");
      setAuthState("unlocked");
    } catch (loginError) {
      setError(
        loginError instanceof Error ? loginError.message : "Login failed",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
    setResults([]);
    setSelected(null);
    setMessage("");
    setAuthState("locked");
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    setSearching(true);
    setSearchError("");
    setMessage("");
    setSelected(null);

    try {
      const response = await fetch(
        `/api/admin/search?q=${encodeURIComponent(trimmed)}`,
      );
      const data = (await response.json().catch(() => ({}))) as {
        results?: SearchResult[];
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "Search failed");

      setResults(data.results ?? []);
      setSearched(true);
    } catch (searchFailure) {
      setSearchError(
        searchFailure instanceof Error
          ? searchFailure.message
          : "Search failed",
      );
    } finally {
      setSearching(false);
    }
  }

  function selectResult(result: SearchResult) {
    setSelected(result);
    setStatus(result.mediaType === "movie" ? "watched" : "watching");
    setRating("");
    setWatchedOn(todayLocal());
    setAddError("");
    setMessage("");
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    setAdding(true);
    setAddError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/titles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdbId: selected.tmdbId,
          mediaType: selected.mediaType,
          status,
          rating: rating === "" ? undefined : Number(rating),
          watchedOn:
            selected.mediaType === "movie" && status === "watched"
              ? watchedOn
              : undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        title?: { title?: string; slug: string; status: string };
        error?: string;
      };

      if (!response.ok || !data.title) {
        throw new Error(data.error ?? "Failed to add title");
      }

      const addedTitle = data.title;
      setResults((current) =>
        current.map((result) =>
          result.tmdbId === selected.tmdbId &&
            result.mediaType === selected.mediaType
            ? {
              ...result,
              existing: {
                slug: addedTitle.slug,
                status: addedTitle.status,
              },
            }
            : result,
        ),
      );
      setMessage(
        `Added ${addedTitle.title ?? selected.title} as /${selected.mediaType}/${addedTitle.slug}`,
      );
      setSelected(null);
    } catch (addFailure) {
      setAddError(
        addFailure instanceof Error
          ? addFailure.message
          : "Failed to add title",
      );
    } finally {
      setAdding(false);
    }
  }

  if (authState !== "unlocked") {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground">
        <img
          src="/banner.png"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-black/45" />
        <Card className="glass-panel animate-fade-up relative w-full max-w-md rounded-3xl">
          <CardHeader className="text-center">
            <img
              src="/logo.jpg"
              alt="Watchfolio"
              className="mx-auto mb-2 h-20 w-20 rounded-full object-cover ring-2 ring-amber-400/60"
            />
            <CardTitle className="text-2xl font-extrabold tracking-tight">Watchfolio <span className="gold-text">Admin</span></CardTitle>
            <CardDescription>
              Enter your admin password to continue.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {authState === "loading" && (
              <p className="text-center text-sm text-muted-foreground">
                Checking session…
              </p>
            )}

            {authState === "locked" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="admin-password">Password</Label>
                  <Input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    autoFocus
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>

                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" className="h-11 w-full rounded-full font-bold shadow-[0_12px_36px_rgba(245,176,65,0.35)]" disabled={submitting}>
                  <Lock className="mr-2 h-4 w-4" />
                  {submitting ? "Unlocking…" : "Unlock"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    );
  }

  const statusOptions =
    selected?.mediaType === "tv"
      ? [
        { value: "watchlist", label: "Watchlist" },
        { value: "watching", label: "Watching" },
        { value: "completed", label: "Completed" },
      ]
      : [
        { value: "watchlist", label: "Watchlist" },
        { value: "watched", label: "Watched" },
      ];

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpg"
              alt="Watchfolio"
              className="h-12 w-12 rounded-full object-cover ring-1 ring-amber-400/55"
            />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                Watchfolio <span className="gold-text">Admin</span>
              </h1>
              <p className="text-sm text-muted-foreground">
                Search TMDB and add titles to your archive.
              </p>
            </div>
          </div>

          <Button type="button" variant="outline" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Log out
          </Button>
        </header>

        <nav className="glass-panel sticky top-3 z-20 flex gap-1 overflow-x-auto rounded-full p-1" aria-label="Admin sections">
          {([
            { id: "add", label: "Add Title", icon: Plus },
            { id: "library", label: "Library", icon: Library },
            { id: "episodes", label: "Episodes", icon: ListChecks },
            { id: "settings", label: "Settings", icon: Bell },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition ${tab === id ? "bg-amber-400 text-black shadow-[0_8px_28px_rgba(245,176,65,0.35)]" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        {tab === "add" && (
        <Card className="glass-panel rounded-3xl">
          <CardContent className="pt-6">
            <form onSubmit={handleSearch} className="flex gap-3">
              <div className="flex-1 space-y-2">
                <Label htmlFor="tmdb-search">Search movies and series</Label>
                <Input
                  id="tmdb-search"
                  type="search"
                  placeholder="Interstellar, Breaking Bad, Dune…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                className="mt-7"
                disabled={searching || query.trim().length < 2}
              >
                <Search className="mr-2 h-4 w-4" />
                {searching ? "Searching…" : "Search"}
              </Button>
            </form>

            {searchError && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {searchError}
              </p>
            )}

            {message && (
              <p className="mt-4 flex items-center gap-2 text-sm text-amber-300">
                <Check className="h-4 w-4" />
                {message}
              </p>
            )}
          </CardContent>
        </Card>

        )}

        {tab === "episodes" && <EpisodeTracker key={message} />}
        {tab === "library" && <LibraryManager key={`library-${message}`} />}
        {tab === "settings" && <NotificationSettings />}
        {tab === "add" && selected && (
          <Card className="glass-panel rounded-3xl ring-1 ring-amber-400/30">
            <CardHeader>
              <CardTitle>Add “{selected.title}”</CardTitle>
              <CardDescription>
                {selected.mediaType === "movie" ? "Movie" : "Series"}
                {selected.year ? ` · ${selected.year}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleAdd}
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="title-status">Status</Label>
                  <select
                    id="title-status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                {status !== "watchlist" && (
                  <div className="space-y-2">
                    <Label htmlFor="title-rating">Your rating (0–10)</Label>
                    <Input
                      id="title-rating"
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      placeholder="8.5"
                      value={rating}
                      onChange={(event) => setRating(event.target.value)}
                    />
                  </div>
                )}

                {selected.mediaType === "movie" && status === "watched" && (
                  <div className="space-y-2">
                    <Label htmlFor="watched-on">Watched on</Label>
                    <Input
                      id="watched-on"
                      type="date"
                      value={watchedOn}
                      onChange={(event) => setWatchedOn(event.target.value)}
                    />
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={adding}>
                    <Plus className="mr-2 h-4 w-4" />
                    {adding ? "Adding…" : "Add title"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setSelected(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>

              {addError && (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  {addError}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {tab === "add" && searched && results.length === 0 && !searching && (
          <p className="text-center text-sm text-muted-foreground">
            No movies or series found for that search.
          </p>
        )}

        {tab === "add" && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((result) => {
            const poster = posterUrl(result.posterPath);

            return (
              <Card
                key={`${result.mediaType}-${result.tmdbId}`}
                className="gap-0 overflow-hidden rounded-2xl py-0 transition duration-300 hover:-translate-y-1 hover:ring-2 hover:ring-amber-400/70"
              >
                {poster ? (
                  <img
                    src={poster}
                    alt={`${result.title} poster`}
                    className="aspect-[2/3] w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex aspect-[2/3] w-full items-center justify-center bg-muted text-muted-foreground">
                    {result.mediaType === "movie" ? (
                      <Film className="h-10 w-10" />
                    ) : (
                      <Tv className="h-10 w-10" />
                    )}
                  </div>
                )}

                <CardContent className="space-y-3 p-4">
                  <div className="space-y-1">
                    <h2 className="font-semibold leading-tight">
                      {result.title}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {result.year ?? "Year unknown"}
                      {result.voteAverage !== null
                        ? ` · TMDB ${result.voteAverage.toFixed(1)}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">
                      {result.mediaType === "movie" ? "Movie" : "Series"}
                    </Badge>
                    {result.existing && (
                      <Badge variant="outline">
                        In Watchfolio · {result.existing.status}
                      </Badge>
                    )}
                  </div>

                  {result.overview && (
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {result.overview}
                    </p>
                  )}

                  <Button
                    type="button"
                    className="w-full"
                    variant={result.existing ? "outline" : "default"}
                    disabled={Boolean(result.existing)}
                    onClick={() => selectResult(result)}
                  >
                    {result.existing ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Already added
                      </>
                    ) : (
                      <>
                        <Plus className="mr-2 h-4 w-4" />
                        Add to Watchfolio
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </section>
        )}

        {tab === "add" && !searched && (
          <p className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <Star className="h-4 w-4" />
            Search for the first title you want in your archive.
          </p>
        )}
      </div>
    </main>
  );
}