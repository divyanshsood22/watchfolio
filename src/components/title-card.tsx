import { Film, Play, Star, Tv } from "lucide-react";
import { Link } from "react-router";

import {
  imageUrl,
  numericRating,
  statusLabel,
  yearOf,
  type TitleRow,
} from "@/lib/titles";

export default function TitleCard({ title }: { title: TitleRow }) {
  const poster = imageUrl(title.poster_path, "w500");
  const personalRating = numericRating(title.rating);
  const tmdbRating = numericRating(title.tmdb_vote_average);

  return (
    <Link
      to={`/${title.media_type}/${title.slug}`}
      className="group block outline-none"
      aria-label={`${title.title} details`}
    >
      <article className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10 transition duration-300 group-hover:-translate-y-1.5 group-hover:shadow-[0_24px_50px_rgba(0,0,0,0.65)] group-hover:ring-2 group-hover:ring-amber-400/80 group-focus-visible:ring-2 group-focus-visible:ring-amber-300">
        {poster ? (
          <img
            src={poster}
            alt={`${title.title} poster`}
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.06]"
            loading="lazy"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-800 to-black text-amber-400/70">
            {title.media_type === "movie" ? (
              <Film className="h-12 w-12" />
            ) : (
              <Tv className="h-12 w-12" />
            )}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/25 to-transparent opacity-90 transition duration-300 group-hover:opacity-100" />
        <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/0 via-transparent to-amber-300/0 transition duration-500 group-hover:from-amber-500/10 group-hover:to-amber-300/10" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur">
            {title.media_type === "movie" ? "Movie" : "Series"}
          </span>
          <span className="rounded-full bg-amber-400/90 px-2.5 py-1 text-[11px] font-bold tracking-wide text-black">
            {statusLabel(title.status)}
          </span>
        </div>

        {personalRating !== null ? (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-amber-300 backdrop-blur">
            <Star className="h-3.5 w-3.5 fill-amber-300" />
            {personalRating.toFixed(1)}
          </span>
        ) : tmdbRating !== null ? (
          <span className="absolute top-3 right-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white/90 backdrop-blur">
            TMDB {tmdbRating.toFixed(1)}
          </span>
        ) : null}

        <span className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 scale-75 items-center justify-center rounded-full bg-amber-400 text-black opacity-0 shadow-[0_16px_40px_rgba(245,176,65,0.45)] transition duration-300 group-hover:scale-100 group-hover:opacity-100">
          <Play className="ml-0.5 h-6 w-6 fill-black" />
        </span>

        <div className="absolute inset-x-0 bottom-0 p-4">
          <h3 className="line-clamp-2 text-base leading-snug font-bold text-white sm:text-lg">
            {title.title}
          </h3>
          <p className="mt-1 truncate text-[13px] text-white/70">
            {yearOf(title) ?? "Year unknown"}
            {title.genres.length > 0
              ? ` · ${title.genres.slice(0, 2).join(" · ")}`
              : ""}
          </p>
          {title.overview && (
            <p className="mt-2 line-clamp-2 max-h-0 overflow-hidden text-[13px] leading-5 text-white/75 opacity-0 transition-all duration-300 group-hover:max-h-16 group-hover:opacity-100">
              {title.overview}
            </p>
          )}
        </div>
      </article>
    </Link>
  );
}
