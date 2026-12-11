# PdfCraft for Chrome (unofficial)

A Chrome extension that opens PDFs in [PdfCraft](https://github.com/storytold/pdfcraft), the
open-source PDF viewer and editor, instead of Chrome's built-in viewer. It runs PdfCraft's
official web build entirely inside the extension: no server, and your PDFs are never uploaded.

> Not affiliated with the PdfCraft or ArtCraft teams. It bundles their released web build
> unmodified and adds only a small wrapper (manifest, viewer page, popup, menus).

## Install

1. Download `pdfcraft-chrome-extension-<version>.zip` from
   [Releases](../../releases/latest) and unzip it somewhere permanent.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder (the one with `manifest.json`).
4. Optional: on the extension's **Details** page turn on **Allow access to file URLs** so local
   `file://` PDFs open in PdfCraft too.

Works in Chrome 116+ and other Chromium browsers (Edge, Brave, Vivaldi).

**Other PDF extensions win.** If another extension that takes over PDFs is enabled (for example
the Adobe Acrobat extension, which Acrobat's desktop installer adds to Chrome), it grabs PDFs
before this one sees them. Turn that extension off on `chrome://extensions`.

## Features

- **Opens PDFs automatically** when you browse to one. Detection uses the `Content-Type`
  header, so links that don't end in `.pdf` work. Responses sent as downloads
  (`Content-Disposition: attachment`) are left alone. Toggle it in the popup.
- **Right-click a link → Open link in PdfCraft**, or right-click a PDF page → Open this PDF in PdfCraft.
- **Toolbar popup** (Alt+Shift+P): open a blank PdfCraft, open the current tab's PDF, toggle
  auto-open.
- **Save / Save As** go to Chrome's downloads (Save As shows the file dialog). Leaving a tab with
  unsaved changes asks first.
- **PDFs behind a login** open, because the PDF is fetched with your cookies.
- If a PDF can't be loaded (a sign-in page, blocked file access), the viewer offers **Open in
  Chrome's viewer** for that load.
- Everything PdfCraft's web build does: annotate, fill and sign, edit text, organize pages,
  combine, redact, compress, OCR (models included), and more.

## How it works

`app/viewer.html` runs PdfCraft in its documented
[same-document host mode](https://github.com/storytold/pdfcraft/blob/main/packaging/web/README.md#same-document-host-mode-no-iframe):
the canvas has `data-host="page"`, `viewer.js` fetches the document and sends it with a
`pdfcraft:open` event, and turns `pdfcraft:save` events into `chrome.downloads`. The service
worker (`background.js`) watches top-level navigations for PDFs and sends them to the viewer.

The web build's `index.html` isn't used because its inline boot script isn't allowed in a
Manifest V3 extension; `viewer.js` does the same job.

Permissions: `<all_urls>` host access (to fetch PDFs from any site with your cookies, and to see
which pages are PDFs), `webRequest` and `webNavigation` (to detect PDF pages), `downloads`
(saves), `contextMenus`, `storage` (the auto-open setting).

## Build from source

Needs Python 3.9+, nothing else.

```sh
python build.py            # PdfCraft version pinned in build.py
python build.py 0.24.0     # or any PdfCraft release
```

The script downloads `pdfcraft-web-<version>.zip` from the PdfCraft GitHub release, checks it
against the release's `SHA256SUMS.txt`, and writes the extension to
`dist/pdfcraft-chrome-extension/` and a zip next to it. The PdfCraft files aren't checked into
this repository (the main WebAssembly file is over GitHub's 100 MB file limit).

Layout:

| Path | What |
|---|---|
| `src/manifest.json` | Extension manifest (version is filled in by the build) |
| `src/background.js` | Service worker: PDF detection, context menus |
| `src/viewer.html`, `viewer.js`, `viewer.css` | The page that hosts PdfCraft |
| `src/popup.*` | Toolbar popup |
| `src/icons/` | Icons, made by `tools/make_icons.py` |
| `build.py` | Fetches, verifies and assembles the extension |

## Licence

The wrapper in this repository is MIT OR Apache-2.0, like PdfCraft (`LICENSE-MIT`,
`LICENSE-APACHE`). The bundled PdfCraft web build keeps its own licences and notices, shipped
inside the extension as `app/NOTICE`, `app/ATTRIBUTION.md` and `app/licenses/`; its OCR models
are CC-BY-SA-4.0 (`app/models/`).
