// PdfCraft for Chrome — viewer page.
// Runs PdfCraft in "same-document host mode" (data-host="page" on the canvas, see
// packaging/web/README.md in storytold/pdfcraft): we fetch the PDF ourselves, hand it in with a
// `pdfcraft:open` event, and turn `pdfcraft:save` events into Chrome downloads.

// Written by the build script: the hashed file names of the bundled PdfCraft web build.
import { WEB_JS, WEB_WASM, OCR_LOADER } from "./app-files.js";

// PdfCraft finds its text-recognition worker through this tag (relative to app/viewer.html).
const ocrMeta = document.createElement("meta");
ocrMeta.name = "pdfcraft-ocr-worker";
ocrMeta.content = `./${OCR_LOADER}`;
document.head.append(ocrMeta);

const canvas = document.getElementById("pdfcraft");
const statusBox = document.getElementById("status");
const statusText = document.getElementById("status-text");
const spinner = document.getElementById("spinner");
const actions = document.getElementById("status-actions");

const params = new URLSearchParams(location.search);
const src = params.get("src");

let unsaved = false;
let ready = false;

function show(text, { busy = true, error = false } = {}) {
  statusBox.hidden = false;
  statusText.textContent = text;
  spinner.hidden = !busy;
  actions.hidden = !error;
}
function hide() { statusBox.hidden = true; }

function nameFrom(url, disposition) {
  const m = disposition && /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  if (m) { try { return decodeURIComponent(m[1]); } catch { return m[1]; } }
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    if (last) return decodeURIComponent(last);
  } catch {}
  return "document.pdf";
}

// file:// can't be fetch()ed; XHR can, when "Allow access to file URLs" is on.
function readLocal(url) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url);
    xhr.responseType = "arraybuffer";
    xhr.onload = () => (xhr.response && xhr.response.byteLength
      ? resolve(xhr.response)
      : reject(new Error("the file is empty or unreadable")));
    xhr.onerror = () => reject(new Error(
      "Chrome blocked the local file. Turn on \"Allow access to file URLs\" for PdfCraft on chrome://extensions."));
    xhr.send();
  });
}

async function load(url) {
  if (url.startsWith("file:")) {
    return { name: nameFrom(url), bytes: await readLocal(url) };
  }
  const resp = await fetch(url, { credentials: "include" });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} ${resp.statusText}`.trim());
  return { name: nameFrom(resp.url || url, resp.headers.get("content-disposition")), bytes: await resp.arrayBuffer() };
}

async function openSource() {
  if (!src) return;
  document.title = `${nameFrom(src)} — PdfCraft`;
  show(`Loading ${nameFrom(src)}…`);
  try {
    const { name, bytes } = await load(src);
    document.title = `${name} — PdfCraft`;
    const head = new Uint8Array(bytes, 0, Math.min(1024, bytes.byteLength));
    if (!String.fromCharCode(...head).includes("%PDF")) {
      throw new Error("the server didn't return a PDF (maybe a sign-in page)");
    }
    canvas.dispatchEvent(new CustomEvent("pdfcraft:open", { detail: { name, bytes } }));
    hide();
  } catch (e) {
    show(`Couldn't open ${nameFrom(src)}: ${e.message || e}`, { busy: false, error: true });
  }
}

canvas.addEventListener("pdfcraft:ready", () => {
  ready = true;
  hide();
  openSource();
});

canvas.addEventListener("pdfcraft:save", async (event) => {
  const { name, saveAs, bytes } = event.detail;
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  try {
    await chrome.downloads.download({
      url: blobUrl,
      filename: (name || "document.pdf").replace(/[\\/:*?"<>|]+/g, "_"),
      saveAs: !!saveAs,
      conflictAction: "uniquify",
    });
  } catch (e) {
    alert(`PdfCraft couldn't save ${name}: ${e.message || e}`);
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  }
});

canvas.addEventListener("pdfcraft:dirty", (event) => { unsaved = !!event.detail?.dirty; });

canvas.addEventListener("pdfcraft:failed", (event) => {
  show(`PdfCraft couldn't start: ${event.detail?.error || "unknown error"}`, { busy: false, error: !!src });
});

addEventListener("beforeunload", (e) => { if (unsaved) { e.preventDefault(); e.returnValue = ""; } });

document.getElementById("retry").addEventListener("click", () => (ready ? openSource() : location.reload()));
document.getElementById("chrome-viewer").addEventListener("click", async () => {
  if (!src) return;
  await chrome.runtime.sendMessage({ type: "bypass-and-open", url: src });
  location.replace(src);
});

if (src) show(`Starting PdfCraft…`);
try {
  const { default: init } = await import(`./app/${WEB_JS}`);
  await init({ module_or_path: new URL(`./app/${WEB_WASM}`, import.meta.url) });
} catch (e) {
  console.error(e);
  show(`PdfCraft couldn't start: ${e.message || e}`, { busy: false, error: !!src });
}
