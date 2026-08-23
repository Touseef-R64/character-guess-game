"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "../lib/api";
import { savePlayerSession } from "../lib/session";
import Button from "./Button";
import Navbar from "./Navbar";

export default function JoinForm({ initialCode = "" }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [playerName, setPlayerName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!code.trim() || !playerName.trim()) {
      setError("Please fill in both fields.");
      return;
    }
    setSubmitting(true);
    try {
      const upperCode = code.trim().toUpperCase();
      const data = await api.joinRoom(upperCode, playerName.trim());
      savePlayerSession(upperCode, data.player.id, data.player.name);
      router.push(`/room/${upperCode}`);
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
      <form onSubmit={handleSubmit} className="name-tag w-full max-w-md px-7 py-8">
        <span className="font-mono text-xs uppercase tracking-[0.3em] text-teal">
          have a code?
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-ink">
          Join a Room
        </h2>

        <div className="mt-6 space-y-5">
          <label className="block text-xs text-muted">
            Room code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="e.g. BXQK3"
              required
              className="mt-1.5 w-full rounded-lg border border-border bg-panel-alt px-3 py-2.5 font-mono text-sm uppercase tracking-widest text-ink outline-none focus:border-amber"
            />
          </label>

          <label className="block text-xs text-muted">
            Your name
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={40}
              placeholder="e.g. Alex"
              required
              className="mt-1.5 w-full rounded-lg border border-border bg-panel-alt px-3 py-2.5 text-sm text-ink outline-none focus:border-amber"
            />
          </label>

          {error && <p className="text-sm text-danger">{error}</p>}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Joining..." : "Join Room"}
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
