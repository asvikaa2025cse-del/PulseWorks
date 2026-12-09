import {
  addWorkspaceMember,
  askWorkspaceAI,
  connectWorkspaceSocket,
  createWorkspace,
  joinWorkspace,
  listWorkspaces,
  sendWorkspaceMessage,
} from "./workspace-ai.js";

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[character]);
}

// Mount in a page element, e.g. mountWorkspacePanel(document.querySelector("#workspace-area"));
export async function mountWorkspacePanel(root) {
  if (!root) throw new Error("Workspace panel needs a container element.");

  root.innerHTML = `
    <section class="workspace-panel">
      <h2>Your workspaces</h2>
      <form id="create-workspace-form">
        <input name="name" maxlength="100" placeholder="New workspace name" required />
        <button>Create workspace</button>
      </form>
      <label for="workspace-picker">Choose a workspace</label>
      <select id="workspace-picker"><option value="">Loading workspaces…</option></select>
      <form id="invite-member-form">
        <input name="email" type="email" placeholder="Member's account email" required />
        <button>Add member</button>
      </form>
      <p id="workspace-status" role="status"></p>
      <section>
        <h3>Workspace AI</h3>
        <form id="workspace-ai-form">
          <textarea name="message" maxlength="4000" placeholder="Ask for help planning or organizing work…" required></textarea>
          <button>Ask Gemini</button>
        </form>
        <p id="workspace-ai-reply" aria-live="polite"></p>
      </section>
      <section>
        <h3>Live workspace messages</h3>
        <div id="workspace-live-messages" aria-live="polite"></div>
        <form id="workspace-message-form">
          <input name="text" maxlength="2000" placeholder="Send a live message to this workspace" required />
          <button>Send</button>
        </form>
      </section>
    </section>`;

  const picker = root.querySelector("#workspace-picker");
  const status = root.querySelector("#workspace-status");
  const liveMessages = root.querySelector("#workspace-live-messages");
  let currentWorkspaceId = "";
  let socket;

  function showStatus(text) { status.textContent = text; }

  async function refreshWorkspaces(selectId = "") {
    const { workspaces } = await listWorkspaces();
    picker.innerHTML = workspaces.length
      ? workspaces.map(workspace => `<option value="${escapeHTML(workspace._id)}">${escapeHTML(workspace.name)}</option>`).join("")
      : '<option value="">Create a workspace to get started</option>';
    if (selectId) picker.value = selectId;
    await selectWorkspace(picker.value);
  }

  async function selectWorkspace(workspaceId) {
    currentWorkspaceId = workspaceId;
    liveMessages.replaceChildren();
    if (!workspaceId) return;
    if (socket) socket.close();
    try {
      socket = connectWorkspaceSocket(event => {
        if (event.type === "connected") joinWorkspace(socket, currentWorkspaceId);
        if (event.type === "joined_workspace") showStatus("Live connection ready.");
        if (event.type === "workspace_message") {
          const row = document.createElement("p");
          row.textContent = event.text;
          liveMessages.append(row);
        }
        if (event.type === "error") showStatus(event.message);
      });
    } catch (error) {
      showStatus(error.message);
    }
  }

  picker.addEventListener("change", () => selectWorkspace(picker.value));

  root.querySelector("#create-workspace-form").addEventListener("submit", async event => {
    event.preventDefault();
    try {
      const form = new FormData(event.currentTarget);
      const { workspace } = await createWorkspace(form.get("name"));
      event.currentTarget.reset();
      await refreshWorkspaces(workspace._id);
      showStatus("Workspace created.");
    } catch (error) { showStatus(error.message); }
  });

  root.querySelector("#invite-member-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentWorkspaceId) return showStatus("Choose a workspace first.");
    try {
      const form = new FormData(event.currentTarget);
      const result = await addWorkspaceMember(currentWorkspaceId, form.get("email"));
      event.currentTarget.reset();
      showStatus(result.message);
    } catch (error) { showStatus(error.message); }
  });

  root.querySelector("#workspace-ai-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentWorkspaceId) return showStatus("Create or choose a workspace first.");
    const output = root.querySelector("#workspace-ai-reply");
    output.textContent = "Gemini is thinking…";
    try {
      const form = new FormData(event.currentTarget);
      const { reply } = await askWorkspaceAI(currentWorkspaceId, form.get("message"));
      output.textContent = reply;
    } catch (error) { output.textContent = error.message; }
  });

  root.querySelector("#workspace-message-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!currentWorkspaceId || !socket || socket.readyState !== WebSocket.OPEN) {
      return showStatus("Wait for the live connection, then send your message.");
    }
    const form = new FormData(event.currentTarget);
    sendWorkspaceMessage(socket, currentWorkspaceId, form.get("text"));
    event.currentTarget.reset();
  });

  try { await refreshWorkspaces(); }
  catch (error) { showStatus(error.message); picker.innerHTML = '<option value="">Could not load workspaces</option>'; }
}
