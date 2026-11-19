# Cloud-Score Classroom Ledger

<p align="center">
  <b>English Documentation</b> | <a href="README.md">简体中文文档</a>
</p>

<p align="center">
  <a href="https://github.com/mayunqing1230/Cloud-Score"><img src="https://img.shields.io/badge/GitHub-mayunqing1230%2FCloud--Score-blue?logo=github" alt="GitHub Repo"></a>
  <img src="https://img.shields.io/badge/Version-v1.16.0-brightgreen.svg" alt="Version: v1.16.0">
  <img src="https://img.shields.io/badge/Architecture-Serverless%20%7C%204--Files-orange.svg" alt="Serverless">
  <img src="https://img.shields.io/badge/Tests-85%2F85%20Pass-success.svg" alt="Tests">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License: MIT"></a>
</p>

<p align="center">
  A lightweight, enterprise-secure, zero-framework, 4-core-file serverless classroom score management and student evaluation platform built on <b>Cloudflare Pages + Pages Functions + Cloudflare R2 Standard Object Storage</b>.
</p>

---

## 🌟 Key Features

### 1. Pure Serverless & Zero Framework
- **4 Core Files, Zero External Runtime Dependencies**: The entire platform runs on strictly 4 vanilla files (`_worker.js`, `login.html`, `admin.html`, `teacher.html`). Built with modern ES2022 JavaScript, semantic HTML5, and responsive CSS3 variables without node_modules bundles, build step artifacts, or third-party CDN scripts. Instant sub-second loading speeds.
- **Strongly Consistent R2 Storage**: Uses private Cloudflare R2 Standard strongly consistent object storage. Leverages object ETag optimistic concurrency control to prevent accidental data overwrites during simultaneous multi-teacher grading.
- **Minimalist Operations**: Only a single encrypted secret `ADMIN` is required in Cloudflare Dashboard; R2 binding name is fixed as `R2`. Zero database instances to maintain, running permanently within Cloudflare's free tier for standard school usage.

### 2. Dual-Role Architecture & Strict Permission Isolation
- **Super Administrator (`admin`)**: Manages teacher accounts (create, reset passwords, archive/restore, delete permanently), maintains class rosters, configures many-to-many teacher-class bindings, maintains periods globally, adjusts global password security policies, and publishes system announcements.
- **Teacher**: Supports self-service password changes. Manages students, scoring projects, groups, and periods within authorized classes (add, edit, reorder, soft-archive, delete permanently, and whole-class graduation purge).
- **Strict Path Whitelist & Mutual Isolation**: Only `/login`, `/admin`, `/teacher`, and `/api/*` are accessible. All unauthorized probes, hidden files, and root path requests are strictly 302 redirected to `/login.html`. Teachers cannot access the admin console; admins cannot access the teacher ledger; unauthenticated requests are strictly blocked.

### 3. Administrator Full-Site Migration Export & Cross-Account / Cross-R2 Rebuild (v1.15.1 Free-Tier Optimized, v1.16.0 Hardened)
- **Built for Cloudflare Account Migration, Fresh Pages Deployments & New R2 Buckets**:
  - Adds a dedicated **[🌐 Full-Site Migration]** navigation tab in `/admin.html` (strictly separate from daily **[💾 Data Backup & Snapshots]**), allowing administrators to package and rebuild an entire school deployment onto a brand-new Cloudflare account, Pages project, and R2 bucket.
- **Complete Portable Site Asset Coverage (Including Master Key Entropy)**:
  - Exports and restores `system/catalog.json` (including the `security.backupMasterKey` root entropy, all teacher accounts with original PBKDF2 password hashes, active & archived class catalogs, and global password policies), `system/announcement.json`, admin snapshots (`system/snapshots.json` & `snapshots/{snapshotId}.json`), all `classes/{classId}.json` (including archived classes), class snapshot indexes/payloads (`classes/{classId}_snapshots.json` & `classes/snapshots/{classId}_{snapshotId}.json`), and non-expired teacher cloud drafts (`drafts/{classId}_{username}.json` within 7 days);
  - Locks or initializes `backupMasterKey` before scanning the manifest so existing `.csbak` class backups remain decryptable on the new R2 bucket and teachers can keep logging in with their original passwords seamlessly.
- **Passphrase-Encrypted `.csmigrate v2` Package & Strict Secret Isolation**:
  - Exports by default as a compact, passphrase-encrypted single file **`.csmigrate`** (`CompressionStream("gzip")` + 200,000-iteration `PBKDF2-SHA-256` + `AES-256-GCM` authenticated encryption; upgraded in `v1.16.0` to `cloud-score-site-migration-enc-v2` with full metadata GCM AAD binding while maintaining backwards compatibility with legacy `v1` files), with an optional advanced toggle for plaintext `.json` (`cloud-score-site-migration-v1`, strictly requiring valid 64-hex `sha256` digests on every object during import);
  - Cloudflare's `ADMIN` environment Secret is never exported, and ephemeral runtime state (`sessions/*`, `captchas/*`, `guards/*`) is excluded from export and isolated across deployments.
- **Cloudflare Free-Tier Optimization + Empty & Non-Empty Bucket Compatibility**:
  - Transfers payloads across 7 migration endpoints (`/api/admin/migration/*`) using a symmetric binary framing protocol (`framed-v1`, recommended safe limits of `8` objects / `512 KB` per batch) that offloads canonical JSON hashing to the browser, bypasses redundant Worker serialization on exports and oversized `> 512 KB` snapshot writes (`raw-single` SHA-256-verified passthrough), and pairs exponential backoff retries with recursive binary-split recovery — keeping Workers Free CPU safely within `10ms` and subrequests well below `50`;
  - Prefix-scoped discovery (`system/`, `snapshots/`, `classes/`, `drafts/`) insulates status checks and exports from transient `guards/` or `captchas/` keys, while `R2Bucket.delete(keys[])` clears up to `50` keys in a single R2 subrequest and skips redundant post-commit `list` scans;
  - Supports both **brand-new empty R2 initialization** and **strict mirror overwrite on non-empty R2 buckets** (purging orphan classes, snapshots, stale drafts, and other sessions/guards while keeping the operating administrator's own session alive), normalizing drafts via strict whitelisting, verifying every `catalog.classes` object exists on disk, and committing `system/catalog.json` last via ETag CAS — guarded by a diff table, explicit overwrite checkbox, 10-second calm countdown, math challenge, and native `confirm()` dialog.

### 4. Teacher Ledger Excel-like Column Drag Resizing & Adaptive Narrow-Cell Display (v1.14.0 New, Pure Frontend)
- **Excel-Style Border Dragging Without Sibling Column Stretching**:
  - Drag the right vertical border handle of any supported column header directly with a mouse or stylus; shows a live vertical guide line and pixel-width pill during dragging, followed by a `200ms` post-drag click guard that prevents accidental column sorting;
  - Combines `<colgroup>` with `.has-custom-widths` to lift `min-width: 100%` constraints once customized, so shrinking one column narrows the total table width just like Excel instead of stretching neighboring columns;
  - Covers regular ledger views (Student/Group Name, Group Total, Evaluation Projects, Personal/Group Total) as well as **[📊 Term-End Grand Summary]** (both By-Period mode and By-Project mode, sharing persisted `project.id` widths).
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

### 5. Teacher Cloud Draft & Dual Breathing Pulse Unsaved Alert System (v1.13.0, v1.16.0 Hardened)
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
  - Dedicated R2 isolation path: `drafts/${classId}_${username}.json` ensures strict physical isolation per teacher per class;
  - Simultaneous grading by multiple teachers never collides; a teacher seamlessly continues editing across office and classroom devices.
- **Centered Modal Restore & Anti-Misclick Confirmation**:
  - Entering a class with a valid cloud draft opens a centered modal `<dialog id="cloudDraftDialog">` via the serialized startup dialog queue, displaying timestamp and count; if newer local edits exist in `sessionStorage`, a dual-timestamp warning is shown, and restoring switches automatically to the draft's target period while checking structural revisions;
  - Provides 【One-Click Restore to Ledger】 and 【Discard and Clear Draft】 (protected by browser native confirmation).
- **Atomic Cloud Draft Deletion on Official Save**:
  - Upon successful official score save, the backend atomically deletes the corresponding cloud draft in R2 (multi-period batch saves pass `keepCloudDraft: true` on intermediate batches to keep remaining periods protected), preventing stale draft rebound.

### 6. Teacher Tutorial Center & Mobile Anti-Line-Break Adaptation (v1.9.0 New, v1.12.1 Enhanced)
- **Zero Backend Changes & Pure Frontend**: 100% natively implemented in `teacher.html` with zero external dependencies, zero additional network round-trips, and zero R2 storage overhead.
- **Teacher-Centric Plain Language (Zero Cryptographic Jargon)**: Eliminates confusing terms like AES-256-GCM, explaining backups and snapshots through an intuitive "Safe & Time Machine" lens: signed number scoring, unsigned number filtering, bi-weekly clean-slate cycles, term-end dual summaries, post-meeting locking & unlocking, roster management with soft archiving, graduation cohort purges, multi-level priority sorting with Pinyin fallback, tamper-proof class backup downloads, restore overwrites, and automatic emergency snapshot undo.
- **8 Fast Navigation Topic Pills with Responsive Flex-Wrap**: Quick Start, Scoring & Periods, Locking & Anti-Misclick, Class Management, Graduation Purge, Leaderboard & FAQs, Backup & Snapshots, and Visual Accessibility; wrapped seamlessly so no pills are hidden or truncated.
- **Precision Mobile Header Anti-Line-Break Tuning**:
  - Notification badge relocated to `top: -2px; right: -2px` with pointer-events disabled, preventing text occlusion on mobile;
  - All topbar buttons enforce `white-space: nowrap` and `flex-shrink: 0`, completely preventing awkward 2-line vertical text wrapping;
  - Responsive short texts (`📢` icon, `改密`, `退出`, `🔓 可编辑` reduced from 11 to 4 characters);
  - Automatically collapses redundant username pills on $\le 480\text{px}$ viewports to liberate 40px+ horizontal space.
- **Effortless Instant Exit**: Closeable via top-right `×` button, bottom primary button, keyboard `Esc`, or touching the dark modal backdrop anytime without mandatory multi-step tutorials.

### 7. Visual Accessibility & Custom Color Themes for Teachers (v1.10.0 New)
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
  When switching to dark mode, custom colors with low lightness are automatically boosted to a safe threshold (Lightness $\ge$ 68%), ensuring text is never dim or unreadable against dark backgrounds.
- **Teacher Account Isolation & Zero Backend Overhead**:
  Color preferences are persisted independently in client `localStorage` via `cloud-score:a11y-theme:${username}`, keeping accounts on shared school laptops completely isolated. Driven purely by CSS variables with zero R2/KV latency and a 1-click reset to default.

### 8. Administrator Data Backup & Snapshot Rollback System (v1.11.0 New, v1.16.0 Staged Batched Engine)
- **Cloud Snapshots & Staged Linear Single-Timeline Rollback (Fits 20 Classes Within Workers Free 50-Subrequest Limit)**:
  - Administrators can capture named snapshots on-demand in the dedicated **[💾 Data Backup & Snapshots]** view; supports snapshot inspection, note editing, and deletion;
  - Atomically captures complete system state (teacher credentials, class rosters, evaluation projects, multi-period scores, password policies, announcements, and audit logs) with class/student/teacher/period counts;
  - Rollbacks run through a 5-stage batched restore engine (`POST /api/admin/snapshots` auto emergency snapshot → `/api/admin/restore/{prepare,batch,cleanup,commit}`, keeping every request ≤ 30 R2 subrequests with live progress bar feedback): mandates an automatic pre-restore emergency snapshot (`[System Auto] Pre-Restore Emergency Snapshot`, FIFO-rotated up to **5** recent auto snapshots without touching manual snapshots), preserves live `security.backupMasterKey`, monotonically increments class revisions, cleans up both target and orphaned class cloud drafts plus orphaned classes, and revokes all active teacher sessions in O(1) via `security.sessionEpoch` (while preserving the current admin session).
- **Local Full-System JSON Backup Export & Overwrite Import**:
  - Zero external runtime dependencies; download complete `.json` backups with 1 click directly in the browser (current state or specific snapshot);
  - Upload local `.json` backup files directly to restore live data with payload limits raised to 25MB (`MAX_BACKUP_BODY_BYTES`) to comfortably accommodate large school datasets;
  - File upload overwrite executes identical schema verification, emergency snapshot capture, and teacher session invalidation.
- **Quadruple Safeguard Confirmation (Data Diff + Countdown + Math Challenge + Dialog)**:
  - Both cloud snapshot rollbacks and local file imports enforce a unified quadruple safeguard:
    1. **Data Difference Comparison Board**: Side-by-side table displaying live vs. target metrics (classes, teachers, students, periods, timestamp, and trend badges);
    2. **10-Second Mandatory Calm Delay**: Submit button remains firmly disabled for 10 seconds;
    3. **Dynamic Arithmetic Math Challenge**: Mental calculation challenge to verify human intentionality;
    4. **Native Browser Final Confirmation Dialog**;
  - Optional checkbox to restore announcements & changelogs (default unchecked to protect current notifications).
- **Cloudflare Free Tier Quota Safety**:
  - Each backup or snapshot operation requires only 1 Class A/B R2 request, and R2 egress is $0 free. Consumes less than 0.1% of free monthly allowances with zero risk of quota exhaustion.

### 9. Teacher Class Data Encrypted Backup & Snapshot Rollback System (v1.12.0 New)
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
- **Quadruple Safeguard Confirmation (Data Diff + Countdown + Math Challenge + Dialog)**:
  - Side-by-side comparison board of 4 core metrics (students, scoring projects, groups, and periods) with trend badges;
  - 10-second mandatory calm countdown;
  - Dynamic addition/subtraction mental arithmetic challenge;
  - Native browser confirmation dialog.

### 10. Periodic Score Archiving, Bi-directional Locking & Term-End Summary Views (v1.7.1 Upgraded, v1.16.0 Hardened)
- **Bi-Weekly Cycles & Fresh Starts**: Tailored for schools conducting class meetings every two weeks. When reviewing is complete, teachers tap **[+ New Period]** (guarded against unsaved drafts; up to 50 periods per class, always preserving at least 1 active period). The previous cycle is automatically locked, all rosters and custom evaluation projects are inherited, and score cells start fresh from zero.
- **Bi-directional Period Locking & Active Misclick Prevention (v1.7.1 New)**:
  - **Persistent Topbar Lock Button**: Driven strictly by server state, displaying `🔓 Editable (Click to Lock)` when unlocked, `🔒 Locked (Click to Unlock)` when locked, and read-only `📦 Archived` for archived periods (must be restored in ⚙ Period Settings before editing);
  - **Re-seal After Corrections**: Historical active periods support 1-click unlocking for corrections, and teachers can actively re-lock them at any time to re-seal data as read-only;
  - **Active Cycle Freezing**: Teachers can actively lock the current active period once a grading cycle concludes, preventing accidental cell edits before a new cycle is formally created;
  - **Unsaved Draft Safety Barrier**: The system actively intercepts locking or creating a new period if unsaved score drafts are present, prompting teachers to save first to avoid data loss;
  - **Period Settings Modal (⚙) Quick Toggle**: Features dedicated lock/unlock actions matching current status; clicking a locked cell or pressing Enter automatically prompts for 1-click unlocking.
- **Dual-Mode Term-End Comprehensive Views**: In the period selector, choose **[📊 Term-End Grand Summary]** to review semester-long cumulative student performance across two dedicated perspectives; archived periods are clearly annotated as `（已归档）` in column headers and counted in the summary bar while keeping cumulative totals intact:
  - **Mode A (By Period Comparison)**: Columns display each period's net total alongside the grand cumulative semester score (`Name | Period 1 | Period 2 | ... | Grand Total`);
  - **Mode B (By Project Cumulative)**: Columns display semester-long totals grouped by individual evaluation projects (`Name | Chinese Total | Math Total | ... | Grand Total`).
- **Seamless Backwards Compatibility**: Legacy classes are automatically and non-destructively migrated to "Period 1 (Initial Period)" on first read, guaranteeing zero data loss.

### 11. Full-Entity Physical Deletion & Graduation Purge Security Lock (v1.7.0 New)
- **Complete Permanent Physical Deletion**:
  - Supports permanent physical deletion of students, evaluation projects, groups, periods, teacher accounts, and class directories for student graduation, transfers, teacher turnover, or test data cleanup;
  - **Direct Deletion Without Archiving**: In active lists, a **[Delete]** button sits directly beside **[Archive]** for immediate cleanup, alongside permanent deletion options in archived views;
  - **Single-Request Atomic Cascading Cleanup**: Deleting a student, project, or group atomically purges all corresponding score records across current and historical periods, unbinding student group assignments in a single R2 request. Deleting a class invokes `R2.delete` to release storage completely.
- **Class Graduation Purge Security Lock**:
  - Designed for graduating senior cohorts (e.g. Grade 9 / Grade 12 departures), providing an atomic **[Class Graduation Purge]** action in Class Settings;
  - Atomically purges all student rosters, historical personal scores across all periods, and associated cloud/local student drafts, while fully preserving scoring projects, periods, and class structures for incoming cohorts.
- **Triple Security Guardrail Against Accidental Purge**:
  - **Guardrail 1: 10-Second Mandatory Calm Delay**, inputs and submit buttons remain strictly disabled until the countdown finishes (pressing `Esc` cleanly stops active countdown timers without leaks);
  - **Guardrail 2: Dynamic Arithmetic Challenge**, generates dynamic mixed math equations (e.g. `23 + 19 = ?` or `7 × 8 = ?`), enabling submission only upon correct calculation;
  - **Guardrail 3: Native Browser Confirmation Dialog**, providing an ultimate sanity check.
- **100% Feature Parity Between Teacher and Admin**:
  - Admin class management fully includes a **[Periods]** tab supporting creation, editing, lock toggling, archiving, and deletion;
  - All direct deletion and graduation purge actions are equally accessible in both teacher and admin panels.

### 12. Global Password Security Policy & Initial Password Tracking (v1.5.0 New)
- **Configurable Global Password Strength Policy**: Administrators can enable/disable password complexity requirements on demand with modular rules:
  - Minimum length (customizable between 6–32 characters);
  - Require uppercase letters (A-Z);
  - Require lowercase letters (a-z);
  - Require numbers (0-9);
  - Require special symbols / punctuation marks.
- **Dual-Track Exemption Architecture**: Admin account creation and password resets follow the fundamental baseline (6–128 characters) and are **exempt from custom complex policies**, making it fast and effortless for admins to hand out simple temporary passwords. Teachers modifying passwords self-service are strictly validated against the active global policy.
- **Initial Password Status Tracking & Badges**: Teacher accounts track `initialPasswordChanged` flag. Newly created teachers and reset accounts automatically display a prominent high-contrast orange badge **[Initial Password]**, while updated accounts show a soft gray **[Modified]** badge in the admin table.
- **Teacher Login Password Modal & Backend Enforcement**: Unmodified accounts automatically trigger a password change modal upon login. Supports both **Reminder Mode** (skippable) and **Mandatory Mode** (blocks exit/Esc on UI, enforces `403 PASSWORD_CHANGE_REQUIRED` across all teacher business API routes on backend, and rejects identical passwords with `400 PASSWORD_UNCHANGED`). Features real-time dynamic checkmarks (✓/○) beneath the input field as criteria are satisfied.
- **Emergency Bulk Reset Operation**: Provides a protected **[⚠️ Require All Teachers to Reset Password]** action with double confirmation, resetting all active accounts in one click for school-wide security compliance.

### 13. Pure Frontend Multi-Level Custom Sorting & Fallback Pinyin Collation (v1.4.0 New)
- **Pure Frontend Execution**: Sorting calculations run 100% in client-side memory and rendering pipelines without extra API requests or backend storage overhead.
- **Multi-Level Custom Priority Rules**: Teachers can open the **[⚡ Advanced Sort]** modal to configure multiple sorting levels (Personal Total, Group Total, or any custom scoring project) with independent ascending/descending directions, reordering priority via intuitive [↑] and [↓] controls.
- **Mandatory Chinese Pinyin A-Z Fallback**: When records tie on all specified sorting levels, the system automatically applies an internationalized Chinese Pinyin (`Intl.Collator("zh-Hans-CN")`) ascending collation fallback, guaranteeing deterministic and stable roster ordering.
- **Visual Status Badge & Mutual Exclusion**: A colorful status badge appears above the table displaying active priority rules with a 1-click `[×]` clear button. Clicking any single column header gracefully takes precedence. Rules are persisted locally per class and automatically reset to default when switching classes.

### 14. System Announcements & Changelog Timeline (v1.3.0 New)
- **Dual Modules (Notice & Timeline)**: Admins can publish pinned announcements (plain multi-line text) and release changelog cards (version number, date, detailed change log).
- **Active Release vs. Silent Update**: Choose between **Publish as New Announcement** (re-triggers popup for all teachers) or **Silent Update** (fixes typos without re-prompting).
- **Native Modal with Serialized Queue & Anti-Fatigue Cookies**: Startup dialogs open strictly in sequence (password change → announcement → cloud draft recovery) using native `<dialog>` elements without stacking. Supports "Do not show again unless new announcement" remembered via teacher-isolated `SameSite=Strict` (+ `Secure` on HTTPS) cookies. A permanent **[📢 Announcements]** topbar button with an unread indicator allows on-demand review anytime.

### 15. Excel-like Intelligent Scoring & Conflict Resolution
- **Natural Language Score Parsing**: Table cells accept mixed Chinese/English text comments and score values (e.g., `[Active in class +2] Late -1` $\rightarrow$ net score `+1`). Only numbers with explicit `+` or `-` signs are summed; unsigned numbers (e.g. dates like `20260901`) are safely ignored with a friendly visual yellow badge; signed numbers with more than 2 decimal places (e.g., `+1.234`) are explicitly rejected on both frontend and backend instead of silently zeroing.
- **Local Draft Caching & Anti-Loss Protection**: Unsaved edits are immediately preserved in `sessionStorage`, seamlessly restored after unexpected page reloads or network drops. Active uncommitted drafts trigger standard browser `beforeunload` dialogs to prevent accidental tab closing.
- **Optimistic Concurrency Conflict Arbitration**: When multiple teachers update the same student cell simultaneously, an interactive conflict resolution panel lets teachers inspect side-by-side differences and choose between server latest vs. local draft values item-by-item.

### 16. Desktop & Mobile Responsive Experience with Dark Mode
- **Universal Dark Mode**: Defaults to system color scheme (`prefers-color-scheme: dark`) with a manual ☀️/🌙/🌓 three-state toggle persisted to `localStorage`. All screens and modals feature hand-tuned eye-protective color palettes.
- **Desktop (PC)**: Sticky frozen columns (Student Name on left, Total on right, Header on top); O(1) arrow-key and `Tab` cell focus navigation without full-table redraws; centered popup drawers.
- **Mobile Responsive Layout (v1.5.1 Anti-Anomaly Design)**:
  - 44px topbar hides long URLs to prevent line breaks, overflow, or button clipping;
  - Lightweight 20px status row at the top of content scrolls out of view naturally, leaving 100% screen height for grading;
  - Compact floating toolbar (~68px height) displaying **6+ scoring projects simultaneously** with smooth horizontal swipe;
  - Top-anchored score editing drawer (`top: 12px`) completely avoiding virtual software keyboard occlusion.

### 17. Enterprise-Grade Security (v1.8.0 Upgraded, v1.15.2–v1.16.0 Hardened)
- **Stateless HMAC Pure Mathematics Challenge Captcha (v1.16.0 Upgraded)**: Dynamic arithmetic challenges (addition, subtraction, multiplication) are issued as stateless HMAC-SHA-256 signed tokens (`cap2_<jti>.<expiresAt>.<sig>`, **zero R2 writes on `GET /api/auth/captcha`**, retaining read-only `guards/ip_*` blocking to eliminate campus-NAT unauthenticated DoS and R2 hot-key contention); upon verified login submission, `captchas/used_<jti>.json` (`If-None-Match: "*"`) atomically prevents single-token replay.
- **Compound Anti-Brute-Force & Campus Network Misblock Prevention**:
  - **`IP + Account` Composite Key Lock (IPv4 `/32` + IPv6 `/64` Normalization)**: Normalizes IPv4/IPv6 addresses and aggregates IPv6 clients by `/64` prefix; 8 consecutive failures lock only that account for 2 minutes (automatically resetting the `windowAnchor` once cooldown expires so a single typo afterward does not instantly re-lock), leaving other teachers sharing the campus outbound NAT/prefix unaffected; protected by 5-attempt Fail-Closed CAS updates;
  - **Progressive Response Delay**: 4–5 consecutive failures enforce a 2-second server delay, and 6–7 failures enforce 4 seconds, drastically raising the time cost for automated brute-force attacks;
  - **Single-IP Wide Rate Limit**: 60 cumulative failures within 15 minutes trigger a 10-minute global network protection to guard against password spraying across accounts;
  - **Admin Security Monitor & 1-Click Unlock**: Admin console (`admin.html`) features a **[🛡️ Login Security]** modal with masked IP listings (displaying truncation banners and remaining batch-clear counts), supporting single unblocking and single-subrequest batch unlock-all.
- **Edge Server-Side Gating, Strict CSP & Defense-in-Depth (v1.15.2–v1.16.0)**:
  - `_worker.js` enforces server-side session and role gating on `/admin*` and `/teacher*` before serving static assets (unauthenticated requests redirect `302` to `/login.html`; cross-role requests redirect to the matching console; local `?demo=1` preview preserved); CLI deployments (`npm run deploy` and `wrangler.toml.example`) build and deploy `./release` so `_worker.js` edge defenses are never bypassed;
  - All HTML pages receive HTTP `Content-Security-Policy` (matching inline script SHA-256 hashes plus `frame-ancestors 'none'; object-src 'none'`), `Cache-Control: no-store, no-cache, must-revalidate`, `Cross-Origin-Opener-Policy: same-origin`, and `X-Frame-Options: DENY`;
  - Cookies enforce `HttpOnly; SameSite=Strict; Secure; Path=/` (with `__Host-` prefix in production); all mutating APIs verify exact same-origin plus constant-time `async assertCsrf`; teacher accounts carry unpredictable unique `uid`s alongside `security.sessionEpoch` to prevent deleted-account session resurrection or draft inheritance; password changes verify the current password first (revoking sessions after 5 wrong attempts), reject identical passwords, and rotate CSRF cleanly; `.csbak` enforces `v2` AES-GCM AAD metadata integrity.

---

## 📁 4 Core Files Inventory

The entire production system is composed of strictly 4 pure native core files with zero nested subdirectories:

```text
├── _worker.js         # Cloudflare Pages Advanced Mode backend API router, edge gating & security engine
├── login.html         # Login page with theme toggle & math challenge captcha
├── admin.html         # Administrator control panel (teachers, classes, periods, full-site migration, backup, login security, policy, announcements)
├── teacher.html       # Teacher score ledger (drag-resizable columns, cloud draft pulse alerts, visual a11y, period lock & summary, sorting)
├── LICENSE            # MIT License text (root repo only; omitted in GitHub/ minimal sync bundle)
├── README.md          # Comprehensive Chinese Documentation
└── README.en.md       # Comprehensive English Documentation
```

### R2 Private Object Storage Schema

```text
system/catalog.json            # Teacher accounts, PBKDF2 hashes, class catalog, password policies, master backup key & initial status
system/announcement.json       # System announcements, version changelog timeline & release versions
system/snapshots.json          # Admin cloud snapshot index and stats metadata (linear timeline)
snapshots/{snapshotId}.json    # Admin cloud snapshot full payload objects
classes/{classId}.json         # Class stable structure, periods, personal/group scores, revisions & receipts
classes/{classId}_snapshots.json # Class snapshot index (quota: 10 manual snapshots, FIFO: 2 auto emergency snapshots)
classes/snapshots/{classId}_{snapshotId}.json # Class snapshot data payload (structure, periods & score matrix)
drafts/{classId}_{username}.json # Teacher private cloud draft storage (per-teacher isolation, 7-day auto-expiry)
sessions/{tokenHash}.json      # Opaque sessions, roles, teacher uid, CSRF tokens, sessionEpoch & fixed expiration timestamps
captchas/used_{jti}.json       # Single-use replay-guard markers written after stateless HMAC captcha verification (0 writes on GET)
guards/acc_{hash}.json         # Composite IP + account failure count, windowAnchor & 2-min cooldown lock records
guards/ip_{hash}.json          # Global per-IP rate limit records (60 failures in 15 min -> 10-min protection)
```

> **Operations Tip (R2 Object Lifecycle Rule)**:
> To keep ephemeral objects from accumulating, configure **Object lifecycle rules** in your Cloudflare R2 bucket (**Settings $\rightarrow$ Object lifecycle rules**) to automatically delete objects after **1 day** under the prefixes `captchas/`, `guards/`, and `sessions/`.

> **Dual-Mode Management (Soft Archive vs. Permanent Deletion)**:
> - **Soft Archive (Archive)**: Temporarily stows away entities; can be 1-click restored anytime with complete score histories and group memberships intact.
> - **Permanent Deletion (Delete)**: Physically wipes entities, atomically purging all corresponding score cells across all current and historical periods within a single atomic R2 operation to avoid orphan garbage data.

---

## 📊 Supported Scale & System Boundaries

| Dimension | Recommended Limit | Description |
| :--- | :--- | :--- |
| **Active Classes** | Up to 20 classes | Suitable for multi-class grade levels |
| **Teacher Accounts** | Up to 100 teachers | Supports many-to-many permission bindings |
| **Students per Class** | Up to 100 students | Accommodates oversized classroom cohorts |
| **Projects per Class** | Up to 30 projects | Multi-dimensional evaluations |
| **Groups per Class** | Up to 20 groups | Cooperative learning group evaluations |
| **Periods per Class** | Up to 50 periods per class (5–15 per semester typical) | Supports bi-weekly evaluation cycles and term summaries |
| **Cell Content Limit** | Max 500 characters, score sum max `1,000,000` | Room for detailed feedback notes |
| **Batch Save Limit** | Max 500 cell updates per API request | Handles full-class bulk submissions |
| **Backup & Full-Site Migration** | Max 25MB request body; safe 8 objects / 512 KB per export/import batch (`framed-v1` + auto-split retry), 50 keys per single-subrequest purge batch | Fits strictly within Workers Free `10ms` CPU and `50`-subrequest ceilings for `.csmigrate` cross-account rebuilds |

---

## 🚀 Rapid Deployment Guide

### Method 1: Cloudflare Pages Direct Upload (Drag-and-Drop, No Git Required, Recommended, 3-Min Setup)

1. **Download & Prepare the 4 Core Deployment Files**:
   - **Download Source**: Click the green **Code** button at the top right of this GitHub repository $\rightarrow$ **Download ZIP** (or clone via `git clone`);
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
   - Navigate to **Workers & Pages** $\rightarrow$ **Create Application** $\rightarrow$ **Pages** $\rightarrow$ **Direct Upload**;
   - Enter your project name (e.g. `cloud-score`);
   - Drag and drop your flat 4-file ZIP archive (or folder) into the upload area and click **Deploy site**.

3. **Configure R2 Bucket and Master Secret (Crucial Step)**:
   - **Create R2 Bucket**: In the Cloudflare Dashboard left navigation, click **R2** $\rightarrow$ **Create bucket** (e.g. `cloud-score-data`, keep Public Access disabled);
   - **Bind Bucket & Secret**: Return to your Pages project $\rightarrow$ **Settings** $\rightarrow$ **Functions**:
     - **R2 bucket bindings**: Click Add binding, Variable name **must strictly be uppercase `R2`**, select your bucket;
     - **Environment variables**: Click Add variable, select Type as **Secret**, Variable name **must strictly be uppercase `ADMIN`**, enter your initial master password (20+ random alphanumeric characters recommended);
   - **Redeploy to Activate**: On the Pages project overview page, click **Deploy a new version** and upload your flat ZIP (or folder) one more time to activate the environment and R2 bindings.

4. **Bind a Custom Domain & Initial Login (Required)**:
   - Open your Pages project's **Custom domains** tab, bind your own domain (e.g. `https://score.yourdomain.com`), and wait for DNS/SSL activation;
   - **Always access the production system via your bound custom domain** (direct API calls on default `*.pages.dev` domains are intentionally blocked with `421 CUSTOM_DOMAIN_REQUIRED` for security isolation, and the login page will prompt you to switch to your custom domain);
   - Visit `https://score.yourdomain.com`; you will automatically be redirected to `/login.html`;
   - Enter username `admin` and the password configured in the `ADMIN` Secret, solve the arithmetic challenge, and enter the admin console to configure classes, teachers, and security policies.
   - **Recommended (R2 Auto-Cleanup)**: Under **R2 Bucket $\rightarrow$ Settings $\rightarrow$ Object lifecycle rules**, add 1-day auto-expiration rules for prefixes `captchas/`, `guards/`, and `sessions/`.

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
   - In Pages **Settings $\rightarrow$ Functions**, add R2 bucket binding (variable name strictly uppercase `R2`) and Secret variable (strictly uppercase `ADMIN`);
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

### Q2: A teacher account was locked due to incorrect password attempts?
- **Cause**: Built-in compound login security defense. After 8 consecutive failed password attempts for an account on a specific IP, only that account enters a short 2-minute cooldown (switching to another teacher username on the same login page immediately clears single-account lockout without blocking colleagues on the same campus NAT; starting in `v1.16.0`, stateless HMAC `cap2_` captchas perform zero R2 writes on `GET`, eliminating campus-wide captcha rate-limit DoS). If cumulative failures from the same IP reach 60, a 10-minute global network protection triggers.
- **Solution**: For single-account lockouts, simply wait 2 minutes for automatic restoration. Alternatively, the administrator can log in to `/admin.html`, click **[🛡️ Login Security]** in the teacher toolbar to view the locked entry, and click **[🔓 Unlock]** or **[Unlock All]** for instant recovery.

### Q3: Why does a teacher see a password change modal immediately upon login?
- **Cause**: Starting in v1.5.0, new or admin-reset accounts are tracked with an initial password state. In `v1.16.0`, Mandatory Mode enforces backend blocking (`403 PASSWORD_CHANGE_REQUIRED`) across all teacher business APIs and rejects reusing the current initial password (`400 PASSWORD_UNCHANGED`).
- **Solution**: Teachers follow the on-screen checklist to set a new personal password different from the initial password once. After submitting, the ledger loads automatically. Admins can also toggle to "Reminder Mode" or disable the password strength policy entirely in `/admin.html`.

### Q4: How do I handle student graduation, transfers, or clearing a graduating cohort?
- **Single Student Departure/Transfer**: In the Teacher Ledger (Class Settings) or Admin Console (Students Tab), tap **[Delete]** (or **[Permanent Delete]** in archives). The student is permanently removed and all historical scores across all periods are atomically purged.
- **Graduating Cohort Departure (Graduation Purge)**: In Class Settings, tap **[Class Graduation Purge]**. After a 10-second mandatory calm delay and arithmetic challenge verification, all student names and historical scores across all periods are wiped cleanly, while all scoring projects and periods remain intact for the next class.
- **Class Deletion**: Administrators can tap **[Delete Class]** at the top of the Class Details panel in `/admin.html`. All teacher assignments are cleanly unlinked and the cloud R2 storage object is permanently deleted.

### Q5: What should I do if the platform loads slowly on school networks or specific regional ISPs?
- **Cause**: Some campus network exits or local ISPs may experience routing latency or QoS traffic throttling towards Cloudflare's default Anycast edge IPs.
- **Solution**: If access is slow on campus networks, you can optimize Cloudflare ingress IPs and map the fastest IP to your system `hosts` file. You can use the companion tool [cf-ip-picker](https://github.com/mayunqing1230/cf-ip-picker) to benchmark and select the lowest-latency, zero-packet-loss Cloudflare ingress IP and bind it to **your bound custom domain** in `hosts` for a noticeable speed boost.

### Q6: How do I migrate all site data when switching Cloudflare accounts, Pages projects, or R2 buckets?
- **Important Distinction**: **[💾 Data Backup & Snapshots]** is designed for same-site operational rollbacks of classes and teachers, whereas cross-account / cross-Pages / cross-R2 rebuilds must use **[🌐 Full-Site Migration]**.
- **Recommended Steps**:
  1. Log in to the **source site's** `/admin.html` $\rightarrow$ **[🌐 Full-Site Migration]**, set a strong migration passphrase, and export the encrypted `.csmigrate` package (includes the `backupMasterKey` entropy, teacher PBKDF2 hashes, active & archived classes, all global & class snapshots, announcements, and valid 7-day drafts; this passphrase is independent of `ADMIN` Secret so store it safely);
  2. In the **new Cloudflare account**, create a fresh R2 bucket (bound as `R2`) and a new Pages project, set the new `ADMIN` Secret, bind a custom domain, and upload the 4 core files;
  3. Log in to the **new site's** custom domain `/admin.html` using the new `ADMIN` password $\rightarrow$ **[🌐 Full-Site Migration]**, upload `.csmigrate`, decrypt with your passphrase, review the comparison summary, and complete the import (supports both brand-new empty R2 initialization and non-empty R2 strict mirror overwrites, with free-tier friendly batching, `429/5xx` backoff retries, and automatic binary-split fallback). Teachers can continue logging in with their existing passwords and decrypting previously exported `.csbak` class backups.

### Q7: Accessing `*.pages.dev` shows a custom-domain prompt or returns `421 CUSTOM_DOMAIN_REQUIRED`?
- **Cause**: To prevent bypassing custom-domain WAF or access policies via default `*.pages.dev` or preview hostnames, production `/api/*` requests to `*.pages.dev` are intentionally rejected with `421 CUSTOM_DOMAIN_REQUIRED`.
- **Solution**: Bind a custom domain in Cloudflare Pages (**Custom domains**) and access the application exclusively via your custom domain. Also consider adding 1-day R2 Object Lifecycle Rules for `captchas/`, `guards/`, and `sessions/`.

---

## 🆕 What's New in v1.16.0 (2026-11-20)

- **Campus-Safe Login & Edge Security Hardening**: Upgraded captchas to stateless HMAC short-lived tokens (`cap2_`) with single-use `captchas/used_<jti>.json` replay protection (zero R2 writes on `GET`); aligned `npm run deploy` and `wrangler.toml.example` to `./release` so `_worker.js` edge defenses are always active; enforced backend `403 PASSWORD_CHANGE_REQUIRED` & `400 PASSWORD_UNCHANGED` in mandatory mode; added unpredictable unique teacher `uid`s and post-deletion draft cleanup; upgraded all 29 mutating endpoints to constant-time `async assertCsrf`.
- **5-Stage Batched Admin Full-Restore Engine**: Added `/api/admin/restore/{prepare,batch,cleanup,commit}` with live modal progress bar, keeping 20-class restores strictly ≤ 30 R2 subrequests per request (well inside Cloudflare Workers Free's 50-subrequest limit), preserving live `.csbak` `backupMasterKey`, cleaning target and orphaned cloud drafts, monotonically bumping class revisions, rotating auto emergency snapshots (FIFO 5), and deferring `class.delete` R2 cleanup until after catalog CAS commits.
- **`.csmigrate v2` Migration & Quadruple Confirmation**: Upgraded encrypted migration exports to `cloud-score-site-migration-enc-v2` (full metadata GCM AAD, backwards-compatible with `v1`), mandated 64-hex `sha256` digests on plaintext imports, added the 4th native `confirm()` step, and enforced `catalog.classes` completeness checks plus ETag CAS on `import-commit`.
- **Teacher Ledger State Machine, Scoring & UX Polish**: Rebuilt cloud draft scheduling (rescheduling 5s throttle, `classLoadToken` isolation, scoped `AbortController`, dual-timestamp warnings, undo-to-zero sync & 60 KB `keepalive` guard); removed legacy `unlockedPeriods`, locked archived periods strictly read-only with clear `（已归档）` summary annotations; rejected signed numbers exceeding 2 decimal places consistently on frontend and backend; switched arrow/`Tab` navigation to O(1) focus without full-table redraws; serialized startup dialogs and cleared countdown timers cleanly on `Esc`.
- **85/85 Automated Tests & Live Wrangler Verification**: Full backend unit, API integration, three-page Node VM frontend simulations, and live `wrangler pages dev release` edge-gating smoke tests passing 100%.

---

## 📄 License

This project is open source under the [MIT License](LICENSE). Free for personal, academic, and commercial use.
