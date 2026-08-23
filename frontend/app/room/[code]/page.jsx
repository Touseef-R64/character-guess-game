"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { connectToRoom } from "../../../lib/socket";
import { getPlayerSession, clearPlayerSession } from "../../../lib/session";
import Button from "../../../components/Button";
import PlayerTag from "../../../components/PlayerTag";
import MaskedAnswer from "../../../components/MaskedAnswer";
import TagBadges from "../../../components/TagBadges";
import Navbar from "../../../components/Navbar";
import GuessHistoryPanel from "../../../components/GuessHistoryPanel";

const FIXED_LABELS = ["Yes", "No", "Maybe", "Not sure", "Sometimes", "Mostly"];

export default function Room({ params }) {
  const code = params.code;
  const router = useRouter();
  const session = useMemo(() => getPlayerSession(code), [code]);

  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const connRef = useRef(null);

  const [questionText, setQuestionText] = useState("");
  const [guessText, setGuessText] = useState("");
  const [customAnswerDrafts, setCustomAnswerDrafts] = useState({});

  useEffect(() => {
    if (!session) {
      router.push(`/join/${code}`);
      return;
    }

    const conn = connectToRoom(code, session.playerId, {
      onOpen: () => {
        setConnected(true);
        setReconnecting(false);
      },
      onClose: () => setConnected(false),
      onReconnecting: () => setReconnecting(true),
      onMessage: (data) => {
        if (data.type === "error") {
          setError(data.message);
          setTimeout(() => setError(""), 4000);
        } else if (data.type === "room_state") {
          setState(data);
        }
      },
    });
    connRef.current = conn;

    return () => conn.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function handleQuit() {
    connRef.current?.close();
    clearPlayerSession(code);
    router.push("/");
  }

  if (!session) return null;

  if (!state) {
    return (
      <>
        <Navbar onQuit={handleQuit} roomCode={code} />
        <main className="flex min-h-[calc(100vh-57px)] items-center justify-center">
          <p className="font-mono text-sm text-muted">
            {connected ? "loading room…" : "connecting…"}
          </p>
        </main>
      </>
    );
  }

  const { room, players, questions, guesses } = state;
  const me = players.find((p) => p.id === session.playerId);
  const isHost = me?.is_host;
  const isMyTurn = room.current_turn_player_id === session.playerId;
  const send = (action, extra) => connRef.current?.send(action, extra);

  function submitQuestion(e) {
    e.preventDefault();
    if (!questionText.trim()) return;
    send("ask_question", { text: questionText.trim() });
    setQuestionText("");
  }

  function submitGuess(e) {
    e.preventDefault();
    if (!guessText.trim()) return;
    send("submit_guess", { text: guessText.trim() });
    setGuessText("");
  }

  function submitFixedAnswer(questionId, answer) {
    send("submit_answer", { question_id: questionId, text: answer });
  }

  function submitCustomAnswer(questionId) {
    const text = (customAnswerDrafts[questionId] || "").trim();
    if (!text) return;
    send("submit_answer", { question_id: questionId, text });
    setCustomAnswerDrafts((prev) => ({ ...prev, [questionId]: "" }));
  }

  return (
    <>
      <Navbar onQuit={handleQuit} roomCode={room.code} />
      <main className="mx-auto min-h-screen max-w-5xl px-4 py-8">
        <RoomHeader room={room} connected={connected} reconnecting={reconnecting} />
        {reconnecting && (
          <div className="mb-4 rounded-lg border border-amber/50 bg-amber/10 px-4 py-2 text-sm text-amber-700">
            Connection dropped — reconnecting… any updates that happened while
            disconnected will arrive as soon as we&apos;re back.
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-danger/50 bg-danger/10 px-4 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        {room.status === "lobby" && (
          <Lobby room={room} players={players} isHost={isHost} onStart={() => send("start_game")} />
        )}

        {room.status === "in_progress" && (
          <div className="grid gap-6 md:grid-cols-[280px_1fr]">
            <div className="space-y-3">
              {players.map((p) => (
                <PlayerTag key={p.id} player={p} isMe={p.id === me?.id} />
              ))}
            </div>

            <div className="space-y-5 pb-16">
              <YourAssignmentBanner me={me} isMyTurn={isMyTurn} hasAsked={room.current_player_has_asked} />

              {isMyTurn && !room.current_player_has_asked && (
                <form onSubmit={submitQuestion} className="name-tag px-5 py-4">
                  <label className="text-xs text-muted">
                    Your turn — ask one yes/no style question about yourself
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder="Am I a real person? Do I live in water?"
                      maxLength={300}
                      className="flex-1 rounded-lg border border-border bg-panel-alt px-3 py-2 text-sm text-ink outline-none focus:border-amber"
                    />
                    <Button type="submit">Ask</Button>
                  </div>
                </form>
              )}

               {isMyTurn && room.current_player_has_asked && (
                <form onSubmit={submitGuess} className="name-tag px-5 py-4">
                  <label className="text-xs text-muted">
                    You&apos;ve asked your question — take your guess whenever
                    you&apos;re ready. It ends your turn, right or wrong.
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={guessText}
                      onChange={(e) => setGuessText(e.target.value)}
                      placeholder="Type your guess…"
                      maxLength={150}
                      disabled={me?.has_guessed_correctly}
                      className="flex-1 rounded-lg border border-border bg-panel-alt px-3 py-2 text-sm text-ink outline-none focus:border-amber disabled:opacity-40"
                    />
                    <Button variant="secondary" type="submit" disabled={me?.has_guessed_correctly}>
                      Guess
                    </Button>
                  </div>
                </form>
              )}

              <QuestionList
                questions={questions}
                room={room}
                me={me}
                customAnswerDrafts={customAnswerDrafts}
                setCustomAnswerDrafts={setCustomAnswerDrafts}
                onFixedAnswer={submitFixedAnswer}
                onCustomAnswer={submitCustomAnswer}
              />

             

              <HostControls
                isHost={isHost}
                isMyTurn={isMyTurn}
                hasRoundsRemaining={room.has_rounds_remaining}
                onNextTurn={() => send("next_turn")}
                onNewRound={() => send("new_round")}
                onEndGame={() => send("end_game")}
              />
            </div>
          </div>
        )}

        {room.status === "finished" && (
          <FinishedView players={players} isHost={isHost} onNewRound={() => send("new_round")} />
        )}
      </main>

      {(room.status === "in_progress" || room.status === "finished") && (
        <button
          onClick={() => setHistoryOpen(true)}
          className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-panel px-4 py-3 text-sm font-semibold text-ink shadow-tag transition hover:-translate-y-0.5 hover:shadow-lg"
        >
          📜 Guess History
          {guesses.length > 0 && (
            <span className="rounded-full bg-amber px-2 py-0.5 text-xs font-bold text-ink">
              {guesses.length}
            </span>
          )}
        </button>
      )}

      <GuessHistoryPanel open={historyOpen} onClose={() => setHistoryOpen(false)} guesses={guesses} />
    </>
  );
}

function RoomHeader({ room, connected, reconnecting }) {
  const statusColor = reconnecting ? "bg-amber animate-pulse" : connected ? "bg-teal" : "bg-danger";
  const statusLabel = reconnecting ? "Reconnecting…" : connected ? "Connected" : "Disconnected";
  return (
    <div className="mb-6 flex items-center justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">
          {room.name || "Untitled Room"}
        </h1>
        <p className="mt-1 font-mono text-xs text-muted">
          code <span className="text-amber-700">{room.code}</span> · {room.game_mode === "fixed" ? "fixed answers" : `custom · ${room.answer_char_limit} chars`}
          {room.round_number > 0 && <> · round {room.round_number} of {room.max_rounds}</>}
        </p>
      </div>
      <span className={`h-2.5 w-2.5 rounded-full ${statusColor}`} title={statusLabel} />
    </div>
  );
}

function Lobby({ room, players, isHost, onStart }) {
  return (
    <div className="name-tag px-6 py-6">
      <h3 className="font-display text-lg font-semibold text-ink">Lobby</h3>
      <p className="mt-2 text-sm text-muted">
        Share the room code{" "}
        <span className="font-mono text-amber-700">{room.code}</span> with your
        friends.
      </p>
      <p className="mt-1 text-xs text-muted">
        Categories: {room.categories.join(", ") || "All"}
      </p>

      <ul className="mt-4 divide-y divide-border">
        {players.map((p) => (
          <li key={p.id} className="flex items-center justify-between py-2 text-sm">
            <span>{p.name}</span>
            <span className="flex gap-1.5 text-[10px] uppercase tracking-wide text-muted">
              {p.is_host && <span className="rounded-full bg-amber/15 px-2 py-0.5 text-amber-700">Host</span>}
              {!p.connected && <span className="rounded-full bg-panel-alt px-2 py-0.5">offline</span>}
            </span>
          </li>
        ))}
      </ul>

      {isHost ? (
        <Button onClick={onStart} disabled={players.length < 2} className="mt-5">
          {players.length < 2 ? "Need at least 2 players" : "Start Game"}
        </Button>
      ) : (
        <p className="mt-5 text-xs text-muted">Waiting for the host to start the game…</p>
      )}
    </div>
  );
}

function YourAssignmentBanner({ me, isMyTurn, hasAsked }) {
  return (
    <div className="name-tag px-5 py-4">
      <p className="text-sm text-muted">
        You can&apos;t see your own identity — ask the group questions to
        figure out who or what you are.{" "}
        {isMyTurn ? (
          hasAsked ? (
            <span className="font-semibold text-teal-700">
              You&apos;ve asked — take your guess to end your turn.
            </span>
          ) : (
            <span className="font-semibold text-teal-700">It&apos;s your turn to ask.</span>
          )
        ) : (
          "Waiting for the current player's turn…"
        )}
      </p>
      {me?.has_guessed_correctly ? (
        <p className="mt-2 text-sm font-semibold text-teal-700">🎉 You guessed correctly!</p>
      ) : me?.assigned_item_mask || (me?.hint_tags && me.hint_tags.length > 0) ? (
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-3">
          {me.assigned_item_mask && <MaskedAnswer mask={me.assigned_item_mask} size="lg" />}
          {me.hint_tags && me.hint_tags.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wide text-muted">hint</span>
              <TagBadges tags={me.hint_tags} size="lg" />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function QuestionList({ questions, room, me, customAnswerDrafts, setCustomAnswerDrafts, onFixedAnswer, onCustomAnswer }) {
  if (questions.length === 0) {
    return (
      <div className="name-tag px-5 py-4">
        <p className="text-xs text-muted">No questions asked yet this round.</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {[...questions].reverse().map((q) => {
        const isMine = q.asking_player_id === me?.id;
        const myAnswer = q.answers.find((a) => a.player_id === me?.id);
        const isOpen = q.is_current_turn_question;
        return (
          <div className={`name-tag px-5 py-4 ${!isOpen ? "opacity-70" : ""}`} key={q.id}>
            <p className="text-sm text-ink">
              <span className="font-semibold">{q.asking_player_name}</span> asked: “{q.text}”
              {!isOpen && (
                <span className="ml-2 rounded-full bg-panel-alt px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted">
                  turn ended
                </span>
              )}
            </p>

            {isOpen && !isMine && !myAnswer && room.game_mode === "fixed" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {FIXED_LABELS.map((label) => (
                  <button
                    key={label}
                    onClick={() => onFixedAnswer(q.id, label)}
                    className="rounded-full border border-border bg-panel-alt px-3 py-1.5 text-xs font-medium text-ink transition hover:border-teal hover:text-teal-700"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {isOpen && !isMine && !myAnswer && room.game_mode === "custom" && (
              <div className="mt-3 flex gap-2">
                <input
                  maxLength={room.answer_char_limit}
                  value={customAnswerDrafts[q.id] || ""}
                  onChange={(e) =>
                    setCustomAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder={`Your answer (max ${room.answer_char_limit} chars)`}
                  className="flex-1 rounded-lg border border-border bg-panel-alt px-3 py-2 text-sm text-ink outline-none focus:border-amber"
                />
                <Button variant="secondary" onClick={() => onCustomAnswer(q.id)}>
                  Answer
                </Button>
              </div>
            )}

            {q.answers.length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-border pt-3 text-sm text-muted">
                {q.answers.map((a) => (
                  <li key={a.player_id}>
                    <span className="font-semibold text-ink">{a.player_name}:</span> {a.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function HostControls({ isHost, isMyTurn, hasRoundsRemaining, onNextTurn, onNewRound, onEndGame }) {
  if (!isHost && !isMyTurn) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {isMyTurn && (
        <Button variant="secondary" onClick={onNextTurn}>
          Pass turn to next player
        </Button>
      )}
      {isHost && (
        <>
          {hasRoundsRemaining ? (
            <Button variant="secondary" onClick={onNewRound}>
              Start New Round
            </Button>
          ) : (
            <span className="text-xs text-muted">Final round — end the game when ready</span>
          )}
          <Button variant="danger" onClick={onEndGame}>
            End Game
          </Button>
        </>
      )}
    </div>
  );
}

function FinishedView({ players, isHost, onNewRound }) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  return (
    <div className="name-tag mx-auto max-w-md px-7 py-8 text-center">
      <h3 className="font-display text-xl font-bold text-ink">Game Over 🏁</h3>
      <ol className="mt-5 space-y-2 text-left">
        {ranked.map((p, i) => (
          <li key={p.id} className="flex items-center justify-between border-b border-border pb-2 text-sm">
            <span>
              <span className="mr-2 font-mono text-muted">{i + 1}.</span>
              {p.name}
            </span>
            <span className="font-mono text-amber-700">{p.score} pts</span>
          </li>
        ))}
      </ol>
      {isHost && (
        <Button onClick={onNewRound} className="mt-6">
          Play Again
        </Button>
      )}
    </div>
  );
}