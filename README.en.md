# Cloud-Score Classroom Ledger

<p align="center">
  <b>English Documentation</b> | <a href="README.md">简体中文文档</a>
</p>

<p align="center">
  <a href="https://github.com/mayunqing1230/Cloud-Score"><img src="https://img.shields.io/badge/GitHub-mayunqing1230%2FCloud--Score-blue?logo=github" alt="GitHub Repo"></a>
  <img src="https://img.shields.io/badge/Version-v1.22.0-brightgreen.svg" alt="Version: v1.22.0">
  <img src="https://img.shields.io/badge/Architecture-Serverless%20%7C%204--Files-orange.svg" alt="Serverless">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License: MIT"></a>
</p>

<p align="center">
  A lightweight, enterprise-secure, zero-framework, 4-core-file serverless classroom score management and student evaluation platform built on <b>Cloudflare Pages + Pages Functions + Cloudflare R2 Standard Object Storage</b>.
</p>

---

## 🌟 Key Features

### 1. Pure Serverless & Zero Framework
- **4 Core Files, Zero External Runtime Dependencies**: The entire platform runs on strictly 4 vanilla files (`_worker.js`, `login.html`, `admin.html`, `teacher.html`). Built with modern ES2022 JavaScript, semantic HTML5, responsive CSS3 variables, and a 100% offline inline SVG Data URI browser favicon — zero node_modules bundles, zero build artifacts, zero external CDN scripts or icon links, with instant sub-second loading speeds.
- **Strongly Consistent R2 Storage**: Uses private Cloudflare R2 Standard strongly consistent object storage. Leverages object ETag optimistic concurrency control to prevent accidental data overwrites during simultaneous multi-teacher grading.
- **Minimalist Operations**: Only a single encrypted secret `ADMIN` is required in Cloudflare Dashboard; R2 binding name is fixed as `R2`. Zero database instances to maintain, running permanently within Cloudflare's free tier for standard school usage.

### 2. Dual-Role Architecture & Strict Permission Isolation
- **Super Administrator (`admin`)**: Manages teacher accounts (create, reset passwords, archive/restore, delete permanently), maintains class rosters (including one-click A-Z Pinyin sorting and one-per-line batch student import via textarea, clipboard button, or `Ctrl+V`), configures many-to-many teacher-class bindings, maintains groups and custom group colors (including one-click random distinct coloring), maintains periods globally, adjusts global password security policies, publishes system announcements, and verifies offline seating watermarks.
- **Teacher**: Supports self-service password changes. Manages students (including one-click A-Z sorting and one-per-line batch import that preserves unsaved score drafts), scoring projects, groups & custom colors, and periods within authorized classes (add, edit, reorder, 4-entry quick/batch student grouping, soft-archive, delete permanently, and whole-class graduation purge).
- **Strict Path Whitelist & Mutual Isolation**: Only `/login`, `/admin`, `/teacher`, and `/api/*` are accessible. All unauthorized probes, hidden files, and root path requests are strictly 302 redirected to `/login.html`. Teachers cannot access the admin console; admins cannot access the teacher ledger; unauthenticated requests are strictly blocked.

### 🆕 Teacher Cloud Multi-Chart Seating Planner, Fullscreen Projection & 4-Layer Anti-Screenshot Watermarking (v1.18.0–v1.19.3)
- **Cloud Multi-Chart Storage & Auto-Locking History**:
  - Stores up to **30 seating charts per class** inside `classes/{classId}.json` (`seatingCharts[]` + `currentSeatingChartId`), shared across all teachers bound to the class; mutations only increment `revision` and **never bump `structureRevision`** (zero interference with unsaved score drafts), and are automatically preserved across `.csbak v2`, 5-stage admin restores, and `.csmigrate v2` full-site migrations.
  - Creating a new chart offers 3 templates (keep physical layout & clear students / clone chart with students / fresh `6×6` classroom) and **automatically locks all older charts as read-only historical records** with embedded `rosterSnapshot` fidelity (viewable, unlockable, renameable, or directly exportable from History).
- **Split-Screen Scoreboard (Always-On Advanced Sort), Productivity Assistants & Fullscreen Projection**:
  - Left resizable/collapsible mini **[Personal | Group]** scoreboard synced live with the active period / term-end summary and unsaved drafts, featuring an **always-visible [⚡ Advanced Sort] button** and a **[Total Desc]** toggle that activates single-rule Advanced Sort (`desc ↓ → asc ↑ → default` with mandatory Pinyin A-Z / natural group tie-breaker), plus search, unseated-only filter, multi-line wrapping expanded project chips, drag-and-drop & click-to-seat, and seat-to-seat swap.
  - **Classroom Fullscreen Projection Mode (v1.19.1)**: Native Fullscreen API with seamless CSS viewport-fullscreen fallback; hides topbars, sidebars, and editing controls while proportionally maximizing the `100:72` stage and scaling student name fonts & axes for projectors; includes a minimal top control strip with 1-click 180° perspective flip, `Esc` exit, and automatic Layer 4 anti-screenshot watermark refresh.
  - Built-in assistants: ① 50-step Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), keyboard `Delete` shortcut, and 1-click **Clear Current Chart** (retains layout and is undoable), ② column aisle presets & per-gap toggles, ③ special cells (**Reserved**: roaming/observer/spare/custom & **Obstacle**: pillar/AC/broken desk), ④ Group **Highlight** & sequential **Quick-Place**, ⑤ automatic previous-chart seat hint (`Last: B4`), ⑥ 1-click **Auto-Fill by Score**, and ⑦ quick seat tag presets for the 9 subject representatives plus Monitor (`班长`).
- **Realistic Classroom Canvas, 180° Perspective Flip & Irregular/Isolated Group Topology**:
  - Default `6×6` layout features a slim bottom podium spanning leftmost to rightmost desks, a bright warm-orange computer desk between right-side columns 2 & 3, front/back doors, clean `窗` window labels, and enlarged bold projector-friendly `ABCD`/`1234` axes; customizable up to `1–15 × 1–16` with lossless **180° Podium ↔ Student View Flip**.
  - Multiple doors and windows draggable along walls with corner resize handles; independent **[+ Podium]** (up to **96% width**, `4–40%` height) and **[+ Computer Desk]** buttons; mouse-draggable and corner-resizable standalone extra seats whether empty or occupied.
  - 4-neighbor aisle-aware topology outlines arbitrary `2×3` / L-shaped groups, marks detached `5+1` / `6+1` isolated members with dashed contours and hover-sync group pulse, assigns deterministic Redmean temporary colors with 1-click atomic sync, and supports optional score display (off by default).
- **Large Auto-Fit Dual-Mode HD Export, Live Webpage Anti-Screenshot Watermark (Layer 4) & 4-Layer Offline Verification**:
  - High-res `2048×1440` PNG exports are **100% decoupled from browser light/dark theme**: **Color Sharing Edition** (`#f8faf8` clean paper base + vivid group contours + warm-orange desk) and **Ink-Saving B&W Print Edition** (`#fafafa` pure white zero-gray base + crisp pure black borders and circled badges), with a clean text-only domain header (`v1.19.3` removed the school icon) and **auto-fit huge bold student names** (supporting 2/3/4/5+ char names across grid and extra seats). The export modal also includes a **vivid solid-blue 1-click Print** button (`v1.19.3`, visually distinct from the neutral Cancel and deep-teal Download buttons; same-document `@media print` tuned for single-page A4 landscape printing / Save as PDF with zero popup blocking, zero CSP relaxation, full visible + invisible watermarks, and automatic modal reopen preserving chosen options after printing).
  - Mandatory visible watermarks + faint diagonal grid anti-screenshot micro-watermarks stamp the **bound Cloudflare Pages domain (`location.host`)**, project name, GitHub URL, class name, teacher username, and **minute-precision timestamp (`YYYY-MM-DD HH:MM`)**.
  - **Mandatory 4-Layer Pure-Client Offline Watermarking (`v1.19.2` Unified `v2` Spread-Spectrum Engine)**: Exports embed **Layer 1 PNG `iTXt`** + **Layer 2 7-Copy Pixel LSB** + **Layer 3 `v2` Periodic Spread-Spectrum Watermark** (`256×256` tile, `8×8` macroblocks, `4×2` RS symbol grouping, `RS(88,56)` error-and-erasure ECC, symmetric gamut-safe `alpha=7` for both color and B&W — surviving WeChat / QQ / DingTalk and similar chat apps' non-original downscaling, Trellis dead-zone quantization, double forwarding, and heavy post-forward cropping); the **live webpage seating editor overlays Layer 4 visible + matching `v2` `256×256` periodic spread-spectrum invisible watermarks** (`alpha=5`, `8×8` macroblocks, `RS(88,56)`, `MutationObserver` guard — surviving arbitrary cropping and `0.36×–1.60×` scaling). Both Teacher and Admin consoles include isomorphic offline **Verify Watermark** modals (5-path blind scale sync, border-breaking segmented high-pass filter, `128×128` Wiener deconvolution) supporting file upload and instant **`Ctrl+V` clipboard image paste**.

### 3. Redesigned Group Scoring, Group Common Honor & Custom Group Colors (v1.17.0 Officially Enabled)
- **Multi-Format Group Names & Natural Numeral Sorting**: Supports arbitrary formats such as `1`, `1组`, `一组`, `希望小组` (1–40 chars) with smart Arabic + Chinese numeral natural ordering (`1 < 1组 < 2组 < 二组 < 十组 < 希望小组`) plus Pinyin collation.
- **Built-In Fixed Project 【Group Common Honor / 小组共同荣誉】 & Exact Arithmetic**:
  - Built-in fixed system project `p_sys_group_honor` positioned second-to-last (right before `Group Total / 小组总分`), using the same signed `+/-` text score parser;
  - **Group Total** = sum of all active members' personal project scores + `Group Common Honor` (counted **once**, never multiplied by member count; archived students excluded; empty groups score their common honor);
  - **Personal Total** = student's personal project scores + their current group's `Group Common Honor` (`0` if ungrouped), **always included in Personal Total even when the column is hidden**.
- **Personal Ledger Integration**:
  - Independent toolbar toggles `[✓] Show Group Common Honor` (default on) and `[✓] Show Group Total`; ungrouped students display `—` and **always sink to the bottom** when sorting by group columns (even below negative-score groups);
  - Clicking a grouped student's common honor cell opens an in-place editor with an explicit multi-member impact prompt, live-updating all groupmates;
  - **[⚡ Advanced Sort]** always retains `Group Total` and `Group Common Honor` even when those columns are unchecked/hidden.
- **Dual-Mode Group Ledger**:
  - **Groups + Students (Default)**: Groups members together with vertically merged `rowSpan` cells for Group Name, Common Honor, and Group Total (**no horizontal dividers between members**); personal project cells in the middle are **directly clickable/editable with real-time Group Total refresh**; clicking the Student Name header sorts members within each group (`A-Z → Z-A → default`) without breaking grouping; ungrouped students appear in a pinned bottom section;
  - **Groups Only**: Compact 1-row-per-group overview showing aggregated personal project sums (with member breakdown tooltips on hover), editable Common Honor, Group Total, and a pinned bottom read-only Ungrouped summary row.
- **2×2 Term-End Grand Summary Expansion**: Full **[Personal | Group] × [By Period | By Project]** matrix in **[📊 Term-End Grand Summary]**, reflecting each student's current group in real time across periods, including Common Honor in personal project view & totals, and supporting both Group views + pinned ungrouped rows.
- **Optional Custom Group Colors & 【🎲 One-Click Random Colors】 (Teacher & Admin Parity)**:
  - Each group optionally defines a hex `#rrggbb` color: **unset** follows the default theme and visual accessibility palette; **set** overrides visual accessibility on Group Name / Common Honor / Group Total & group chips (while keeping middle personal cells standard and adapting text contrast automatically across light/dark & negative scores);
  - Both Teacher and Admin panels provide a single-group picker (12 curated presets, native picker, **【🎲 Random One】**, restore default) and a batch **【🎲 One-Click Random Colors】** dialog powered by Redmean perceptual color distance maximization + Golden-Angle sampling (All Random / Fill Uncolored Only / Reset All, previewed and saved in a single atomic `PATCH`).
- **4-Entry Teacher Student Grouping**: ① Clickable student group chip on the main ledger (preserving valid drafts), ② Batch inline dropdowns in Class Settings → Students, ③ Per-group member checkbox modal in Class Settings → Groups, and ④ Single-student edit modal.

### 4. Administrator Full-Site Migration Export & Cross-Account / Cross-R2 Rebuild (v1.15.1 Free-Tier Optimized, v1.16.0 Hardened)
- **Built for Cloudflare Account Migration, Fresh Pages Deployments & New R2 Buckets**:
  - Adds a dedicated **[Full-Site Migration]** navigation tab in `/admin.html` (strictly separate from daily **[Data Backup & Snapshots]**), allowing administrators to package and rebuild an entire school deployment onto a brand-new Cloudflare account, Pages project, and R2 bucket.
- **Complete Portable Site Asset Coverage (Including Master Key Entropy)**:
  - Exports and restores `system/catalog.json` (including the `security.backupMasterKey` root entropy, all teacher accounts with original PBKDF2 password hashes, active & archived class catalogs, and global password policies), `system/announcement.json`, admin snapshots (`system/snapshots.json` & `snapshots/{snapshotId}.json`), all `classes/{classId}.json` (including archived classes), class snapshot indexes/payloads (`classes/{classId}_snapshots.json` & `classes/snapshots/{classId}_{snapshotId}.json`), and non-expired teacher cloud drafts (`drafts/{classId}/{username}.json` within 7 days, with backwards-compatible verified migration of legacy `drafts/{classId}_{username}.json`);
  - Locks or initializes `backupMasterKey` before scanning the manifest so existing `.csbak` class backups remain decryptable on the new R2 bucket and teachers can keep logging in with their original passwords seamlessly.
- **Passphrase-Encrypted `.csmigrate v2` Package & Strict Secret Isolation**:
  - Exports by default as a compact, passphrase-encrypted single file **`.csmigrate`** (`CompressionStream("gzip")` + 200,000-iteration `PBKDF2-SHA-256` + `AES-256-GCM` authenticated encryption; upgraded in `v1.16.0` to `cloud-score-site-migration-enc-v2` with full metadata GCM AAD binding while maintaining backwards compatibility with legacy `v1` files), with an optional advanced toggle for plaintext `.json` (`cloud-score-site-migration-v1`, strictly requiring valid 64-hex `sha256` digests on every object during import); starting in `v1.21.0`, encrypted **exports** enforce a strong migration passphrase (at least 8 characters containing uppercase, lowercase, digits, and special symbols) paired with a 1-click client-side CSPRNG random strong password generator, while **imports** remain fully backwards-compatible with legacy passphrases;
  - Cloudflare's `ADMIN` environment Secret and each deployment's independent runtime signing key (`system/runtime_hmac.json`) are never exported, and ephemeral runtime state (`sessions/*`, `captchas/*`, `guards/*`, `logs/*`) is excluded from export and isolated across deployments.
- **Cloudflare Free-Tier Optimization + Empty & Non-Empty Bucket Compatibility**:
  - Transfers payloads across 7 migration endpoints (`/api/admin/migration/*`) using a symmetric binary framing protocol (`framed-v1`, recommended safe limits of `8` objects / `512 KB` per batch) that offloads canonical JSON hashing to the browser, bypasses redundant Worker serialization on exports and oversized `> 512 KB` snapshot writes (`raw-single` SHA-256-verified passthrough), and pairs exponential backoff retries with recursive binary-split recovery — keeping Workers Free CPU safely within `10ms` and subrequests well below `50`;
  - Prefix-scoped discovery (`system/`, `snapshots/`, `classes/`, `drafts/`) insulates status checks and exports from transient `guards/` or `captchas/` keys, while `R2Bucket.delete(keys[])` clears up to `50` keys in a single R2 subrequest and skips redundant post-commit `list` scans;
  - Supports both **brand-new empty R2 initialization** and **strict mirror overwrite on non-empty R2 buckets** (purging orphan classes, snapshots, stale drafts, and other sessions/guards while keeping the operating administrator's own session alive), enforcing 64-hex SHA-256 verification on both framed and JSON batches, normalizing drafts via strict whitelisting, verifying every `catalog.classes` object exists on disk, and committing `system/catalog.json` last via ETag CAS — guarded by a diff table, explicit overwrite checkbox, 10-second calm countdown, math challenge, **current `ADMIN` password re-authentication (`X-Reauth-Token`)**, and native `confirm()` dialog.

### 5. Teacher Ledger Excel-like Column Drag Resizing & Adaptive Narrow-Cell Display (v1.14.0 New, Pure Frontend)
- **Excel-Style Border Dragging Without Sibling Column Stretching**:
  - Drag the right vertical border handle of any supported column header directly with a mouse or stylus; shows a live vertical guide line and pixel-width pill during dragging, followed by a `200ms` post-drag click guard that prevents accidental column sorting;
  - Combines `<colgroup>` with `.has-custom-widths` to lift `min-width: 100%` constraints once customized, so shrinking one column narrows the total table width just like Excel instead of stretching neighboring columns;
  - Covers regular ledger views (Student/Group Name, Group Common Honor, Group Total, Evaluation Projects, Personal/Group Total) as well as **[📊 Term-End Grand Summary]** (full 2×2 Personal/Group × By-Period/By-Project views, sharing persisted `project.id` and `groupHonor` widths).
- **Productivity Shortcuts & Content Auto-Fit**:
  - Hold **`Shift + Drag`** on any project/period divider to batch-resize all scoring project/period columns to the exact same width;
  - **Double-click** any column divider to auto-fit column width to its widest header or cell text via Canvas measurement; double-click a second time to toggle straight back to default width;
  - One-click **`↺ Restore Default Widths`** button in the table meta bar resets custom widths for the active viewport bucket.
- **Three-Tier Narrow-Cell Adaptation (`wide` / `compact` / `mini`)**:
  - **`>= 88px` (Wide)**: Displays full multi-line feedback text and `小计 +N` as usual;
  - **`56px–87px` (Compact)**: Allows wrapped header text, hides verbose notes and `"小计 "` prefix while keeping compact `⚠` warning badges;
  - **`< 56px` (Mini)**: Populated cells show a crisp English period **`.`** on line 1 (amber-highlighted for unsaved drafts) and bold signed subtotal on line 2 (`+2`, `0`, `-1`), while completely empty cells leave line 1 blank and dim `0` so scored cells immediately stand out; full notes and subtotals remain intact via native `title` hover tooltips.
- **Per-Viewport Local Persistence (Zero R2 Writes)**:
  - Strictly client-side inside `teacher.html` with zero backend API/R2 changes; persisted separately per teacher account, class, and breakpoint bucket (`desktop >= 768px` / `mobile < 768px`) in browser `localStorage` (`cloud-score:col-widths:${username}:${classId}`).

### 6. Teacher Cloud Draft & Dual Breathing Pulse Unsaved Alert System (v1.13.0, v1.16.0 Hardened)
- **Visual Dual Breathing Pulse Alert**:
  - The status indicator is upgraded to an eye-catching 【⚠️ N Unsaved Cells】 alert pill, synchronized with the primary 【Save (N)】 button in an 1.5s sine-wave dual breathing pulse animation (`pill-pulse` & `save-pulse`) to continually prompt teachers to save unsaved score inputs;
  - **Whole-Button Dynamic Color Breathing**: The Save button undergoes a comprehensive color breathing cycle across its entire background, border, and radiant glow between the default brand palette and the unsaved alert tone; the alert pill synchronously pulses between a subtle background and a solid high-contrast warning state (with white `#fff` text) to ensure prominent visibility across both light and dark themes;
  - Decoupled alert and glow colors (`--unsaved-alert` / `--unsaved-alert-bg`) deeply integrated with all accessibility palettes (Okabe-Ito vermilion `#d55e00`, Tritan reddish-purple `#cc79a7`, high-contrast monochrome, and custom picks);
  - Honors `@media (prefers-reduced-motion: reduce)` by smoothly relaxing the breathing frequency to a gentle 2.5s sine wave rather than abruptly cutting off animations, balancing comfort and critical visibility; responsive short text on mobile (e.g. `⚠️ 3 Pending`) prevents toolbar line-wrapping;
  - Clicking Save immediately stops both animations and smoothly transitions into loading state.
- **Silent Cloud Draft Engine with Weak Network Mutual Exclusion**:
  - Smart scheduling with **2.5s debounce + 30s throttle + rescheduled 5s minimum interval (no dropped trailing edits) + 10s timeout + Diff Guard fingerprinting**, completely zero-toast, zero-modal silent cloud backup;
  - Mutual exclusion & class-switch isolation on school networks: clicking Save or switching classes immediately aborts in-flight cloud draft requests via a scoped `AbortController` and advances a monotonic `classLoadToken` to eliminate cross-class wipes or stale restore popups; locks draft engine while `state.saving = true`;
  - Page unload rescue: listens to `visibilitychange` and `pagehide`, enabling `keepalive: true` when payload size is `<= 60 KB` so unsaved edits (including undo-to-zero clear updates) reach the cloud reliably;
  - 7-day automatic expiry policy: expired drafts are silently treated as non-existent and cleaned up.
- **Per-Teacher & Multi-Device Isolation**:
  - Dedicated slash-isolated R2 path: `drafts/{classId}/{username}.json` (introduced in `v1.20.0` to eliminate underscore key-collision ambiguity between `classId` and `username`, while automatically reading/cleaning legacy `drafts/{classId}_{username}.json`) ensures strict physical isolation per teacher per class;
  - Simultaneous grading by multiple teachers never collides; a teacher seamlessly continues editing across office and classroom devices.
- **Centered Modal Restore & Anti-Misclick Confirmation**:
  - Entering a class with a valid cloud draft opens a centered modal `<dialog id="cloudDraftDialog">` via the serialized startup dialog queue, displaying timestamp and count; if newer local edits exist in `sessionStorage`, a dual-timestamp warning is shown, and restoring switches automatically to the draft's target period while checking structural revisions;
  - Provides 【One-Click Restore to Ledger】 and 【Discard and Clear Draft】 (protected by browser native confirmation).
- **Atomic Cloud Draft Deletion on Official Save**:
  - Upon successful official score save, the backend atomically deletes the corresponding cloud draft in R2 (multi-period batch saves pass `keepCloudDraft: true` on intermediate batches to keep remaining periods protected), preventing stale draft rebound.

### 7. Teacher Tutorial Center & Mobile Anti-Line-Break Adaptation (v1.9.0 New, v1.12.1 Enhanced, v1.17.0 Group Guide, v1.18.0–v1.19.3 Seating & Watermark Guide)
- **Zero Backend Changes & Pure Frontend**: 100% natively implemented in `teacher.html` with zero external dependencies, zero additional network round-trips, and zero R2 storage overhead.
- **Teacher-Centric Plain Language (Zero Cryptographic Jargon)**: Eliminates confusing terms like AES-256-GCM, explaining backups and snapshots through an intuitive "Safe & Time Machine" lens: signed number scoring, unsigned number filtering, bi-weekly clean-slate cycles, 2×2 term-end grand summaries, dual-mode group scoring, Group Common Honor, custom group colors & one-click random coloring, 4-entry quick student grouping, post-meeting locking & unlocking, roster management with soft archiving, graduation cohort purges (with optional Group Common Honor clearing, blank seating layout retention, and login password confirmation), multi-level priority sorting with Pinyin fallback, tamper-proof class backup downloads/restores (including password confirmation before overwrite), personal login log review and strong password generation, and the **【Seating Planner】 guide (freeform layout, fullscreen projection, HD dual-mode exports & 1-click landscape printing, plus 4-layer scale/crop-resilient offline watermark verification)**.
- **9 Fast Navigation Topic Pills with Responsive Flex-Wrap**: Quick Start, Scoring & Periods, Locking & Anti-Misclick, Class Management, Graduation Purge, Leaderboard & FAQs, Backup & Snapshots, Visual Accessibility, and **Seating Chart**; wrapped seamlessly so no pills are hidden or truncated.
- **Precision Mobile Header Anti-Line-Break Tuning**:
  - Notification badge relocated to `top: -2px; right: -2px` with pointer-events disabled, preventing text occlusion on mobile;
  - All topbar buttons enforce `white-space: nowrap` and `flex-shrink: 0`, completely preventing awkward 2-line vertical text wrapping;
  - Responsive short texts (`📢` icon, `改密`, `退出`, `🔓 可编辑` reduced from 11 to 4 characters);
  - Automatically collapses redundant username pills on `≤ 480px` viewports to liberate 40px+ horizontal space.
- **Effortless Instant Exit**: Closeable via top-right `×` button, bottom primary button, keyboard `Esc`, or touching the dark modal backdrop anytime without mandatory multi-step tutorials.

### 8. Visual Accessibility & Custom Color Themes for Teachers (v1.10.0 New)
- **Scientific Color-Blindness-Friendly Palettes (Based on Okabe-Ito / CUD Standards)**:
  Designed to support teachers with red-green blindness/weakness, blue-yellow blindness, or total color blindness/low vision, featuring 4 research-backed presets endorsed by international scientific literature (e.g. *Nature Methods*):
  - **Classic Default**: Forest Green for positive / Crimson Red for negative (Light: `#176b61` / `#b3473d`; Dark: `#29a091` / `#e06053`);
  - **Red-Green Friendly (Protan/Deutan, Recommended)**: Okabe-Ito Blue & Vermilion Orange (Light: `#0072b2` / `#d55e00`; Dark: `#56b4e9` / `#e66100`), ensuring distinct hue and luminance separation;
  - **Blue-Yellow Friendly (Tritan)**: Bluish Green (`#009e73`) / Reddish Purple (`#cc79a7`), steering clear of the blue-yellow confusion line;
  - **High Contrast / Monochrome**: Maximum luminance separation (Light: `#09090b` / `#b91c1c`; Dark: `#ffffff` / `#f87171`), ideal for total color-blindness and bright projection whiteboard environments.
- **Fully Customizable Colors & Soft Negative Background Tint**:
  Includes native color pickers for positive score, negative score, and unsaved draft indicator marks. Teachers can toggle an optional soft low-saturation tint for negative score cells (dedicated preset tints, or `12%` light / `28%` dark tint for custom picks) to enhance visual focus.
- **Dual Real-Time Live Color Feedback & Pinned Top Scoreboard Preview**:
  The modal embeds a high-fidelity miniature scoreboard preview card (displaying headers, positive/negative scores, draft dots, and grand total) permanently pinned directly beneath the title outside the scroll container. This completely eliminates viewport cutoffs and vertical scrolling on desktop, providing instantaneous, zero-obstruction feedback as adjustments are made; tuning colors immediately reflects in both the preview card and the main background scoreboard ledger in real time.
- **Smart Dark Mode Contrast Boost (HSL Lightness Mapping)**:
  When switching to dark mode, custom colors with low lightness are automatically boosted to a safe threshold (Lightness ≥ 68%), ensuring text is never dim or unreadable against dark backgrounds.
- **Teacher Account Isolation, Group Color Precedence & Zero Backend Overhead**:
  Color preferences are persisted independently in client `localStorage` via `cloud-score:a11y-theme:${username}`, keeping accounts on shared school laptops completely isolated. Driven purely by CSS variables with zero R2/KV latency and a 1-click reset to default. **Precedence with Custom Group Colors (v1.17.0)**: Groups without a custom color follow the active visual accessibility theme seamlessly; once a group is assigned a custom hex color, its Group Name / Group Common Honor / Group Total cells and group chips prioritize that custom color (overriding visual accessibility for clear visual separation), while middle personal project cells continue to honor visual accessibility.

### 9. Administrator Data Backup & Snapshot Rollback System (v1.11.0–v1.22.0)
- **Cloud Snapshots & Staged Linear Single-Timeline Rollback (Fits 20 Classes Within Workers Free 50-Subrequest Limit)**:
  - Administrators can capture named snapshots on-demand in the dedicated **[Data Backup & Snapshots]** view (up to **30** manual snapshots plus **5** FIFO auto emergency snapshots); supports snapshot inspection, note editing, and deletion;
  - Atomically captures complete business state (teacher accounts & PBKDF2 hashes, class rosters, evaluation projects, multi-period scores, password policies, and announcements; strips live root key `security.backupMasterKey`, `adminSessionSalt`, and admin emergency credentials) with class/student/teacher/period counts;
  - Rollbacks run through a 5-stage batched restore engine (`POST /api/admin/snapshots` auto emergency snapshot → `/api/admin/restore/{prepare,batch,commit,cleanup}`, keeping every request ≤ 30 R2 subrequests with live progress bar feedback; upgraded in `v1.20.0` to **commit-before-cleanup** so network faults never leave the live bucket half-purged): mandates an automatic pre-restore emergency snapshot (`[System Auto] Pre-Restore Emergency Snapshot`, FIFO-rotated up to **5** recent auto snapshots without touching the 30 manual snapshot quota), preserves live `security.backupMasterKey`, `adminSessionSalt`, and admin emergency credentials, monotonically increments class revisions, cleans up target/orphaned cloud drafts and orphaned classes after commit, and revokes all active teacher sessions in O(1) via `security.sessionEpoch` (while preserving the current admin session).
- **Local Full-System JSON Backup Export & Overwrite Import**:
  - Zero external runtime dependencies; download complete business-data `.json` backups with 1 click directly in the browser (current state or specific snapshot); daily `.json` exports automatically strip `security.backupMasterKey`, `adminSessionSalt`, and admin emergency credentials, but because they still contain teacher PBKDF2 password hashes and student names/scores, store downloaded files securely and avoid public sharing;
  - Upload local `.json` backup files directly to restore live data with payload limits raised to 25MB (`MAX_BACKUP_BODY_BYTES`) to comfortably accommodate large school datasets;
  - File upload overwrite executes identical schema verification, live security-config preservation, emergency snapshot capture, and teacher session invalidation.
- **Quintuple Safeguard Confirmation (Data Diff + Countdown + Math Challenge + Password Re-Auth + Dialog)**:
  - Both cloud snapshot rollbacks and local file imports enforce a unified quintuple safeguard:
    1. **Data Difference Comparison Board**: Side-by-side table displaying live vs. target metrics (classes, teachers, students, periods, timestamp, and trend badges);
    2. **10-Second Mandatory Calm Delay**: Submit button remains firmly disabled for 10 seconds;
    3. **Dynamic Arithmetic Math Challenge**: Mental calculation challenge to verify human intentionality;
    4. **Administrator Password Re-Authentication**: Verifies the current `ADMIN` master password to mint a 5-minute action-scoped re-authentication token (5 wrong attempts immediately revoke the session);
    5. **Native Browser Final Confirmation Dialog**;
  - If the automatic pre-restore emergency snapshot fails to write, the backend aborts the restore immediately (`503 AUTO_SNAPSHOT_FAILED`) leaving live data untouched; includes an optional checkbox to restore announcements & changelogs (default unchecked to protect current notifications).
- **Cloudflare Free Tier Quota Safety**:
  - Each backup or snapshot operation requires only 1 Class A/B R2 request, and R2 egress is $0 free. Consumes less than 0.1% of free monthly allowances with zero risk of quota exhaustion.

### 10. Teacher Class Data Encrypted Backup & Snapshot Rollback System (v1.12.0 New)
- **Class-Scoped Isolation & Anti-Corruption Security**:
  - Teachers operate via the dedicated **[💾 Backup & Snapshots]** button on the top toolbar (placed right beside **[Class Settings]**); operations are strictly confined to authorized classes;
  - Backups and snapshots are strictly bound to `classId`. Transferring, unbinding, or reassigning teachers never corrupts data, and cross-class imports are strictly blocked (backend strictly verifies `classId` match, rejecting unauthorized attempts with 403/400);
  - Administrators maintain supreme priority, with global rollbacks cascading across all classes. When an administrator permanently deletes a class, all corresponding class snapshot indexes and payload files are cleaned up atomically.
- **AES-256-GCM Authenticated Encryption Tamper-Proof Envelope (.csbak v2)**:
  - Downloaded teacher backups are strictly non-plaintext, utilizing an authenticated encryption envelope (`.csbak` extension; upgraded to `version: 2` in `v1.15.2` with outer metadata bound into AES-GCM AAD, rejecting legacy `v1` downgrades and malformed ciphertexts) to prevent grade tampering or score fabrication via text editors;
  - Key Derivation: Utilizes a 32-byte high-entropy master key (`security.backupMasterKey` stored in `system/catalog.json`) generated on deployment initialization. Web Crypto HKDF-SHA-256 (`info: "cloud-score-teacher-backup-v2"`) derives class-specific 256-bit encryption keys using `classId` as salt; rotating admin passwords does not break historical class backup decryption;
  - Any byte-level alteration to the ciphertext, 16-byte GCM authentication tag, or outer metadata triggers an immediate decryption rejection (`400 BACKUP_TAMPERED`).
- **Standardized Filename & Traceability**:
  - Exported filenames automatically embed the class name, class ID, operating teacher username, and timestamp (e.g. `cloud-score-backup_Class-1A_class_xxxx_teacher1_20261001-120000.csbak`) for clean auditing.
- **Class Cloud Snapshots & Automatic Emergency Safeguard**:
  - Teachers can capture on-demand named cloud snapshots in the class panel (maximum quota of 10 manual snapshots, with note editing and deletion);
  - Before any snapshot restoration or file overwrite, the backend **mandates an automatic emergency snapshot** (`[System Auto] Pre-Restore Emergency Snapshot`) with FIFO rotation of the 2 most recent occurrences (outside manual quotas), providing a fail-safe undo path;
  - Restoring cleanly purges R2 cloud drafts belonging to the class and immediately clears the operator's local `sessionStorage` drafts to prevent stale writes.
- **Quintuple Safeguard Confirmation (Data Diff + Countdown + Math Challenge + Password Re-Auth + Dialog)**:
  - Side-by-side comparison board of 4 core metrics (students, scoring projects, groups, and periods) with trend badges;
  - 10-second mandatory calm countdown;
  - Dynamic addition/subtraction mental arithmetic challenge;
  - Teacher current login password re-verification (5 wrong attempts immediately revoke the session; if the automatic pre-restore emergency snapshot fails, overwrite aborts cleanly to protect live class data);
  - Native browser confirmation dialog.

### 11. Periodic Score Archiving, Bi-directional Locking & Term-End Summary Views (v1.7.1 Upgraded, v1.16.0 Hardened, v1.17.0 2×2 Group Summary)
- **Bi-Weekly Cycles & Fresh Starts**: Tailored for schools conducting class meetings every two weeks. When reviewing is complete, teachers tap **[+ New Period]** (guarded against unsaved drafts; up to 50 periods per class, always preserving at least 1 active period). The previous cycle is automatically locked, all rosters and custom evaluation projects are inherited, and score cells start fresh from zero.
- **Bi-directional Period Locking & Active Misclick Prevention (v1.7.1 New)**:
  - **Persistent Topbar Lock Button**: Driven strictly by server state, displaying `🔓 Editable (Click to Lock)` when unlocked, `🔒 Locked (Click to Unlock)` when locked, and read-only `📦 Archived` for archived periods (must be restored in ⚙ Period Settings before editing);
  - **Re-seal After Corrections**: Historical active periods support 1-click unlocking for corrections, and teachers can actively re-lock them at any time to re-seal data as read-only;
  - **Active Cycle Freezing**: Teachers can actively lock the current active period once a grading cycle concludes, preventing accidental cell edits before a new cycle is formally created;
  - **Unsaved Draft Safety Barrier**: The system actively intercepts locking or creating a new period if unsaved score drafts are present, prompting teachers to save first to avoid data loss;
  - **Period Settings Modal (⚙) Quick Toggle**: Features dedicated lock/unlock actions matching current status; clicking a locked cell or pressing Enter automatically prompts for 1-click unlocking.
- **2×2 Term-End Grand Summary Views (Personal / Group × By Period / By Project)**: In the period selector, choose **[📊 Term-End Grand Summary]** to review semester-long cumulative performance across **[Personal | Group]** and two aggregation perspectives (2×2 matrix), all supporting header-click and multi-level Advanced Sort; archived periods are clearly annotated as `（已归档）` in column headers and counted in the summary bar while keeping cumulative totals intact:
  - **Mode A (By Period Comparison)**: Personal view shows each period's net total (including Group Common Honor) and grand semester total; Group view shows each period's Group Total across both **Groups Only** and **Groups + Students** modes with a pinned bottom Ungrouped block;
  - **Mode B (By Project Cumulative)**: Personal view sums each evaluation project plus **Group Common Honor** across all periods; Group view aggregates per-project group totals, cumulative Common Honor, and grand Group Total.
- **Seamless Backwards Compatibility**: Legacy classes are automatically and non-destructively migrated to "Period 1 (Initial Period)" on first read, guaranteeing zero data loss.

### 12. Full-Entity Physical Deletion & Graduation Purge Security Lock (v1.7.0 New, v1.17.0 Group Honor Option, v1.18.0 Seating Template Retention)
- **Complete Permanent Physical Deletion**:
  - Supports permanent physical deletion of students, evaluation projects, groups, periods, teacher accounts, and class directories for student graduation, transfers, teacher turnover, or test data cleanup;
  - **Direct Deletion Without Archiving**: In active lists, a **[Delete]** button sits directly beside **[Archive]** for immediate cleanup, alongside permanent deletion options in archived views;
  - **Single-Request Atomic Cascading Cleanup & High-Risk Re-Auth**: Deleting a student, project, or group atomically purges all corresponding score records across current and historical periods, unbinding student group assignments in a single R2 request (archiving/deleting a student also frees unlocked seating chart slots while keeping locked historical charts intact); deleting a period checks both personal scores and Group Common Honor records to prevent accidental loss; permanently deleting a teacher (cascade-purging their login logs and cloud drafts) or deleting a class (`R2.delete` releasing storage) in the Admin console requires re-authenticating with the current `ADMIN` password since `v1.22.0`.
- **Class Graduation Purge Security Lock**:
  - Designed for graduating senior cohorts (e.g. Grade 9 / Grade 12 departures), providing an atomic **[Class Graduation Purge]** action in Class Settings;
  - Atomically purges all student rosters, historical personal scores across all periods, and associated cloud/local student drafts; includes default-checked options to clear all periods' **Group Common Honor** scores (preserving group names & colors) and clear seating chart history while **retaining 1 blank physical classroom layout template** (doors, windows, podiums, aisles, and reserved/obstacle cells preserved for incoming cohorts).
- **Quadruple Security Guardrail Against Accidental Purge**:
  - **Guardrail 1: 10-Second Mandatory Calm Delay**, inputs and submit buttons remain strictly disabled until the countdown finishes (pressing `Esc` cleanly stops active countdown timers without leaks);
  - **Guardrail 2: Dynamic Arithmetic Challenge**, generates dynamic mixed math equations (e.g. `23 + 19 = ?` or `7 × 8 = ?`);
  - **Guardrail 3: Current Account Password Re-Authentication**, both teacher and admin consoles require re-entering the current login password in production (5 wrong attempts revoke the session; local `?demo=1` preview remains password-free);
  - **Guardrail 4: Native Browser Confirmation Dialog**, providing an ultimate sanity check.
- **100% Feature Parity Between Teacher and Admin**:
  - Admin class management fully includes a **[Periods]** tab supporting creation, editing, lock toggling, archiving, and deletion;
  - All direct deletion and graduation purge actions are equally accessible in both teacher and admin panels.

### 13. Global Password Security Policy & Initial Password Tracking (v1.5.0 New)
- **Configurable Global Password Strength Policy**: Administrators can enable/disable password complexity requirements on demand with modular rules:
  - Minimum length (customizable between 6–32 characters);
  - Require uppercase letters (A-Z);
  - Require lowercase letters (a-z);
  - Require numbers (0-9);
  - Require special symbols / punctuation marks.
- **Dual-Track Exemption Architecture**: Admin account creation and password resets follow the fundamental baseline (6–128 characters) and are **exempt from custom complex policies**, making it fast and effortless for admins to hand out simple temporary passwords. Teachers modifying passwords self-service are strictly validated against the active global policy.
- **Initial Password Status Tracking & Badges**: Teacher accounts track `initialPasswordChanged` flag. Newly created teachers and reset accounts automatically display a prominent high-contrast orange badge **[Initial Password]**, while updated accounts show a soft gray **[Modified]** badge in the admin table.
- **Teacher Login Password Modal & Backend Enforcement**: Unmodified accounts automatically trigger a password change modal upon login. Supports both **Reminder Mode** (skippable) and **Mandatory Mode** (blocks exit/Esc on UI, enforces `403 PASSWORD_CHANGE_REQUIRED` across all teacher business API routes on backend, and rejects identical passwords with `400 PASSWORD_UNCHANGED`). Features real-time dynamic checkmarks (✓/○) beneath the input field as criteria are satisfied.
- **Emergency Bulk Reset Operation**: Provides a protected **[⚠️ Require All Teachers to Reset Password]** action requiring current `ADMIN` password re-authentication plus confirmation, resetting all active accounts in one click for school-wide security compliance.

### 14. Pure Frontend Multi-Level Custom Sorting, Natural Group Ordering & Zero-Cache Defaults (v1.4.0 New, v1.16.1–v1.19.0 Enhanced)
- **Pure Frontend Execution**: Sorting calculations run 100% in client-side memory and rendering pipelines without extra API requests or backend storage overhead.
- **Header-Click Direct Advanced Sort**: Clicking any numeric score column header in `teacher.html` (regular view scoring projects, Group Common Honor, personal/group totals, as well as 2×2 term-end summary periods, projects, and grand total) automatically activates single-rule **[⚡ Advanced Sort]** (`desc ↓ → asc ↑ → default order`) so tied scores are **always broken by Chinese Pinyin A-Z ascending**; clicking the Student Name column cycles Pinyin `A-Z → Z-A → default` (sorting intra-group only in expanded Group mode without breaking group clustering); clicking the Group Name column applies smart Arabic + Chinese natural numeral ordering (`1 < 1组 < 2组 < 二组 < 十组 < 希望小组`); inside the Seating Planner left mini-scoreboard, **[⚡ Advanced Sort]** stays permanently visible and **[Total Desc]** invokes the exact same cycle.
- **Multi-Level Custom Priority Rules & Ungrouped Bottom-Sinking**: Teachers can open the **[⚡ Advanced Sort]** modal (pre-filling any active header-clicked column as Priority 1; keeping `Group Total` and `Group Common Honor` available in Personal mode even when unchecked/hidden) to configure multiple priority levels with independent ascending/descending directions; when sorting by `Group Total` or `Group Common Honor` in Personal view, **ungrouped students always sink to the very bottom** (even below negative-score groups).
- **Mandatory Chinese Pinyin A-Z Fallback**: When records tie on all specified sorting levels, the system automatically applies an internationalized Chinese Pinyin (`Intl.Collator("zh-Hans-CN")`) ascending collation fallback, guaranteeing deterministic and stable roster ordering.
- **Zero-Cache Session-Only Behavior & Synchronized Header Highlight (v1.19.0)**: A colorful status badge appears above the table displaying active priority rules (`⚡ Field(↓/↑) > Pinyin(A-Z) [×]`) while single-rule header clicks keep the active column's `↓`/`↑` icon and `aria-sort` synchronized. Advanced Sort operates **strictly in-memory for the current page session with zero `localStorage` persistence** (actively clearing legacy cached keys) so teachers always land on their Class Settings default order upon entering or switching classes (paired with one-click persistent A-Z student sorting in both Teacher and Admin Class Settings).

### 15. System Announcements & Changelog Timeline (v1.3.0 New)
- **Dual Modules (Notice & Timeline)**: Admins can publish pinned announcements (plain multi-line text) and release changelog cards (version number, date, detailed change log).
- **Active Release vs. Silent Update**: Choose between **Publish as New Announcement** (re-triggers popup for all teachers) or **Silent Update** (fixes typos without re-prompting).
- **Native Modal with Serialized Queue & Anti-Fatigue Cookies**: Startup dialogs open strictly in sequence (password change → announcement → cloud draft recovery) using native `<dialog>` elements without stacking. Supports "Do not show again unless new announcement" remembered via teacher-isolated `SameSite=Strict` (+ `Secure` on HTTPS) cookies. A permanent **[📢 Announcements]** topbar button with an unread indicator allows on-demand review anytime.

### 16. Excel-like Intelligent Scoring & Conflict Resolution
- **Natural Language Score Parsing**: Table cells accept mixed Chinese/English text comments and score values (e.g., `[Active in class +2] Late -1` → net score `+1`). Only numbers with explicit `+` or `-` signs are summed; unsigned numbers (e.g. dates like `20260901`) are safely ignored with a friendly visual yellow badge; signed numbers with more than 2 decimal places (e.g., `+1.234`) are explicitly rejected on both frontend and backend instead of silently zeroing.
- **Local Draft Caching & Anti-Loss Protection**: Unsaved edits are immediately preserved in `sessionStorage`, seamlessly restored after unexpected page reloads or network drops. Active uncommitted drafts trigger standard browser `beforeunload` dialogs to prevent accidental tab closing.
- **Optimistic Concurrency Conflict Arbitration**: When multiple teachers update the same student cell simultaneously, an interactive conflict resolution panel lets teachers inspect side-by-side differences and choose between server latest vs. local draft values item-by-item.

### 17. Desktop & Mobile Responsive Experience with Dark Mode
- **Universal Dark Mode & Topbar Navigation (v1.19.1 Refined)**: Defaults to system color scheme (`prefers-color-scheme: dark`) with a manual three-state toggle (`Auto / Dark / Light`) persisted to `localStorage`. All screens and modals feature hand-tuned eye-protective color palettes. Clicking the top-left brand title smoothly returns to the console home view (exiting seating/summary without dropping drafts), while the adjacent open-source repository notice opens GitHub in a new tab.
- **Desktop (PC)**: Sticky frozen columns (Student/Group Name on left, Total on right, Header on top; expanded Group view pins both Group & Student Name on left); O(1) arrow-key and `Tab` cell focus navigation without full-table redraws (fully `rowSpan`-aware); centered popup drawers.
- **Mobile Responsive Layout (v1.5.1 Anti-Anomaly Design, v1.17.0 Expanded Group Support)**:
  - 44px topbar hides long URLs to prevent line breaks, overflow, or button clipping;
  - Lightweight 20px status row at the top of content scrolls out of view naturally, leaving 100% screen height for grading;
  - Compact floating toolbar (~68px height) displaying **6+ scoring projects simultaneously** with smooth horizontal swipe; on `<= 768px` screens, expanded Group view lets the leftmost Group column scroll horizontally while pinning Student Name at `left: 0` with a 3px group-color left bar;
  - Top-anchored score editing drawer (`top: 12px`) completely avoiding virtual software keyboard occlusion.

### 18. Enterprise-Grade Security, Anti-Campus-NAT-DDoS, Optional 2FA, High-Risk Re-Auth & Transport Observability (v1.8.0–v1.22.0)
- **Independent Runtime Signing Key & Stateless HMAC Captcha (v1.22.0 Hardened)**: Captchas, IP hashes, guard keys, and TOTP setup tokens are signed using an independent 256-bit random runtime secret (`system/runtime_hmac.json`, optionally overridable via `CAPTCHA_HMAC_KEY` ≥ 32 chars) cached in isolate memory — completely decoupled from `env.ADMIN` so offline dictionary attacks against `ADMIN` via captcha tokens are impossible, while keeping hot-path `GET /api/auth/captcha` at **zero R2 reads and zero R2 writes** and never falling back to `env.ADMIN`.
- **Atomic Concurrent Login Rate Limiting & Campus-NAT-Friendly Anti-DDoS (v1.22.0 Upgraded)**:
  - **Pre-Password Atomic Quota Reservation**: After captcha verification and before password checking, `(IP + account)` login attempts atomically reserve quota via R2 ETag CAS (failing closed with `503 LOGIN_BUSY` on write contention), eliminating concurrent race bypasses of the 8-attempt ceiling; `admin` password verification uses `PBKDF2-100k`, and post-login guard cleanup automatically schedules a deferred `waitUntil` retry on transient `429` errors;
  - **Bounded Unknown-Username Folding & Progressive IP Soft Throttling**: Non-existent valid usernames are folded per IP into at most 32 bounded buckets (preventing R2 key-flood amplification while preserving 9th-attempt `429` parity and zero account enumeration, with read-only pre-check writing zero replay markers on full buckets); failed logins also trigger 4-hour async cleanup, and IP failure tracking enables 15-second write coalescing above 120 failures while **never hard-blocking a campus NAT IP** — cumulative wrong-password counts of **30 / 60 / 120** apply **`+1.5s / +3s / +5s`** delays only to invalid-password responses while teachers entering the right password log in uninterrupted;
  - **Optional Regular-Login 2FA & Anti-Lockout Admin Emergency Login (v1.21.0–v1.22.0)**:
    - Regular `admin` login supports optional two-step 2FA (disabled by default on fresh deploys and legacy upgrades to avoid accidental lockout; automatically enabled when binding TOTP and toggleable anytime inside Security Center). When enabled, step 1 validates password + captcha without issuing a cookie, and step 2 verifies a 6-digit TOTP code or unused recovery code before issuing a session;
    - **Admin Emergency Login** verifies the `ADMIN` master password via `PBKDF2-100k` **first with zero R2 reads/writes on wrong password** (preventing external attackers from locking out the escape hatch); only after `ADMIN` matches does the second factor enforce atomic 10-attempts/10-minute rate limiting (5-minute cooldown), returning uniform `401` responses with 1.5–2s delay to avoid any `429` side-channel; recovery codes support 1-click copy, `.txt` download, and same-page `@media print` offline printing, while TOTP setup renders a `216×216px` pure-black offline ISO/IEC 18004 (V1–V10) `<svg>` QR code (zero third-party QR APIs) with standard Google/Microsoft Authenticator `otpauth://` URI support.
- **High-Risk Operation Password Re-Authentication & Concurrent Session-Reauth Protection (v1.22.0 New)**:
  - **8 Protected High-Risk Actions**: Introduces `POST /api/auth/reauth` issuing 5-minute session-, action-, and class-scoped `X-Reauth-Token` tokens (or inline `currentPassword`, excluded from idempotency `mutationHash`) enforcing password re-authentication across 6 admin actions (full backup/snapshot restore, full-site migration import, permanent class deletion, class graduation purge, permanent teacher deletion, require-all password reset) and 2 teacher actions (class snapshot/backup overwrite, class graduation purge);
  - **Atomic Session Revocation & Pre-Validation**: All authenticated password re-checks and teacher password changes atomically reserve failure attempts via CAS before verification (teacher password changes pre-validate new password format/policy first so typos never waste attempts), revoking the session in R2 and clearing cookies immediately (`401 SESSION_REVOKED`) on the 5th failure;
  - **Gentle Weak `ADMIN` Reminder**: When `ADMIN` is shorter than 8 characters or lacks uppercase, lowercase, digits, or symbols, only the `admin` session sees a dismissible gentle security notice in the admin console (never blocking login or exposed to teachers).
- **4-Tab Admin Security Center, Zero-`R2.get()` Auto-Cleanup & Bidirectional Login Logs (v1.21.0 New)**:
  - **Tab 1 — Login Security & R2 Runtime Cleanup**: Lists active account cooldowns and soft-throttled IPs with 1-click unlock; powered by Pages `context.waitUntil()` (4-hour isolate cooldown, triggered on both success and failure login paths) that sweeps expired `captchas/` (>15m), `guards/` (>1h), `sessions/` (>9h), and `drafts/` (>7d+1h) strictly from `R2.list()` `obj.uploaded` timestamps with **zero `R2.get()` reads**, paired with real-time object stats and 4 scoped 1-click manual cleanup buttons (`expired`, `guards_captchas`, `sessions_others`, `logs`) that never delete the operating admin's own session or business data;
  - **Tab 2 — Login Logs, Live Connection Telemetry & 4 Configurable Transport Notices**: Asynchronously records every successful login's full transport protocol state (`logs/login_admin.json` last 50, `logs/login_teacher_{username}.json` last 30 with cascade delete on teacher deletion, `logs/login_recent.json` schoolwide last 100) combining authoritative server `request.cf` (`tlsVersion`, `httpProtocol`, `colo`) with parallel same-origin `/cdn-cgi/trace` telemetry (`sni`, `kex` for ECH & Post-Quantum key exchange); admins can independently toggle 4 teacher top-banner transport notices (`TLS 1.3`, `HTTP/3`, `ECH`, `Post-Quantum`; only `TLS 1.3` enabled by default) while teachers can inspect their own recent 30 login logs and live connection details via the topbar **Login Logs** modal (zero false positives on local `localhost` or `?demo=1`);
  - **Tab 3 — Emergency Login & 2FA Credentials**: Requires current `ADMIN` password re-verification to generate/disable 10 single-use recovery codes (plaintext shown only once, wiped on modal close), bind/enable/disable offline TOTP, and toggle optional 2FA on regular admin login;
  - **Tab 4 — Optional UA Access Control**: Disabled by default (`enabled: false`); once manually enabled by an administrator, enforces **allowlist exemption > empty-UA block > denylist `403` > default allow** across non-local pages and `/api/*` using substring matching only (no regex, preventing ReDoS) with a 30-second in-memory cache and R2 `fail-open`; includes 1-click current-browser safe-substring whitelisting, live anti-self-lockout preview, mandatory pre-save validation against the admin's own browser UA (`UA_SELF_LOCKOUT`), and explicit confirmation before saving overly broad denylist tokens (`UA_TOO_BROAD`).
- **Random Strong Password Generators (v1.21.0 New)**: Built-in client-side CSPRNG unbiased random strong password generators are available in Teacher self-service password change (honoring active global password policy), Admin teacher create/reset password modals (without restricting manual temporary passwords), and Admin `.csmigrate` encrypted export.
- **Edge Server-Side Gating, Single-Host HSTS, Strict CSP & Defense-in-Depth (v1.15.2–v1.22.0)**:
  - `_worker.js` blocks production non-API `*.pages.dev` page routes directly with `421` (zero R2 reads), rejects non-`GET/HEAD` non-API methods with `405` (`Allow: GET, HEAD`), redirects non-local plaintext HTTP page requests with `308` to HTTPS, rejects non-local plaintext HTTP `/api/*` requests with `426 HTTPS_REQUIRED`, emits single-host `Strict-Transport-Security: max-age=31536000` (scoped strictly to the current hostname without `includeSubDomains` or `preload` to avoid interfering with parent or sibling subdomains), and enforces server-side session and role gating on `/admin*` and `/teacher*` before serving static assets (transient R2 5xx errors return `503` **without emitting `Set-Cookie` to wipe valid sessions**; local `?demo=1` preview preserved); all three HTML pages also run an immediate fail-closed client HTTPS/secure-context guard on non-local hosts; CLI deployments (`npm run deploy` and `wrangler.toml.example`) build and deploy `./release` so `_worker.js` edge defenses are never bypassed;
  - All HTML pages receive HTTP `Content-Security-Policy` (matching inline script SHA-256 hashes plus `frame-ancestors 'none'; object-src 'none'`, keeping `img-src 'self' data:;` and `connect-src 'self'` strictly locked down), `Cache-Control: no-store, no-cache, must-revalidate`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, and `X-Frame-Options: DENY`; all `/api/*` JSON responses also include `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and `Cross-Origin-Opener-Policy: same-origin`;
  - Cookies enforce `HttpOnly; SameSite=Strict; Secure; Path=/` (with `__Host-` prefix in production); all mutating APIs verify exact same-origin plus constant-time `async assertCsrf`; class IDs ending with `_snapshots` are uniformly rejected across all entry points; JSON migration batches enforce per-object 64-hex SHA-256 checksums; teacher accounts carry unpredictable unique `uid`s alongside `security.sessionEpoch` to prevent deleted-account session resurrection or draft inheritance; `.csbak` enforces `v2` AES-GCM AAD metadata integrity; production deployments should also enable a Cloudflare WAF rate-limiting rule (action **`Block`**, not `Managed Challenge`) on `/api/auth/login`.

---

## 📁 4 Core Files Inventory

The entire production system is composed of strictly 4 pure native core files with zero nested subdirectories:

```text
├── _worker.js         # Cloudflare Pages Advanced Mode backend API router, edge gating, HSTS/HTTPS, independent runtime signing key & high-risk re-auth engine
├── login.html         # Login page with offline inline SVG favicon, HTTPS guard, theme toggle, math captcha, optional two-step 2FA, anti-lockout Admin Emergency Login & same-origin /cdn-cgi/trace telemetry
├── admin.html         # Administrator control panel (teachers, classes, batch student import & A-Z sort, groups & colors, periods, gentle weak-ADMIN notice, 6 high-risk re-auth guards, full-site migration, backup, 4-tab Security Center w/ regular-login 2FA toggle, offline QR TOTP, recovery code print, R2 cleanup, login logs & UA control, policy, announcements & 4-layer v2 offline watermark verifier)
├── teacher.html       # Teacher score ledger (personal & dual-mode group scoring, common honor, batch student import & A-Z sort, custom/random group colors, 4-entry grouping, drag-resizable columns, cloud draft pulse, 2×2 summary, cloud seating planner, fullscreen projection, same-page landscape printing, transport notice banner, personal login logs, strong password generator, class restore/purge password re-auth & 4-layer v2 watermark verifier)
├── LICENSE            # MIT License text
├── README.md          # Comprehensive Chinese Documentation
└── README.en.md       # Comprehensive English Documentation
```

### R2 Private Object Storage Schema

```text
system/catalog.json            # Teacher accounts, PBKDF2 hashes, class catalog, password policies, master backup key, adminSessionSalt, admin emergency credentials (recovery/TOTP + regular-login 2FA toggle), transport notice toggles, UA policy & initial status
system/runtime_hmac.json       # Independent 256-bit random runtime signing key (for captchas/guards/short-lived tokens, decoupled from env.ADMIN; excluded from backups & migrations)
system/announcement.json       # System announcements, version changelog timeline & release versions
system/snapshots.json          # Admin cloud snapshot index and stats metadata (quota: 30 manual snapshots, FIFO: 5 auto emergency snapshots)
snapshots/{snapshotId}.json    # Admin cloud snapshot full business payload (backupMasterKey, adminSessionSalt & admin emergency credentials stripped)
classes/{classId}.json         # Class stable structure (incl. group.color), periods, personal scores & Group Common Honor (p_sys_group_honor), cloud seating charts (seatingCharts, up to 30), revisions & receipts
classes/{classId}_snapshots.json # Class snapshot index (quota: 10 manual snapshots, FIFO: 2 auto emergency snapshots)
classes/snapshots/{classId}_{snapshotId}.json # Class snapshot data payload (structure, periods & score matrix)
drafts/{classId}/{username}.json # Teacher private cloud draft storage (slash-isolated per teacher, 7-day auto-expiry; backwards-compatible with legacy drafts/{classId}_{username}.json)
sessions/{tokenHash}.json      # Opaque sessions, roles, PBKDF2-100k admin fingerprint or teacher uid, CSRF tokens, sessionEpoch, re-auth failure counter & fixed expiration timestamps
captchas/used_{jti}.json       # Single-use replay-guard markers written after stateless HMAC captcha or MFA challenge verification (0 writes on GET)
guards/acc_{hash}.json         # Composite IP + real account atomic quota reservation, windowAnchor & 2-min cooldown lock records
guards/acc_unk_{hash}.json     # Bounded 32-bucket per-IP cooldown records for unknown valid usernames (prevents R2 key-flooding without account enumeration)
guards/emg_2fa_{hash}.json     # Admin emergency login & two-step 2FA second-factor rate-limit records (only updated after ADMIN password passes)
guards/ip_{hash}.json          # Per-IP anomaly counter for soft throttling (30/60/120 failures -> +1.5s/+3s/+5s delay on wrong password only, 15s write coalescing >=120, never hard-blocking campus NAT)
logs/login_admin.json          # Recent successful admin login logs (last 50 entries, including all 4 transport protocol statuses)
logs/login_teacher_{username}.json # Per-teacher recent successful login logs (last 30 entries, cascade-deleted on teacher deletion)
logs/login_recent.json         # Schoolwide recent successful login summary (last 100 entries, asynchronous non-blocking writes)
```

> **Operations Tip (Built-in Zero-`R2.get()` Auto-Cleanup + Optional R2 Lifecycle Rules)**:
> Starting in `v1.21.0`, the built-in Pages `context.waitUntil()` cleanup engine (4-hour isolate cooldown; triggered on successful logins, failed logins, and admin catalog reads since `v1.22.0`) sweeps expired `captchas/`, `guards/`, `sessions/`, and `drafts/` purely via `R2.list()` `obj.uploaded` timestamps with **zero `R2.get()` reads**, paired with 4-scope 1-click cleanup in Admin **Security Center**. You may still optionally configure **Object lifecycle rules** in Cloudflare R2 (**Settings → Object lifecycle rules**) to auto-expire `captchas/`, `guards/`, and `sessions/` after **1 day** as an additional storage hygiene layer.

> **Dual-Mode Management (Soft Archive vs. Permanent Deletion)**:
> - **Soft Archive (Archive)**: Temporarily stows away entities; can be 1-click restored anytime with complete score histories and group memberships intact.
> - **Permanent Deletion (Delete)**: Physically wipes entities, atomically purging all corresponding score cells across all current and historical periods within a single atomic R2 operation to avoid orphan garbage data.

---

## 📊 Supported Scale & System Boundaries

| Dimension | Recommended Limit | Description |
| :--- | :--- | :--- |
| **Classes** | Up to 20 active classes; 35 total classes hard ceiling (active + archived) | Suitable for multi-class grade levels; `MAX_TOTAL_CLASSES = 35` preserves Workers Free 50-subrequest headroom |
| **Teacher Accounts** | Up to 100 teachers | Supports many-to-many permission bindings |
| **Students per Class** | Up to 100 students | Accommodates oversized classroom cohorts |
| **Projects per Class** | Up to 30 projects | Multi-dimensional evaluations (built-in **Group Common Honor** does not consume quota) |
| **Groups per Class** | Up to 20 groups | Multi-format names, optional custom colors, one-click random coloring & dual-mode evaluation |
| **Periods per Class** | Up to 50 periods per class (5–15 per semester typical) | Supports bi-weekly evaluation cycles and term summaries |
| **Cloud Seating Charts** | Up to 30 charts per class; default `6×6` (`1–15 × 1–16`), 20 doors/windows, 15 podiums/desks (width `6–96%`), 30 extra seats, 120 special cells | Auto-locks older charts with `rosterSnapshot`, never bumps `structureRevision`, supports fullscreen projection, dual-mode `2048×1440` large-font PNG export & 1-click A4 landscape print, and 4-layer `v2` scale/crop-resilient watermarking (`RS(88,56)`) |
| **Cell Content Limit** | Max 500 characters, score sum max `1,000,000` | Room for detailed feedback notes |
| **Batch Save Limit** | Max 500 cell updates per API request | Handles full-class bulk submissions |
| **Backup, Snapshots & Migration** | Max 25MB request body; 30 manual + 5 auto admin snapshots (10 + 2 per class); recent login logs (50 admin / 30 per teacher / 100 schoolwide); safe 8 objects / 512 KB per migration batch (`framed-v1` + auto-split retry), 50 keys per single-subrequest purge batch | Fits strictly within Workers Free `10ms` CPU and `50`-subrequest ceilings for `.csmigrate` cross-account rebuilds |

---

## 🚀 Rapid Deployment Guide

### Method 1: Cloudflare Pages Direct Upload (Drag-and-Drop, No Git Required, Recommended, 3-Min Setup)

1. **Download & Prepare the 4 Core Deployment Files**:
   - **Download Source**: Click the green **Code** button at the top right of this GitHub repository → **Download ZIP** (or clone via `git clone`);
   - **Extract Archive**: Extract the downloaded ZIP to a local folder;
   - **Select Core Files**: In the extracted folder, select these **4 core production files**:
     - `_worker.js` (Backend API router & security engine)
     - `admin.html` (Administrator console)
     - `login.html` (Unified secure login page)
     - `teacher.html` (Teacher ledger workspace)
   - **Compress into a Flat ZIP**: Select these 4 files and compress them into a ZIP archive (e.g. named `deploy.zip`; Windows: right-click `Send to -> Compressed (zipped) folder`; macOS: right-click `Compress 4 Items`);
     > **⚠️ Critical Note**:
     > Do **NOT** directly upload the original ZIP archive downloaded from GitHub! GitHub wraps repository files in a root subfolder (e.g. `Cloud-Score-main/`), which prevents Cloudflare Pages from detecting `_worker.js` at the root level. Always extract the files first, and compress the 4 core files into a **flat ZIP** (zero nested directories at root), or drag the folder containing only these 4 files directly into the browser.

2. **Create Cloudflare Pages Project & Upload**:
   - Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com/);
   - Navigate to **Workers & Pages** → **Create Application** → **Pages** → **Direct Upload**;
   - Enter your project name (e.g. `cloud-score`);
   - Drag and drop your flat 4-file ZIP archive (or folder) into the upload area and click **Deploy site**.

3. **Configure R2 Bucket and Master Secret (Crucial Step)**:
   - **Create R2 Bucket**: In the Cloudflare Dashboard left navigation, click **R2** → **Create bucket** (e.g. `cloud-score-data`, keep Public Access disabled);
   - **Bind Bucket & Secret**: Return to your Pages project → **Settings** → **Functions**:
     - **R2 bucket bindings**: Click Add binding, Variable name **must strictly be uppercase `R2`**, select your bucket;
     - **Environment variables**: Click Add variable, select Type as **Secret**, Variable name **must strictly be uppercase `ADMIN`**, enter your initial master password (20+ random characters with uppercase, lowercase, digits, and symbols recommended; if shorter than 8 characters or missing any character class, the admin console displays a dismissible gentle reminder);
     - *Optional `CAPTCHA_HMAC_KEY` Secret*: The runtime signing key auto-initializes as an independent 256-bit random secret in private R2 (`system/runtime_hmac.json`) with zero extra setup; if you prefer explicit external secret rotation, you may optionally configure a Secret named `CAPTCHA_HMAC_KEY` (≥ 32 characters).
   - **Redeploy to Activate**: On the Pages project overview page, click **Deploy a new version** and upload your flat ZIP (or folder) one more time to activate the environment and R2 bindings.
   - **Upgrading from `v1.21.2` or earlier**: After deploying `v1.22.0`, rotate your `ADMIN` Secret under **Settings → Functions → Environment variables** and redeploy once to eliminate any historical captcha-signing exposure from earlier versions.

4. **Bind a Custom Domain & Initial Login (Required)**:
   - Open your Pages project's **Custom domains** tab, bind your own domain (e.g. `https://score.yourdomain.com`), and wait for DNS/SSL activation;
   - **Always access the production system via your bound custom domain** (production API and page requests on default `*.pages.dev` domains are intentionally blocked with `421` with zero R2 reads for security isolation);
   - Visit `https://score.yourdomain.com`; you will automatically be redirected to `/login.html`;
   - Enter username `admin` and the password configured in the `ADMIN` Secret, solve the arithmetic challenge, and enter the admin console to configure classes, teachers, and security policies.
   - **Recommended (Optional R2 Lifecycle Rules & Cloudflare WAF Login Rate Limiting)**:
     - Built-in `waitUntil()` 4-hour zero-`R2.get()` auto-cleanup automatically expires temporary `captchas/`, `guards/`, `sessions/`, and stale `drafts/` objects; you can also optionally add 1-day auto-expiration rules for `captchas/`, `guards/`, and `sessions/` under **R2 Bucket → Settings → Object lifecycle rules**;
     - Under your custom domain's **Security → WAF → Rate limiting rules**, add an edge rate-limiting rule targeting `URI Path equals /api/auth/login` (e.g., 15–20 requests/minute per IP) and set the action to **`Block`** (avoid **`Managed Challenge`** on JSON `fetch` login endpoints, as challenge HTML causes XHR errors).

---

### Method 2: Git Zero-Configuration Deployment

1. **Fork or Import to GitHub**:
   - Fork this repository to your personal GitHub account;
   - In Cloudflare Pages, choose **Connect to Git** and select your repository;
   - **Build Configuration** (Native `_worker.js` runtime; no Node.js build or npm commands required):
     - Framework preset: `None`;
     - Build command: *Leave completely empty*;
     - Build output directory: *Leave completely empty* (or `/`);
2. **Configure R2, Secret Variables & Custom Domain**:
   - In Pages **Settings → Functions**, add R2 bucket binding (variable name strictly uppercase `R2`) and Secret variable (strictly uppercase `ADMIN`);
   - Bind your domain under **Custom domains**, trigger a redeployment, and visit your custom domain for initial login;
   - If deploying from the full source repository via Wrangler CLI, always run `npm run deploy` (which automatically builds and deploys `./release` with `_worker.js` edge defenses; never deploy `./public` directly).

---

## ❓ Frequently Asked Questions (FAQ)

### Q1: Accessing the domain returns 500 or "Static asset binding is unavailable" / "Internal Server Error"?
- **Cause**: The Pages Functions runtime cannot locate the `R2` bucket binding or the `ADMIN` Secret.
- **Solution**:
  1. Ensure the R2 binding variable name is **strictly uppercase `R2`**;
  2. Ensure the environment variable is set as **Secret** with variable name **strictly uppercase `ADMIN`**;
  3. Re-deploy the ZIP (or push a commit) after setting variables to apply changes.

### Q2: A teacher account was locked due to incorrect password attempts, or someone is trying to lock out the campus network?
- **Cause**: Built-in campus-NAT-friendly anti-brute-force login protection (`v1.21.0`). After 8 consecutive failed password attempts for an account on a specific IP, only that single `(IP + account)` enters a short 2-minute cooldown (switching to another teacher username on the same login page immediately clears the lockout without affecting colleagues sharing the same campus NAT; stateless HMAC `cap2_` captchas perform zero R2 reads/writes on `GET`). Even if an attacker sends 30 / 60 / 120 failed password attempts from the same shared IP, the server **never hard-blocks the campus IP** — it only applies `+1.5s / +3s / +5s` failure delays to wrong-password responses while teachers entering the right password log in normally.
- **Solution**: For a single-account cooldown, simply wait 2 minutes for automatic recovery, or have the administrator open `/admin.html` → **Security Center** to inspect active locks and click **Unlock** or **Unlock All**. If the `admin` account itself is under continuous password-stuffing cooldown, click **Admin Emergency Login** on `/login.html` and authenticate with `ADMIN` password + a pre-generated 1-time recovery code or offline TOTP authenticator code to bypass cooldowns and captchas immediately.

### Q3: Why does a teacher see a password change modal immediately upon login?
- **Cause**: Starting in v1.5.0, new or admin-reset accounts are tracked with an initial password state. In `v1.16.0`, Mandatory Mode enforces backend blocking (`403 PASSWORD_CHANGE_REQUIRED`) across all teacher business APIs and rejects reusing the current initial password (`400 PASSWORD_UNCHANGED`).
- **Solution**: Teachers follow the on-screen checklist to set a new personal password different from the initial password once. After submitting, the ledger loads automatically. Admins can also toggle to "Reminder Mode" or disable the password strength policy entirely in `/admin.html`.

### Q4: How do I handle student graduation, transfers, or clearing a graduating cohort?
- **Single Student Departure/Transfer**: In the Teacher Ledger (Class Settings) or Admin Console (Students Tab), tap **[Delete]** (or **[Permanent Delete]** in archives). The student is permanently removed and all historical scores across all periods are atomically purged.
- **Graduating Cohort Departure (Graduation Purge)**: In Class Settings, tap **[Class Graduation Purge]**. Keep the default-checked options to clear all periods' **Group Common Honor** scores (group names & colors are always preserved) and to clear seating chart history while retaining 1 blank physical classroom layout template. After a 10-second mandatory calm delay, arithmetic challenge verification, **current login password re-authentication**, and final dialog confirmation, all student names and historical personal scores across all periods are wiped cleanly, while all scoring projects, groups, periods, and the classroom layout template remain intact for the next class.
- **Class Deletion**: Administrators can tap **[Delete Class]** at the top of the Class Details panel in `/admin.html`. After re-authenticating with the current `ADMIN` password, all teacher assignments are cleanly unlinked and the cloud R2 storage object and class snapshots are permanently deleted.

### Q5: What should I do if the platform loads slowly on school networks or specific regional ISPs?
- **Cause**: Some campus network exits or local ISPs may experience routing latency or QoS traffic throttling towards Cloudflare's default Anycast edge IPs.
- **Solution**: If access is slow on campus networks, you can optimize Cloudflare ingress IPs and map the fastest IP to your system `hosts` file. You can use the companion tool [cf-ip-picker](https://github.com/mayunqing1230/cf-ip-picker) to benchmark and select the lowest-latency, zero-packet-loss Cloudflare ingress IP and bind it to **your bound custom domain** in `hosts` for a noticeable speed boost.

### Q6: How do I migrate all site data when switching Cloudflare accounts, Pages projects, or R2 buckets?
- **Important Distinction**: **[Data Backup & Snapshots]** is designed for same-site operational rollbacks of business data (intentionally stripping `backupMasterKey`, `adminSessionSalt`, and admin emergency credentials on export while preserving live keys on import), whereas cross-account / cross-Pages / cross-R2 rebuilds must use **[Full-Site Migration]**.
- **Recommended Steps**:
  1. Log in to the **source site's** `/admin.html` → **[Full-Site Migration]**, set a strong migration passphrase (at least 8 characters with uppercase, lowercase, digits, and special symbols — or use the 1-click random strong password generator), and export the encrypted `.csmigrate` package (includes the `backupMasterKey` entropy, admin emergency credential hashes, UA policy, teacher PBKDF2 hashes, active & archived classes, all global & class snapshots, announcements, and valid 7-day drafts; Cloudflare's `ADMIN` Secret is never exported so keep your migration passphrase safe);
  2. In the **new Cloudflare account**, create a fresh R2 bucket (bound as `R2`) and a new Pages project, set the new `ADMIN` Secret, bind a custom domain, and upload the 4 core files;
  3. Log in to the **new site's** custom domain `/admin.html` using the new `ADMIN` password → **[Full-Site Migration]**, upload `.csmigrate`, decrypt with your passphrase (imports remain backwards-compatible with legacy passphrases), review the comparison summary, re-enter the target site's `ADMIN` password to complete re-authentication, and submit the import (supports both brand-new empty R2 initialization and non-empty R2 strict mirror overwrites, with free-tier friendly batching, `429/5xx` backoff retries, and automatic binary-split fallback; each site's independent `system/runtime_hmac.json` is never transferred and initializes freshly on the target site). Teachers can continue logging in with their existing passwords and decrypting previously exported `.csbak` class backups.

### Q7: Accessing `*.pages.dev` shows a custom-domain prompt or returns `421`?
- **Cause**: To prevent bypassing custom-domain WAF or access policies via default `*.pages.dev` or preview hostnames, production `/api/*` and page requests to `*.pages.dev` are intentionally rejected with `421` with zero R2 access.
- **Solution**: Bind a custom domain in Cloudflare Pages (**Custom domains**) and access the application exclusively via your custom domain. Built-in `waitUntil()` 4-hour zero-`R2.get()` auto-cleanup handles temporary R2 objects automatically (optional 1-day R2 lifecycle rules for `captchas/`, `guards/`, and `sessions/` can still be added), and configuring a **Cloudflare WAF Rate Limiting** rule on `/api/auth/login` with action **`Block`** (not `Managed Challenge`) is recommended for edge-layer protection.

### Q8: How is 【Group Common Honor】 calculated in Group Total vs. Personal Total, and how do custom group colors interact with Visual Accessibility?
- **Scoring Rules**: `Group Total` = sum of all active members' personal project scores + `Group Common Honor` (**counted once — never multiplied by member count**; archived members are excluded). `Personal Total` = the student's own personal project scores + their current group's `Group Common Honor` (`0` if ungrouped). Even if you uncheck and hide the Group Common Honor column on the Personal ledger, it is still always included in `Personal Total`.
- **Color Precedence**: Custom group colors are completely optional. Groups without a custom color follow the system default and **[Visual Accessibility]** palette. When a custom color is set (manually or via **[One-Click Random Colors]**), that group's Group Name / Common Honor / Group Total cells and group chips prioritize the custom color for quick visual distinction, while middle personal project cells continue to honor Visual Accessibility; you can restore default colors anytime with one click.

### Q9: Can exported seating charts or direct browser screenshots still be verified after WeChat/QQ downscaling, JPEG compression, or cropping — does dark mode turn exports black, and can I print directly?
- **100% Decoupled from Browser Theme + Huge Box-Filling Names + Direct Landscape Print (`v1.19.3`)**: Regardless of whether light or dark mode is active in the browser, exported `2048×1440` charts always render on dedicated print/sharing palettes — **Color Sharing Edition** (`#f8faf8` clean paper base with vivid warm-orange computer desk) or **Ink-Saving B&W Print Edition** (`#fafafa` pure white zero-gray base with crisp pure black contours and circled group badges), with enlarged bold projector-friendly coordinates, auto-fit huge bold student names (supporting 2/3/4/5+ char names), clean text-only domain header (no school icon), and mandatory faint diagonal grid anti-screenshot visible watermarks stamped to the exact minute (`YYYY-MM-DD HH:MM`). Click the vivid solid-blue **Print** (`打印`) button inside the export modal to invoke same-page `@media print` A4 landscape single-page printing or Save as PDF (all visible + invisible watermarks preserved, zero popup blockers, auto-reopens modal with selections preserved; main ledger `Ctrl+P` unaffected).
- **4-Layer Robust Offline Verification + `Ctrl+V` Clipboard Paste (Minute-Precision, `v1.19.2` Scale & Heavy-Crop Upgrade)**: Every export embeds PNG `iTXt` (Layer 1), 7-copy pixel LSB (Layer 2), and **`v2` periodic spread-spectrum watermarking** (Layer 3: `256×256` tile, `8×8` macroblocks, `4×2` RS symbol grouping, `RS(88,56)` error-and-erasure ECC up to 16 pure byte errors or `e+2t≤32`, symmetric gamut-safe `alpha=7` across color & B&W, 45 folded tile copies). The **live webpage seating editor overlays Layer 4 visible + matching `v2` periodic spread-spectrum watermarks** (`alpha=5`, `RS(88,56)`, `MutationObserver` guard). Both Teacher and Admin verifiers integrate **border-breaking segmented high-pass filtering**, **5-path blind scale sync** (full-frame ratio / `1:1` native / 13 platform & DPR presets / `512×512` 2D FFT autocorrelation lattice discovery for unknown isotropic & anisotropic scales / log-scale blind sweep), and **`128×128` Wiener deconvolution**. Whether inspecting lossless PNGs, non-original WeChat forwards (short-edge `1280`, e.g. `1820×1280`), aggressive chat compression (long-edge `1280`, e.g. `1280×900`, down to `960×675` / `800×562`), double-forwarded photos, heavily cropped fragments (down to ~7%–11% area after forwarding), or scaled/cropped browser screenshots, upload the file or press **`Ctrl+V`** inside **[Verify Watermark]** to recover domain, teacher, class ID, export mode/view, 24-bit signature, and minute-precision timestamp (`YYYY-MM-DD HH:MM`) offline.

### Q10: How do I configure and use Admin Recovery Codes, Offline TOTP (Google / Microsoft Authenticator), Optional Regular-Login 2FA, and Emergency Login?
- **Provisioning**: Log in to `/admin.html`, open **Security Center** → **Emergency Credentials**, and re-enter your current `ADMIN` master password:
  - **10 Single-Use Recovery Codes**: Click **Generate 10 Recovery Codes** to view the plaintext set once (`01-XXXXX-XXXXX`, each code single-use; rotating `ADMIN` later does **not** invalidate unused recovery codes). Save them offline via **Copy All**, **Download `.txt`**, or **Print Offline Copy** (`@media print`).
  - **Offline TOTP Authenticator (6-digit / 30s / SHA-1)**: Click **Configure QR Binding** to render an offline ISO/IEC 18004 pure-black `<svg>` QR code encoding the standard `otpauth://totp/Cloud-Score:admin@<host>?secret=<32-char-Base32>&issuer=Cloud-Score` URI:
    - **Google Authenticator**: Tap `+` → **Scan a QR code** to import directly.
    - **Microsoft Authenticator**: Tap `+` → choose **Other account (Google, Facebook, etc.)** before scanning the QR code.
    - **Manual / Password Manager Import**: Use **Copy Key** for manual Base32 entry (Time-based / TOTP), or **Copy `otpauth://` URI** for password managers like Bitwarden / 1Password / KeePassXC (note: if generating a QR code manually in an external tool, always encode the full `otpauth://` URI rather than a bare Base32 secret).
    - Enter the current 6-digit code shown by your authenticator and click **Verify & Enable** to encrypt and activate TOTP in R2.
- **Optional Two-Step 2FA on Regular Admin Login (`v1.22.0` New)**:
  - Fresh deployments and upgrades from earlier versions keep regular-login 2FA **off by default** to guarantee smooth upgrades with zero accidental lockout.
  - When you bind and enable (or re-bind) TOTP inside Security Center, regular-login two-step 2FA turns **on automatically**: logging in as `admin` verifies password + captcha first (without issuing a cookie), then prompts for a 6-digit TOTP code (or an unused recovery code) before issuing a session.
  - If you prefer using TOTP purely for emergency recovery, uncheck **Require 2FA on regular login** inside **Security Center → Emergency Credentials** and save with your current `ADMIN` password anytime (and re-enable whenever needed).
- **Anti-Lockout Emergency Login**: Even if the `admin` account is under a 2-minute `(IP + admin)` cooldown from malicious password attempts on a shared campus NAT, click **Admin Emergency Login** on `/login.html` and submit `ADMIN` + either an unused recovery code or a 6-digit TOTP code to bypass cooldowns and captchas immediately (the emergency endpoint checks `ADMIN` via `PBKDF2-100k` first with zero R2 reads/writes on wrong password so attackers can never lock out the escape hatch; switching back to regular login clears the username field automatically).

### Q11: Why do certain destructive operations ask for my login password again in `v1.22.0`, and what happens if I enter it wrong?
- **Protected Scope (`v1.22.0` New)**: To protect against unauthorized destructive actions on an unattended classroom podium computer or shared office browser session, the server enforces fresh password re-authentication across **8 high-risk actions**:
  - **6 Admin Actions** (verify current `ADMIN` master password): Full backup/snapshot restore, full-site migration import, permanent class deletion, class graduation purge, permanent teacher deletion, and require-all teacher password reset (in addition to Security Center emergency credential management);
  - **2 Teacher Actions** (verify the teacher's current login password): Class snapshot rollback / `.csbak` encrypted backup overwrite and class graduation purge (local `?demo=1` preview remains password-free).
- **Security Behavior**: Passing verification issues a 5-minute `X-Reauth-Token` strictly scoped to the current session, action, and class, and closing the modal clears the password field automatically. Entering the wrong password **5 consecutive times** within a session immediately revokes the session in R2, clears cookies, and returns to `/login.html` (clearing in-memory dirty flags on the teacher page first so `beforeunload` never traps the redirect).

---

## Architecture Trade-Offs & Security Boundaries

To help school IT administrators and deployers understand the campus operational context behind key design decisions, the table below summarizes Cloud-Score's architectural trade-offs and security boundaries:

| Topic | Intentional Design | Rationale & Security Boundary |
| :--- | :--- | :--- |
| **Admin Temporary Password Exemption** | Admin-created or admin-reset teacher passwords require `6–128` chars and are exempt from custom global complexity rules; a 1-click CSPRNG random strong password generator is provided optionally. | School administrators frequently issue quick verbal/printed temporary passwords; combined with `initialPasswordChanged = false` tracking and teacher-side **Mandatory Password Change** (`403 PASSWORD_CHANGE_REQUIRED` + `400 PASSWORD_UNCHANGED`), teachers are forced to pick a policy-compliant personal password on first login. |
| **Preserving Teacher Hashes on Migration/Restore** | Full-site `.csmigrate` rebuilds and same-site admin snapshot restores preserve teachers' original PBKDF2-SHA-256 password hashes (`100,000` iterations, unique random salt) while strictly allowlist-sanitizing teacher fields. | Avoids locking out dozens of teachers during disaster recovery or Cloudflare account migration; meanwhile `security.sessionEpoch` invalidates all pre-restore teacher sessions in O(1), and same-site daily `.json` exports strip `backupMasterKey`, `adminSessionSalt`, and admin emergency credentials. |
| **Campus-NAT Anti-DDoS & Stateless Captcha** | `GET /api/auth/captcha` issues stateless HMAC-SHA-256 `cap2_` tokens using the independent runtime secret (`system/runtime_hmac.json`, 0 R2 reads/writes; wrong captcha never counts as a failure); regular login atomically reserves `(IP + account)` 8-attempt/2-min quota via R2 ETag CAS before password checking (`503 LOGIN_BUSY` on contention); unknown valid usernames fold into at most 32 bounded buckets per IP; 30 / 60 / 120 wrong-password failures per IP trigger progressive soft throttling (`+1.5s / +3s / +5s` delay on wrong passwords only, with 15s write coalescing above 120) rather than a campus-wide IP hard block or cross-IP username hard lock. | Hundreds of teachers in a school typically share one campus NAT outbound IP. Hard-blocking an IP lets one student lock out the entire school, while cross-IP username hard-locking lets a student lock out a specific homeroom teacher from a mobile hotspot. Admins also have an anti-lockout dual-factor Emergency Login channel (checking `ADMIN` via `PBKDF2-100k` first with zero R2 reads/writes on wrong password before rate-limiting the second factor). |
| **No Startup 503 Gate on `env.ADMIN` (Gentle Admin Reminder)** | Backend does not fail-closed with `503` based on `env.ADMIN` character-class complexity at runtime; if `ADMIN` is `< 8` chars or lacks uppercase/lowercase/digit/symbol, only the `admin` console displays a dismissible gentle reminder banner. | Prevents existing school deployments from suffering an unexpected outage upon upgrading; administrators are strongly encouraged to set a 20+ char high-entropy random `ADMIN` Secret, rotate `ADMIN` after upgrading to `v1.22.0`, and enable TOTP 2FA. |
| **PBKDF2 100,000-Iteration Platform Ceiling** | Password hashing and `admin` verification use `PBKDF2-SHA-256` at `100,000` iterations with unique 128-bit salts (the maximum natively permitted by Cloudflare Workers WebCrypto). | Cloudflare Workers WebCrypto throws `NotSupportedError` above `100,000` iterations; Cloud-Score maximizes platform-native KDF cost and pairs it with atomic server-side rate limiting and strong password guidance. |
| **R2 Same-Bucket Encryption Boundary & Flat File Layout** | Ships as 4 flat core runtime files (`_worker.js`, `login.html`, `admin.html`, `teacher.html`) with all HTTP security headers injected dynamically; `.csbak v2` and encrypted TOTP secrets derive keys from `backupMasterKey` stored in private R2 (`system/catalog.json`). | Keeps deployment minimal with zero config drift. `.csbak v2` and TOTP encryption protect against offline file leaks and text-editor tampering outside R2, **not against compromise of the R2 bucket's own read permissions** — always keep R2 Public Access disabled and enable 2FA/hardware keys on your Cloudflare account. |
| **Single-Host HSTS & HTTPS Enforcement** | Production non-local HTTPS emits `Strict-Transport-Security: max-age=31536000` scoped strictly to the current hostname (without `includeSubDomains` or `preload`), redirects HTTP pages with `308`, rejects HTTP APIs with `426 HTTPS_REQUIRED`, and runs a fail-closed client HTTPS guard (`localhost`, `127.0.0.1`, `[::1]`, and `?demo=1` exempt). | Protects the Cloud-Score hostname with HTTPS and `__Host-` cookies without interfering with the parent domain or unrelated sibling subdomains, while preserving zero-cert local development and offline `?demo=1` previews. |
| **Pages `_worker.js` vs. Cloudflare Dashboard Division** | App-layer protections (edge session/role gating, `421` `*.pages.dev` isolation, `405`, CSP/COOP/CORP/HSTS, campus-NAT soft throttling, dual-factor Emergency Login, `waitUntil()` zero-`R2.get()` auto-cleanup, optional UA filter, login logs) run natively inside `_worker.js`; L3/L4/L7 volumetric DDoS absorption, IP rate-limit `Block` rules, TLS 1.3 / HTTP/3 / ECH / PQ negotiation, and optional R2 lifecycle rules belong in the Cloudflare Dashboard. | Cloudflare Pages Functions cannot alter edge TLS handshakes or drop volumetric floods before Worker invocation; pairing `_worker.js` defenses with Dashboard WAF (`Block` on `/api/auth/login`), R2 Public Access disabled, Cloudflare 2FA, and TLS 1.3 / HTTP/3 / ECH settings yields defense-in-depth with zero paid add-ons. |

---

## What's New in v1.22.0 (2026-12-16)

> **Upgrade Recommendation**: If you are upgrading from `v1.21.2` or earlier, rotate your `ADMIN` Secret in Cloudflare Pages (**Settings → Functions → Environment variables**) immediately after deploying `v1.22.0` (20+ random characters recommended) to isolate historical captcha-signing exposure.

- **Independent Runtime Signing Key (`system/runtime_hmac.json`)**: Decouples captcha, IP-hash, guard-key, and TOTP-setup HMAC signing completely from `env.ADMIN` using an auto-initialized 256-bit random key in R2 (optionally overridable via `CAPTCHA_HMAC_KEY` ≥ 32 chars) cached in isolate memory — keeping hot-path `GET /api/auth/captcha` at zero R2 reads/writes, preventing offline dictionary guessing of `ADMIN`, and never falling back to `env.ADMIN`.
- **Atomic Concurrent Rate Limiting for Login & Authenticated Re-Checks**:
  - Regular login atomically reserves `(IP + account)` quota via R2 ETag CAS before password verification (failing closed with `503 LOGIN_BUSY` on write contention), closing concurrent race bypasses of the 8-attempt limit; `admin` login verification uses `PBKDF2-100k`, and post-login guard deletion schedules deferred `waitUntil` retries on `429`;
  - Authenticated password re-verification and teacher password changes atomically reserve failure attempts via CAS before checking passwords (teacher password changes pre-validate the new password format/policy first), immediately revoking the session and clearing cookies (`401 SESSION_REVOKED`) on the 5th wrong attempt.
- **Optional Two-Factor Authentication on Regular Admin Login & Anti-Lockout Emergency Escape Hatch**:
  - Regular `admin` login supports optional two-step 2FA (off by default on fresh deploys and legacy upgrades; auto-enabled on TOTP binding and toggleable anytime in Security Center) issuing sessions only after step 2 verifies a TOTP or unused recovery code;
  - Admin Emergency Login verifies `ADMIN` via `PBKDF2-100k` first with zero R2 reads/writes on wrong password so attackers cannot lock out the escape hatch, then enforces atomic 10/10m rate limiting (5m cooldown) on the second factor with uniform `401` responses.
- **High-Risk Operation Password Re-Authentication**: Introduces `POST /api/auth/reauth` (5-minute scoped `X-Reauth-Token` or `currentPassword`, excluded from idempotency hashes) guarding 6 admin high-risk operations (full restore, full-site migration import, permanent class delete, class graduation purge, permanent teacher delete, require-all password reset) and 2 teacher high-risk operations (class snapshot/backup overwrite, class graduation purge); modals clear password inputs on close while local `?demo=1` stays non-blocking.
- **Unknown-Username Folding & Defense-in-Depth Hardening**:
  - Folds non-existent valid usernames into at most 32 bounded buckets per IP (read-only pre-check writes zero captcha replay markers on full buckets, preserving 9th-attempt `429` parity without account enumeration), triggers 4-hour async cleanup on failed logins, and enables 15-second write coalescing above 120 IP failures;
  - Adds a dismissible admin-only weak `ADMIN` reminder banner (non-blocking), rejects `_snapshots`-suffixed class IDs across all entry points, aborts restores with `503 AUTO_SNAPSHOT_FAILED` when the automatic pre-restore emergency snapshot fails, enforces 64-hex SHA-256 digests on JSON migration batches, and emits `Content-Security-Policy` + `Cross-Origin-Opener-Policy` headers on all `/api/*` responses.

### Previous Patch: v1.21.2 (2026-12-15)

- **Fixed Offline TOTP QR Code V7–V10 Alignment Pattern Bug (`admin.html`)**: Fixed `adminEncodeQrMatrix` skipping the `(6, mid)` and `(mid, 6)` alignment patterns on Version 7–10 QR codes (which previously collided with pre-drawn timing patterns and shifted 40 codeword modules, making Google/Microsoft Authenticator ignore the QR code); upgraded QR foreground to pure `#000000`, enlarged `.sec-qr-box` to `216×216px`, and added a **Copy `otpauth://` URI** button plus Google/Microsoft Authenticator setup guidance.
- **Standardized `otpauth://` URI for Google & Microsoft Authenticator (`_worker.js`)**: Emits compact, universally compatible `otpauth://totp/Cloud-Score:admin@<host>?secret=<32-char-Base32>&issuer=Cloud-Score` (sanitizing hostnames to prevent illegal colons on IPv6 and omitting redundant `SHA1`/`6`/`30` defaults to reduce QR density and maximize scanner compatibility).

### Previous Patch: v1.21.1 (2026-12-15)

- **Teacher Login Logs Modal Layout Fix (`teacher.html`)**: Applied the wider width directly on `<dialog id="loginLogsDialog">` (`min(840px, calc(100vw - 24px))`) instead of an oversized inner `.dialog-body`, eliminating left-edge clipping when the dialog opens and focuses the top-right close button, with responsive mobile padding and contained table scrolling.
- **Admin Security Center Modal Layout Fix (`admin.html`)**: Applied the wider width directly on `<dialog id="securityGuardsDialog">` (`min(880px, calc(100vw - 28px))`) instead of an oversized inner `.modal`, eliminating left-side clipping and horizontal dialog overflow across all 4 tabs, with responsive single-column recovery codes on narrow screens.
- **Login Emergency-to-Regular Mode Toggle Polish (`login.html`)**: Clicking **Return to Regular Login** from **Admin Emergency Login** now clears the pre-filled `admin` username automatically and focuses the username field to prevent confusion with teacher logins.

### Previous Milestone: v1.21.0 (2026-12-15)

This release introduces campus-NAT-friendly anti-DDoS login resilience, an offline-capable **Admin Emergency Login** channel (10 one-time recovery codes + offline QR TOTP), zero-`R2.get()` **`waitUntil()` R2 runtime auto-cleanup**, a unified **4-Tab Security Center**, real-time **transport security telemetry & 4 configurable teacher notices**, **personal & schoolwide login logs**, and **strict HTTPS / single-host HSTS enforcement** — maintaining the 4-core-file, zero-dependency architecture:

- **Campus-NAT Anti-Brute-Force & Dual-Factor Admin Emergency Login**:
  - Replaced single-IP hard blocking with progressive `+1.5s / +3s / +5s` failure delays (at 30 / 60 / 120 wrong-password failures) so an attacker sharing a campus NAT outbound IP can never lock out colleagues; `(IP + account)` 8-fail 2-minute cooldown isolation remains intact with `fail-open` R2 fault tolerance;
  - Added **Admin Emergency Login** on `login.html` (`admin` + `ADMIN` password + 1-time 50-bit unambiguous Base32 slotted recovery code `01-XXXXX-XXXXX` or offline RFC 6238 TOTP code), bypassing single-account cooldowns and math captchas without locking out on failure;
  - Built 100% offline credential provisioning in `admin.html` Security Center (requires current `ADMIN` password): 10 slotted recovery codes with 1-click copy, `.txt` download, and same-page `@media print` offline printing, plus a pure-JS ISO/IEC 18004 QR Code encoder rendering inline `<svg>` TOTP binding codes with zero external requests and zero CSP relaxation.
- **Zero-`R2.get()` R2 Auto-Cleanup & 4-Tab Security Center**:
  - Added automatic Pages `context.waitUntil()` cleanup (4-hour isolate cooldown, sweeping expired `captchas/` >15m, `guards/` >1h, `sessions/` >9h, and `drafts/` >7d+1h strictly by `R2.list()` `obj.uploaded` timestamps with zero `R2.get()` reads), paired with real-time storage stats and 4 scoped 1-click cleanup buttons (`expired`, `guards_captchas`, `sessions_others`, `logs`) in Security Center Tab 1;
  - Added optional **UA Access Control** (Tab 4, off by default): allowlist exemption > empty-UA block > denylist `403` > default allow (substring-only, no regex, 30s cache, `fail-open`), with 1-click safe-substring self-whitelisting, live anti-self-lockout preview, pre-save `UA_SELF_LOCKOUT` check, and `UA_TOO_BROAD` confirmation guard.
- **Transport Security Observability, Login Logs & Strict HTTPS / Single-Host HSTS**:
  - Enforced production single-host `Strict-Transport-Security: max-age=31536000` (without `includeSubDomains`/`preload` to avoid interfering with parent or sibling subdomains), non-local HTTP `308` page redirects / `426 HTTPS_REQUIRED` API rejections, and fail-closed client HTTPS/secure-context guards across all three HTML pages;
  - Asynchronously recorded successful login logs (`logs/login_admin.json` last 50, `logs/login_teacher_{username}.json` last 30, `logs/login_recent.json` last 100) combining server `request.cf` (`tlsVersion`, `httpProtocol`, `colo`) with parallel same-origin `/cdn-cgi/trace` telemetry (`ECH`, `Post-Quantum`); added 4 configurable teacher transport notice toggles (`TLS 1.3 / HTTP/3 / ECH / Post-Quantum`; only `TLS 1.3` on by default) with an aggregated dismissible top banner and topbar **Login Logs** modal in `teacher.html` (zero false positives on local/`?demo=1`).
- **Backup Hardening & Strong Password Generators**:
  - Stripped `security.backupMasterKey`, `adminSessionSalt`, and admin emergency credentials from daily `.json` exports, preserved live keys on restore, surfaced the 30 manual / 5 auto snapshot quota clearly, enforced strong migration export passphrases (≥8 chars + upper/lower/digit/special, keeping imports legacy-compatible), and added client-side CSPRNG unbiased random strong password generators to Teacher password change, Admin create/reset teacher, and Admin migration export.

### Previous Milestone: v1.20.0 (2026-12-13)

This release delivers comprehensive edge, backend, and frontend security hardening alongside reliability and UX refinements across the platform while preserving the 4-core-file, zero-dependency architecture:

- **Edge & Backend Security Hardening**:
  - **Slash-Isolated Cloud Draft Keys**: Migrated cloud draft keys from `drafts/{classId}_{username}.json` to `drafts/{classId}/{username}.json`, eliminating underscore collision ambiguity between `classId` and `username` while maintaining ownership-verified compatibility and cleanup for legacy paths;
  - **Complete `_worker.js` Edge Defenses**: Production non-API `*.pages.dev` page routes now return `421` immediately with zero R2 reads; non-API methods other than `GET`/`HEAD` return `405` (`Allow: GET, HEAD`); all static responses emit `Cross-Origin-Resource-Policy: same-origin`; transient R2 5xx errors during edge session checks return `503` **without emitting `Set-Cookie` to wipe valid sessions**;
  - **Hardened Auth, Seating & Guard Semantics**: Added `MAX_TOTAL_CLASSES = 35` (active + archived ceiling) to preserve Cloudflare Workers Free 50-subrequest headroom; hardened login guard isolation and dummy password hashing to close invalid-username timing side channels; forced seating chart endpoints to ignore client-forged `rosterSnapshot` payloads; made Login Security listings auto-heal corrupted guard JSON files without returning 500.
- **Backup, Migration & Restore Reliability**:
  - **Commit-Before-Cleanup Staged Restore**: Reordered 5-stage admin restores so `commit` atomically publishes the new catalog before `cleanup` removes orphaned objects, eliminating half-purged live states on mid-flight network faults;
  - **Client Gzip Bomb Guard & Streaming Export**: Capped `.csmigrate` client decompression at `128 MiB` via streaming chunk checks, streamed snapshot backup downloads directly from R2 without extra JSON parse/stringify passes, and wiped decrypted envelope/passphrase state cleanly when closing or canceling the migration decrypt modal (preventing stale async completion races);
  - **R2 Retry Backoff, Clock Safety & CAS Concurrency**: Added jittered retry backoff on retryable R2 snapshot-index CAS conflicts, guarded `throttleHotObject` against backward clock skew, fixed class auto-snapshot FIFO retention order to preserve reverse-chronological listing, and added ETag CAS concurrency checks to system announcement publishing.
- **Watermark Verifier & Dual-Console Polish**:
  - **Zero-`blob:` Decoding & Pixel DoS Guard**: Replaced `URL.createObjectURL(file)` with `FileReader.readAsDataURL` in both Teacher and Admin watermark verifiers alongside `25 MB` file size, `6000px` dimension, and `16MP` total-pixel limits, keeping `img-src 'self' data:;` strictly intact;
  - **Cross-Layer Signature Checks, Pure-JS SHA-256 Fallback & Fast-Path Sync**: Added pure-JS SHA-256 fallback for non-secure contexts, enforced cross-layer domain/class/teacher signature consistency across Layers 1–4, prioritized lightweight fast paths before heavy blind sweeps, used code-point-safe UTF-8 truncation to prevent multi-byte truncation corruption, and hardened Layer 4's `MutationObserver` to monitor `class`, `hidden`, `width`, `height`, and computed styles;
  - **Teacher & Admin Edge-Case Fixes**: Cleared draft state and cloud runtime cleanly on teacher logout; fixed historical period `serverCell` fallback, period archive/delete draft cleanup, non-destructive structure draft preservation, Demo mode archive/restore/delete/rename persistence, and missing `--panel-header-bg` / `.group-total-cell.negative` CSS styles; reset admin restore/migration progress bars & buttons cleanly on failure, added error display in random group color modal, removed remaining non-warning decorative icons, and updated Teacher Tutorial docs for Batch Student Import and Fullscreen Projection.

### Previous Milestone: v1.19.3 (2026-12-08)

- **1-Click Browser Printing in Seating Chart Export Modal (Zero Backend Changes)**:
  - Added a **vivid solid-blue Print (`打印`)** button (`#2563eb` / hover `#1d4ed8` light; `#3b82f6` border / hover `#3b82f6` dark — clearly distinguished from neutral Cancel and deep-teal Download to prevent misclicks) inside the HD seating chart export dialog that reuses the exact selected color mode (Color / B&W Print), perspective, and toggles while keeping all mandatory visible anti-screenshot watermarks and 3-layer offline invisible watermarks intact.
  - Built with a dedicated same-document `@media print` container and `data:image/png;base64,...` — **no CSP widening** (works directly under `img-src 'self' data:;`), **no popup blockers**, and **no `innerHTML`**. Dynamically injects an A4 landscape (`6mm` margin) `@page` rule and temporarily sets `document.title` to the export filename (clean default name for "Save as PDF"), then cleans up memory, restores the page title, and **automatically reopens the export dialog with your selections preserved** once printing closes (normal `Ctrl+P` printing of the main ledger is unaffected).
- **Minimalist Icon Cleanup Across Exported Charts, Teacher & Admin UI**:
  - **Teacher**: Removed the school icon next to the domain on both Color and B&W exported seating PNGs, removed lock icons inside the export modal watermark checkbox/notice, and removed decorative icons from the teacher announcement modal.
  - **Admin**: Removed all non-red-warning decorative emojis across Global Password Policy, Login Security, System Announcements, Data Backup & Snapshots, Full-Site Migration, Random Group Colors, Create/Edit Snapshot Note, Decrypt Migration Package, period lock badges (replaced with crisp text labels), watermark verification cards, and status toasts — while preserving high-risk red danger warning icons (whole-class graduation purge, class deletion, full-site migration overwrite, snapshot/backup overwrite, and plaintext export danger warning).

### Previous Milestone: v1.19.2 (2026-12-06)

- **Unified `v2` Periodic Spread-Spectrum Watermarking Engine (Layer 3 Export + Layer 4 Live Webpage, Zero Backend Changes)**:
  - Diagnosed and eliminated real-world failures on non-original WeChat photo forwarding (short-edge `1820×1280` + Trellis dead-zone quantization), aggressive chat-app downscaling (long-edge `1280×900` down to `800×562`), and post-forward cropping. Replaced the legacy scale-sensitive `8×8` DCT-QIM (zero ECC) and `4×4` Layer 4 tile with a unified **`T=256×256`, `C=8×8` macroblock (`32×32=1024` cells), `4×2` RS symbol grouping (40 pilot + 88 codeword blocks), `RS(88,56)` Berlekamp-Massey + Forney error-and-erasure ECC** architecture (`44 B` UTF-8 payload + 24-bit short signature + 4-byte minute timestamp + `mode/view` flags + `CRC16`, correcting up to 16 byte errors or `e+2t≤32` while always keeping ≥8 check bytes against false positives).
  - **Symmetric Gamut-Safe Embedding (`alpha = 7`)**: Unified Layer 3 strength at `alpha = 7` for both Color and B&W Print editions (`±3.5` dynamic offset: `#ffffff` → `248/255`, `#fafafa` → `246/253` mean `249.5` — zero hue shift and zero highlight/shadow clipping). Layer 4 webpage anti-screenshot stays imperceptible at `alpha = 5` (`5/255 ≈ 1.96%`) while gaining full `0.36×–1.60×` scale resistance.
  - **5-Path Blind Scale Sync, Border-Breaking High-Pass & Wiener Deconvolution**: Both `teacher.html` and `admin.html` verifiers use border-breaking segmented high-pass residuals (preventing card-border bleed), 5-path scale discovery (full-frame `2048:1440` ratio, `1:1` native, 13 platform/DPR presets, `512×512` 2D FFT autocorrelation for unknown isotropic/anisotropic scales, and `≤512×512` log-scale sweep), `FOLD=128` 4× oversampling, and regularized circular Wiener deconvolution. Skips heavy Layer 4 blind sweeps once Layer 3 hits for crisp responsiveness, and yields a `requestAnimationFrame` before decoding so loading states paint smoothly.
- **No Legacy `v1` Lossy Compatibility**:
  - Legacy `v1` lossy-compressed DCT/tile compatibility is intentionally dropped (lossless Layer 1 PNG `iTXt` and Layer 2 7-copy LSB remain intact); the `v2` engine supports offline recovery across non-original chat forwards, double forwards, arbitrary scaling, and heavy cropping.

### Previous Milestone: v1.19.1 (2026-11-28)

- **100% Offline Inline SVG Browser Tab Favicon (Zero Third-Party Dependencies)**:
  - Embedded a crisp teal rounded-square SVG Data URI favicon (`<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,...">`) directly in `login.html`, `admin.html`, and `teacher.html` — zero external requests, zero extra static files (strictly preserving the 4-file runtime boundary), and natively permitted by the existing `img-src 'self' data:;` CSP.
- **Classroom Projection Fullscreen Mode in Seating Editor**:
  - Added a **[Fullscreen / 全屏显示]** mode in the seating workspace topbar using the native Fullscreen API with automatic CSS viewport-fullscreen fallback; hides topbars, side scoreboards, and editing controls while proportionally maximizing the `100:72` stage and scaling student name fonts & coordinates for projectors/interactive whiteboards;
  - Ships a minimal fullscreen control strip with 1-click **Podium ↔ Student (180°)** perspective flip and **Exit Fullscreen**, cleanly handles `Esc`, `fullscreenchange`, class switches, and workspace exit, and automatically re-renders the Layer 4 live anti-screenshot watermark to fit the fullscreen stage.
- **Batch Student Import (One Per Line) for Both Teacher & Admin**:
  - Added a **[Batch Import Students / 批量导入学生]** dialog to Class Settings → Students in both `teacher.html` and `admin.html`, supporting multi-line textarea input/paste, a 1-click **Paste Clipboard** button, and instant **`Ctrl+V`** clipboard paste anywhere while the modal is open (compatible with Excel/WPS columns and chat rosters);
  - Provides live line normalization, intra-batch deduplication, default-checked existing-student duplicate skipping, 50-char and 100-student capacity validation, optional default group assignment, and single-request atomic `PATCH /structure` submission (preserving valid unsaved score drafts on the teacher ledger).
- **Topbar Brand Home Navigation & UI Optimization**:
  - Clicking the top-left brand title in `teacher.html` / `admin.html` smoothly returns to the respective console home view (exiting seating/summary without discarding drafts), while only the adjacent open-source repository notice opens GitHub in a new tab; includes general UI optimization across the seating export dialog and controls.

### Previous Milestone: v1.19.0 (2026-11-28)

- **Live Webpage Seating Editor Anti-Screenshot Watermark (Layer 4) & `Ctrl+V` Clipboard Verification**:
  - Overlays a 1:1 physical-pixel periodic spread-spectrum invisible watermark (`256×256` tile + `2D FFT` arbitrary-crop phase self-sync + `RS(64,48)` 8-byte error correction + edge-rejected high-pass filtering) and faint diagonal anti-crop visible watermark directly onto the live `#seatingStage`, protected by a `MutationObserver` guard and automatic 60-second minute refresh;
  - Upgrades both Teacher and Admin **[Verify Watermark]** modals to support **full 4-layer offline decoding**, instant **`Ctrl+V` clipboard image paste**, and a collapsible high-pass contrast reveal preview.
- **Redesigned Default Classroom Layout, Projector-Bold Axes & Subject-Rep Seat Presets**:
  - Refreshes the default `6×6` layout with a slim bottom podium bar spanning leftmost to rightmost desks, a bright warm-orange computer desk centered between right-side columns 2 & 3, front door below row A, back door above the top row, and clean `窗` window labels;
  - Enlarges and bolds `ABCD`/`1234` coordinates on both the live stage and exported PNGs for classroom projection; updates quick seat tag presets to the 9 subject representatives plus Monitor (`班长`).
- **Critical Bug Fixes & UX/UI Optimization Across All Pages**:
  - **Fixed Theme Toggle Bug in Seating Mode**: Switching light/dark/auto theme inside the seating editor no longer unhides the score ledger or loses the seating workspace;
  - **Fixed Two Seating Sidebar Issues**: Expanded project chips now wrap cleanly into multi-line color-coded chips without horizontal scrollbar overlap; group score cards now enforce `flex: 0 0 auto` so multi-member groups scroll smoothly;
  - **One-Click Student A-Z Sort & Zero-Cache Advanced Sort**: Added one-click Pinyin A-Z student sorting in both Teacher and Admin Class Settings; removed `localStorage` caching for Advanced Sort (and actively purged legacy keys) so opening the teacher ledger always defaults to Class Settings order;
  - **Compact Laptop-Friendly Layout & UI Optimization**: Tightened sticky header/toolbar heights, auto-hid the title block in seating mode with collapsible canvas tools, completed site-wide UI optimization, added a subtle version badge, and simplified revision phrasing to save count (`累计保存 N 次` / `已保存 N 次`) with exact `YYYY-MM-DD HH:MM` timestamps.

### Previous Milestone: v1.18.0 (2026-11-27)

- **Teacher Cloud Multi-Chart Seating Planner (`teacher.html` + `_worker.js`)**: Stores up to **30 cloud seating charts per class** (auto-locking older charts with `rosterSnapshot` on new chart creation, never bumping `structureRevision`, seamlessly preserved in `.csbak v2`, 5-stage admin restores, and `.csmigrate v2`); split-screen mini Personal/Group scoreboard with always-visible **[⚡ Advanced Sort]**, **[↓ Total Desc]** Advanced Sort toggle, 1-click **[🧹 Clear Current Chart]**, keyboard `Delete` shortcut, drag-and-drop & click-to-seat, full seating assistants, and a 9th tutorial section (**🪑 Seating Chart**).
- **Freeform Classroom Layout, 180° View Flip & Irregular/Isolated Group Topology**: Default **`6×6`** customizable up to `1–15 × 1–16`, `1234`/`ABCD`/`hidden` bidirectional axes, lossless **180° Podium ↔ Student Flip**, independent **[+ Podium]** & **[+ Computer Desk]** buttons with ultra-wide podium stretching up to **96% width** (`4–40%` height), plus mouse-draggable and corner-resizable doors, windows, podiums, desks, and occupied/empty standalone extra seats; 4-neighbor aisle-aware topology outlines arbitrary `2×3`/L-shaped groups and flags detached `5+1`/`6+1` isolated members with optional tags; deterministic Redmean temporary group colors with 1-click atomic sync; Graduation Purge supports clearing seating history while retaining 1 blank physical classroom template.
- **Large Auto-Fit Dual-Mode HD Export, Mandatory Anti-Screenshot Watermarks & Minute-Precision 3-Layer Offline Watermarking**: Theme-independent Color Sharing & Ink-Saving B&W Print `2048×1440` PNG exports with huge auto-fit student names (2/3/4/5+ char names across grid and extra seats); mandatory tight visible watermarks + forced faint diagonal grid anti-screenshot watermark embedding bound Cloudflare Pages domain (`location.host`), project name, GitHub link, class, teacher, and **minute-precision timestamp (`YYYY-MM-DD HH:MM`)**; mandatory 3-layer offline watermark (`iTXt` + 7-copy LSB + luminance-only `Y` `8×8` DCT-QIM 80× soft voting, minute-precision across all 3 layers) paired with offline **[🔍 Verify Watermark]** verifiers in both Teacher and Admin panels.

### Previous Milestone: v1.17.0 (2026-11-27)

- **Redesigned Group Scoring Officially Enabled**: Supports multi-format group names (`1`, `1组`, `一组`, `希望小组`) with Arabic + Chinese natural sorting; introduces the fixed built-in **Group Common Honor** (`p_sys_group_honor`, right before Group Total) counted once in Group Total (`Group Total = sum of active members + Group Common Honor`) and automatically included in every member's Personal Total (even when the honor column is hidden).
- **Dual-Mode Group Ledger & 2×2 Term-End Summary**: Switch seamlessly between **Groups + Students** (default; vertically merged `rowSpan` Group Name / Common Honor / Group Total with no intra-group horizontal dividers, directly clickable/editable personal project cells with real-time Group Total refresh, intra-group student sorting, and pinned bottom Ungrouped block) and **Groups Only**; expands **[📊 Term-End Grand Summary]** to full **[Personal | Group] × [By Period | By Project]** coverage.
- **Personal Ledger Sync & 4-Entry Teacher Student Grouping**: Adds `[✓] Show Group Common Honor` (default checked) alongside `[✓] Show Group Total`, displays `—` and sinks ungrouped students to the bottom when sorting by group columns, supports in-place Common Honor editing with multi-member prompts, keeps group fields available in **[⚡ Advanced Sort]** even when hidden, and adds 4 atomic teacher grouping workflows (main-table quick chip, batch student dropdowns, group member checkboxes, and single-student edit).
- **Optional Custom Group Colors & 【🎲 One-Click Random Colors】 (Teacher & Admin Parity)**: Custom `#rrggbb` group colors override visual accessibility on Group Name / Common Honor / Group Total & group chips (unset follows default/a11y), paired with Redmean perceptual-distance-maximized single-group **【🎲 Random One】** and batch **【🎲 One-Click Random Colors】** (All Random / Fill Uncolored Only / Reset All); Graduation Purge adds a default-checked option to clear all periods' Group Common Honor while preserving group names and colors.

### Previous Milestone: v1.16.1 (2026-11-22)

- **Header-Click Direct Advanced Sort on Numeric Columns (`teacher.html` Pure Frontend)**: Clicking any numeric score column header in the teacher ledger (scoring projects, personal/group totals, and term-end summary periods, projects, and grand total) now directly activates single-rule **[⚡ Advanced Sort]** (`desc ↓ → asc ↑ → default order`) so tied scores are always broken by mandatory Chinese Pinyin A-Z ascending collation; clicking the Name column continues to cycle Pinyin `A-Z → Z-A → default order`.
- **Synchronized Header Highlight & Multi-Level Chaining**: Active single-rule Advanced Sort keeps the clicked column header's `↓`/`↑` arrow and `aria-sort` synchronized, displays the `⚡` status pill with 1-click `[×]` clear, pre-fills Priority 1 when opening the **[⚡ Advanced Sort]** dialog for chaining secondary rules (also aligning the summary-view default draft field to `summary_grand_total`), and updates the in-app teacher tutorial.

### Previous Milestone: v1.16.0 (2026-11-20)

- **Campus-Safe Login & Edge Security Hardening**: Upgraded captchas to stateless HMAC short-lived tokens (`cap2_`) with single-use `captchas/used_<jti>.json` replay protection (zero R2 writes on `GET`); aligned `npm run deploy` and `wrangler.toml.example` to `./release` so `_worker.js` edge defenses are always active; enforced backend `403 PASSWORD_CHANGE_REQUIRED` & `400 PASSWORD_UNCHANGED` in mandatory mode; added unpredictable unique teacher `uid`s and post-deletion draft cleanup; upgraded all 29 mutating endpoints to constant-time `async assertCsrf`.
- **5-Stage Batched Admin Full-Restore Engine**: Added `/api/admin/restore/{prepare,batch,cleanup,commit}` (later hardened to commit-before-cleanup `prepare → batch → commit → cleanup` in `v1.20.0`) with live modal progress bar, keeping 20-class restores strictly ≤ 30 R2 subrequests per request (well inside Cloudflare Workers Free's 50-subrequest limit), preserving live `.csbak` `backupMasterKey`, cleaning target and orphaned cloud drafts, monotonically bumping class revisions, rotating auto emergency snapshots (FIFO 5), and deferring `class.delete` R2 cleanup until after catalog CAS commits.
- **`.csmigrate v2` Migration & Quadruple Confirmation**: Upgraded encrypted migration exports to `cloud-score-site-migration-enc-v2` (full metadata GCM AAD, backwards-compatible with `v1`), mandated 64-hex `sha256` digests on plaintext imports, added the 4th native `confirm()` step, and enforced `catalog.classes` completeness checks plus ETag CAS on `import-commit`.
- **Teacher Ledger State Machine, Scoring & UX Polish**: Rebuilt cloud draft scheduling (rescheduling 5s throttle, `classLoadToken` isolation, scoped `AbortController`, dual-timestamp warnings, undo-to-zero sync & 60 KB `keepalive` guard); removed legacy `unlockedPeriods`, locked archived periods strictly read-only with clear `（已归档）` summary annotations; rejected signed numbers exceeding 2 decimal places consistently on frontend and backend; switched arrow/`Tab` navigation to O(1) focus without full-table redraws; serialized startup dialogs and cleared countdown timers cleanly on `Esc`.

---

## 📄 License

This project is open source under the [MIT License](LICENSE). Free for personal, academic, and commercial use.
