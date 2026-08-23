const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/ws";

const HEARTBEAT_INTERVAL_MS = 12000;
const STALE_TIMEOUT_MS = 30000;
const MAX_RECONNECT_DELAY_MS = 10000;

export function connectToRoom(
  roomCode,
  playerId,
  { onMessage, onOpen, onClose, onReconnecting } = {}
) {
  let socket = null;
  let closedIntentionally = false;
  let reconnectAttempt = 0;
  let reconnectTimer = null;
  let heartbeatTimer = null;
  let staleCheckTimer = null;
  let lastMessageAt = Date.now();

  function open() {
    let ws;
    try {
      ws = new WebSocket(`${WS_URL}/rooms/${roomCode}/?player_id=${playerId}`);
    } catch (err) {
      // Bad URL, blocked connection, etc. — treat exactly like a dropped
      // connection instead of crashing the page.
      console.error("Failed to open room socket:", err, "WS_URL was:", WS_URL);
      if (!closedIntentionally) scheduleReconnect();
      return;
    }

    socket = ws;

    socket.onopen = (e) => {
      reconnectAttempt = 0;
      lastMessageAt = Date.now();
      startHeartbeat();
      onOpen && onOpen(e);
    };

    socket.onclose = (e) => {
      stopHeartbeat();
      onClose && onClose(e);
      if (!closedIntentionally) scheduleReconnect();
    };

    socket.onerror = () => {
      // Swallow — a connection failure always follows with onclose, which
      // drives the reconnect logic below.
    };

    socket.onmessage = (e) => {
      lastMessageAt = Date.now();
      try {
        const data = JSON.parse(e.data);
        onMessage && onMessage(data);
      } catch (err) {
        console.error("Failed to parse socket message", err);
      }
    };
  }

  function scheduleReconnect() {
    reconnectAttempt += 1;
    const delay = Math.min(1000 * 2 ** reconnectAttempt, MAX_RECONNECT_DELAY_MS);
    onReconnecting && onReconnecting(reconnectAttempt);
    reconnectTimer = setTimeout(() => {
      if (!closedIntentionally) open();
    }, delay);
  }

  function startHeartbeat() {
    heartbeatTimer = setInterval(() => {
      send("sync");
    }, HEARTBEAT_INTERVAL_MS);

    staleCheckTimer = setInterval(() => {
      if (Date.now() - lastMessageAt > STALE_TIMEOUT_MS) {
        socket && socket.close();
      }
    }, 5000);
  }

  function stopHeartbeat() {
    clearInterval(heartbeatTimer);
    clearInterval(staleCheckTimer);
  }

  function send(action, extra = {}) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ action, ...extra }));
    }
  }

  open();

  return {
    send,
    close: () => {
      closedIntentionally = true;
      clearTimeout(reconnectTimer);
      stopHeartbeat();
      socket && socket.close();
    },
  };
}