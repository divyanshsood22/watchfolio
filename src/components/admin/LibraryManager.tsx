import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ExternalLink,
  Film,
  Library,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Tv,
} from "lucide-react";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { imageUrl, statusLabel, type TitleStatus } from "@/lib/titles";

type LibraryTitle = {
  id: string;
  tmdb_id: number;
  media_type: "movie" | "tv";
  slug: string;
  title: string;
  poster_path: string | null;
  release_date: string | null;
  status: TitleStatus;
  rating: number | string | null;
  notes: string | null;
  number_of_seasons: number | null;
  number_of_episodes: number | null;
  updated_at: string;
};

const selectClassName =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const textareaClassName =
  "flex min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function LibraryManager() {
  const [titles, setTitles] = useState<LibraryTitle[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingRewatch, setAddingRewatch] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [status, setStatus] = useState<TitleStatus>("watchlist");
  const [rating, setRating] = useState("");
  const [notes, setNotes] = useState("");

  const [rewatchDate, setRewatchDate] = useState(todayLocal());
  const [rewatchRating, setRewatchRating] = useState("");
  const [rewatchNotes, setRewatchNotes] = useState("");

  const selected = useMemo(
    () => titles.find((title) => title.id === selectedId) ?? null,
    [selectedId, titles],
  );

  const filteredTitles = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return titles;

    return titles.filter((title) =>
      [title.title, title.slug, title.media_type, title.status]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [query, titles]);

  const applySelection = useCallback((title: LibraryTitle | null) => {
    setSelectedId(title?.id ?? "");
    setStatus(title?.status ?? "watchlist");
    setRating(title?.rating?.toString() ?? "");
    setNotes(title?.notes ?? "");
    setRewatchDate(todayLocal());
    setRewatchRating(title?.rating?.toString() ?? "");
    setRewatchNotes("");
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/library");
      const data = (await response.json().catch(() => ({}))) as {
        titles?: LibraryTitle[];
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "Failed to load library");

      const loadedTitles = data.titles ?? [];
      setTitles(loadedTitles);
      applySelection(
        loadedTitles.find((title) => title.id === selectedId) ??
          loadedTitles[0] ??
          null,
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load library",
      );
    } finally {
      setLoading(false);
    }
  }, [applySelection, selectedId]);

  useEffect(() => {
    void loadLibrary();
    // Load once on mount; Refresh button reloads manually.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave() {
    if (!selected) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/title", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          status,
          rating: rating === "" ? null : Number(rating),
          notes,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        title?: LibraryTitle;
        error?: string;
      };

      if (!response.ok || !data.title) {
        throw new Error(data.error ?? "Failed to save title");
      }

      const updatedTitle = data.title;
      setTitles((current) =>
        current.map((title) =>
          title.id === updatedTitle.id ? updatedTitle : title,
        ),
      );
      setMessage(`Saved changes to ${updatedTitle.title}.`);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Failed to save title",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selected) return;

    const confirmed = window.confirm(
      `Delete “${selected.title}” from Watchfolio? Its watch history and episode progress will also be deleted.`,
    );
    if (!confirmed) return;

    setDeleting(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/title", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "Failed to delete title");

      const remaining = titles.filter((title) => title.id !== selected.id);
      setTitles(remaining);
      applySelection(remaining[0] ?? null);
      setMessage(`Deleted ${selected.title}.`);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Failed to delete title",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddRewatch() {
    if (!selected || selected.media_type !== "movie") return;

    setAddingRewatch(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/rewatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleId: selected.id,
          watchedOn: rewatchDate,
          rating: rewatchRating === "" ? undefined : Number(rewatchRating),
          notes: rewatchNotes,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        title?: LibraryTitle;
        error?: string;
      };

      if (!response.ok || !data.title) {
        throw new Error(data.error ?? "Failed to add rewatch");
      }

      const updatedTitle = data.title;
      setTitles((current) =>
        current.map((title) =>
          title.id === updatedTitle.id ? updatedTitle : title,
        ),
      );
      setStatus(updatedTitle.status);
      setRating(updatedTitle.rating?.toString() ?? "");
      setRewatchNotes("");
      setMessage(`Added rewatch for ${updatedTitle.title}.`);
    } catch (rewatchError) {
      setError(
        rewatchError instanceof Error
          ? rewatchError.message
          : "Failed to add rewatch",
      );
    } finally {
      setAddingRewatch(false);
    }
  }

  const statusOptions =
    selected?.media_type === "tv"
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
    <Card className="glass-panel rounded-3xl">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Library className="h-5 w-5" />
              Library manager
            </CardTitle>
            <CardDescription>
              Edit status, rating and notes. Add movie rewatches or remove titles.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadLibrary()}
            disabled={loading}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh library
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {loading && (
          <p className="text-sm text-muted-foreground">Loading library…</p>
        )}

        {!loading && titles.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No titles yet. Add one above first.
          </p>
        )}

        {titles.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <section className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search library…"
                  className="pl-9"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>

              <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1">
                {filteredTitles.map((title) => {
                  const poster = imageUrl(title.poster_path, "w342");
                  const isSelected = title.id === selectedId;

                  return (
                    <button
                      key={title.id}
                      type="button"
                      onClick={() => {
                        applySelection(title);
                        setMessage("");
                        setError("");
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "hover:bg-muted/50"
                      }`}
                    >
                      {poster ? (
                        <img
                          src={poster}
                          alt=""
                          className="h-16 w-11 rounded-lg object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="flex h-16 w-11 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          {title.media_type === "movie" ? (
                            <Film className="h-5 w-5" />
                          ) : (
                            <Tv className="h-5 w-5" />
                          )}
                        </span>
                      )}

                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {title.title}
                        </span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          {title.media_type === "movie" ? "Movie" : "Series"} ·{" "}
                          {statusLabel(title.status)}
                          {title.rating !== null
                            ? ` · ${Number(title.rating).toFixed(1)}`
                            : ""}
                        </span>
                      </span>
                    </button>
                  );
                })}

                {filteredTitles.length === 0 && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No titles match that search.
                  </p>
                )}
              </div>
            </section>

            {selected && (
              <section className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-semibold">{selected.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      /{selected.media_type}/{selected.slug}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">
                      {selected.media_type === "movie" ? "Movie" : "Series"}
                    </Badge>
                    <Badge variant="outline">
                      {statusLabel(selected.status)}
                    </Badge>
                    <Link
                      to={`/${selected.media_type}/${selected.slug}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      <ExternalLink className="mr-2 h-4 w-4" />
                      View public page
                    </Link>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="library-status">Status</Label>
                    <select
                      id="library-status"
                      className={selectClassName}
                      value={status}
                      onChange={(event) =>
                        setStatus(event.target.value as TitleStatus)
                      }
                    >
                      {statusOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="library-rating">My rating (0–10)</Label>
                    <Input
                      id="library-rating"
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      placeholder="8.5"
                      value={rating}
                      onChange={(event) => setRating(event.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="library-notes">My notes</Label>
                  <textarea
                    id="library-notes"
                    className={textareaClassName}
                    placeholder="What did you think? Favourite scene, why it stuck with you…"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Notes are public on the detail page.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? "Saving…" : "Save changes"}
                  </Button>

                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {deleting ? "Deleting…" : "Delete title"}
                  </Button>
                </div>

                {selected.media_type === "movie" && (
                  <div className="space-y-4 rounded-2xl border p-4">
                    <div>
                      <h4 className="flex items-center gap-2 font-semibold">
                        <RotateCcw className="h-4 w-4" />
                        Add rewatch
                      </h4>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Adds another watch date without replacing earlier ones.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="rewatch-date">Watched on</Label>
                        <Input
                          id="rewatch-date"
                          type="date"
                          value={rewatchDate}
                          onChange={(event) =>
                            setRewatchDate(event.target.value)
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="rewatch-rating">Rating (0–10)</Label>
                        <Input
                          id="rewatch-rating"
                          type="number"
                          min="0"
                          max="10"
                          step="0.1"
                          placeholder="9.0"
                          value={rewatchRating}
                          onChange={(event) =>
                            setRewatchRating(event.target.value)
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="rewatch-notes">Rewatch notes</Label>
                      <textarea
                        id="rewatch-notes"
                        className={textareaClassName}
                        placeholder="Optional note for this viewing…"
                        value={rewatchNotes}
                        onChange={(event) =>
                          setRewatchNotes(event.target.value)
                        }
                      />
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleAddRewatch()}
                      disabled={addingRewatch}
                    >
                      <RotateCcw className="mr-2 h-4 w-4" />
                      {addingRewatch ? "Adding…" : "Add rewatch"}
                    </Button>
                  </div>
                )}
              </section>
            )}
          </div>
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