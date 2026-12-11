// PdfCraft for Chrome — service worker.
// Sends PDFs to the bundled PdfCraft viewer: automatically (when enabled), from the
// context menu, or from the toolbar popup.

const VIEWER = chrome.runtime.getURL("app/viewer.html");
const DEFAULTS = { autoOpen: true };

export function viewerUrl(src) {
  return src ? `${VIEWER}?src=${encodeURIComponent(src)}` : VIEWER;
}

async function settings() {
  return { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
}

// URLs the user chose to view in Chrome's own viewer ("Open in Chrome's viewer").
async function takeBypass(url) {
  const { bypass = [] } = await chrome.storage.session.get("bypass");
  const i = bypass.indexOf(url);
  if (i === -1) return false;
  bypass.splice(i, 1);
  await chrome.storage.session.set({ bypass });
  return true;
}

async function redirect(tabId, url) {
  if (tabId < 0) return;
  if (!(await settings()).autoOpen) return;
  if (await takeBypass(url)) return;
  chrome.tabs.update(tabId, { url: viewerUrl(url) });
}

function header(headers, name) {
  const h = headers?.find((x) => x.name.toLowerCase() === name);
  return h ? h.value.toLowerCase() : "";
}

// http(s): detect PDFs by Content-Type, so URLs without ".pdf" are caught too.
chrome.webRequest.onHeadersReceived.addListener(
  (d) => {
    if (d.method !== "GET" || d.statusCode < 200 || d.statusCode >= 300) return;
    const type = header(d.responseHeaders, "content-type");
    const isPdf =
      type.startsWith("application/pdf") ||
      (type.startsWith("application/octet-stream") && /\.pdf($|[?#])/i.test(d.url));
    if (!isPdf) return;
    // Respect explicit downloads.
    if (header(d.responseHeaders, "content-disposition").startsWith("attachment")) return;
    redirect(d.tabId, d.url);
  },
  { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] },
  ["responseHeaders"]
);

// file://: webRequest doesn't see local files; match on the extension.
// (Needs "Allow access to file URLs" on chrome://extensions.)
chrome.webNavigation.onBeforeNavigate.addListener(
  (d) => {
    if (d.frameId !== 0) return;
    redirect(d.tabId, d.url);
  },
  { url: [{ schemes: ["file"], pathSuffix: ".pdf" }, { schemes: ["file"], pathSuffix: ".PDF" }] }
);

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "open-link",
      title: "Open link in PdfCraft",
      contexts: ["link"],
    });
    chrome.contextMenus.create({
      id: "open-page",
      title: "Open this PDF in PdfCraft",
      contexts: ["page", "frame"],
      documentUrlPatterns: ["*://*/*.pdf*", "file:///*.pdf", "file:///*.PDF"],
    });
    chrome.contextMenus.create({
      id: "open-blank",
      title: "Open PdfCraft",
      contexts: ["action"],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const index = tab ? tab.index + 1 : undefined;
  if (info.menuItemId === "open-link") {
    chrome.tabs.create({ url: viewerUrl(info.linkUrl), index });
  } else if (info.menuItemId === "open-page") {
    const src = info.frameUrl || info.pageUrl;
    chrome.tabs.update(tab.id, { url: viewerUrl(src) });
  } else if (info.menuItemId === "open-blank") {
    chrome.tabs.create({ url: viewerUrl(), index });
  }
});

// Messages from the viewer page.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "bypass-and-open") {
    (async () => {
      const { bypass = [] } = await chrome.storage.session.get("bypass");
      bypass.push(msg.url);
      await chrome.storage.session.set({ bypass });
      reply(true);
    })();
    return true;
  }
});
