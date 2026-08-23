// No accounts: we just remember which player id you are, per room code,
// in localStorage. That's enough to survive refreshes and reconnect.

function hasWindow() {
  return typeof window !== "undefined";
}

export function savePlayerSession(roomCode, playerId, playerName) {
  if (!hasWindow()) return;
  localStorage.setItem(
    `guessgame:${roomCode}`,
    JSON.stringify({ playerId, playerName })
  );
}

export function getPlayerSession(roomCode) {
  if (!hasWindow()) return null;
  const raw = localStorage.getItem(`guessgame:${roomCode}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearPlayerSession(roomCode) {
  if (!hasWindow()) return;
  localStorage.removeItem(`guessgame:${roomCode}`);
}
