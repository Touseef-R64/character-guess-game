import Link from "next/link";
import Navbar from "../components/Navbar";

export default function Home() {
  return (
    <>
      <Navbar />
      <main className="flex min-h-[calc(100vh-57px)] items-center justify-center px-4">
        <div className="w-full max-w-lg">
          <div className="name-tag px-8 py-10 text-center">
            <span className="font-mono text-xs uppercase tracking-[0.3em] text-teal-700">
              hello, my name is
            </span>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink">
              Guess The Character
            </h1>
            <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-muted">
              Everyone at the table can read your name tag except you. Ask
              questions, get answers, and figure out who — or what — you are
              before anyone else does.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/create"
                className="inline-flex items-center justify-center rounded-lg bg-amber px-6 py-3 text-sm font-semibold text-ink transition hover:bg-amber-soft"
              >
                Create a Room
              </Link>
              <Link
                href="/join"
                className="inline-flex items-center justify-center rounded-lg border border-border bg-panel-alt px-6 py-3 text-sm font-semibold text-ink transition hover:border-teal"
              >
                Join a Room
              </Link>
            </div>

            <p className="mt-6 font-mono text-[11px] text-muted">
              no account needed — just a name
            </p>

            <Link href="/dashboard" className="mt-4 block text-[11px] text-muted hover:text-teal-700">
              Manage characters →
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}