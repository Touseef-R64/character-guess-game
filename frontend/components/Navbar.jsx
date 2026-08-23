"use client";

import { useState } from "react";
import Link from "next/link";

export default function Navbar({ onQuit, roomCode }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <nav className="sticky top-0 z-40 border-b border-border bg-panel/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-display text-sm font-bold text-ink">
          <span aria-hidden>🎭</span>
          <span className="hidden sm:inline">Guess The Character</span>
          <span className="sm:hidden">GTC</span>
        </Link>

        <div className="flex items-center gap-3">
          {roomCode && (
            <span className="hidden font-mono text-xs text-muted sm:inline">
              room <span className="text-amber-700">{roomCode}</span>
            </span>
          )}

          {onQuit && !confirming && (
            <button
              onClick={() => setConfirming(true)}
              className="rounded-lg border border-danger/40 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/10"
            >
              Quit Game
            </button>
          )}

          {onQuit && confirming && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="hidden text-muted sm:inline">Leave this game?</span>
              <button
                onClick={onQuit}
                className="rounded-lg bg-danger px-2.5 py-1 font-semibold text-ink hover:bg-danger/90"
              >
                Quit
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-border px-2.5 py-1 text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}