const VIEWER = chrome.runtime.getURL("app/viewer.html");
const viewerUrl = (src) => (src ? `${VIEWER}?src=${encodeURIComponent(src)}` : VIEWER);

const $ = (id) => document.getElementById(id);
$("ver").textContent = `v${chrome.runtime.getManifest().version_name}`;

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const tabUrl = tab?.url || "";
const openable = /^(https?|file):/i.test(tabUrl);
$("open-tab").disabled = !openable;

$("open-blank").addEventListener("click", async () => {
  await chrome.tabs.create({ url: viewerUrl(), index: tab ? tab.index + 1 : undefined });
  window.close();
});

$("open-tab").addEventListener("click", async () => {
  await chrome.tabs.update(tab.id, { url: viewerUrl(tabUrl) });
  window.close();
});

const { autoOpen = true } = await chrome.storage.sync.get({ autoOpen: true });
$("auto-open").checked = autoOpen;
$("auto-open").addEventListener("change", (e) => chrome.storage.sync.set({ autoOpen: e.target.checked }));

if (!(await chrome.extension.isAllowedFileSchemeAccess())) $("file-hint").hidden = false;
$("ext-page").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
});
