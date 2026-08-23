"use client";

import { useState } from "react";
import MaskedAnswer from "./MaskedAnswer";
import TagBadges from "./TagBadges";

export default function PlayerTag({ player, isMe }) {
  const hasImage = Boolean(player.assigned_item_image);
  const isHidden = Boolean(player.has_own_assignment);
  const hasAssignment = hasImage || isHidden;

  return (
    <div
      className={`name-tag overflow-hidden transition-all duration-500 ${
        player.is_current_turn ? "name-tag--current-turn" : ""
      }`}
    >
      {hasAssignment && (
        <div className="aspect-square w-full bg-panel-alt">
          {hasImage ? (
            <PlayerImage src={player.assigned_item_image} alt={player.assigned_item} />
          ) : (
            <HiddenImagePlaceholder hintTags={player.hint_tags} />
          )}
        </div>
      )}

      <div className="px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 font-display text-sm font-semibold text-ink">
            {player.is_current_turn && (
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber" />
              </span>
            )}
            {player.name}
          </p>
          <div className="flex gap-1">
            {player.is_host && <Badge tone="amber">Host</Badge>}
            {isMe && <Badge tone="muted">You</Badge>}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {player.is_current_turn && <Badge tone="teal">Asking</Badge>}
          {player.has_guessed_correctly && <Badge tone="success">✔ Solved</Badge>}
          {!player.connected && <Badge tone="muted">offline</Badge>}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
          <span className="font-mono text-xs text-muted">
            score {String(player.score).padStart(2, "0")}
          </span>
          {hasImage ? (
            <span className="font-mono text-xs text-amber-700">{player.assigned_item}</span>
          ) : player.assigned_item_mask ? (
            <MaskedAnswer mask={player.assigned_item_mask} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PlayerImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center text-xs text-muted">
        image unavailable
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt || "assigned item"}
      className="h-full w-full object-cover"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function HiddenImagePlaceholder({ hintTags }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[repeating-linear-gradient(135deg,#ede9f9,#ede9f9_8px,#ddd6f3_8px,#ddd6f3_16px)] p-3 text-center">
      <span className="font-display text-2xl text-amber">?</span>
      {hintTags && hintTags.length > 0 ? (
        <TagBadges tags={hintTags} />
      ) : (
        <span className="text-[10px] text-muted">no hint yet</span>
      )}
    </div>
  );
}

function Badge({ children, tone = "muted" }) {
  const tones = {
    amber: "bg-amber/15 text-amber-700",
    teal: "bg-teal/15 text-teal-700",
    success: "bg-teal/20 text-teal-700",
    muted: "bg-panel-alt text-muted",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tones[tone]}`}>
      {children}
    </span>
  );
}