const API_BASE = "http://127.0.0.1:8000";

const sidebar = document.getElementById("sidebar");
const mobileMenuBtn = document.getElementById("mobile-menu-btn");
const toggleSidebarBtn = document.getElementById("toggle-sidebar-btn");
const brandHomeBtn = document.getElementById("brand-home");
const newChatBtn = document.getElementById("new-chat-btn");
const clearBtn = document.getElementById("clear-btn");
const searchChatsBtn = document.getElementById("search-chats-btn");

const navItems = document.querySelectorAll(".nav-item[data-view]");
const viewTitle = document.getElementById("view-title");
const heroState = document.getElementById("hero-state");
const chatEl = document.getElementById("chat");
const secondaryView = document.getElementById("secondary-view");

const newNotebookBtn = document.getElementById("new-notebook-btn");
const notebookList = document.getElementById("notebook-list");

const form = document.getElementById("chat-form");
const msgInput = document.getElementById("msg-input");
const modelSelect = document.getElementById("model-select");
const plusBtn = document.getElementById("plus-btn");
const plusMenu = document.getElementById("plus-menu");
const fileInput = document.getElementById("file-input");
const attachmentBar = document.getElementById("attachment-bar");
const modeBar = document.getElementById("mode-bar");
const micBtn = document.getElementById("mic-btn");
const actionBtn = document.getElementById("action-btn");
const modePills = document.querySelectorAll(".mode-pill");

let history = [];
let pendingAttachments = [];
let workspaceMode = "chat"; // "chat" | "task"
let activeTool = null; // null | "search" | "image"
let notebooks = JSON.parse(localStorage.getItem("zc_notebooks") || "[]");
let savedLibrary = JSON.parse(localStorage.getItem("zc_library") || "[]");

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function renderNotebooks() {
  if (!notebooks.length) {
    notebookList.innerHTML = `<div class="notebook-empty">All &gt;</div>`;
    return;
  }
  notebookList.innerHTML = notebooks
    .map((nb) => `<div class="notebook-empty">• ${escapeHtml(nb)}</div>`)
    .join("");
}

function showView(view) {
  navItems.forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  if (view === "chat") {
    viewTitle.textContent = "";
    secondaryView.classList.add("hidden");
    if (history.length > 0 || chatEl.children.length > 0) {
      heroState.classList.add("hidden");
      chatEl.classList.remove("hidden");
    } else {
      heroState.classList.remove("hidden");
      chatEl.classList.add("hidden");
    }
    return;
  }

  heroState.classList.add("hidden");
  chatEl.classList.add("hidden");
  secondaryView.classList.remove("hidden");
  viewTitle.textContent = view.charAt(0).toUpperCase() + view.slice(1);

  if (view === "library") {
    secondaryView.innerHTML = savedLibrary.length
      ? savedLibrary.map((item) => `<div class="msg model">${escapeHtml(item)}</div>`).join("")
      : `<div class="msg model">Library khali hai. Chat ke replies yahan save honge.</div>`;
  } else if (view === "images") {
    secondaryView.innerHTML = `<div class="msg model">Image banane ke liye niche <b>+</b> dabayein aur <b>Create image</b> select karein.</div>`;
  } else if (view === "scheduled") {
    secondaryView.innerHTML = `<div class="msg model">Yahan aap apne scheduled tasks rakh sakte hain.</div>`;
  } else if (view === "students") {
    secondaryView.innerHTML = `<div class="msg model">Students mode: Notes, quiz, aur coding help ke liye chat mein sawal poochein.</div>`;
  } else {
    secondaryView.innerHTML = `<div class="msg model">More tools jald add honge.</div>`;
  }
}

function appendMessage(role, text, imageUrl = null) {
  heroState.classList.add("hidden");
  secondaryView.classList.add("hidden");
  chatEl.classList.remove("hidden");

  const div = document.createElement("div");
  div.className = `msg ${role}`;
  if (imageUrl) {
    div.innerHTML = `<div>${escapeHtml(text)}</div><img src="${imageUrl}" alt="Generated image" style="max-width:100%;border-radius:12px;margin-top:8px;" />`;
  } else {
    div.textContent = text;
  }
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function updateModeBar() {
  if (!activeTool) {
    modeBar.classList.add("hidden");
    modeBar.textContent = "";
    return;
  }
  modeBar.classList.remove("hidden");
  modeBar.textContent = activeTool === "image"
    ? "Mode: Create Image (band karne ke liye click karein)"
    : "Mode: Google Search (band karne ke liye click karein)";
}

function updateAttachmentsUI() {
  if (!pendingAttachments.length) {
    attachmentBar.classList.add("hidden");
    attachmentBar.textContent = "";
    return;
  }
  attachmentBar.classList.remove("hidden");
  attachmentBar.textContent = "Attached: " + pendingAttachments.map((a) => a.name).join(", ");
}

function resetChat() {
  history = [];
  pendingAttachments = [];
  activeTool = null;
  chatEl.innerHTML = "";
  updateModeBar();
  updateAttachmentsUI();
  showView("chat");
}

navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    showView(btn.dataset.view);
    sidebar.classList.remove("open");
  });
});

newChatBtn.addEventListener("click", resetChat);
clearBtn.addEventListener("click", resetChat);
brandHomeBtn.addEventListener("click", () => showView("chat"));

mobileMenuBtn?.addEventListener("click", () => sidebar.classList.toggle("open"));
toggleSidebarBtn?.addEventListener("click", () => sidebar.classList.toggle("open"));

searchChatsBtn?.addEventListener("click", () => {
  const q = prompt("Chat mein kya talash karna hai?");
  if (!q) return;
  const found = history.filter((h) => h.text.toLowerCase().includes(q.toLowerCase()));
  showView("library");
  secondaryView.innerHTML = found.length
    ? found.map((f) => `<div class="msg ${f.role}">${escapeHtml(f.text)}</div>`).join("")
    : `<div class="msg model">"${escapeHtml(q)}" se mutaliq kuch nahi mila.</div>`;
});

newNotebookBtn.addEventListener("click", () => {
  const name = prompt("Nayi Notebook ka naam likhein:");
  if (!name || !name.trim()) return;
  notebooks.push(name.trim());
  localStorage.setItem("zc_notebooks", JSON.stringify(notebooks));
  renderNotebooks();
});

modePills.forEach((pill) => {
  pill.addEventListener("click", () => {
    workspaceMode = pill.dataset.mode;
    modePills.forEach((p) => p.classList.toggle("active", p === pill));
    msgInput.placeholder = workspaceMode === "task"
      ? "Describe a task for Zulqarnain ChatGPT..."
      : "Ask Zulqarnain ChatGPT";
  });
});

plusBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const isHidden = plusMenu.classList.toggle("hidden");
  plusBtn.setAttribute("aria-expanded", String(!isHidden));
});

document.addEventListener("click", (e) => {
  if (!plusMenu.contains(e.target) && e.target !== plusBtn) {
    plusMenu.classList.add("hidden");
    plusBtn.setAttribute("aria-expanded", "false");
  }
});

modeBar.addEventListener("click", () => {
  activeTool = null;
  updateModeBar();
});

plusMenu.querySelectorAll(".menu-item").forEach((item) => {
  item.addEventListener("click", () => {
    const action = item.dataset.action;
    plusMenu.classList.add("hidden");
    if (action === "upload" || action === "more-uploads") {
      fileInput.click();
    } else if (action === "search") {
      activeTool = "search";
      updateModeBar();
    } else if (action === "image") {
      activeTool = "image";
      updateModeBar();
    } else if (action === "drive") {
      alert("Google Drive integration abhi add nahi hui.");
    } else {
      alert("More tools jald available honge.");
    }
  });
});

fileInput.addEventListener("change", async () => {
  const files = Array.from(fileInput.files || []);
  for (const file of files) {
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    const base64 = String(dataUrl).split(",")[1] || "";
    pendingAttachments.push({
      name: file.name,
      mime_type: file.type || "application/octet-stream",
      data_base64: base64,
    });
  }
  fileInput.value = "";
  updateAttachmentsUI();
});

micBtn.addEventListener("click", () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    alert("Aap ka browser voice input support nahi karta.");
    return;
  }
  const recognition = new SR();
  recognition.lang = "en-US";
  recognition.onresult = (event) => {
    msgInput.value = event.results[0][0].transcript;
  };
  recognition.start();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawText = msgInput.value.trim();
  if (!rawText && pendingAttachments.length === 0) return;

  const userText = workspaceMode === "task"
    ? `[TASK MODE - Give a clear step-by-step plan]\n${rawText}`
    : rawText;

  appendMessage("user", rawText || "Sent attachment(s)");
  msgInput.value = "";
  actionBtn.disabled = true;

  try {
    if (activeTool === "image") {
      const res = await fetch(`${API_BASE}/generate-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: rawText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Image error");
      appendMessage("model", "Generated Image:", data.image_url);
      activeTool = null;
      updateModeBar();
    } else {
      const selectedModel = modelSelect.value === "auto"
        ? "gemini-3.5-flash-lite"
        : modelSelect.value;

      const res = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          history,
          attachments: pendingAttachments,
          model: selectedModel,
          google_search: activeTool === "search",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Server error");

      appendMessage("model", data.reply);
      history.push({ role: "user", text: rawText || "Attachment" });
      history.push({ role: "model", text: data.reply });

      savedLibrary.unshift(data.reply.slice(0, 180));
      localStorage.setItem("zc_library", JSON.stringify(savedLibrary.slice(0, 30)));

      pendingAttachments = [];
      updateAttachmentsUI();
    }
  } catch (err) {
    appendMessage("model", `Error: ${err.message}`);
  } finally {
    actionBtn.disabled = false;
  }
});

renderNotebooks();
showView("chat");