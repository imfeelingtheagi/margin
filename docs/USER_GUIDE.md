# User guide

[All documentation](README.md) · [Data and backups](DATA_AND_SECURITY.md) · [Developer setup](DEVELOPMENT.md)

This guide follows a complete workflow: open a notebook, read and annotate, edit, connect notes, and export. Throughout, **Cmd/Ctrl** means Command on macOS and Control on Windows/Linux.

Margin also has an optional, initially disabled [Agent desk](AGENT_DESK.md). It uses a separately installed local Ollama model to answer questions and propose reviewed edits. It is not required for the workflows below, and building the app never downloads or runs a model.

## 1. Start Margin

### Packaged app

Open the complete application supplied for your operating system. You do not need Node.js or npm to use it.

On this project's Apple Silicon Mac build, from the repository directory:

```sh
open release/mac-arm64/Margin.app
```

An Intel Mac build normally lives at `release/mac/Margin.app`. Keep the entire `.app` bundle: the executable inside `Contents/MacOS` is not a standalone program. Windows uses the configured NSIS installer; Linux packaging produces AppImage/DEB files. Build packages on the appropriate platform; see [Development](DEVELOPMENT.md#packaging-and-distribution).

### Run from source

With a supported Node.js version and dependencies installed:

```sh
npm ci
npm run dev
```

This opens the desktop app and a local development server. Stop development with `Ctrl+C` in the launching terminal. For a production-style run without the development server:

```sh
npm run build
npm start
```

Dependency installation and building can require network access. Reading and editing with the installed app do not.

## Margin 1.1 quick tour

Open an existing document to **Read**, or choose **Write** and select **Live**, **Source** or **Split**. A new draft starts in Live. The **…** menu and command palette (Cmd/Ctrl+Shift+P) open the tools below. The **Aa** button opens Settings.

- **Navigate:** Arrow keys, Home and End on a focused document tab switch files. Shift+Left/Right reorders tabs within the same pinned group. Delete closes a tab with normal save checks. The pin button moves a tab to the front; use the down arrow to choose from all open files. Drag a sidebar edge or focus its separator and use Left/Right.
- **Read:** Select a section from the footer or press Alt/Option+Up or Down. Hover a resolved note or internal link for a short preview. The headphones read the selection or text from the current block using a locally available voice. Select the headphones again to stop. No online voice is used.
- **Accessibility:** In Aa choose Book, Technical or Large print, or adjust font, width and leading. Accessibility includes interface size, contrast, text spacing, a reading ruler and reduced motion. For keyboard annotation, focus the reader and press F7 for the first visible block. In the graph use **List view** to read the neighboring note names.
- **Highlights & backups:** Find text across your private notes, export notes to Markdown or make a JSON backup. Import adds missing records, bookmarks and annotations, preserving local annotations with matching IDs. To reconnect a moved file, open its new location and choose **Relink to current file** on the old record. Confirm the paths first. Imported paths do not grant permission to read files.
- **Search everywhere:** Choose This document, Open tabs (including drafts) or Folder. Results open the source at the matching line. Folder search uses the workspace's file limits; current/tab search shows at most 250 matching lines.
- **Edit a block:** At the start of a line type `/` for snippets such as `/table`, `/task`, `/callout`, `/diagram` and `/code`. In Source, put the cursor in a simple pipe table and choose **Visual table editor** to add, reorder or delete rows and columns (up to 2,000 cells). Use **Mermaid editor** inside a Mermaid fence to preview changes before applying. **Resize image** writes a width into the alt text, e.g. `![Lake|480](lake.jpg)`. Other readers may show the width as part of the description.
- **Rename note:** Save the file in your open folder first. Enter a new `.md` filename in the same directory. Margin requires a filesystem with hard links and refuses to overwrite another file. Expand each suggested wiki-link change and opt in to edit those files (up to 20) in their editors. Autosave applies. Review skipped files, standard Markdown links and ambiguous references manually; renaming and the link edits are separate operations.
- **Compare & version history:** Compare the editor with the file on disk. For earlier versions, turn on **Aa → Files → Local version history** before saving. Margin keeps the previous copy on changed saves, up to 10 per path, 100 total and 50 MiB overall. Restoring a copy replaces editor text in an undoable step. Autosave can write it back to disk. A renamed file starts a new history.
- **Restore tabs:** Enable this under **Aa → Files** to reopen saved files, pins, modes and the active document after a clean quit. Unsaved drafts are excluded. Keep separate backups.

## 2. Learn the window

![Read mode with a bookmark, a text highlight, and an annotation](assets/reading.png)

From left to right:

- **Left sidebar:** Files, folder Search, and the current document's Outline. The Files view also lists open documents.
- **Center:** the active document. Select Read or Write in the toolbar; Write offers Live, Source and Split. Tabs below the toolbar switch documents.
- **Right Reading desk:** Reading, Links, and Tags. Open it with the book icon or `Cmd/Ctrl+Shift+L`.
- **Optional Agent desk:** choose **… → Agent desk** to open local-helper setup in the same right-hand area, replacing the Reading desk while open. It starts disabled; opening setup does not load a model. See the [Agent desk guide](AGENT_DESK.md) before configuring it.
- **Bottom status bar:** reading progress and section navigation in Read; save and cursor details while writing. Editing modes also expose word-wrap and indentation controls.

Use `Cmd/Ctrl+Shift+P` for the command palette when you cannot find an action. Toolbar buttons have descriptive tooltips. `F8` hides surrounding chrome for Focus Mode; press it again to return. Focus Mode and sentence/paragraph writing focus are separate settings.

## 3. Open files or a notebook folder

**Open File** (`Cmd/Ctrl+O`) opens Markdown/text files without moving them. Supported extensions are `.md`, `.markdown`, `.mdown`, `.mkd`, and `.txt`. Documents must be valid UTF-8; UTF-16 and binary files are not supported. Existing LF/CRLF line-ending style and a UTF-8 BOM are retained when saving.

**Open Folder** enables a workspace. Margin remembers its root, loads directory entries on demand, and builds bounded file/search/connection indexes. This does not import files into a permanent database. There is one active workspace; changing it does not require closing independently opened document tabs.

Try this repository's `docs/examples` folder. Open `Welcome.md`, follow its links, and look at the Reading desk and graph. Copy that folder elsewhere first if you want to preserve the examples unchanged.

Navigation tools:

| Need | Action |
| --- | --- |
| Find a file by name/path | Quick Open, `Cmd/Ctrl+P` |
| Find text across the folder | Find in Folder, `Cmd/Ctrl+Shift+F` |
| Find within the active document | `Cmd/Ctrl+F` |
| Replace source text | `Cmd+Option+F` on macOS; `Ctrl+H` elsewhere |
| Jump to a heading | Outline in the left sidebar |
| Revisit open documents | Back/Forward in the toolbar |
| Reopen a recently closed tab | `Cmd/Ctrl+Shift+T`; recent-tab history is session-only |
| Refresh files and connections | Refresh in the sidebar or Reading desk |

Folder search is literal, with match-case and whole-word options; it is not a regular-expression engine. Unsaved contents of saved, open files inside the workspace replace their disk versions in results. Pathless drafts are not folder files. Search and indexing report when their limits omit results; see [the limits reference](DATA_AND_SECURITY.md#resource-limits).

Margin also accepts OS Open With/file-association requests and file drops. To make it the default on macOS, use Finder → Get Info → Open with → Margin → Change All. Removing a file from the sidebar or closing a folder does not delete the file.

## 4. Choose a reading/editing mode

| Mode | What it does | Best for |
| --- | --- | --- |
| Read | A rendered page with reading tools | Long documents, annotation, presentations |
| Live | Renders inactive blocks; reveals source around the selection | Writing with immediate visual feedback |
| Source | Full Markdown source in CodeMirror | Precise syntax and large documents |
| Split | Source beside a synchronized rendered preview | Checking source against output |

Existing files open in Read mode; newly created drafts start in Live. A mode change does not convert or rewrite the document.

![Live mode showing source at the active block and rendered tables around it](assets/live.png)

In Live mode, click a rendered block to edit its source. Move the cursor away to render it again. Use `Cmd/Ctrl+click` to follow a link without entering that block. Undo/redo works on Markdown edits. While the editor's search panel is open, Live exposes source to make matches editable. Documents above 300,000 characters use source rather than live block replacements.

![Split mode showing Markdown source beside its rendered preview](assets/split.png)

**Word wrap is on by default.** Toggle it in Settings, the status bar, or with `Alt/Option+Z`. Soft wrapping does not insert newline characters into the file. Source code blocks and wide tables may still scroll horizontally in the reader.

## 5. Read, bookmark, and annotate

### Reading appearance

Settings separates the interface theme from the reading surface. Choose System/Light/Dark for the interface and Paper/Snow/Sepia/Midnight/Custom for the page. Reader font family, size, line height, and page width are independent of editor typography.

![Dark interface with the Midnight reading surface](assets/dark.png)

The default reader uses serif text at 18 px, line height 1.72, and a 760 px maximum content width. System font fallbacks can look different across platforms; the app does not download fonts.

### Bookmarks and reading position

Open the Reading desk's Reading tab and choose **Bookmark document**, or use `Cmd/Ctrl+Shift+D`. Click a bookmark to reopen it at its saved position. Margin stores the visible passage and its position locally and can fall back to the saved scroll offset. The percentage describes the page's scroll position, not which words you have actually read; typography changes can shift the exact restored location.

Save drafts before relying on a file bookmark. Bookmarks are path-based: moving a file in Finder/Explorer does not automatically migrate its reading metadata. Save As within Margin copies the current reading record to the new path.

### Highlights and notes

1. Switch to **Read**.
2. Select text, including text spanning more than one paragraph if needed.
3. Choose **Highlight** or **Add note** in the selection toolbar.
4. With **Notes** closed, use **Add note** or click a highlight to edit inline. Open the Reading desk to edit notes or choose yellow, green, or pink.
5. Click the quoted text to jump back; use its trash button to delete the annotation.

These annotations do not change the Markdown and are not included in HTML/PDF exports. They belong to the local app profile. The app stores the selected quote and surrounding context so it can relocate a highlight after some text edits. If the passage has been removed or changed too much, the note remains available but jumping to it reports that the text changed.

The Markdown syntax `==marked text==` is different: it is part of the document and renders in other compatible tools and exports.

### Folding, images, and slides

- Click a heading's chevron to hide its section until the next heading of equal or higher level. The command palette also has expand/collapse-all actions. Collapsed heading IDs are saved with reading metadata.
- Click a rendered local image to open the image viewer. `+`/`-` zoom, `0` fits, arrow keys change images, and `Esc` closes. Scroll the enlarged image to pan.
- Press `F5` or choose Present Document. Level 1/2 headings and horizontal rules split slides, except inside code blocks. Right/Down/PageDown/Space advances; Left/Up/PageUp goes back; Home/End jumps to the first/last slide; `Esc` exits. This is a local presentation view, not a slide-file exporter.
- Tasks are locked in Read by default. Enable **Aa → Files → Interactive tasks in Read**, or use Split, to change a checkbox. Each toggle changes the Markdown and has its own undo step. Presentation/export checkboxes stay read-only.

## 6. Write and save safely

Use formatting actions for headings, bold/italic, links, code, lists, quotes, and tables. Standard copy/paste and undo/redo work in the source-based editing modes. A URL pasted over selected text becomes a Markdown link.

For tables, use **Insert or format table**, then `Tab`/`Shift+Tab` between cells. `Tab` in the final cell adds a row. Outside a recognized table, normal indentation applies.

Writing Settings include line numbers, code folding, visible whitespace, font/size/line height/width, 2–8-column tab width, and tab-versus-space indentation. Typewriter mode keeps the active line near the middle. Sentence/Paragraph focus dims surrounding text; Off restores normal contrast. Spelling uses the on-device macOS service only; it is disabled on Windows/Linux because no offline dictionary is bundled.

### Autosave versus Save

Autosave is on by default, with a 1.2-second delay after editing stops. It applies only to files that already have a saved path. **Save** (`Cmd/Ctrl+S`) chooses a path for a draft; **Save As** chooses a different target. Existing files are replaced with a same-directory temporary-file-and-rename operation, not edited in place a fragment at a time.

If you type while a close-and-save is still finishing, Margin keeps the tab/window open when newer unsaved text remains. Save again before closing. A preferences-storage warning does not stop editing; settings stay usable for the current session but might not survive a restart.

Read the save indicator. Edited/saving/conflict/error are not equivalent to saved. If a file changes externally while you have edits, autosave pauses and the next manual Save asks whether to overwrite, save a copy, or cancel. Prefer **Save a Copy** when you need to keep both versions. If an unchanged open file is edited by another app, Margin checks on focus and periodically and can reload it automatically. Use **Compare** to inspect a conflict before deciding. Margin does not merge changes automatically.

Closing an edited tab/window asks you to save, discard, or cancel. A normal quit clears crash-recovery tabs after resolving changes. **Restore tabs** is separate and off by default. The selected folder, settings, and durable reading metadata remain. Interrupted exits can restore bounded drafts/tabs from the local recovery snapshot. Recovery is not a backup system; see [Data and security](DATA_AND_SECURITY.md#recovery-is-not-version-history).

## 7. Connect notes

Open the containing folder for the most complete connection view. The Reading desk's **Links** tab shows backlinks and outgoing links; **Tags** groups indexed notes. Unsaved open buffers participate after a short update delay.

### Link syntax

```markdown
[[Project]]
[[Project|A friendlier label]]
[[Project#Working notes]]
[[Decisions#^next-action]]
![[Decisions#A guiding principle]]
[Project](Project.md#working-notes)
```

`[[…]]` follows a note; `![[…]]` embeds its rendered content. A heading embed includes that heading's section. Put `^next-action` at the end of a paragraph to create a block reference. A block embed can use `![[Decisions#^next-action]]`.

Start typing `[[` in the editor for note suggestions. Use an explicit folder path such as `[[research/Project]]` when names repeat. Resolution prefers paths relative to the source note, then workspace-root paths for wiki links, then a unique short name/alias. Ambiguous names are not arbitrarily redirected. A missing/unresolved note can offer creation: choose a `.md` path inside the selected folder. The parent folder must already exist, and an existing file is never overwritten by this action.

For a standalone file, relative document links are restricted to its directory and descendants. For cross-folder notebooks, open a common workspace root that contains all linked notes. Images have the stricter per-document-directory rule even in a workspace.

### Aliases and tags

Margin reads simple front-matter lists, not a complete YAML configuration language:

```markdown
---
aliases: [Quiet project, Research plan]
tags:
  - reading
  - work/research
---
# Project

An inline #reading tag works too.
```

Tag filters include nested descendants: selecting `work` includes `work/research`. Link/tag-looking text inside inline or fenced code is not indexed. Front matter appears as metadata rather than ordinary body prose.

### Graph and embeds

![The sample notebook's real note graph](assets/graph.png)

Open Note Graph with `Cmd/Ctrl+Shift+G`. Filter by title/path/tag or choose the active note's neighborhood. Drag the background to pan, use the wheel/buttons to zoom, and click a node to open it. The graph is a bounded navigation map, not a canvas editor or an exhaustive knowledge model.

Embeds keep asset paths relative to the embedded note. Section embeds preserve that note's reference-link and footnote definitions. Recursive/deep/large embeds remain links; they are deliberately bounded to avoid freezing a page. The graph can show at most 250 matching notes. A sparse graph can mean a limit or unresolved links, not that files have been deleted.

## 8. Rich Markdown and local images

Common examples:

````markdown
- [ ] A task
- [x] A finished task

Text with a footnote.[^detail]
[^detail]: A longer explanation.

> [!NOTE] A helpful aside
> This is a callout.

> [!TIP]- Collapsed until opened
> Use + instead of - to start expanded.

Inline math: $E = mc^2$.

```mermaid
flowchart LR
    Read --> Write
    Write --> Connect
```
````

Tables, definitions, strikethrough, subscript, superscript, syntax-highlighted fenced code, and sanitized raw HTML are supported too. Invalid math/diagrams can display an error; correct their source in Source mode. Raw scripts, executable embeds, and arbitrary HTML styling are not supported.

For an image, save the document first, then use the Image button or paste/drop image files into the editor. Margin copies supported images into `assets/` beside the saved note and inserts a relative Markdown link. Name collisions use a suffix; existing assets are not overwritten.

```markdown
![A local illustration](assets/illustration.png)
```

Remote images, absolute filesystem images, and `../` images escaping the note's directory are blocked. Keep each note's assets in its own directory or a descendant. Supported formats are PNG/JPEG/GIF/WebP/SVG/AVIF/BMP, up to 20 MiB each. Local SVG images are displayed as images, not treated as trusted app code.

## 9. Export and share

Use **File → Export as HTML** or **Export as PDF**. Exports use the current buffer, including edits not yet saved to the source file. They contain a freshly rendered document, not a screenshot of the window.

Choose a separate output file: Margin refuses to export over a document currently open in the window. Local heading and footnote links remain within the rendered document, including embedded note sections.

- HTML bundles styles, supported local images, math fonts, rendered diagrams, and expanded note content. Body fonts use system fallbacks; they are not downloaded or bundled as a custom font family.
- Choose **Print preview** to select A4, A5 or Letter, adjust margins, start new pages at level-one headings, and add a running title and page numbers. The preview is continuous; Electron paginates the exported PDF. Foldable callouts expand for print.
- Wiki links become relative file links where resolution succeeds; linked notes are not all exported as separate pages. An HTML export is not a published website or a portable copy of the entire notebook.
- Personal highlights, annotations, bookmarks, and reading progress are excluded. Save/backup the original Markdown, images, and app profile separately if you need those.
- Explicit external links remain user-activated links. Exporting does not fetch remote resources.

## 10. When something looks wrong

| Symptom | What to check |
| --- | --- |
| Long lines do not wrap | Word Wrap in Settings/status bar; `Alt/Option+Z`. Wide rendered code/tables can still scroll. |
| Backlinks or tags are missing | Open the common folder, refresh connections, check ambiguous names and index-limit warnings. |
| A note embed stays a link | Missing/ambiguous target, recursion, section not found, depth/size limits, or indexing still loading. |
| An image is absent | Save the note, use a supported local format, keep the asset inside the note's directory, check the 20 MiB limit. |
| Highlight no longer jumps | Its original quote changed; the saved annotation remains in the Reading desk. |
| Autosave stopped | Conflict/error/read-only/moved file; use manual Save to inspect the conflict or Save As to preserve a copy. |
| App refuses to quit with a reading-storage warning | Free disk space or remove unneeded annotations/bookmarks; do not force quit if you need unsaved metadata. |
| Tabs did not reopen after a clean quit | Turn on **Aa → Files → Restore tabs** before quitting. Save drafts first. |
| Same file has no bookmarks in a different build | Development and packaged apps can use different profiles; paths and profile origin matter. |
| Spelling unavailable on Windows/Linux | Expected offline limitation, not a missing account/download. |

For keyboard coverage see the [shortcut reference](../README.md#keyboard-shortcuts). For storage paths, recovery, backup, and all limits see [Data and security](DATA_AND_SECURITY.md).
