
/* =====================================================
   FORGE AI — COMPLETE WEBSITE GENERATION ENGINE
   ===================================================== */

const FORGE_CONFIG = {
  model: "gemini-3-flash-preview",
  storageKey: "forgeai_api_key"
};

let projectFiles = {};
let activeFile = "";
let lastPrompt = "";
let isGenerating = false;

const $ = id => document.getElementById(id);

/* =====================================================
   NOTIFICATIONS
   ===================================================== */

function toast(message) {
  const el = $("toast");

  if (!el) {
    alert(message);
    return;
  }

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 3000);
}

function setStatus(message) {
  if ($("status")) $("status").textContent = message;
}

/* =====================================================
   API KEY MANAGEMENT — FIXED
   ===================================================== */

function getAPIKey() {
  try {
    return localStorage.getItem(FORGE_CONFIG.storageKey) || "";
  } catch (error) {
    console.error("Storage error:", error);
    return "";
  }
}

function updateAPIStatus() {
  const status = $("apiStatus");
  const key = getAPIKey();

  if (status) {
    status.textContent = key
      ? "✓ API Key Saved"
      : "API Key Required";

    status.classList.toggle("green", Boolean(key));
  }
}

function saveAPIKey(event) {
  if (event) event.preventDefault();

  const input = $("apiKey");

  if (!input) {
    toast("API key input not found.");
    return;
  }

  const key = input.value.trim();

  if (!key) {
    toast("Please enter your Gemini API key.");
    input.focus();
    return;
  }

  try {
    localStorage.setItem(FORGE_CONFIG.storageKey, key);

    const verification = localStorage.getItem(
      FORGE_CONFIG.storageKey
    );

    if (verification !== key) {
      throw new Error("API key verification failed.");
    }

    input.value = "";
    updateAPIStatus();

    toast("API key saved successfully!");

  } catch (error) {
    console.error(error);

    toast(
      "Unable to save key. Check browser storage permissions."
    );
  }
}

function removeAPIKey() {
  try {
    localStorage.removeItem(FORGE_CONFIG.storageKey);

    updateAPIStatus();

    toast("API key removed successfully.");

  } catch (error) {
    console.error(error);
    toast("Could not remove API key.");
  }
}

function setupAPIKey() {
  const saveButton = $("saveKey");

  if (saveButton) {
    saveButton.type = "button";
    saveButton.onclick = saveAPIKey;
  }

  let removeButton = $("clearKey");

  if (!removeButton && saveButton) {
    removeButton = document.createElement("button");

    removeButton.id = "clearKey";
    removeButton.type = "button";
    removeButton.className = "secondary-btn";
    removeButton.textContent = "Remove Key";

    saveButton.insertAdjacentElement(
      "afterend",
      removeButton
    );
  }

  if (removeButton) {
    removeButton.type = "button";
    removeButton.onclick = removeAPIKey;
  }

  updateAPIStatus();
}

/* =====================================================
   AI SYSTEM PROMPT
   ===================================================== */

function buildSystemPrompt(userPrompt) {

  return `
You are FORGE AI, an elite professional website creation engine.

Your mission is to create exceptionally beautiful,
premium, realistic, complete multi-file websites.

USER REQUEST:
${userPrompt}

==================================================
DESIGN QUALITY
==================================================

Never generate a basic beginner website.

Create a website that looks like it was designed
by a premium international digital agency.

Use:
- Professional art direction.
- Premium typography.
- Sophisticated spacing.
- Beautiful color palettes.
- Realistic photography.
- Cinematic hero sections.
- Elegant navigation.
- High-quality visual compositions.
- Smooth animations.
- Modern responsive layouts.
- Professional cards and grids.
- Beautiful footer designs.

Choose a visual identity that matches the business.

Do not reuse the same generic design for every prompt.

==================================================
REALISTIC PHOTOGRAPHY
==================================================

Real photographs are mandatory wherever appropriate.

Use direct image URLs from sources such as:

https://images.unsplash.com/

https://images.pexels.com/

Example:

https://images.unsplash.com/photo-1511818966892-d7d671e672a2?w=2000

Requirements:

- Use large, high-resolution photographs.
- Use relevant photographs for the business.
- Use cinematic background photography.
- Use background-image in CSS.
- Use object-fit: cover.
- Use dark gradients and overlays when appropriate.
- Use different photographs for different sections.
- Never use emoji instead of photography.
- Never use empty image placeholders.
- Never use the same image everywhere.
- Include useful alt text.

Do not claim that an image URL has been verified.
Choose appropriate direct image URLs.

==================================================
PREMIUM HERO
==================================================

Create a visually impressive hero section.

Use:
- Large cinematic photograph.
- Full-screen or spacious layout.
- Strong headline.
- Beautiful typography.
- Elegant CTA buttons.
- Gradient overlays.
- Professional navigation.
- Subtle animations.

The first screen should immediately communicate
the quality and identity of the business.

==================================================
ADVANCED DESIGN
==================================================

Use suitable techniques:

- Glassmorphism.
- Parallax.
- Layered compositions.
- Asymmetric layouts.
- Interactive cards.
- Smooth transitions.
- Hover effects.
- Scroll animations.
- Modern gradients.
- Premium shadows.
- Responsive typography.

Avoid unnecessary visual clutter.

==================================================
3D WEBSITE EXPERIENCES
==================================================

When requested or suitable, use Three.js.

Build actual interactive 3D scenes with:
- Lighting.
- Camera.
- Materials.
- Geometry.
- Animation.
- Responsive canvas.
- Mouse interaction when appropriate.

Use Three.js from a CDN.

Do not pretend a static image is a 3D experience.

==================================================
MULTI-FILE PROJECT
==================================================

Create as many files as necessary.

Example:

index.html
style.css
app.js
pages/about.html
pages/services.html
pages/contact.html
css/responsive.css
js/animations.js
js/three-scene.js

Do not limit every project to only three files.

Use proper relative paths.

Ensure all local dependencies are included.

Always include index.html.

Keep CSS in CSS files.
Keep custom JavaScript in JS files.

==================================================
FUNCTIONALITY
==================================================

Implement working:

- Navigation.
- Mobile menu.
- Buttons.
- Forms.
- Animations.
- Page links.
- Interactive elements.
- Responsive layouts.

Never create buttons that do nothing.

==================================================
OUTPUT FORMAT
==================================================

Return ONLY valid JSON.

Required structure:

{
  "files": [
    {
      "path": "index.html",
      "content": "complete HTML"
    },
    {
      "path": "style.css",
      "content": "complete CSS"
    },
    {
      "path": "app.js",
      "content": "complete JavaScript"
    }
  ]
}

Additional files are allowed.

No Markdown fences.
No explanations outside JSON.
No missing source code.
No duplicate file paths.

Before responding, check the project structure,
file references, photography, functionality and design.

If the result looks generic, improve it before returning.
`;
}

/* =====================================================
   GEMINI API CONNECTION
   ===================================================== */

async function callGemini(prompt) {

  const key = getAPIKey();

  if (!key) {
    throw new Error(
      "API key not saved. Enter and save your Gemini key."
    );
  }

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${FORGE_CONFIG.model}:generateContent?key=${encodeURIComponent(key)}`;

  const response = await fetch(endpoint, {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      contents: [{
        role: "user",
        parts: [{
          text: buildSystemPrompt(prompt)
        }]
      }],

      generationConfig: {
        temperature: 0.7,
        responseMimeType: "application/json"
      }
    })
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Invalid response from Gemini.");
  }

  if (!response.ok) {
    throw new Error(
      data?.error?.message ||
      `Gemini API error: ${response.status}`
    );
  }

  const result = data?.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("");

  if (!result) {
    throw new Error(
      "Gemini returned no website code."
    );
  }

  return result;
}

/* =====================================================
   JSON PROJECT VALIDATION
   ===================================================== */

function parseProject(raw) {

  let cleaned = raw.trim();

  cleaned = cleaned
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let result;

  try {
    result = JSON.parse(cleaned);
  } catch (error) {
    console.error("JSON parsing error:", error);
    throw new Error(
      "AI returned invalid project JSON. Try again."
    );
  }

  if (!Array.isArray(result.files)) {
    throw new Error("Project files are missing.");
  }

  const files = {};

  for (const file of result.files) {

    if (
      !file ||
      typeof file.path !== "string" ||
      typeof file.content !== "string"
    ) {
      continue;
    }

    const path = file.path
      .trim()
      .replace(/\\/g, "/");

    if (
      !path ||
      path.startsWith("/") ||
      /^[a-zA-Z]:/.test(path) ||
      path.split("/").includes("..") ||
      path.includes("\0")
    ) {
      continue;
    }

    files[path] = file.content;
  }

  if (!files["index.html"]) {
    throw new Error(
      "Generated project does not contain index.html."
    );
  }

  return files;
}

/* =====================================================
   GENERATE WEBSITE
   ===================================================== */

async function generateProject() {

  if (isGenerating) return;

  const prompt = $("prompt")?.value.trim();

  if (!prompt) {
    toast("Describe your dream website first.");
    return;
  }

  if (!getAPIKey()) {
    toast("Please save your Gemini API key first.");
    $("apiKey")?.focus();
    return;
  }

  isGenerating = true;
  lastPrompt = prompt;

  const button = $("generate");
  const regenerate = $("regenerate");

  if (button) {
    button.disabled = true;
    button.textContent = "BUILDING...";
  }

  if (regenerate) regenerate.disabled = true;

  setStatus("FORGE AI is creating your website...");

  try {

    const response = await callGemini(prompt);

    const files = parseProject(response);

    projectFiles = files;
    activeFile = "index.html";

    renderFileTree();
    displayFile(activeFile);
    renderPreview();
    updateProjectInfo();

    if ($("emptyState")) {
      $("emptyState").style.display = "none";
    }

    if ($("previewDevice")) {
      $("previewDevice").style.display = "block";
    }

    setStatus("Website generated successfully.");

    toast(
      `Success! ${Object.keys(projectFiles).length} files created.`
    );

  } catch (error) {

    console.error("FORGE ERROR:", error);

    setStatus("Generation failed.");

    toast(error.message || "Generation failed.");

  } finally {

    isGenerating = false;

    if (button) {
      button.disabled = false;
      button.textContent = "GENERATE WEBSITE";
    }

    if (regenerate) regenerate.disabled = false;
  }
}

/* =====================================================
   FILE EXPLORER
   ===================================================== */

function renderFileTree() {

  const tree = $("fileTree");

  if (!tree) return;

  tree.innerHTML = "";

  const paths = Object.keys(projectFiles).sort();

  if (!paths.length) {
    tree.innerHTML =
      '<div class="tree-empty">No project files yet.</div>';
    return;
  }

  const heading = document.createElement("div");

  heading.className = "tree-heading";
  heading.textContent = "PROJECT FILES";

  tree.appendChild(heading);

  paths.forEach(path => {

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = "📄 " + path;

    if (path === activeFile) {
      button.classList.add("active");
    }

    button.onclick = () => {
      activeFile = path;
      displayFile(path);
      renderFileTree();
    };

    tree.appendChild(button);
  });
}

/* =====================================================
   CODE VIEWER
   ===================================================== */

function displayFile(path) {

  if (!(path in projectFiles)) return;

  activeFile = path;

  if ($("codeOutput")) {
    $("codeOutput").textContent = projectFiles[path];
  }

  if ($("activeFile")) {
    $("activeFile").textContent = path;
  }

  if ($("codeLanguage")) {
    $("codeLanguage").textContent =
      path.split(".").pop().toUpperCase();
  }
}

async function copyActiveFile() {

  if (!activeFile || !(activeFile in projectFiles)) {
    toast("Select a file first.");
    return;
  }

  try {
    await navigator.clipboard.writeText(
      projectFiles[activeFile]
    );

    toast("File copied!");

  } catch {
    toast("Clipboard access unavailable.");
  }
}

/* =====================================================
   LIVE PREVIEW
   ===================================================== */

function getPreviewHTML() {

  let html = projectFiles["index.html"] || "";

  // Replace root-level local CSS links with inline CSS.

  html = html.replace(
    /<link\b([^>]*?)href\s*=\s*(["'])([^"']+\.css(?:\?[^"']*)?)\2([^>]*)>/gi,

    (match, before, quote, target) => {

      const path = target.split(/[?#]/)[0];

      if (!projectFiles[path]) return match;

      return `<style>\n${projectFiles[path]}\n</style>`;
    }
  );

  // Replace root-level local JS files with inline JavaScript.

  html = html.replace(
    /<script\b([^>]*?)src\s*=\s*(["'])([^"']+\.js(?:\?[^"']*)?)\2([^>]*)>\s*<\/script>/gi,

    (match, before, quote, target) => {

      const path = target.split(/[?#]/)[0];

      if (!projectFiles[path]) return match;

      const safeJS = projectFiles[path]
        .replace(/<\/script/gi, "<\\/script");

      return `<script>${safeJS}<\/script>`;
    }
  );

  return html;
}

function renderPreview() {

  if (!$("preview")) return;

  $("preview").srcdoc = getPreviewHTML();
}

/* =====================================================
   DEVICE SWITCHER
   ===================================================== */

function setupDevices() {

  document.querySelectorAll(".device").forEach(button => {

    button.addEventListener("click", () => {

      document.querySelectorAll(".device").forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      if ($("previewDevice")) {
        $("previewDevice").style.width =
          button.dataset.width || "100%";
      }
    });
  });
}

/* =====================================================
   PROJECT INFORMATION
   ===================================================== */

function updateProjectInfo() {

  const paths = Object.keys(projectFiles);

  const size = new Blob(
    Object.values(projectFiles)
  ).size;

  if ($("fileCount")) {
    $("fileCount").textContent = paths.length + " files";
  }

  if ($("totalSize")) {
    $("totalSize").textContent =
      size < 1024
        ? size + " B"
        : (size / 1024).toFixed(1) + " KB";
  }

  if ($("projectStatus")) {
    $("projectStatus").textContent = "Ready";
  }
}

/* =====================================================
   ZIP DOWNLOAD
   ===================================================== */

async function downloadProjectZIP() {

  if (!Object.keys(projectFiles).length) {
    toast("Generate a website first.");
    return;
  }

  if (typeof JSZip === "undefined") {
    toast("ZIP library not loaded. Check your internet.");
    return;
  }

  try {

    setStatus("Preparing project ZIP...");

    const zip = new JSZip();

    for (const [path, content] of Object.entries(projectFiles)) {
      zip.file(path, content);
    }

    const blob = await zip.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: {
        level: 6
      }
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "FORGE-AI-WEBSITE.zip";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 5000);

    setStatus("ZIP downloaded.");
    toast("Complete website downloaded!");

  } catch (error) {

    console.error(error);
    toast("ZIP download failed.");
    setStatus("Download failed.");
  }
}

/* =====================================================
   FULLSCREEN
   ===================================================== */

function openFullscreen() {

  if (!projectFiles["index.html"]) {
    toast("Generate a website first.");
    return;
  }

  const modal = $("fullscreenModal");
  const frame = $("fullscreenFrame");

  if (!modal || !frame) return;

  frame.srcdoc = getPreviewHTML();
  modal.classList.add("open");
}

function closeFullscreen() {

  if ($("fullscreenModal")) {
    $("fullscreenModal").classList.remove("open");
  }
}

/* =====================================================
   OPEN IN NEW TAB
   ===================================================== */

function openNewTab() {

  if (!projectFiles["index.html"]) {
    toast("Generate a website first.");
    return;
  }

  const blob = new Blob(
    [getPreviewHTML()],
    { type: "text/html" }
  );

  const url = URL.createObjectURL(blob);

  const newWindow = window.open(url, "_blank");

  if (!newWindow) {
    URL.revokeObjectURL(url);
    toast("Allow pop-ups to open preview.");
    return;
  }

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* =====================================================
   CLEAR PROJECT
   ===================================================== */

function clearProject() {

  if (!Object.keys(projectFiles).length) {
    toast("No project to clear.");
    return;
  }

  if (!confirm("Are you sure you want to clear this project?")) {
    return;
  }

  projectFiles = {};
  activeFile = "";

  renderFileTree();

  if ($("codeOutput")) $("codeOutput").textContent = "";

  if ($("activeFile")) {
    $("activeFile").textContent = "No file selected";
  }

  if ($("fileCount")) $("fileCount").textContent = "0 files";

  if ($("totalSize")) $("totalSize").textContent = "0 B";

  if ($("projectStatus")) {
    $("projectStatus").textContent = "Empty";
  }

  if ($("preview")) $("preview").srcdoc = "";

  if ($("previewDevice")) {
    $("previewDevice").style.display = "none";
  }

  if ($("emptyState")) {
    $("emptyState").style.display = "flex";
  }

  setStatus("Project cleared.");
  toast("Project cleared.");
}

/* =====================================================
   INITIALIZE APPLICATION
   ===================================================== */

function initializeForgeAI() {

  setupAPIKey();
  setupDevices();

  $("generate")?.addEventListener(
    "click",
    generateProject
  );

  $("regenerate")?.addEventListener(
    "click",
    () => {
      if (lastPrompt) {
        $("prompt").value = lastPrompt;
      }

      generateProject();
    }
  );

  $("copyFile")?.addEventListener(
    "click",
    copyActiveFile
  );

  $("downloadZip")?.addEventListener(
    "click",
    downloadProjectZIP
  );

  $("clearProject")?.addEventListener(
    "click",
    clearProject
  );

  $("fullscreen")?.addEventListener(
    "click",
    openFullscreen
  );

  $("closeFullscreen")?.addEventListener(
    "click",
    closeFullscreen
  );

  $("newTab")?.addEventListener(
    "click",
    openNewTab
  );

  $("prompt")?.addEventListener(
    "keydown",
    event => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === "Enter"
      ) {
        generateProject();
      }
    }
  );

  if ($("previewDevice")) {
    $("previewDevice").style.display = "none";
  }

  if ($("emptyState")) {
    $("emptyState").style.display = "flex";
  }

  renderFileTree();
  updateAPIStatus();

  setStatus("FORGE AI ready.");
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeForgeAI
  );
} else {
  initializeForgeAI();
}
