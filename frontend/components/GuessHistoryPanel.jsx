"use client";

import { useEffect } from "react";

export default function GuessHistoryPanel({ open, onClose, guesses }) {
  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sorted = [...guesses].reverse();

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden
        className={`fixed inset-0 z-40 bg-ink/20 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-label="Guess history"
        className={`fixed inset-x-0 bottom-0 z-50 max-h-[75vh] rounded-t-2xl border-t border-border bg-panel shadow-tag transition-transform duration-300 ease-out
          sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:max-h-none sm:w-[360px] sm:rounded-none sm:rounded-l-2xl sm:border-l sm:border-t-0
          ${open ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-y-0 sm:translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-ink">Guess History</h2>
          <button
            onClick={onClose}
            aria-label="Close guess history"
            className="rounded-lg p-1.5 text-muted hover:bg-panel-alt hover:text-ink"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[calc(75vh-57px)] overflow-y-auto px-5 py-4 sm:max-h-[calc(100vh-57px)]">
          {sorted.length === 0 ? (
            <p className="text-sm text-muted">No guesses yet this round.</p>
          ) : (
            <ul className="space-y-2.5">
              {sorted.map((g, i) => (
                <li
                  key={i}
                  className={`rounded-lg border px-3 py-2.5 text-sm ${
                    g.correct
                      ? "border-teal/40 bg-teal/10 text-teal-700"
                      : "border-border bg-panel-alt text-muted"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{g.player_name}</span>
                    {g.correct && <span className="text-xs">✔ correct</span>}
                  </div>
                  <p className="mt-0.5">“{g.text}”</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}