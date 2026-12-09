const API_URL = "http://localhost:3000/api";

export async function apiRequest(path, options = {}) {
  const token = sessionStorage.getItem("token");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "The request failed.");
  return data;
}

export function createWorkspace(name) {
  return apiRequest("/workspaces", { method: "POST", body: JSON.stringify({ name }) });
}

export function listWorkspaces() {
  return apiRequest("/workspaces");
}

export function addWorkspaceMember(workspaceId, email) {
  return apiRequest(`/workspaces/${workspaceId}/members`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function askWorkspaceAI(workspaceId, message) {
  return apiRequest(`/workspaces/${workspaceId}/ai`, {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export function connectWorkspaceSocket(onMessage) {
  const token = sessionStorage.getItem("token");
  if (!token) throw new Error("Log in before connecting to live updates.");
  const socket = new WebSocket(`ws://localhost:3000/ws?token=${encodeURIComponent(token)}`);
  socket.addEventListener("message", event => onMessage(JSON.parse(event.data)));
  return socket;
}

export function joinWorkspace(socket, workspaceId) {
  socket.send(JSON.stringify({ type: "join_workspace", workspaceId }));
}

export function sendWorkspaceMessage(socket, workspaceId, text) {
  socket.send(JSON.stringify({ type: "workspace_message", workspaceId, text }));
}
