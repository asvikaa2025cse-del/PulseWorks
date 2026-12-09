import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const STATUSES = ["All", "To do", "Doing", "Done"];

function readToken() {
  return sessionStorage.getItem("token") || "";
}

async function request(path, { token = readToken(), ...options } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");
      window.location.assign("/login");
    }
    throw new Error(data.message || "That request could not be completed.");
  }
  return data;
}

function AuthPage({ signup = false, onAuthenticated }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      if (signup) {
        await request("/auth/register", {
          token: "",
          method: "POST",
          body: JSON.stringify(form),
        });
      }
      const result = await request("/auth/login", {
        token: "",
        method: "POST",
        body: JSON.stringify({ email: form.email, password: form.password }),
      });
      sessionStorage.setItem("token", result.token);
      sessionStorage.setItem("user", JSON.stringify(result.user || {}));
      onAuthenticated(true);
      navigate("/tasks", { replace: true });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-wrap">
    <section className="auth-card panel">
      <p className="eyebrow">YOUR TEAM WORKSPACE</p>
      <h1>{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="muted">{signup ? "Create an account to start organizing your work." : "Log in to continue to your tasks."}</p>
      <form onSubmit={submit}>
        {signup && <label>Name<input autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>}
        <label>Email<input type="email" autoComplete="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Password<input type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required /></label>
        {signup && <small>Use at least 8 characters.</small>}
        {message && <p className="message" role="alert">{message}</p>}
        <button className="primary-button full-button" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
      </form>
      <p className="auth-switch">{signup ? "Already have an account?" : "New to PulseWorks?"} <button className="text-button" onClick={() => navigate(signup ? "/login" : "/signup")}>{signup ? "Log in" : "Sign up"}</button></p>
    </section>
  </main>;
}

function TaskCard({ task, onOpen }) {
  const due = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "No due date";
  return <button className="task-card" onClick={() => onOpen(task)}>
    <div className="task-card-top"><span className={`priority-dot priority-${task.priority?.toLowerCase() || "medium"}`} /> <span>{task.priority || "Medium"} priority</span></div>
    <h3>{task.title}</h3>
    <p className="task-description">{task.description || "No description added."}</p>
    <div className="task-card-bottom"><span className={`status-pill status-${task.status?.toLowerCase().replaceAll(" ", "-")}`}>{task.status}</span><span>{due}</span></div>
  </button>;
}

function Dashboard({ onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [taskForm, setTaskForm] = useState({ title: "", description: "", status: "To do", priority: "Medium", dueDate: "" });
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const user = JSON.parse(sessionStorage.getItem("user") || "null");

  async function loadTasks() {
    setMessage("Loading tasks…");
    try {
      const result = await request("/tasks");
      setTasks(Array.isArray(result.tasks) ? result.tasks : []);
      setMessage("");
    } catch (error) { setMessage(error.message); }
  }
  async function loadWorkspace() {
    try {
      const result = await request("/workspaces/mine");
      setWorkspace(result.workspace || null);
    } catch (error) { setMessage(error.message); }
  }
  useEffect(() => { loadWorkspace(); }, []);
  useEffect(() => { if (workspace) loadTasks(); }, [workspace]);

  async function createWorkspace(event) {
    event.preventDefault();
    setWorkspaceBusy(true);
    setMessage("");
    try {
      const result = await request("/workspaces", {
        method: "POST",
        body: JSON.stringify({ name: workspaceName }),
      });
      setWorkspace(result.workspace);
    } catch (error) { setMessage(error.message); }
    finally { setWorkspaceBusy(false); }
  }

  const visible = useMemo(() => tasks.filter(task =>
    (filter === "All" || task.status === filter) &&
    `${task.title} ${task.description || ""}`.toLowerCase().includes(search.toLowerCase())
  ), [tasks, filter, search]);

  async function createTask(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await request("/tasks", { method: "POST", body: JSON.stringify({ ...taskForm, dueDate: taskForm.dueDate || null }) });
      setTaskForm({ title: "", description: "", status: "To do", priority: "Medium", dueDate: "" });
      setShowForm(false);
      await loadTasks();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function updateStatus(task, status) {
    try {
      await request(`/tasks/${task._id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setSelected(null);
      await loadTasks();
    } catch (error) { setMessage(error.message); }
  }

  return <div className="workspace">
    <header className="app-header">
      <a className="brand" href="/tasks" onClick={e => e.preventDefault()}><span className="brand-mark">PW</span><span className="brand-copy"><strong>PulseWorks</strong><small>AI Workspace</small></span></a>
      <label className="top-search"><span>⌕</span><input aria-label="Search tasks" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks..." /></label>
      <div className="header-actions"><button className="icon-button" aria-label="Notifications">♧</button><span className="user-avatar">{(user?.name || "U").slice(0, 1).toUpperCase()}</span><span className="account-label"><strong>{user?.name || "User"}</strong><small>{user?.email || ""}</small></span><button className="secondary-button" onClick={onLogout}>Log out</button></div>
    </header>
    <div className="workspace-layout">
      <aside className="sidebar">
        <button className="nav-link active"><span>▤</span> Tasks</button>
        <button className="nav-link" onClick={() => setMessage("Analytics is coming soon.")}><span>▥</span> Analytics</button>
        <button className="nav-link" onClick={() => setMessage("Settings is coming soon.")}><span>⚙</span> Settings</button>
        <button className="nav-link" onClick={() => setMessage("Admin tools are coming soon.")}><span>♢</span> Admin</button>
        <button className="nav-link" onClick={() => setMessage("AI Assistant is coming soon.")}><span>☼</span> AI Assistant</button>
        <button className="nav-link" onClick={() => setMessage("User management is coming soon.")}><span>♙</span> Users</button>
      </aside>
      <main className="main-content">
        <div className="welcome-row"><div><p className="eyebrow">Workspace dashboard</p><h1>Tasks</h1></div>{workspace && <button className="primary-button" onClick={() => setShowForm(value => !value)}>{showForm ? "Close form" : "+ New task"}</button>}</div>
        {!workspace ? <section className="panel workspace-create-card"><h2>Create a workspace</h2><p className="muted">Create a workspace before adding tasks.</p><form onSubmit={createWorkspace}><label htmlFor="workspace-name">Workspace name</label><div className="workspace-create-row"><input id="workspace-name" value={workspaceName} maxLength={100} onChange={e => setWorkspaceName(e.target.value)} placeholder="e.g. Product team" required /><button className="primary-button" disabled={workspaceBusy || !workspaceName.trim()}>{workspaceBusy ? "Creating…" : "Create Workspace"}</button></div>{message && <p className="message" role="alert">{message}</p>}</form></section> : <>
        <div className="summary-row"><div className="summary-card panel"><span className="summary-icon blue">▦</span><div><small>Total tasks</small><strong>{tasks.length}</strong></div></div><div className="summary-card panel"><span className="summary-icon amber">◷</span><div><small>In progress</small><strong>{tasks.filter(t => t.status === "Doing").length}</strong></div></div><div className="summary-card panel"><span className="summary-icon green">✓</span><div><small>Completed</small><strong>{tasks.filter(t => t.status === "Done").length}</strong></div></div></div>
        {showForm && <section className="panel create-panel"><div className="section-heading"><div><p className="eyebrow">TASK BOARD</p><h2>Create a task</h2></div></div><form className="task-form" onSubmit={createTask}><label>Task title<input value={taskForm.title} minLength={3} maxLength={120} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} required placeholder="e.g. Prepare project demo" /></label><label>Description<textarea value={taskForm.description} maxLength={2000} rows={3} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} placeholder="What needs to get done?" /></label><div className="form-row"><label>Status<select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}><option>To do</option><option>Doing</option><option>Done</option></select></label><label>Priority<select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label><label>Due date<input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} /></label></div>{message && <p className="message" role="alert">{message}</p>}<div className="form-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save task"}</button></div></form></section>}
        <section className="panel board-panel"><div className="board-heading"><div><h2>Tasks</h2><p className="muted">{visible.length} {visible.length === 1 ? "task" : "tasks"} shown</p></div><label className="search-box"><span>⌕</span><input aria-label="Search tasks" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks" /></label></div><div className="filter-row" aria-label="Filter tasks by status">{STATUSES.map(status => <button key={status} className={`filter-chip ${filter === status ? "selected" : ""}`} onClick={() => setFilter(status)}>{status}{status === "All" && <span>{tasks.length}</span>}</button>)}</div>{message && !showForm && <p className="message" role="status">{message}</p>}{visible.length ? <div className="task-grid">{visible.map(task => <TaskCard key={task._id} task={task} onOpen={setSelected} />)}</div> : <div className="empty-state"><div className="empty-icon">▦</div><h3>{tasks.length ? "No tasks match this view" : "Your task board is clear"}</h3><p>{tasks.length ? "Try another status or search term." : "Create your first task to get started."}</p>{!tasks.length && <button className="primary-button" onClick={() => setShowForm(true)}>+ Create your first task</button>}</div>}</section>
        </>}
      </main>
    </div>
    {selected && <div className="modal-backdrop" role="presentation" onClick={() => setSelected(null)}><section className="panel task-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)} aria-label="Close">×</button><p className="eyebrow">TASK DETAILS</p><h2 id="modal-title">{selected.title}</h2><p className="muted">{selected.description || "No description added."}</p><p><strong>Priority:</strong> {selected.priority} &nbsp; <strong>Status:</strong> {selected.status}</p><label>Update status<select value={selected.status} onChange={e => updateStatus(selected, e.target.value)}><option>To do</option><option>Doing</option><option>Done</option></select></label><button className="secondary-button modal-done" onClick={() => setSelected(null)}>Done</button></section></div>}
  </div>;
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(Boolean(readToken()));
  const navigate = useNavigate();
  function logout() { sessionStorage.removeItem("token"); sessionStorage.removeItem("user"); setAuthenticated(false); navigate("/login", { replace: true }); }
  return <Routes>
    <Route path="/" element={<Navigate to={authenticated ? "/tasks" : "/login"} replace />} />
    <Route path="/login" element={authenticated ? <Navigate to="/tasks" replace /> : <AuthPage onAuthenticated={setAuthenticated} />} />
    <Route path="/signup" element={authenticated ? <Navigate to="/tasks" replace /> : <AuthPage signup onAuthenticated={setAuthenticated} />} />
    <Route path="/tasks" element={authenticated ? <Dashboard onLogout={logout} /> : <Navigate to="/login" replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
