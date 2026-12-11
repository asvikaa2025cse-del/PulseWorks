// frontend/src/api.js
const API_URL = import.meta.env.VITE_API_URL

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

  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem("token");
    }
    throw new Error(data.message || "The request could not be completed.");
  }

  return data;
}

export function analyseText(text) {
  return apiRequest("/analyse", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}