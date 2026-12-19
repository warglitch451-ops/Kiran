
/* =====================================================
   FORGE AI — MULTI FILE WEBSITE GENERATION ENGINE
   ===================================================== */

const MODEL = "gemini-3-flash-preview";
const API_URL =
  `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

let projectFiles = {};
let activeFile = "";
let lastPrompt = "";
let previewURL = null;
let fullscreenURL = null;
let isGenerating = false;

const $ = id => document.getElementById(id);

const apiKeyInput = $("apiKey");
const promptInput = $("prompt");
const generateBtn = $("generate");
const regenerateBtn = $("regenerate");
const previewFrame = $("preview");
const codeOutput = $("codeOutput");
const fileTree = $("fileTree");

/* =====================================================
   UTILITIES
   ===================================================== */

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function setStatus(message) {
  const status = $("status");
  if (status) status.textContent = message;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function getAPIKey() {
  return localStorage.getItem("forgeai_api_key") || "";
}

function getFileSize(files) {
  return Object.values(files).reduce(
    (total, content) => total + new Blob([content]).size,
    0
  );
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

/* =====================================================
   API KEY MANAGEMENT
   ===================================================== */

function updateAPIStatus() {
  const status = $("apiStatus");
  const key = getAPIKey();

  if (status) {
    status.textContent = key ? "API key saved" : "API key required";
    status.classList.toggle("green", !!key);
  }
}

function saveAPIKey() {
  const key = apiKeyInput.value.trim();

  if (!key) {
    showToast("Enter your Gemini API key first.");
    return;
  }

  localStorage.setItem("forgeai_api_key", key);
  apiKeyInput.value = "";
  updateAPIStatus();
  showToast("API key saved in this browser.");
}

function removeAPIKey() {
  localStorage.removeItem("forgeai_api_key");
  apiKeyInput.value = "";
  updateAPIStatus();
  showToast("API key removed.");
}

function setupAPIKey() {
  const saveButton = $("saveKey");

  if (saveButton) {
    saveButton.addEventListener("click", saveAPIKey);
  }

  // Add a remove button without requiring another HTML edit.
  if (saveButton && !$("clearKey")) {
    const removeButton = document.createElement("button");
    removeButton.id = "clearKey";
    removeButton.className = "secondary-btn";
    removeButton.textContent = "Remove";
    removeButton.type = "button";
    removeButton.addEventListener("click", removeAPIKey);
    saveButton.insertAdjacentElement("afterend", removeButton);
  }

  updateAPIStatus();
}

/* =====================================================
   AI GENERATION INSTRUCTIONS
   ===================================================== */

function buildSystemPrompt(userPrompt) {
  return `
You are FORGE AI, a premium professional website development engine.

Your job is to create complete, impressive, production-oriented,
multi-file website projects.

USER REQUEST:
${userPrompt}

MANDATORY OUTPUT:

Return ONLY valid JSON. Do not use Markdown code fences.
Do not write explanations outside the JSON.

Use this exact structure:

{
  "files": [
    {
      "path": "index.html",
      "content": "complete HTML source"
    },
    {
      "path": "style.css",
      "content": "complete CSS source"
    },
    {
      "path": "app.js",
      "content": "complete JavaScript source"
    }
  ]
}

PROJECT REQUIREMENTS:

1. Create a real multi-file project, not a single HTML document.
2. Always include index.html, style.css and app.js.
3. Create additional HTML pages when the request needs them.
4. Put all website styling in CSS files.
5. Put all custom JavaScript in JavaScript files.
6. Use correct relative file paths.
7. Connect CSS and JavaScript correctly from HTML.
8. Make all navigation links point to actual pages or sections.
9. Make the website responsive on mobile, tablet and desktop.
10. Build complete sections, not empty placeholders.
11. Include working buttons, menus, forms and interactions.
12. Use professional typography, spacing, colors and visual hierarchy.
13. Use modern layouts, polished animations and hover effects.
14. When suitable, use Three.js for interactive 3D experiences.
15. When using Three.js, load it from a reliable CDN and create
    responsive canvas experiences with appropriate fallbacks.
16. Use realistic image URLs from suitable image providers
    such as Unsplash when relevant. Do not invent local image files.
17. Use semantic HTML and accessible labels.
18. Avoid broken links and missing local dependencies.
19. Never place CSS inside HTML style tags.
20. Never place custom JavaScript inside HTML script tags.
21. Keep code readable and properly structured.

For a typical professional project, consider creating:
- index.html
- style.css
- app.js
- pages/about.html
- pages/services.html
- pages/contact.html
- assets/README.txt

Only create additional files when useful.

The output must be valid JSON with escaped newlines and quotes.
Every file must contain its complete source code.
`;
}

/* =====================================================
   GEMINI API
   ===================================================== */

async function callGemini(userPrompt) {
  const key = getAPIKey();

  if (!key) {
    throw new Error("Please save your Gemini API key first.");
  }

  const response = await fetch(`${API_URL}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [{
        role: "user",
        parts: [{
          text: buildSystemPrompt(userPrompt)
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: "application/json"
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    const message =
      data?.error?.message || `Gemini request failed (${response.status})`;
    throw new Error(message);
  }

  const result = data?.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("");

  if (!result) {
    throw new Error("Gemini returned an empty response.");
  }

  return result;
}

/* =====================================================
   PARSE AND VALIDATE PROJECT
   ===================================================== */

function parseProject(raw) {
  let text = raw.trim();

  text = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let parsed;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("AI returned invalid JSON. Please regenerate.");
  }

  if (!parsed || !Array.isArray(parsed.files)) {
    throw new Error("Project files were not found in AI response.");
  }

  const files = {};

  for (const file of parsed.files) {
    if (
      !file ||
      typeof file.path !== "string" ||
      typeof file.content !== "string"
    ) {
      continue;
    }

    const path = file.path.trim().replace(/\\/g, "/");

    if (
      !path ||
      path.startsWith("/") ||
      /^[a-zA-Z]:/.test(path) ||
      path.split("/").includes("..") ||
      path.includes("\0")
    ) {
      continue;
    }

    if (path.endsWith("/")) continue;

    files[path] = file.content;
  }

  if (!files["index.html"]) {
    throw new Error("The generated project must include index.html.");
  }

  return files;
}

/* =====================================================
   PROJECT GENERATION
   ===================================================== */

async function generateProject() {
  if (isGenerating) return;

  const prompt = promptInput.value.trim();

  if (!prompt) {
    showToast("Describe the website you want to build.");
    return;
  }

  if (!getAPIKey()) {
    showToast("Save your Gemini API key first.");
    apiKeyInput.focus();
    return;
  }

  isGenerating = true;
  lastPrompt = prompt;

  generateBtn.disabled = true;
  if (regenerateBtn) regenerateBtn.disabled = true;

  setStatus("ForgeAI is building your project...");
  showToast("Website generation started.");

  try {
    const raw = await callGemini(prompt);
    const files = parseProject(raw);

    projectFiles = files;
    activeFile = "index.html";

    renderFileTree();
    displayFile(activeFile);
    renderPreview();
    updateProjectInfo();

    $("emptyState")?.setAttribute("hidden", "");
    if ($("previewDevice")) {
      $("previewDevice").style.display = "block";
    }

    setStatus("Project generated successfully.");
    showToast(`Generated ${Object.keys(files).length} files.`);
  } catch (error) {
    console.error("ForgeAI error:", error);
    setStatus("Generation failed.");
    showToast(error.message || "Something went wrong.");
  } finally {
    isGenerating = false;
    generateBtn.disabled = false;
    if (regenerateBtn) regenerateBtn.disabled = false;
  }
}

/* =====================================================
   FILE TREE
   ===================================================== */

function renderFileTree() {
  fileTree.innerHTML = "";

  const paths = Object.keys(projectFiles).sort();

  if (!paths.length) {
    fileTree.innerHTML =
      '<div class="tree-empty">Your project files will appear here.</div>';
    return;
  }

  const heading = document.createElement("div");
  heading.className = "tree-heading";
  heading.textContent = "PROJECT FILES";
  fileTree.appendChild(heading);

  paths.forEach(path => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "📄 " + path;
    button.className = path === activeFile ? "active" : "";

    button.addEventListener("click", () => {
      activeFile = path;
      displayFile(path);
      renderFileTree();
    });

    fileTree.appendChild(button);
  });
}

/* =====================================================
   CODE EDITOR
   ===================================================== */

function getLanguage(path) {
  const extension = path.split(".").pop().toLowerCase();

  const languages = {
    html: "HTML",
    css: "CSS",
    js: "JAVASCRIPT",
    json: "JSON",
    svg: "SVG",
    txt: "TEXT",
    md: "MARKDOWN"
  };

  return languages[extension] || extension.toUpperCase();
}

function displayFile(path) {
  if (!(path in projectFiles)) return;

  activeFile = path;
  codeOutput.textContent = projectFiles[path];

  if ($("activeFile")) {
    $("activeFile").textContent = path;
  }

  if ($("codeLanguage")) {
    $("codeLanguage").textContent = getLanguage(path);
  }

  renderFileTree();
}

function copyActiveFile() {
  if (!activeFile || !(activeFile in projectFiles)) {
    showToast("No file selected.");
    return;
  }

  navigator.clipboard.writeText(projectFiles[activeFile])
    .then(() => showToast("File copied."))
    .catch(() => showToast("Clipboard permission unavailable."));
}

/* =====================================================
   MULTI-FILE LIVE PREVIEW
   ===================================================== */

function resolveLocalPath(basePath, target) {
  if (!target || target.startsWith("#")) return null;

  if (
    /^(https?:|data:|blob:|mailto:|tel:|javascript:|\/\/)/i.test(target)
  ) {
    return null;
  }

  const cleanTarget = target.split(/[?#]/)[0];

  if (!cleanTarget) return null;

  const combined = cleanTarget.startsWith("/")
    ? cleanTarget.slice(1)
    : basePath + cleanTarget;

  const parts = [];

  for (const part of combined.split("/")) {
    if (!part || part === ".") continue;

    if (part === "..") {
      parts.pop();
    } else {
      parts.push(part);
    }
  }

  return parts.join("/");
}

function getPreviewHTML() {
  let html = projectFiles["index.html"] || "";

  // Inline local CSS so the preview works inside srcdoc.
  html = html.replace(
    /<link\b([^>]*?)href\s*=\s*(["'])([^"']+\.css(?:\?[^"']*)?)\2([^>]*)>/gi,
    (match, before, quote, target, after) => {
      const path = resolveLocalPath("", target);
      if (!path || !(path in projectFiles)) return match;

      return `<style>\n${projectFiles[path]}\n</style>`;
    }
  );

  // Inline local JavaScript.
  html = html.replace(
    /<script\b([^>]*?)src\s*=\s*(["'])([^"']+\.js(?:\?[^"']*)?)\2([^>]*)>\s*<\/script>/gi,
    (match, before, quote, target, after) => {
      const path = resolveLocalPath("", target);
      if (!path || !(path in projectFiles)) return match;

      const safeJS = projectFiles[path].replace(/<\/script/gi, "<\\/script");

      return `<script>${safeJS}<\/script>`;
    }
  );

  // Add a basic base URL for external resources.
  if (!/<base\b/i.test(html)) {
    html = html.replace(
      /<head([^>]*)>/i,
      '<head$1><base target="_self">'
    );
  }

  return html;
}

function renderPreview() {
  if (!projectFiles["index.html"]) return;

  previewFrame.srcdoc = getPreviewHTML();
}

function updatePreviewWidth(width) {
  const device = $("previewDevice");
  if (!device) return;

  device.style.width = width;
}

/* =====================================================
   DEVICE SWITCHER
   ===================================================== */

function setupDeviceSwitcher() {
  document.querySelectorAll(".device").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".device").forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");
      updatePreviewWidth(button.dataset.width || "100%");
    });
  });
}

/* =====================================================
   ZIP DOWNLOAD
   ===================================================== */

async function downloadProjectZIP() {
  if (!Object.keys(projectFiles).length) {
    showToast("Generate a project first.");
    return;
  }

  if (typeof JSZip === "undefined") {
    showToast("ZIP library failed to load. Check your internet.");
    return;
  }

  const zip = new JSZip();

  Object.entries(projectFiles).forEach(([path, content]) => {
    zip.file(path, content);
  });

  try {
    setStatus("Preparing ZIP download...");

    const blob = await zip.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 6 }
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "forgeai-website.zip";
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 3000);

    setStatus("ZIP downloaded.");
    showToast("Complete website ZIP downloaded.");
  } catch (error) {
    console.error(error);
    showToast("Could not create ZIP file.");
    setStatus("ZIP export failed.");
  }
}

/* =====================================================
   FULLSCREEN PREVIEW
   ===================================================== */

function openFullscreen() {
  if (!projectFiles["index.html"]) {
    showToast("Generate a website first.");
    return;
  }

  const modal = $("fullscreenModal");
  const frame = $("fullscreenFrame");

  if (!modal || !frame) return;

  frame.srcdoc = getPreviewHTML();
  modal.classList.add("open");
}

function closeFullscreen() {
  $("fullscreenModal")?.classList.remove("open");
}

/* =====================================================
   OPEN PREVIEW IN NEW TAB
   ===================================================== */

function openNewTab() {
  if (!projectFiles["index.html"]) {
    showToast("Generate a website first.");
    return;
  }

  const blob = new Blob([getPreviewHTML()], {
    type: "text/html"
  });

  const url = URL.createObjectURL(blob);
  const newWindow = window.open(url, "_blank");

  if (!newWindow) {
    URL.revokeObjectURL(url);
    showToast("Allow pop-ups to open the preview.");
    return;
  }

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* =====================================================
   PROJECT INFORMATION
   ===================================================== */

function updateProjectInfo() {
  const paths = Object.keys(projectFiles);
  const size = getFileSize(projectFiles);

  if ($("fileCount")) {
    $("fileCount").textContent = paths.length + " files";
  }

  if ($("totalSize")) {
    $("totalSize").textContent = formatSize(size);
  }

  if ($("projectStatus")) {
    $("projectStatus").textContent = "Ready";
  }
}

/* =====================================================
   CLEAR PROJECT
   ===================================================== */

function clearProject() {
  if (!Object.keys(projectFiles).length) {
    showToast("No project to clear.");
    return;
  }

  if (!confirm("Clear the current project?")) return;

  projectFiles = {};
  activeFile = "";

  fileTree.innerHTML =
    '<div class="tree-empty">Your project files will appear here.</div>';

  codeOutput.textContent = "";

  if ($("activeFile")) $("activeFile").textContent = "No file selected";
  if ($("fileCount")) $("fileCount").textContent = "0 files";
  if ($("totalSize")) $("totalSize").textContent = "0 B";
  if ($("projectStatus")) $("projectStatus").textContent = "Empty";

  previewFrame.srcdoc = "";

  $("previewDevice").style.display = "none";
  $("emptyState")?.removeAttribute("hidden");

  setStatus("Project cleared.");
  showToast("Project cleared.");
}

/* =====================================================
   EVENT LISTENERS
   ===================================================== */

function setupEvents() {
  generateBtn.addEventListener("click", generateProject);

  if (regenerateBtn) {
    regenerateBtn.addEventListener("click", () => {
      if (lastPrompt) {
        promptInput.value = lastPrompt;
        generateProject();
      } else {
        generateProject();
      }
    });
  }

  $("copyFile")?.addEventListener("click", copyActiveFile);
  $("downloadZip")?.addEventListener("click", downloadProjectZIP);
  $("clearProject")?.addEventListener("click", clearProject);

  $("fullscreen")?.addEventListener("click", openFullscreen);
  $("closeFullscreen")?.addEventListener("click", closeFullscreen);
  $("newTab")?.addEventListener("click", openNewTab);

  promptInput.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      generateProject();
    }
  });
}

/* =====================================================
   INITIALIZATION
   ===================================================== */

function initializeForgeAI() {
  setupAPIKey();
  setupDeviceSwitcher();
  setupEvents();

  if ($("previewDevice")) {
    $("previewDevice").style.display = "none";
  }

  if ($("emptyState")) {
    $("emptyState").removeAttribute("hidden");
  }

  renderFileTree();
  setStatus("Ready to build.");
}

document.addEventListener("DOMContentLoaded", initializeForgeAI);
