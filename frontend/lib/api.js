const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.detail || Object.values(data)[0] || "Something went wrong.";
    throw new Error(Array.isArray(message) ? message[0] : message);
  }
  return data;
}



export const api = {
  listCategories: () => request("/categories/"),
  createRoom: (payload) =>
    request("/rooms/", { method: "POST", body: JSON.stringify(payload) }),
  joinRoom: (code, playerName) =>
    request(`/rooms/${code}/join/`, {
      method: "POST",
      body: JSON.stringify({ player_name: playerName }),
    }),
  getRoom: (code) => request(`/rooms/${code}/`),
  createCategory: (payload) => request("/categories/", { method: "POST", body: JSON.stringify(payload) }),
  listTags: () => request("/tags/"),
  listItems: (params = {}) => {
    const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""))).toString();
    return request(`/items/${qs ? `?${qs}` : ""}`);
  },
  createItem: (payload) => request("/items/", { method: "POST", body: JSON.stringify(payload) }),
  updateItem: (id, payload) => request(`/items/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteItem: (id) => request(`/items/${id}/`, { method: "DELETE" }),
};
