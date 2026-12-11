import "./style.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const environment = import.meta.env.MODE === "production" ? "Production" : "Development";

let token = sessionStorage.getItem("token") || "";
let tasks = [];
let currentWorkspace = null;
let activeFilter = "All";
let selectedTask = null;

document.getElementById("environment-label").textContent = environment;
document.getElementById("settings-environment").textContent = environment;

function showScreen(screenId) {
  document.querySelectorAll("main > section").forEach(function (screen) {
    screen.classList.add("hidden");
  });

  const screen = document.getElementById(screenId);
  if (screen) screen.classList.remove("hidden");
}

function showPage(pageId) {
  document.querySelectorAll(".app-page").forEach(function (page) {
    page.classList.add("hidden");
  });

  document.getElementById(pageId).classList.remove("hidden");

  document.querySelectorAll(".nav-button").forEach(function (button) {
    button.classList.toggle("active", button.dataset.page === pageId);
  });

  if (pageId === "analytics-page") renderAnalytics();
  if (pageId === "settings-page") renderSettings();
  if (pageId === "admin-page") renderAdmin();
  if (pageId === "users-page") renderMembers();
}

async function apiRequest(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      token = "";
      sessionStorage.removeItem("token");
      showScreen("login-screen");
    }
    throw new Error(data.message || "The request could not be completed.");
  }

  return data;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character];
  });
}

async function loadTasks() {
  const message = document.getElementById("dashboard-message");
  message.textContent = "Loading tasks...";

  try {
    const data = await apiRequest("/tasks");
    tasks = data.tasks || [];
    message.textContent = "";
    renderTasks();
    renderAnalytics();
  } catch (error) {
    message.textContent = error.message;
  }
}

function renderTasks() {
  const searchText = document.getElementById("search-input").value.trim().toLowerCase();

  const visibleTasks = tasks.filter(function (task) {
    const matchesStatus = activeFilter === "All" || task.status === activeFilter;
    const matchesSearch =
      task.title.toLowerCase().includes(searchText) ||
      (task.description || "").toLowerCase().includes(searchText);
    return matchesStatus && matchesSearch;
  });

  document.getElementById("task-count").textContent =
    `${visibleTasks.length} task${visibleTasks.length === 1 ? "" : "s"}`;

  document.getElementById("empty-message").classList.toggle("hidden", visibleTasks.length > 0);

  document.getElementById("task-list").innerHTML = visibleTasks.map(function (task) {
    return `
      <button class="task-card" type="button" data-task-id="${escapeHTML(task._id)}">
        <h3>${escapeHTML(task.title)}</h3>
        <div class="badges">
          <span class="badge">${escapeHTML(task.status)}</span>
          <span class="badge">${escapeHTML(task.priority)}</span>
        </div>
        <p>${task.dueDate ? "Due " + escapeHTML(task.dueDate.slice(0, 10)) : "No due date"}</p>
      </button>
    `;
  }).join("");

  document.querySelectorAll(".task-card").forEach(function (card) {
    card.addEventListener("click", function () {
      openTask(card.dataset.taskId);
    });
  });
}

function renderAnalytics() {
  document.getElementById("analytics-total").textContent = tasks.length;
  document.getElementById("analytics-todo").textContent =
    tasks.filter(task => task.status === "To do").length;
  document.getElementById("analytics-doing").textContent =
    tasks.filter(task => task.status === "Doing").length;
  document.getElementById("analytics-done").textContent =
    tasks.filter(task => task.status === "Done").length;
  document.getElementById("analytics-high").textContent =
    tasks.filter(task => task.priority === "High").length;
  document.getElementById("analytics-message").textContent =
    tasks.length ? "Counts update when your task list changes." : "Create tasks to see your analytics.";
}

function renderSettings() {
  let user = {};
  try {
    user = JSON.parse(sessionStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  document.getElementById("settings-name").textContent = user.name || "Not available";
  document.getElementById("settings-email").textContent = user.email || "Not available";
}

async function loadWorkspace() {
  const setup = document.getElementById("workspace-setup");
  const taskPanel = document.getElementById("task-panel");
  try {
    const result = await apiRequest("/workspaces/mine");
    currentWorkspace = result.workspace || null;
    setup.classList.toggle("hidden", Boolean(currentWorkspace));
    taskPanel.classList.toggle("hidden", !currentWorkspace);
    if (currentWorkspace) {
      document.getElementById("workspace-title").textContent = currentWorkspace.name;
      renderAdmin();
      renderMembers();
      await loadTasks();
    } else {
      document.getElementById("workspace-message").textContent = "";
    }
  } catch (error) {
    setup.classList.remove("hidden");
    taskPanel.classList.add("hidden");
    document.getElementById("workspace-message").textContent = error.message;
  }
}

function renderAdmin() {
  if (!currentWorkspace) return;
  const user = JSON.parse(sessionStorage.getItem("user") || "{}");
  const owner = currentWorkspace.owner || {};
  const isOwner = String(owner._id || owner.id || owner) === String(user.id || user._id);
  document.getElementById("admin-workspace-name").textContent = currentWorkspace.name;
  document.getElementById("admin-workspace-owner").textContent = owner.name ? `${owner.name} (${owner.email})` : "Workspace owner";
  document.getElementById("admin-workspace-role").textContent = isOwner ? "Owner / Admin" : "Member";
  document.getElementById("admin-note").textContent = isOwner
    ? "As owner, you can add or remove workspace members."
    : "Only the workspace owner can change membership.";
  document.getElementById("member-form").classList.toggle("hidden", !isOwner);
}

function renderMembers() {
  if (!currentWorkspace) return;
  const user = JSON.parse(sessionStorage.getItem("user") || "{}");
  const owner = currentWorkspace.owner || {};
  const isOwner = String(owner._id || owner.id || owner) === String(user.id || user._id);
  const members = currentWorkspace.members || [];
  const list = document.getElementById("member-list");
  list.innerHTML = members.map(member => {
    const id = member._id || member.id;
    const name = escapeHTML(member.name || "Workspace member");
    const email = escapeHTML(member.email || "");
    const ownerMark = String(id) === String(owner._id || owner.id || owner);
    return `<li class="member-row"><span class="member-avatar">${name.slice(0, 1).toUpperCase()}</span><span class="member-info"><strong>${name}${ownerMark ? " · Owner" : ""}</strong><small>${email}</small></span>${isOwner && !ownerMark ? `<button class="member-remove" type="button" data-member-id="${escapeHTML(id)}">Remove</button>` : ""}</li>`;
  }).join("") || "<li class='muted'>No workspace members yet.</li>";
  list.querySelectorAll("[data-member-id]").forEach(button => button.addEventListener("click", () => removeMember(button.dataset.memberId)));
}

async function removeMember(memberId) {
  const message = document.getElementById("members-message");
  message.textContent = "";
  try {
    const result = await apiRequest(`/workspaces/${currentWorkspace._id}/members/${memberId}`, { method: "DELETE" });
    currentWorkspace = result.workspace;
    renderMembers();
    renderAdmin();
  } catch (error) {
    message.textContent = error.message;
  }
}

document.getElementById("workspace-name").addEventListener("input", function (event) {
  document.getElementById("workspace-submit").disabled = !event.target.value.trim();
});

document.getElementById("workspace-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const button = document.getElementById("workspace-submit");
  button.disabled = true;
  button.textContent = "Creating…";
  document.getElementById("workspace-message").textContent = "";
  try {
    const result = await apiRequest("/workspaces", {
      method: "POST",
      body: JSON.stringify({ name: document.getElementById("workspace-name").value.trim() })
    });
    currentWorkspace = result.workspace;
    document.getElementById("workspace-title").textContent = currentWorkspace.name;
    document.getElementById("workspace-setup").classList.add("hidden");
    document.getElementById("task-panel").classList.remove("hidden");
    await loadTasks();
    renderAdmin();
    renderMembers();
  } catch (error) {
    document.getElementById("workspace-message").textContent = error.message;
    button.disabled = false;
  } finally {
    button.textContent = "Create Workspace";
  }
});

document.getElementById("member-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const input = document.getElementById("member-email");
  const button = document.getElementById("member-submit");
  const message = document.getElementById("members-message");
  message.textContent = "";
  button.disabled = true;
  try {
    const result = await apiRequest(`/workspaces/${currentWorkspace._id}/members`, {
      method: "POST",
      body: JSON.stringify({ email: input.value.trim() })
    });
    currentWorkspace = result.workspace;
    input.value = "";
    message.textContent = "Member added to this workspace.";
    renderMembers();
    renderAdmin();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("admin-open-users").addEventListener("click", () => showPage("users-page"));

document.getElementById("assistant-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const button = document.getElementById("assistant-submit");
  const status = document.getElementById("assistant-status");
  const resultBox = document.getElementById("assistant-result");
  status.textContent = "Working…";
  resultBox.classList.add("hidden");
  button.disabled = true;
  try {
    const result = await apiRequest("/analyse", {
      method: "POST",
      body: JSON.stringify({ text: document.getElementById("assistant-input").value.trim() })
    });
    resultBox.textContent = result.analysis;
    resultBox.classList.remove("hidden");
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

function openTask(taskId) {
  selectedTask = tasks.find(task => task._id === taskId);
  if (!selectedTask) return;

  document.getElementById("detail-title").textContent = selectedTask.title;
  document.getElementById("detail-description").textContent =
    selectedTask.description || "No description provided.";
  document.getElementById("detail-badges").innerHTML = `
    <span class="badge">${escapeHTML(selectedTask.status)}</span>
    <span class="badge">${escapeHTML(selectedTask.priority)}</span>
  `;
  document.getElementById("summary-text").textContent =
    "Click Summarise to show a short version of this task description.";
  document.getElementById("attachment-list").innerHTML = "";
  showScreen("detail-screen");
}

document.querySelectorAll(".nav-button").forEach(function (button) {
  button.addEventListener("click", function () {
    showPage(button.dataset.page);
  });
});

document.getElementById("login-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const message = document.getElementById("login-message");
  message.textContent = "Logging in...";

  try {
    const formData = new FormData(event.target);
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(formData))
    });

    token = data.token;
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("user", JSON.stringify(data.user || {}));
    document.getElementById("current-user").textContent = data.user?.name || "";
    document.getElementById("current-email").textContent = data.user?.email || "";
    document.getElementById("user-avatar").textContent = (data.user?.name || "U").slice(0, 1).toUpperCase();
    showScreen("dashboard-screen");
    showPage("tasks-page");
    loadWorkspace();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById("signup-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const signupData = Object.fromEntries(formData);
  const message = document.getElementById("signup-message");
  message.textContent = "Creating account...";

  try {
    await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(signupData)
    });

    const loginData = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: signupData.email, password: signupData.password })
    });

    token = loginData.token;
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("user", JSON.stringify(loginData.user || {}));
    document.getElementById("current-user").textContent = loginData.user?.name || "";
    document.getElementById("current-email").textContent = loginData.user?.email || "";
    document.getElementById("user-avatar").textContent = (loginData.user?.name || "U").slice(0, 1).toUpperCase();
    showScreen("dashboard-screen");
    showPage("tasks-page");
    loadWorkspace();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById("show-signup").addEventListener("click", () => showScreen("signup-screen"));
document.getElementById("show-login").addEventListener("click", () => showScreen("login-screen"));

document.getElementById("new-task-button").addEventListener("click", function () {
  document.getElementById("task-form").reset();
  document.getElementById("task-message").textContent = "";
  showScreen("create-screen");
});

document.getElementById("task-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const taskData = Object.fromEntries(formData);
  if (!taskData.dueDate) delete taskData.dueDate;

  const message = document.getElementById("task-message");
  message.textContent = "Saving task...";

  try {
    await apiRequest("/tasks", { method: "POST", body: JSON.stringify(taskData) });
    await loadTasks();
    showScreen("dashboard-screen");
    showPage("tasks-page");
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById("cancel-task").addEventListener("click", function () {
  showScreen("dashboard-screen");
  showPage("tasks-page");
});
document.getElementById("back-to-tasks").addEventListener("click", function () {
  showScreen("dashboard-screen");
  showPage("tasks-page");
});

document.querySelectorAll(".filter-button").forEach(function (button) {
  button.addEventListener("click", function () {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach(item => item.classList.toggle("active", item === button));
    renderTasks();
  });
});
document.getElementById("search-input").addEventListener("input", renderTasks);

document.getElementById("summarize-button").addEventListener("click", function () {
  document.getElementById("summary-text").textContent =
    selectedTask?.description || "This task has no description to summarise.";
});

document.getElementById("question-form").addEventListener("submit", function (event) {
  event.preventDefault();
  document.getElementById("question-answer").textContent =
    "Document Q&A is a demo placeholder. No documents or AI service are connected yet.";
});

document.getElementById("attachment-input").addEventListener("change", function (event) {
  const list = document.getElementById("attachment-list");
  Array.from(event.target.files).forEach(function (file) {
    const item = document.createElement("li");
    item.textContent = file.name;
    list.appendChild(item);
  });
});

document.getElementById("logout-button").addEventListener("click", function () {
  token = "";
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
  showScreen("login-screen");
});

document.getElementById("search-input").value = "";

if (token) {
  showScreen("dashboard-screen");
  const user = JSON.parse(sessionStorage.getItem("user") || "{}");
  document.getElementById("current-user").textContent = user.name || "";
  document.getElementById("current-email").textContent = user.email || "";
  document.getElementById("user-avatar").textContent = (user.name || "U").slice(0, 1).toUpperCase();
  showPage("tasks-page");
  loadWorkspace();
} else {
  showScreen("login-screen");
}
