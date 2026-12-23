import { Link } from "react-router";

export default function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="bg-gradient-to-b from-black/85 via-black/55 to-transparent">
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-8 lg:px-12">
          <Link
            to="/"
            className="group flex items-center gap-3"
            aria-label="Watchfolio home"
          >
            <img
              src="/logo.jpg"
              alt=""
              className="h-10 w-10 rounded-full object-cover ring-1 ring-amber-400/50 transition duration-300 group-hover:ring-amber-300 sm:h-11 sm:w-11"
            />
            <span className="text-lg font-extrabold tracking-[0.18em] uppercase sm:text-xl">
              Watch<span className="gold-text">folio</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 text-sm font-medium sm:gap-2">
            <Link
              to="/"
              className="rounded-full px-3 py-2 text-white/85 transition hover:bg-white/10 hover:text-white sm:px-4"
            >
              Archive
            </Link>
            <Link
              to="/admin"
              className="rounded-full bg-amber-400 px-4 py-2 font-semibold text-black shadow-[0_8px_28px_rgba(245,176,65,0.35)] transition hover:bg-amber-300 sm:px-5"
            >
              Admin
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
