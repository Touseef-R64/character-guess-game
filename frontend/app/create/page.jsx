"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "../../lib/api";
import { savePlayerSession } from "../../lib/session";
import Button from "../../components/Button";
import Navbar from "../../components/Navbar";
export default function CreateRoom() {
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [roomName, setRoomName] = useState("");
  const [hostName, setHostName] = useState("");
  const [gameMode, setGameMode] = useState("fixed");
  const [charLimit, setCharLimit] = useState(80);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [maxRounds, setMaxRounds] = useState(3);
  const [hintTagLimit, setHintTagLimit] = useState(2);
  const [showMask, setShowMask] = useState(true);

  useEffect(() => {
    api.listCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  function toggleCategory(id) {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!hostName.trim()) {
      setError("Please enter your name.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await api.createRoom({
        room_name: roomName,
        host_name: hostName.trim(),
        game_mode: gameMode,
        answer_char_limit: Number(charLimit),
        max_players: Number(maxPlayers),
        category_ids: selectedCategoryIds,
        max_rounds: Number(maxRounds),
        hint_tag_limit: Number(hintTagLimit),
        show_mask: showMask,
      });
      savePlayerSession(data.room.code, data.player.id, data.player.name);
      router.push(`/room/${data.room.code}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="flex min-h-[calc(100vh-57px)] items-center justify-center px-4 py-10">
      <form onSubmit={handleSubmit} className="name-tag w-full max-w-lg px-7 py-8">
        <span className="font-mono text-xs uppercase tracking-[0.3em] text-teal-700">
          new game
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-ink">
          Create a Room
        </h2>

        <div className="mt-6 space-y-5">
          <Field label="Your name">
            <input
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              maxLength={40}
              placeholder="e.g. Jamie"
              required
              className={inputClasses}
            />
          </Field>

          <Field label="Room name (optional)">
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              maxLength={100}
              placeholder="Friday Game Night"
              className={inputClasses}
            />
          </Field>

          <Field label="Game mode">
            <select
              value={gameMode}
              onChange={(e) => setGameMode(e.target.value)}
              className={inputClasses}
            >
              <option value="fixed">Fixed answers (Yes / No / Maybe / Not sure / Sometimes / Mostly)</option>
              <option value="custom">Custom written answers</option>
            </select>
          </Field>

          {gameMode === "custom" && (
            <Field label="Answer character limit">
              <input
                type="number"
                min={5}
                max={500}
                value={charLimit}
                onChange={(e) => setCharLimit(e.target.value)}
                className={inputClasses}
              />
            </Field>
          )}

          <Field label="Max players">
            <input
              type="number"
              min={2}
              max={20}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(e.target.value)}
              className={inputClasses}
            />
          </Field>
          <Field label="Number of rounds">
            <input type="number" min={1} max={20} value={maxRounds} onChange={(e) => setMaxRounds(e.target.value)} className={inputClasses} />
          </Field>

          <Field label="Hints per round (from item tags, 0 = no hint)">
            <input type="number" min={0} max={6} value={hintTagLimit} onChange={(e) => setHintTagLimit(e.target.value)} className={inputClasses} />
          </Field>
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={showMask} onChange={(e) => setShowMask(e.target.checked)}
              className="h-4 w-4 rounded border-border bg-panel-alt accent-amber" />
            Show fill-in-the-blank letters for your own hidden item
          </label>

          <div>
            <p className="mb-2 text-xs text-muted">
              Character pool — leave blank to use all categories
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const selected = selectedCategoryIds.includes(cat.id);
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => toggleCategory(cat.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-amber bg-amber/10 text-amber"
                        : "border-border bg-panel-alt text-muted hover:border-teal hover:text-teal-700"
                    }`}
                  >
                    <span>{cat.icon}</span> {cat.name}
                    <span className="text-[10px] opacity-60">{cat.item_count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Creating..." : "Create Room"}
          </Button>

          <Link href="/" className="block text-center text-xs text-muted hover:text-ink">
            ← back
          </Link>
        </div>
      </form>
    </main>
    </>
  );
}

const inputClasses =
  "mt-1.5 w-full rounded-lg border border-border bg-panel-alt px-3 py-2.5 text-sm text-ink outline-none focus:border-amber";

function Field({ label, children }) {
  return (
    <label className="block text-xs text-muted">
      {label}
      {children}
    </label>
  );
}
