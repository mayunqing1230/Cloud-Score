const APP_SCHEMA_VERSION = 1;
const CATALOG_KEY = "system/catalog.json";
const ANNOUNCEMENT_KEY = "system/announcement.json";
const SNAPSHOTS_KEY = "system/snapshots.json";
const MAX_ADMIN_AUTO_SNAPSHOTS = 5;
const MAX_BACKUP_BODY_BYTES = 25 * 1024 * 1024;
const MAX_ANNOUNCEMENT_NOTICE_LENGTH = 2000;
const MAX_CHANGELOG_ENTRIES = 50;
const MAX_CHANGELOG_VERSION_LENGTH = 50;
const MAX_CHANGELOG_DATE_LENGTH = 30;
const MAX_CHANGELOG_CONTENT_LENGTH = 2000;
const COOKIE_PROD = "__Host-cs_session";
const COOKIE_LOCAL = "cs_session";
const SESSION_ADMIN_SECONDS = 2 * 60 * 60;
const SESSION_TEACHER_SECONDS = 8 * 60 * 60;
const CAPTCHA_SECONDS = 2 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_FAILURE_LIMIT = 8;
const ACCOUNT_LOCK_MS = 2 * 60 * 1000;
const IP_FAILURE_LIMIT = 60;
const IP_BLOCK_MS = 10 * 60 * 1000;
const PASSWORD_CHANGE_FAILURE_LIMIT = 5;
const GUARD_LIST_MAX_READS = 35;
const GUARD_CLEAR_MAX_KEYS = 4000;
const PBKDF2_ITERATIONS = 100_000;
const MAX_BODY_BYTES = 256 * 1024;
const MAX_CELL_LENGTH = 500;
const MAX_CLASSES = 20;
const MAX_TOTAL_CLASSES = 35;
const MAX_TEACHERS = 100;
const MAX_STUDENTS = 100;
const MAX_PROJECTS = 30;
const MAX_GROUPS = 20;
const MAX_PERIODS = 50;
const MAX_SEATING_CHARTS = 30;
const MAX_SEATING_ROWS = 15;
const MAX_SEATING_COLS = 16;
const MAX_SEATING_PODIUMS = 15;
const MAX_SEATING_OPENINGS = 20;
const MAX_SEATING_EXTRA_SEATS = 30;
const MAX_SEATING_SPECIAL_CELLS = 120;
const MAX_ABS_CELL_SCORE = 1_000_000;
const GROUP_HONOR_PROJECT_ID = "p_sys_group_honor";
const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const MUTATION_PATTERN = /^[a-zA-Z0-9_-]{12,96}$/;
const RESERVED_OBJECT_KEYS = new Set([
  "__proto__", "prototype", "constructor", "tostring", "valueof", "hasownproperty",
  "isprototypeof", "propertyisenumerable", "tolocalestring", "__definegetter__",
  "__definesetter__", "__lookupgetter__", "__lookupsetter__",
]);
const encoder = new TextEncoder();
const utf8Decoder = new TextDecoder("utf-8", { fatal: true });

class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function apiHeaders(extra = {}) {
  return {
    "Cache-Control": "no-store, max-age=0",
    "Content-Type": "application/json; charset=utf-8",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    ...extra,
  };
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: apiHeaders(extraHeaders),
  });
}

function okResponse(data, meta = {}, status = 200, headers = {}) {
  return jsonResponse({ ok: true, data, ...meta }, status, headers);
}

function binaryResponse(bytes, status = 200, extraHeaders = {}) {
  return new Response(bytes, {
    status,
    headers: apiHeaders({
      "Content-Type": "application/octet-stream",
      ...extraHeaders,
    }),
  });
}

function errorResponse(error) {
  const status = error instanceof ApiError ? error.status : 500;
  const code = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
  const message = error instanceof ApiError ? error.message : "服务暂时不可用，请稍后重试。";
  const body = { ok: false, error: { code, message } };
  if (error instanceof ApiError && error.details !== undefined) body.error.details = error.details;
  const retryAfter = Number(error instanceof ApiError ? error.details?.retryAfter : 0);
  return jsonResponse(body, status, Number.isFinite(retryAfter) && retryAfter > 0 ? { "Retry-After": String(Math.ceil(retryAfter)) } : {});
}

function isLocalRequest(request) {
  const hostname = new URL(request.url).hostname;
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

function cookieName(request) {
  return isLocalRequest(request) ? COOKIE_LOCAL : COOKIE_PROD;
}

function sessionCookie(request, token, maxAge) {
  const secure = isLocalRequest(request) ? "" : "; Secure";
  return `${cookieName(request)}=${token}; Path=/; HttpOnly${secure}; SameSite=Strict; Max-Age=${maxAge}`;
}

function clearSessionCookies(request) {
  const secure = isLocalRequest(request) ? "" : "; Secure";
  return [
    `${COOKIE_PROD}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`,
    `${COOKIE_LOCAL}=; Path=/; HttpOnly${secure}; SameSite=Strict; Max-Age=0`,
  ];
}

function parseCookies(header) {
  const result = {};
  const duplicates = new Set();
  for (const part of (header || "").split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    if (Object.prototype.hasOwnProperty.call(result, key)) duplicates.add(key);
    result[key] = value;
  }
  result.__duplicates = duplicates;
  return result;
}

function bytesToBase64Url(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const chunks = [];
  const CHUNK_SIZE = 32768;
  for (let offset = 0; offset < view.length; offset += CHUNK_SIZE) {
    chunks.push(String.fromCharCode(...view.subarray(offset, offset + CHUNK_SIZE)));
  }
  return btoa(chunks.join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function parseBase64UrlStrict(value, exactBytes = null, minBytes = 0) {
  if (typeof value !== "string" || !value || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new ApiError(400, "INVALID_BACKUP_CIPHER", "备份文件密文编码格式无效。");
  }
  let bytes;
  try {
    bytes = base64UrlToBytes(value);
  } catch {
    throw new ApiError(400, "INVALID_BACKUP_CIPHER", "备份文件密文解码失败。");
  }
  if (exactBytes !== null && bytes.byteLength !== exactBytes) {
    throw new ApiError(400, "INVALID_BACKUP_CIPHER", "备份文件密文参数长度无效。");
  }
  if (bytes.byteLength < minBytes) {
    throw new ApiError(400, "INVALID_BACKUP_CIPHER", "备份文件密文长度不足。");
  }
  return bytes;
}

function randomBytes(length) {
  const value = new Uint8Array(length);
  crypto.getRandomValues(value);
  return value;
}

function secureRandomInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 0x100000000) {
    throw new RangeError("Invalid random range");
  }
  const range = 0x100000000;
  const limit = range - (range % maxExclusive);
  const value = new Uint32Array(1);
  do crypto.getRandomValues(value); while (value[0] >= limit);
  return value[0] % maxExclusive;
}

function randomId(prefix = "id") {
  return `${prefix}_${bytesToBase64Url(randomBytes(12))}`;
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeIdentifier(value, label = "标识") {
  const normalized = String(value ?? "").normalize("NFKC").trim().toLowerCase();
  if (!ID_PATTERN.test(normalized) || RESERVED_OBJECT_KEYS.has(normalized)) {
    throw new ApiError(400, "INVALID_ID", `${label}须为 1–32 位字母、数字、短横线或下划线，且以字母或数字开头。`);
  }
  return normalized;
}

function cleanLabel(value, label, maxLength = 60) {
  const cleaned = String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > maxLength) {
    throw new ApiError(400, "INVALID_LABEL", `${label}长度须为 1–${maxLength} 个字符。`);
  }
  return cleaned;
}

function normalizeGroupColor(value, { allowInvalidFallback = false } = {}) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") {
    if (allowInvalidFallback) return null;
    throw new ApiError(400, "INVALID_GROUP_COLOR", "小组颜色格式无效，须为 #RRGGBB 或留空。");
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (!match) {
    if (allowInvalidFallback) return null;
    throw new ApiError(400, "INVALID_GROUP_COLOR", "小组颜色格式无效，须为 #RRGGBB 或留空。");
  }
  const hex = match[1].length === 3
    ? match[1].split("").map((ch) => ch + ch).join("")
    : match[1];
  return `#${hex.toLowerCase()}`;
}

function normalizeSeatingChartId(value, { allowInvalidFallback = false } = {}) {
  const id = typeof value === "string" ? value.trim() : "";
  if (!id || !/^seat_[A-Za-z0-9_-]{8,64}$/.test(id) || RESERVED_OBJECT_KEYS.has(id.toLowerCase())) {
    if (allowInvalidFallback) return null;
    throw new ApiError(400, "INVALID_SEATING_CHART_ID", "座位表 ID 无效。");
  }
  return id;
}

function clampSeatingNumber(value, min, max, fallback, { integer = false } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.min(max, Math.max(min, num));
  return integer ? Math.round(clamped) : Math.round(clamped * 10) / 10;
}

function cleanSeatingText(value, maxLength, fallback = "") {
  const cleaned = String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

function defaultSeatingLayout() {
  return {
    rows: 6,
    cols: 6,
    aisleAfterCols: [],
    podiumZone: "bottom",
    axes: {
      colStyle: "number",
      colDir: "ltr",
      rowStyle: "alpha",
      rowDir: "btt",
    },
    options: {
      colorByGroup: true,
      showScores: false,
      showCoordWatermark: true,
      showGroupNameOnSeat: true,
    },
    assignments: {},
    seatTags: {},
    specialCells: {},
    extraSeats: [],
    podiums: [
      { id: "pod_1", kind: "podium", label: "讲台", x: 8.5, y: 94.5, w: 87, h: 4 },
      { id: "desk_1", kind: "desk", label: "电脑桌", x: 59, y: 84, w: 14, h: 9.5 },
    ],
    openings: [
      { id: "op_1", kind: "door", label: "后门", wall: "left", pos: 5.5, length: 9, thickness: 3.2 },
      { id: "op_2", kind: "door", label: "前门", wall: "left", pos: 88.5, length: 10, thickness: 3.2 },
      { id: "op_3", kind: "window", label: "窗", wall: "right", pos: 24, length: 16, thickness: 3.2 },
      { id: "op_4", kind: "window", label: "窗", wall: "right", pos: 76, length: 16, thickness: 3.2 },
    ],
    rosterSnapshot: {},
  };
}

function sanitizeSeatingChart(raw, classData, options = {}) {
  const {
    allowInvalidFallback = false,
    preserveHistoricalRoster = false,
    operator = "system",
    existingChart = null,
    forceId = null,
  } = options;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    if (allowInvalidFallback) return null;
    throw new ApiError(400, "INVALID_SEATING_CHART", "座位表数据格式无效。");
  }
  const id = forceId
    ? normalizeSeatingChartId(forceId, { allowInvalidFallback })
    : normalizeSeatingChartId(raw.id, { allowInvalidFallback });
  if (!id) return null;

  const rawName = cleanSeatingText(raw.name, 50, allowInvalidFallback ? "未命名座位表" : "");
  if (!rawName) {
    throw new ApiError(400, "INVALID_LABEL", "座位表名称长度须为 1–50 个字符。");
  }
  const note = cleanSeatingText(raw.note, 200, "");
  let periodId = null;
  if (typeof raw.periodId === "string" && raw.periodId.trim()) {
    const pid = raw.periodId.trim();
    if (pid.length <= 64 && !RESERVED_OBJECT_KEYS.has(pid.toLowerCase())) {
      periodId = pid;
    }
  }
  const locked = Boolean(raw.locked);
  const rows = clampSeatingNumber(raw.rows, 1, MAX_SEATING_ROWS, 6, { integer: true });
  const cols = clampSeatingNumber(raw.cols, 1, MAX_SEATING_COLS, 6, { integer: true });
  const aisleSet = new Set();
  if (Array.isArray(raw.aisleAfterCols)) {
    for (const item of raw.aisleAfterCols) {
      const idx = Math.round(Number(item));
      if (Number.isInteger(idx) && idx >= 1 && idx < cols) aisleSet.add(idx);
    }
  }
  const aisleAfterCols = [...aisleSet].sort((a, b) => a - b);
  const podiumZone = raw.podiumZone === "top" ? "top" : "bottom";

  const rawAxes = raw.axes && typeof raw.axes === "object" && !Array.isArray(raw.axes) ? raw.axes : {};
  const axes = {
    colStyle: rawAxes.colStyle === "alpha" || rawAxes.colStyle === "none" ? rawAxes.colStyle : "number",
    colDir: rawAxes.colDir === "rtl" ? "rtl" : "ltr",
    rowStyle: rawAxes.rowStyle === "number" || rawAxes.rowStyle === "none" ? rawAxes.rowStyle : "alpha",
    rowDir: rawAxes.rowDir === "ttb" ? "ttb" : "btt",
  };

  const rawOptions = raw.options && typeof raw.options === "object" && !Array.isArray(raw.options) ? raw.options : {};
  const chartOptions = {
    colorByGroup: rawOptions.colorByGroup !== false,
    showScores: Boolean(rawOptions.showScores),
    showCoordWatermark: rawOptions.showCoordWatermark !== false,
    showGroupNameOnSeat: rawOptions.showGroupNameOnSeat !== false,
  };

  const specialCells = {};
  if (raw.specialCells && typeof raw.specialCells === "object" && !Array.isArray(raw.specialCells)) {
    let specialCount = 0;
    for (const [key, entry] of Object.entries(raw.specialCells)) {
      if (specialCount >= MAX_SEATING_SPECIAL_CELLS) break;
      if (!key || RESERVED_OBJECT_KEYS.has(key.toLowerCase())) continue;
      const match = /^(0|[1-9]\d*)_(0|[1-9]\d*)$/.exec(key);
      if (!match) continue;
      const r = Number(match[1]);
      const c = Number(match[2]);
      if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
      const normKey = `${r}_${c}`;
      if (Object.prototype.hasOwnProperty.call(specialCells, normKey)) continue;
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const kind = entry.kind === "obstacle" ? "obstacle" : (entry.kind === "reserved" ? "reserved" : null);
      if (!kind) continue;
      const label = cleanSeatingText(entry.label, 10, kind === "reserved" ? "预留位" : "障碍");
      specialCells[normKey] = { kind, label };
      specialCount += 1;
    }
  }

  const studentsList = Array.isArray(classData?.students) ? classData.students : [];
  const groupsList = Array.isArray(classData?.groups) ? classData.groups : [];
  const studentById = new Map();
  for (const s of studentsList) {
    if (s && typeof s === "object" && typeof s.id === "string" && s.id) studentById.set(s.id, s);
  }
  const groupById = new Map();
  for (const g of groupsList) {
    if (g && typeof g === "object" && typeof g.id === "string" && g.id) groupById.set(g.id, g);
  }

  const existingStudentIds = new Set();
  if (existingChart && typeof existingChart === "object") {
    if (existingChart.assignments && typeof existingChart.assignments === "object") {
      for (const sid of Object.values(existingChart.assignments)) {
        if (typeof sid === "string" && sid) existingStudentIds.add(sid);
      }
    }
    if (Array.isArray(existingChart.extraSeats)) {
      for (const es of existingChart.extraSeats) {
        if (es && typeof es.studentId === "string" && es.studentId) existingStudentIds.add(es.studentId);
      }
    }
  }

  const usedStudentIds = new Set();
  const assignments = {};
  if (raw.assignments && typeof raw.assignments === "object" && !Array.isArray(raw.assignments)) {
    for (const [key, rawSid] of Object.entries(raw.assignments)) {
      if (!key || RESERVED_OBJECT_KEYS.has(key.toLowerCase())) continue;
      const match = /^(0|[1-9]\d*)_(0|[1-9]\d*)$/.exec(key);
      if (!match) continue;
      const r = Number(match[1]);
      const c = Number(match[2]);
      if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
      const normKey = `${r}_${c}`;
      if (Object.prototype.hasOwnProperty.call(specialCells, normKey) || Object.prototype.hasOwnProperty.call(assignments, normKey)) continue;
      if (typeof rawSid !== "string") continue;
      const sid = rawSid.trim();
      if (!sid || sid.length > 80 || RESERVED_OBJECT_KEYS.has(sid.toLowerCase())) continue;
      const liveStudent = studentById.get(sid);
      const isActiveLiveStudent = Boolean(liveStudent && liveStudent.active !== false);
      if (!preserveHistoricalRoster && !allowInvalidFallback && !isActiveLiveStudent && !existingStudentIds.has(sid)) {
        throw new ApiError(400, "INVALID_SEATING_STUDENT", liveStudent ? "座位表中包含已归档的学生。" : "座位表中包含不属于当前班级的学生。");
      }
      if (usedStudentIds.has(sid)) continue;
      usedStudentIds.add(sid);
      assignments[normKey] = sid;
    }
  }

  const seatTags = {};
  if (raw.seatTags && typeof raw.seatTags === "object" && !Array.isArray(raw.seatTags)) {
    for (const [key, val] of Object.entries(raw.seatTags)) {
      if (!key || RESERVED_OBJECT_KEYS.has(key.toLowerCase())) continue;
      if (!Object.prototype.hasOwnProperty.call(assignments, key)) continue;
      const cleanedTag = cleanSeatingText(val, 6, "");
      if (cleanedTag) seatTags[key] = cleanedTag;
    }
  }

  const extraSeats = [];
  const usedExtraSeatIds = new Set();
  if (Array.isArray(raw.extraSeats)) {
    for (let idx = 0; idx < raw.extraSeats.length && extraSeats.length < MAX_SEATING_EXTRA_SEATS; idx += 1) {
      const item = raw.extraSeats[idx];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rawId = typeof item.id === "string" ? item.id.trim() : "";
      let itemId = rawId && /^[A-Za-z0-9_-]{1,40}$/.test(rawId) && !RESERVED_OBJECT_KEYS.has(rawId.toLowerCase()) && !usedExtraSeatIds.has(rawId)
        ? rawId
        : `es_${extraSeats.length + 1}`;
      let extraSuffix = 1;
      while (usedExtraSeatIds.has(itemId)) {
        itemId = `es_${extraSeats.length + 1}_${extraSuffix}`;
        extraSuffix += 1;
      }
      usedExtraSeatIds.add(itemId);

      const seatKind = item.seatKind === "reserved" ? "reserved" : "student";
      const label = cleanSeatingText(item.label, 12, seatKind === "reserved" ? "听课教师" : "独立座");
      const w = clampSeatingNumber(item.w, 6, 35, 13);
      const h = clampSeatingNumber(item.h, 5, 25, 10.5);
      const x = clampSeatingNumber(item.x, 0, Math.min(94, Math.max(0, 100 - w)), 24);
      const y = clampSeatingNumber(item.y, 0, Math.min(94, Math.max(0, 100 - h)), 82);
      let studentId = null;
      if (seatKind === "student" && typeof item.studentId === "string" && item.studentId.trim()) {
        const sid = item.studentId.trim();
        if (sid.length <= 80 && !RESERVED_OBJECT_KEYS.has(sid.toLowerCase())) {
          const liveStudent = studentById.get(sid);
          const isActiveLiveStudent = Boolean(liveStudent && liveStudent.active !== false);
          if (!preserveHistoricalRoster && !allowInvalidFallback && !isActiveLiveStudent && !existingStudentIds.has(sid)) {
            throw new ApiError(400, "INVALID_SEATING_STUDENT", liveStudent ? "独立座位中包含已归档的学生。" : "独立座位中包含不属于当前班级的学生。");
          }
          if (!usedStudentIds.has(sid)) {
            usedStudentIds.add(sid);
            studentId = sid;
          }
        }
      }
      const seatTag = seatKind === "student" && studentId ? cleanSeatingText(item.seatTag, 6, "") : "";
      extraSeats.push({ id: itemId, label, seatKind, x, y, w, h, studentId, seatTag });
    }
  }

  const podiums = [];
  const usedPodiumIds = new Set();
  if (Array.isArray(raw.podiums)) {
    for (let idx = 0; idx < raw.podiums.length && podiums.length < MAX_SEATING_PODIUMS; idx += 1) {
      const item = raw.podiums[idx];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rawId = typeof item.id === "string" ? item.id.trim() : "";
      let itemId = rawId && /^[A-Za-z0-9_-]{1,40}$/.test(rawId) && !RESERVED_OBJECT_KEYS.has(rawId.toLowerCase()) && !usedPodiumIds.has(rawId)
        ? rawId
        : `pod_${podiums.length + 1}`;
      let podiumSuffix = 1;
      while (usedPodiumIds.has(itemId)) {
        itemId = `pod_${podiums.length + 1}_${podiumSuffix}`;
        podiumSuffix += 1;
      }
      usedPodiumIds.add(itemId);

      const kind = item.kind === "desk" ? "desk" : "podium";
      const w = clampSeatingNumber(item.w, 6, 96, 16);
      const h = clampSeatingNumber(item.h, 4, 40, 11);
      podiums.push({
        id: itemId,
        kind,
        label: cleanSeatingText(item.label, 16, kind === "desk" ? "电脑桌" : "讲台"),
        x: clampSeatingNumber(item.x, 0, Math.max(0, 100 - w), 42),
        y: clampSeatingNumber(item.y, 0, Math.max(0, 100 - h), 81),
        w,
        h,
      });
    }
  }

  const openings = [];
  const usedOpeningIds = new Set();
  if (Array.isArray(raw.openings)) {
    for (let idx = 0; idx < raw.openings.length && openings.length < MAX_SEATING_OPENINGS; idx += 1) {
      const item = raw.openings[idx];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rawId = typeof item.id === "string" ? item.id.trim() : "";
      let itemId = rawId && /^[A-Za-z0-9_-]{1,40}$/.test(rawId) && !RESERVED_OBJECT_KEYS.has(rawId.toLowerCase()) && !usedOpeningIds.has(rawId)
        ? rawId
        : `op_${openings.length + 1}`;
      let openingSuffix = 1;
      while (usedOpeningIds.has(itemId)) {
        itemId = `op_${openings.length + 1}_${openingSuffix}`;
        openingSuffix += 1;
      }
      usedOpeningIds.add(itemId);

      const kind = item.kind === "window" ? "window" : "door";
      const wall = item.wall === "right" || item.wall === "top" || item.wall === "bottom" ? item.wall : "left";
      openings.push({
        id: itemId,
        kind,
        label: cleanSeatingText(item.label, 12, kind === "window" ? "窗" : "门"),
        wall,
        pos: clampSeatingNumber(item.pos, 4, 96, 50),
        length: clampSeatingNumber(item.length, 6, 85, 12),
        thickness: clampSeatingNumber(item.thickness, 2.2, 20, 3.2),
      });
    }
  }

  const mergedOldSnapshot = {};
  for (const snapSource of [existingChart?.rosterSnapshot, raw.rosterSnapshot]) {
    if (!snapSource || typeof snapSource !== "object" || Array.isArray(snapSource)) continue;
    for (const [sid, info] of Object.entries(snapSource)) {
      if (!sid || RESERVED_OBJECT_KEYS.has(sid.toLowerCase())) continue;
      if (!info || typeof info !== "object" || Array.isArray(info)) continue;
      const snapName = cleanSeatingText(info.name, 50, "");
      if (!snapName) continue;
      const rawSnapGroupId = typeof info.groupId === "string" ? info.groupId.trim() : "";
      const snapGroupId = /^[A-Za-z0-9_-]{1,80}$/.test(rawSnapGroupId) && !RESERVED_OBJECT_KEYS.has(rawSnapGroupId.toLowerCase())
        ? rawSnapGroupId
        : null;
      mergedOldSnapshot[sid] = {
        name: snapName,
        groupId: snapGroupId,
        groupName: cleanSeatingText(info.groupName, 40, ""),
        groupColor: normalizeGroupColor(info.groupColor, { allowInvalidFallback: true }),
      };
    }
  }

  const rosterSnapshot = {};
  for (const sid of usedStudentIds) {
    const liveStudent = studentById.get(sid);
    const liveGroup = liveStudent?.groupId ? groupById.get(liveStudent.groupId) : null;
    const oldEntry = Object.prototype.hasOwnProperty.call(mergedOldSnapshot, sid) ? mergedOldSnapshot[sid] : null;
    if (preserveHistoricalRoster && oldEntry) {
      rosterSnapshot[sid] = oldEntry;
    } else if (liveStudent) {
      rosterSnapshot[sid] = {
        name: cleanSeatingText(liveStudent.name, 50, "未命名学生"),
        groupId: liveGroup ? liveGroup.id : (liveStudent.groupId || null),
        groupName: liveGroup ? cleanSeatingText(liveGroup.name, 40, "") : "",
        groupColor: liveGroup ? normalizeGroupColor(liveGroup.color, { allowInvalidFallback: true }) : null,
      };
    } else if (oldEntry) {
      rosterSnapshot[sid] = oldEntry;
    }
  }

  const stamp = nowIso();
  return {
    id,
    name: rawName,
    note,
    periodId,
    locked,
    rows,
    cols,
    aisleAfterCols,
    podiumZone,
    axes,
    options: chartOptions,
    assignments,
    seatTags,
    specialCells,
    extraSeats,
    podiums,
    openings,
    rosterSnapshot,
    createdAt: typeof raw.createdAt === "string" && raw.createdAt ? raw.createdAt : (existingChart?.createdAt || stamp),
    createdBy: cleanSeatingText(raw.createdBy || existingChart?.createdBy || operator, 60, "system"),
    updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt ? raw.updatedAt : stamp,
    updatedBy: cleanSeatingText(raw.updatedBy || operator, 60, "system"),
  };
}

function clearSeatingChartOccupants(chart, stamp = nowIso()) {
  const next = structuredClone(chart);
  next.assignments = {};
  next.seatTags = {};
  next.rosterSnapshot = {};
  next.extraSeats = (next.extraSeats || []).map((es) => ({
    ...es,
    studentId: null,
    seatTag: "",
  }));
  next.updatedAt = stamp;
  return next;
}

function pruneSeatingStudents(seatingCharts, currentSeatingChartId, options = {}) {
  const {
    studentIds = [],
    purgeAll = false,
    clearSeatingHistory = false,
    operator = "system",
  } = options;
  const charts = Array.isArray(seatingCharts) ? seatingCharts.map((c) => structuredClone(c)) : [];
  const stamp = nowIso();

  if (purgeAll) {
    if (clearSeatingHistory) {
      if (charts.length === 0) {
        return { seatingCharts: [], currentSeatingChartId: null };
      }
      const source = charts.find((c) => c.id === currentSeatingChartId) || charts[charts.length - 1];
      const template = clearSeatingChartOccupants(source, stamp);
      template.id = randomId("seat");
      template.name = "空白教室布局模板";
      template.note = "毕业清空保留的教室物理布局模板";
      template.periodId = null;
      template.locked = false;
      template.createdAt = stamp;
      template.createdBy = cleanSeatingText(operator, 60, "system");
      template.updatedAt = stamp;
      template.updatedBy = cleanSeatingText(operator, 60, "system");
      return { seatingCharts: [template], currentSeatingChartId: template.id };
    }
    const updated = charts.map((chart) => (chart.locked === true ? chart : clearSeatingChartOccupants(chart, stamp)));
    const nextCurrent = updated.some((c) => c.id === currentSeatingChartId)
      ? currentSeatingChartId
      : (updated.length > 0 ? updated[updated.length - 1].id : null);
    return { seatingCharts: updated, currentSeatingChartId: nextCurrent };
  }

  const removeSet = new Set(Array.isArray(studentIds) ? studentIds : [...studentIds]);
  if (removeSet.size === 0) {
    return { seatingCharts: charts, currentSeatingChartId: currentSeatingChartId || null };
  }
  const updated = charts.map((chart) => {
    if (chart.locked === true) return chart;
    let changed = false;
    if (chart.assignments && typeof chart.assignments === "object") {
      for (const [key, sid] of Object.entries(chart.assignments)) {
        if (removeSet.has(sid)) {
          delete chart.assignments[key];
          if (chart.seatTags && Object.prototype.hasOwnProperty.call(chart.seatTags, key)) {
            delete chart.seatTags[key];
          }
          changed = true;
        }
      }
    }
    if (Array.isArray(chart.extraSeats)) {
      for (const es of chart.extraSeats) {
        if (es && es.studentId && removeSet.has(es.studentId)) {
          es.studentId = null;
          es.seatTag = "";
          changed = true;
        }
      }
    }
    if (chart.rosterSnapshot && typeof chart.rosterSnapshot === "object") {
      for (const sid of removeSet) {
        if (Object.prototype.hasOwnProperty.call(chart.rosterSnapshot, sid)) {
          delete chart.rosterSnapshot[sid];
          changed = true;
        }
      }
    }
    if (changed) chart.updatedAt = stamp;
    return chart;
  });
  return { seatingCharts: updated, currentSeatingChartId: currentSeatingChartId || null };
}

function validatePassword(password) {
  const value = String(password ?? "");
  const byteLength = encoder.encode(value).byteLength;
  if (value.length < 6 || value.length > 128 || byteLength > 256) {
    throw new ApiError(400, "INVALID_PASSWORD", "密码须为 6–128 个字符。" );
  }
  return value;
}

function validatePasswordWithPolicy(password, policy) {
  const value = validatePassword(password);
  if (!policy || !policy.enabled) return value;
  const minLength = Number.isInteger(policy.minLength) && policy.minLength >= 6 && policy.minLength <= 32 ? policy.minLength : 8;
  if (value.length < minLength) {
    throw new ApiError(400, "PASSWORD_POLICY_VIOLATION", `新密码长度不能少于 ${minLength} 个字符。`);
  }
  if (policy.requireUppercase && !/[A-Z]/.test(value)) {
    throw new ApiError(400, "PASSWORD_POLICY_VIOLATION", "新密码必须包含至少一个大写英文字母。");
  }
  if (policy.requireLowercase && !/[a-z]/.test(value)) {
    throw new ApiError(400, "PASSWORD_POLICY_VIOLATION", "新密码必须包含至少一个小写英文字母。");
  }
  if (policy.requireNumber && !/[0-9]/.test(value)) {
    throw new ApiError(400, "PASSWORD_POLICY_VIOLATION", "新密码必须包含至少一个数字。");
  }
  if (policy.requireSpecial && !/[^A-Za-z0-9]/.test(value)) {
    throw new ApiError(400, "PASSWORD_POLICY_VIOLATION", "新密码必须包含至少一个特殊符号。");
  }
  return value;
}

function assertMutationId(value) {
  const str = String(value ?? "");
  if (!MUTATION_PATTERN.test(str) || RESERVED_OBJECT_KEYS.has(str.toLowerCase())) {
    throw new ApiError(400, "INVALID_MUTATION_ID", "mutationId 格式无效。" );
  }
  return str;
}

function normalizedScoreSource(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .replace(/[−–—﹣]/g, "-")
    .replace(/[﹢]/g, "+");
}

export function parseScoreText(text) {
  const raw = String(text ?? "");
  if (raw.length > MAX_CELL_LENGTH) {
    return { score: 0, tokens: [], hasUnsignedNumber: false, error: `单元格最多 ${MAX_CELL_LENGTH} 个字符。` };
  }
  const source = normalizedScoreSource(raw);
  if (/[+\-]\s*(?:\d+\.\d{3,}|\.\d{3,}|(?:\d+)?\.\d*\.\d+)/.test(source)) {
    return { score: 0, tokens: [], hasUnsignedNumber: false, error: "分值最多支持两位小数。" };
  }
  const pattern = /[+\-]\s*(?:\d+(?:\.\d{1,2})?|\.\d{1,2})(?![\d.])/g;
  const tokens = [];
  let totalHundredths = 0;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    const compact = match[0].replace(/\s+/g, "");
    const value = Number(compact);
    if (!Number.isFinite(value) || Math.abs(value) > MAX_ABS_CELL_SCORE) {
      return { score: 0, tokens: [], hasUnsignedNumber: false, error: `单个分值绝对值不能超过 ${MAX_ABS_CELL_SCORE}。` };
    }
    const hundredths = Math.round(value * 100);
    if (!Number.isSafeInteger(hundredths) || !Number.isSafeInteger(totalHundredths + hundredths) || Math.abs(totalHundredths + hundredths) > MAX_ABS_CELL_SCORE * 100) {
      return { score: 0, tokens: [], hasUnsignedNumber: false, error: `单元格合计绝对值不能超过 ${MAX_ABS_CELL_SCORE}。` };
    }
    totalHundredths += hundredths;
    tokens.push({ text: match[0], value: hundredths / 100, index: match.index });
  }
  const withoutSigned = source.replace(pattern, " ");
  const hasUnsignedNumber = /(?:^|[^+\-\d.])\d+(?:\.\d+)?/.test(withoutSigned);
  const score = Number((totalHundredths / 100).toFixed(2));
  return { score, tokens, hasUnsignedNumber, error: null };
}

async function sha256Bytes(value) {
  const bytes = value instanceof Uint8Array ? value : encoder.encode(String(value));
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

async function sha256Base64Url(value) {
  return bytesToBase64Url(await sha256Bytes(value));
}

async function hmacBase64Url(secret, value) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return bytesToBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

async function constantTimeDigestEqual(left, right) {
  const a = await sha256Bytes(left);
  const b = await sha256Bytes(right);
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(a, b);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) difference |= (a[index % a.length] ^ b[index % b.length]);
  return difference === 0;
}

async function derivePasswordHash(password, saltBase64Url, iterations = PBKDF2_ITERATIONS) {
  const passwordKey = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: base64UrlToBytes(saltBase64Url), iterations },
    passwordKey,
    256,
  );
  return bytesToBase64Url(new Uint8Array(bits));
}

async function createPasswordRecord(password) {
  const checked = validatePassword(password);
  const salt = bytesToBase64Url(randomBytes(16));
  return {
    algorithm: "PBKDF2-HMAC-SHA-256",
    iterations: PBKDF2_ITERATIONS,
    salt,
    hash: await derivePasswordHash(checked, salt, PBKDF2_ITERATIONS),
  };
}

async function verifyPasswordRecord(password, record) {
  const candidate = String(password ?? "").slice(0, 128);
  const salt = record?.salt || "AAAAAAAAAAAAAAAAAAAAAA";
  const storedIterations = Number(record?.iterations);
  const iterations = Number.isInteger(storedIterations) && storedIterations >= 50_000 && storedIterations <= 600_000
    ? storedIterations
    : PBKDF2_ITERATIONS;
  const expected = record?.hash || "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  let actual;
  try {
    actual = await derivePasswordHash(candidate, salt, iterations);
  } catch {
    actual = await derivePasswordHash(candidate, "AAAAAAAAAAAAAAAAAAAAAA", PBKDF2_ITERATIONS);
  }
  return constantTimeDigestEqual(actual, expected);
}

function defaultPasswordPolicy() {
  return {
    enabled: false,
    minLength: 8,
    requireUppercase: false,
    requireLowercase: false,
    requireNumber: false,
    requireSpecial: false,
    promptMode: "reminder",
  };
}

function migratePasswordPolicy(policy) {
  if (!policy || typeof policy !== "object") return defaultPasswordPolicy();
  return {
    enabled: Boolean(policy.enabled),
    minLength: Number.isInteger(policy.minLength) && policy.minLength >= 6 && policy.minLength <= 32 ? policy.minLength : 8,
    requireUppercase: Boolean(policy.requireUppercase),
    requireLowercase: Boolean(policy.requireLowercase),
    requireNumber: Boolean(policy.requireNumber),
    requireSpecial: Boolean(policy.requireSpecial),
    promptMode: policy.promptMode === "mandatory" ? "mandatory" : "reminder",
  };
}

function defaultCatalog() {
  return {
    schemaVersion: APP_SCHEMA_VERSION,
    revision: 0,
    passwordPolicy: defaultPasswordPolicy(),
    security: { sessionEpoch: 0 },
    teachers: {},
    classes: {},
    recentMutations: [],
    receipts: {},
    updatedAt: nowIso(),
    lastWriteAtMs: 0,
  };
}

function defaultClass(classId, name) {
  const defaultPeriodId = "period_default";
  const stamp = nowIso();
  return {
    schemaVersion: APP_SCHEMA_VERSION,
    classId,
    name,
    revision: 0,
    structureRevision: 0,
    students: [],
    projects: [],
    groups: [],
    periods: [
      {
        id: defaultPeriodId,
        name: "第 1 期",
        startDate: "",
        endDate: "",
        note: "初始期次",
        locked: false,
        active: true,
        createdAt: stamp,
      },
    ],
    currentPeriodId: defaultPeriodId,
    periodScores: {
      [defaultPeriodId]: {
        personalScores: {},
        groupScores: {},
      },
    },
    personalScores: {},
    groupScores: {},
    seatingCharts: [],
    currentSeatingChartId: null,
    recentMutations: [],
    receipts: {},
    updatedAt: stamp,
    lastWriteAtMs: 0,
  };
}

function migrateCatalog(value) {
  if (!value || typeof value !== "object") return defaultCatalog();
  if ((value.schemaVersion || 1) > APP_SCHEMA_VERSION) {
    throw new ApiError(503, "SCHEMA_TOO_NEW", "数据版本高于当前程序支持版本。" );
  }
  const teachers = {};
  if (value.teachers && typeof value.teachers === "object") {
    for (const [key, teacher] of Object.entries(value.teachers)) {
      if (teacher && typeof teacher === "object") {
        teachers[key] = {
          ...teacher,
          uid: typeof teacher.uid === "string" && teacher.uid ? teacher.uid : null,
          initialPasswordChanged: Boolean(teacher.initialPasswordChanged ?? true),
          passwordUpdatedAt: teacher.passwordUpdatedAt || null,
        };
      }
    }
  }
  const security = value.security && typeof value.security === "object" && !Array.isArray(value.security)
    ? { ...value.security }
    : {};
  const rawEpoch = Number(security.sessionEpoch);
  security.sessionEpoch = Number.isInteger(rawEpoch) && rawEpoch >= 0 ? rawEpoch : 0;
  return {
    ...defaultCatalog(),
    ...value,
    schemaVersion: APP_SCHEMA_VERSION,
    passwordPolicy: migratePasswordPolicy(value.passwordPolicy),
    security,
    teachers,
    classes: value.classes && typeof value.classes === "object" ? value.classes : {},
    recentMutations: Array.isArray(value.recentMutations) ? value.recentMutations.slice(-50) : [],
    receipts: value.receipts && typeof value.receipts === "object" ? value.receipts : {},
  };
}

function migrateClass(value, classId, fallbackName = classId) {
  if (!value || typeof value !== "object") return defaultClass(classId, fallbackName);
  if ((value.schemaVersion || 1) > APP_SCHEMA_VERSION) {
    throw new ApiError(503, "SCHEMA_TOO_NEW", "班级数据版本高于当前程序支持版本。" );
  }
  const base = defaultClass(classId, fallbackName);
  const students = Array.isArray(value.students) ? value.students : [];
  const projects = Array.isArray(value.projects) ? value.projects : [];
  const groups = Array.isArray(value.groups)
    ? value.groups.map((item) => (
        item && typeof item === "object" && !Array.isArray(item)
          ? { ...item, color: normalizeGroupColor(item.color, { allowInvalidFallback: true }) }
          : item
      ))
    : [];
  const personalScores = value.personalScores && typeof value.personalScores === "object" ? value.personalScores : {};
  const groupScores = value.groupScores && typeof value.groupScores === "object" ? value.groupScores : {};

  const rawPeriods = Array.isArray(value.periods)
    ? value.periods.filter((p) => {
        if (!p || typeof p !== "object" || Array.isArray(p)) return false;
        const pid = typeof p.id === "string" ? p.id.trim() : "";
        return !pid || !RESERVED_OBJECT_KEYS.has(pid.toLowerCase());
      })
    : [];
  let periods = rawPeriods.length > 0 ? rawPeriods : null;
  const rawPeriodScores = value.periodScores && typeof value.periodScores === "object" && !Array.isArray(value.periodScores)
    ? value.periodScores
    : null;
  let periodScores = null;
  let currentPeriodId = typeof value.currentPeriodId === "string" && value.currentPeriodId && !RESERVED_OBJECT_KEYS.has(value.currentPeriodId.trim().toLowerCase())
    ? value.currentPeriodId.trim()
    : null;

  if (!periods) {
    const defaultPeriodId = "period_default";
    periods = [
      {
        id: defaultPeriodId,
        name: "第 1 期",
        startDate: "",
        endDate: "",
        note: "初始期次",
        locked: false,
        active: true,
        createdAt: value.updatedAt || base.updatedAt,
      },
    ];
    periodScores = {
      [defaultPeriodId]: {
        personalScores,
        groupScores,
      },
    };
    currentPeriodId = defaultPeriodId;
  } else {
    const seenPeriodIds = new Set();
    const cleanedPeriods = [];
    for (let idx = 0; idx < periods.length; idx += 1) {
      const p = periods[idx];
      const rawId = typeof p.id === "string" ? p.id.trim() : "";
      const id = rawId || `period_${idx + 1}`;
      if (!id || RESERVED_OBJECT_KEYS.has(id.toLowerCase()) || seenPeriodIds.has(id)) continue;
      seenPeriodIds.add(id);
      cleanedPeriods.push({
        id,
        name: String(p.name || `第 ${cleanedPeriods.length + 1} 期`),
        startDate: String(p.startDate || ""),
        endDate: String(p.endDate || ""),
        note: String(p.note || ""),
        locked: Boolean(p.locked),
        active: p.active !== false,
        createdAt: p.createdAt || value.updatedAt || base.updatedAt,
      });
    }
    periods = cleanedPeriods;
    periodScores = {};
    if (rawPeriodScores) {
      for (const [pid, entry] of Object.entries(rawPeriodScores)) {
        if (!pid || RESERVED_OBJECT_KEYS.has(pid.toLowerCase())) continue;
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          periodScores[pid] = {
            personalScores: entry.personalScores && typeof entry.personalScores === "object" && !Array.isArray(entry.personalScores)
              ? entry.personalScores
              : {},
            groupScores: entry.groupScores && typeof entry.groupScores === "object" && !Array.isArray(entry.groupScores)
              ? entry.groupScores
              : {},
          };
        }
      }
    }
    for (const p of periods) {
      if (!Object.prototype.hasOwnProperty.call(periodScores, p.id)) {
        periodScores[p.id] = { personalScores: {}, groupScores: {} };
      }
    }
    if (!currentPeriodId || !periods.some((p) => p.id === currentPeriodId)) {
      currentPeriodId = periods[periods.length - 1].id;
    }
  }

  const activePeriodScores = Object.prototype.hasOwnProperty.call(periodScores, currentPeriodId)
    ? periodScores[currentPeriodId]
    : { personalScores: {}, groupScores: {} };

  const migratedMeta = { students, groups };
  const rawCharts = Array.isArray(value.seatingCharts) ? value.seatingCharts : [];
  const seenChartIds = new Set();
  const seatingCharts = [];
  for (const item of rawCharts) {
    if (seatingCharts.length >= MAX_SEATING_CHARTS) break;
    const sanitized = sanitizeSeatingChart(item, migratedMeta, {
      allowInvalidFallback: true,
      preserveHistoricalRoster: Boolean(item?.locked),
    });
    if (!sanitized || seenChartIds.has(sanitized.id)) continue;
    seenChartIds.add(sanitized.id);
    seatingCharts.push(sanitized);
  }
  const rawCurrentChartId = normalizeSeatingChartId(value.currentSeatingChartId, { allowInvalidFallback: true });
  const currentSeatingChartId = rawCurrentChartId && seatingCharts.some((c) => c.id === rawCurrentChartId)
    ? rawCurrentChartId
    : (seatingCharts.length > 0 ? seatingCharts[seatingCharts.length - 1].id : null);

  return {
    ...base,
    ...value,
    schemaVersion: APP_SCHEMA_VERSION,
    classId,
    students,
    projects,
    groups,
    periods,
    currentPeriodId,
    periodScores,
    personalScores: Object.keys(personalScores).length > 0 && !value.periodScores ? personalScores : (activePeriodScores.personalScores || {}),
    groupScores: Object.keys(groupScores).length > 0 && !value.periodScores ? groupScores : (activePeriodScores.groupScores || {}),
    seatingCharts,
    currentSeatingChartId,
    recentMutations: Array.isArray(value.recentMutations) ? value.recentMutations.slice(-50) : [],
    receipts: value.receipts && typeof value.receipts === "object" ? value.receipts : {},
  };
}

async function readJsonObject(bucket, key) {
  const object = await bucket.get(key);
  if (!object) return null;
  try {
    return {
      data: JSON.parse(await object.text()),
      etag: object.etag,
      httpEtag: object.httpEtag || `"${object.etag}"`,
    };
  } catch {
    throw new ApiError(500, "CORRUPT_DATA", `R2 对象 ${key} 不是有效 JSON。`);
  }
}

async function putRawJsonBytes(bucket, key, body, condition) {
  const options = {
    httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "no-store" },
  };
  if (condition) options.onlyIf = condition;
  return bucket.put(key, body, options);
}

async function putJsonObject(bucket, key, data, condition) {
  return putRawJsonBytes(bucket, key, JSON.stringify(data), condition);
}

async function putObjectWithRetry(bucket, key, body, condition, { isRawBytes = false, errorMessage = "写入存储失败，请稍后重试。" } = {}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return isRawBytes
        ? await putRawJsonBytes(bucket, key, body, condition)
        : await putJsonObject(bucket, key, body, condition);
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 2) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(503, "R2_WRITE_FAILED", errorMessage);
      }
      await wait(1100 + secureRandomInt(300));
    }
  }
  return null;
}

function isRetryableR2Error(error) {
  const message = String(error?.message || error);
  return /429|10058|TooManyRequests|503|ServiceUnavailable|10043|10001|InternalError/i.test(message);
}

async function wait(milliseconds) {
  if (milliseconds <= 0) return;
  if (globalThis.scheduler?.wait) {
    await globalThis.scheduler.wait(milliseconds);
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function throttleHotObject(lastWriteAtMs) {
  const ts = Number(lastWriteAtMs || 0);
  if (!Number.isFinite(ts) || ts <= 0) return;
  const elapsed = Date.now() - ts;
  if (elapsed >= 0 && elapsed < 1050) {
    await wait(Math.min(1200, 1050 - elapsed + secureRandomInt(120)));
  }
}

async function loadCatalog(bucket, createIfMissing = false) {
  let record = await readJsonObject(bucket, CATALOG_KEY);
  if (record) return { ...record, data: migrateCatalog(record.data) };
  if (!createIfMissing) return { data: defaultCatalog(), etag: null, httpEtag: null, missing: true };
  const initial = defaultCatalog();
  const created = await putJsonObject(bucket, CATALOG_KEY, initial, new Headers({ "If-None-Match": "*" }));
  if (!created) {
    record = await readJsonObject(bucket, CATALOG_KEY);
    if (!record) throw new ApiError(503, "CATALOG_INIT_FAILED", "无法初始化系统目录。" );
    return { ...record, data: migrateCatalog(record.data) };
  }
  return { data: initial, etag: created.etag, httpEtag: created.httpEtag || `"${created.etag}"` };
}

function classKey(classId) {
  return `classes/${classId}.json`;
}

const DRAFT_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

function draftKey(classId, username) {
  return `drafts/${classId}/${username}.json`;
}

function legacyDraftKey(classId, username) {
  return `drafts/${classId}_${username}.json`;
}

function isOwnedDraftRecord(data, classId, username) {
  return Boolean(
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    data.classId === classId &&
    data.username === username,
  );
}

async function deleteOwnedLegacyDraft(bucket, classId, username) {
  if (!bucket) return false;
  const legacyKey = legacyDraftKey(classId, username);
  try {
    const rec = await readJsonObject(bucket, legacyKey);
    if (rec && isOwnedDraftRecord(rec.data, classId, username)) {
      await bucket.delete(legacyKey);
      return true;
    }
  } catch {}
  return false;
}

async function loadClass(bucket, classId, fallbackName = classId) {
  const record = await readJsonObject(bucket, classKey(classId));
  if (!record) throw new ApiError(404, "CLASS_NOT_FOUND", "班级不存在。" );
  return { ...record, data: migrateClass(record.data, classId, fallbackName) };
}

async function readBoundedBodyBytes(request, expectedContentType, unsupportedMessage, maxBytes = MAX_BODY_BYTES) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.split(";", 1)[0].trim().toLowerCase() !== expectedContentType) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", unsupportedMessage);
  }
  const declaredHeader = request.headers.get("content-length");
  if (declaredHeader !== null) {
    const normalizedLength = declaredHeader.trim();
    if (!/^\d+$/.test(normalizedLength) || !Number.isSafeInteger(Number(normalizedLength))) {
      throw new ApiError(400, "INVALID_CONTENT_LENGTH", "Content-Length 无效。" );
    }
    if (Number(normalizedLength) > maxBytes) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "请求内容过大。" );
  }
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      try { await reader.cancel(); } catch { /* The size rejection is authoritative. */ }
      throw new ApiError(413, "PAYLOAD_TOO_LARGE", "请求内容过大。" );
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function readRequestJson(request, maxBytes = MAX_BODY_BYTES) {
  const bytes = await readBoundedBodyBytes(request, "application/json", "请求必须使用 application/json。", maxBytes);
  if (!bytes || bytes.byteLength === 0) return {};
  let text = "";
  try {
    text = utf8Decoder.decode(bytes);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "请求 JSON 格式无效。" );
  }
  let parsed;
  try {
    parsed = JSON.parse(text || "{}");
  } catch {
    throw new ApiError(400, "INVALID_JSON", "请求 JSON 格式无效。" );
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ApiError(400, "INVALID_JSON", "请求 JSON 必须是对象。" );
  }
  return parsed;
}

async function readRequestBinary(request, maxBytes = MAX_BACKUP_BODY_BYTES) {
  const bytes = await readBoundedBodyBytes(request, "application/octet-stream", "二进制批处理请求必须使用 application/octet-stream。", maxBytes);
  return bytes || new Uint8Array(0);
}

function assertSameOrigin(request) {
  const origin = request.headers.get("origin");
  const expected = new URL(request.url).origin;
  if (!origin || origin !== expected) throw new ApiError(403, "ORIGIN_REJECTED", "请求来源无效。" );
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") throw new ApiError(403, "ORIGIN_REJECTED", "请求来源无效。" );
}

function parseIpv4Octets(value) {
  if (typeof value !== "string") return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const octets = [];
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return null;
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) return null;
    octets.push(num);
  }
  return octets;
}

function parseIpv6Groups(raw) {
  if (typeof raw !== "string") return null;
  let value = raw.trim().toLowerCase();
  if (!value || !value.includes(":")) return null;
  if (value.startsWith("[") && value.endsWith("]")) {
    value = value.slice(1, -1);
  }
  if (!/^[0-9a-f:.]+$/.test(value)) return null;

  let embeddedOctets = null;
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    if (lastColon === -1) return null;
    embeddedOctets = parseIpv4Octets(value.slice(lastColon + 1));
    if (!embeddedOctets) return null;
    const prefixWithColon = value.slice(0, lastColon + 1);
    if (prefixWithColon.endsWith("::")) {
      value = prefixWithColon;
    } else {
      value = value.slice(0, lastColon);
      if (!value || value.endsWith(":")) return null;
    }
  }

  const dblParts = value.split("::");
  if (dblParts.length > 2) return null;
  const hasCompression = dblParts.length === 2;
  const leftRaw = dblParts[0];
  const rightRaw = hasCompression ? dblParts[1] : "";

  const parseSegmentList = (segStr) => {
    if (!segStr) return [];
    const segs = segStr.split(":");
    const out = [];
    for (const seg of segs) {
      if (!/^[0-9a-f]{1,4}$/.test(seg)) return null;
      out.push(parseInt(seg, 16));
    }
    return out;
  };

  const left = parseSegmentList(leftRaw);
  const right = hasCompression ? parseSegmentList(rightRaw) : [];
  if (!left || !right) return null;

  const explicitCount = left.length + right.length + (embeddedOctets ? 2 : 0);
  if (hasCompression) {
    if (explicitCount >= 8) return null;
  } else if (explicitCount !== 8) {
    return null;
  }

  const zeroFillCount = 8 - explicitCount;
  const groups = [...left, ...new Array(zeroFillCount).fill(0), ...right];
  if (embeddedOctets) {
    groups.push((embeddedOctets[0] << 8) | embeddedOctets[1], (embeddedOctets[2] << 8) | embeddedOctets[3]);
  }
  return groups.length === 8 ? groups : null;
}

function normalizeClientIp(rawIp) {
  if (typeof rawIp !== "string") return null;
  let value = rawIp.trim();
  if (!value || value.length > 64) return null;
  if (value.startsWith("[") && value.endsWith("]")) {
    value = value.slice(1, -1);
  }
  const v4 = parseIpv4Octets(value);
  if (v4) return v4.join(".");
  const v6 = parseIpv6Groups(value);
  if (!v6) return null;
  // Unwrap IPv4-mapped IPv6 (::ffff:a.b.c.d) to canonical IPv4
  if (v6[0] === 0 && v6[1] === 0 && v6[2] === 0 && v6[3] === 0 && v6[4] === 0 && v6[5] === 0xffff) {
    return `${v6[6] >> 8}.${v6[6] & 0xff}.${v6[7] >> 8}.${v6[7] & 0xff}`;
  }
  return v6.map((g) => g.toString(16)).join(":");
}

function toGuardNetworkKey(clientIp) {
  const normalized = normalizeClientIp(clientIp);
  if (!normalized) return "unknown";
  if (!normalized.includes(":")) return normalized;
  const groups = parseIpv6Groups(normalized);
  if (!groups) return "unknown";
  return `${groups.slice(0, 4).map((g) => g.toString(16).padStart(4, "0")).join(":")}::/64`;
}

function getClientIp(request) {
  const fallback = isLocalRequest(request) ? "127.0.0.1" : "unknown";
  const value = request.headers.get("cf-connecting-ip") || fallback;
  return normalizeClientIp(value) || fallback;
}

async function getIpHash(env, request) {
  return hmacBase64Url(env.ADMIN, `cloud-score/ip/${toGuardNetworkKey(getClientIp(request))}`);
}

function createMathChallenge() {
  const operation = secureRandomInt(3);
  if (operation === 0) {
    const left = 10 + secureRandomInt(40);
    const right = 1 + secureRandomInt(30);
    return { question: `${left} + ${right} = ?`, answer: left + right };
  }
  if (operation === 1) {
    const answer = 1 + secureRandomInt(49);
    const right = 1 + secureRandomInt(30);
    return { question: `${answer + right} - ${right} = ?`, answer };
  }
  const left = 2 + secureRandomInt(8);
  const right = 2 + secureRandomInt(8);
  return { question: `${left} × ${right} = ?`, answer: left * right };
}

async function createCaptcha(env, request, precomputedIpHash = null) {
  const jti = bytesToBase64Url(randomBytes(16));
  const challenge = createMathChallenge();
  const expiresAt = Date.now() + CAPTCHA_SECONDS * 1000;
  const ipHash = precomputedIpHash || await getIpHash(env, request);
  const sig = await hmacBase64Url(env.ADMIN, `cloud-score/captcha/v2/${jti}/${expiresAt}/${ipHash}/${challenge.answer}`);
  return { captchaId: `cap2_${jti}.${expiresAt}.${sig}`, question: challenge.question, expiresAt };
}

async function consumeCaptcha(env, request, captchaId, captchaCode) {
  const id = String(captchaId ?? "");
  const code = String(captchaCode ?? "").normalize("NFKC").trim();
  if (!/^\d{1,3}$/.test(code)) return false;
  const match = /^cap2_([A-Za-z0-9_-]{16,32})\.(\d{13,15})\.([A-Za-z0-9_-]{40,50})$/.exec(id);
  if (!match) return false;
  const [, jti, expiresAtStr, sig] = match;
  const expiresAt = Number(expiresAtStr);
  const now = Date.now();
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + CAPTCHA_SECONDS * 1000 + 5000) {
    return false;
  }
  const ipHash = await getIpHash(env, request);
  const expectedSig = await hmacBase64Url(env.ADMIN, `cloud-score/captcha/v2/${jti}/${expiresAt}/${ipHash}/${code}`);
  if (!(await constantTimeDigestEqual(sig, expectedSig))) return false;
  const usedKey = `captchas/used_${jti}.json`;
  const marked = await putJsonObject(
    env.R2,
    usedKey,
    { schemaVersion: 2, expiresAt, usedAt: nowIso() },
    new Headers({ "If-None-Match": "*" }),
  );
  return Boolean(marked);
}

function maskIp(ip) {
  if (!ip || ip === "unknown") return "unknown";
  if (ip.includes(":")) {
    const parts = ip.split(":");
    return parts.slice(0, Math.min(3, parts.length)).join(":") + "::***";
  }
  const parts = ip.split(".");
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
  return ip.slice(0, Math.max(3, Math.floor(ip.length / 2))) + "***";
}

async function getAccountGuardKey(env, clientIp, username) {
  const normUser = String(username || "invalid").normalize("NFKC").trim().toLowerCase();
  const netKey = toGuardNetworkKey(clientIp);
  const hash = await hmacBase64Url(env.ADMIN, `cloud-score/acc/${netKey}/${normUser}`);
  return `guards/acc_${hash}.json`;
}

async function getIpGuardKey(env, clientIp) {
  const netKey = toGuardNetworkKey(clientIp);
  const hash = await hmacBase64Url(env.ADMIN, `cloud-score/ip/${netKey}`);
  return `guards/ip_${hash}.json`;
}

async function checkLoginGuards(env, clientIp, username) {
  const now = Date.now();
  // 1. Check Global IP guard
  const ipKey = await getIpGuardKey(env, clientIp);
  const ipRecord = await readJsonObject(env.R2, ipKey);
  const ipBlockedUntil = Number(ipRecord?.data?.blockedUntil || 0);
  if (ipBlockedUntil > now) {
    const retryAfter = Math.max(1, Math.ceil((ipBlockedUntil - now) / 1000));
    return {
      blocked: true,
      code: "IP_BLOCKED",
      message: "当前网络登录尝试过于频繁，已触发安全保护，请稍后再试。",
      retryAfter,
      blockedUntil: ipBlockedUntil,
    };
  }

  // 2. Check Account-level guard (IP + Account)
  const accKey = await getAccountGuardKey(env, clientIp, username);
  const accRecord = await readJsonObject(env.R2, accKey);
  const accBlockedUntil = Number(accRecord?.data?.blockedUntil || 0);
  if (accBlockedUntil > now) {
    const retryAfter = Math.max(1, Math.ceil((accBlockedUntil - now) / 1000));
    return {
      blocked: true,
      code: "ACCOUNT_LOCKED",
      message: `该账号在当前网络下连续错误次数过多，已进入保护冷却，请在 ${retryAfter} 秒后重试，或联系管理员解除。`,
      retryAfter,
      blockedUntil: accBlockedUntil,
    };
  }

  return { blocked: false };
}

async function incrementLoginGuardCounter(env, key, { limit, lockMs, now, baseRecord }) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const current = await readJsonObject(env.R2, key);
    const prevBlockedUntil = Number(current?.data?.blockedUntil || 0);
    const prevWindowAnchor = Number(current?.data?.windowAnchor || 0);
    let windowAnchor = Number.isFinite(prevWindowAnchor) && prevWindowAnchor > 0 ? prevWindowAnchor : 0;
    let activeBlockedUntil = 0;
    if (prevBlockedUntil > now) {
      activeBlockedUntil = prevBlockedUntil;
    } else if (prevBlockedUntil > 0 && now >= prevBlockedUntil) {
      windowAnchor = Math.max(windowAnchor, prevBlockedUntil);
    }
    const cutoff = Math.max(now - LOGIN_WINDOW_MS, windowAnchor);
    const failures = Array.isArray(current?.data?.failures)
      ? current.data.failures.map(Number).filter((value) => Number.isFinite(value) && value > cutoff)
      : [];
    failures.push(now);
    const count = failures.length;
    const blockedUntil = count >= limit
      ? (activeBlockedUntil > now ? activeBlockedUntil : now + lockMs)
      : activeBlockedUntil;
    const next = {
      schemaVersion: 2,
      ...baseRecord,
      failures,
      windowAnchor,
      blockedUntil,
      expiresAt: Math.max(blockedUntil, now + LOGIN_WINDOW_MS),
      updatedAt: nowIso(),
    };
    let retryWaitMs = 30 + secureRandomInt(61);
    try {
      const saved = await putJsonObject(
        env.R2,
        key,
        next,
        current ? { etagMatches: current.etag } : new Headers({ "If-None-Match": "*" }),
      );
      if (saved) {
        return { count, blockedUntil, windowAnchor };
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 4) {
        throw new ApiError(503, "LOGIN_BUSY", "登录安全校验繁忙，请稍后重试。", { retryAfter: 1 });
      }
      retryWaitMs = 1050 + secureRandomInt(200);
    }
    if (attempt < 4) await wait(retryWaitMs);
  }
  throw new ApiError(503, "LOGIN_BUSY", "登录安全校验繁忙，请稍后重试。", { retryAfter: 1 });
}

async function recordLoginFailure(env, clientIp, username) {
  const now = Date.now();
  const normUser = String(username || "invalid").normalize("NFKC").trim().toLowerCase();
  const accKey = await getAccountGuardKey(env, clientIp, normUser);
  const ipKey = await getIpGuardKey(env, clientIp);
  const ipMasked = maskIp(clientIp);

  // 1. Update Account Guard
  const accResult = await incrementLoginGuardCounter(env, accKey, {
    limit: ACCOUNT_FAILURE_LIMIT,
    lockMs: ACCOUNT_LOCK_MS,
    now,
    baseRecord: { type: "account", username: normUser, ipMasked },
  });

  // Progressive delay: 4~5 failures -> 2000ms; 6~7 failures -> 4000ms
  let progressiveDelay = 0;
  if (accResult.count >= 6) {
    progressiveDelay = 4000;
  } else if (accResult.count >= 4) {
    progressiveDelay = 2000;
  }

  // 2. Update Global IP Guard
  const ipResult = await incrementLoginGuardCounter(env, ipKey, {
    limit: IP_FAILURE_LIMIT,
    lockMs: IP_BLOCK_MS,
    now,
    baseRecord: { type: "ip", ipMasked },
  });

  const accBlocked = Number(accResult.blockedUntil || 0) > now ? Number(accResult.blockedUntil) : 0;
  const ipBlocked = Number(ipResult.blockedUntil || 0) > now ? Number(ipResult.blockedUntil) : 0;
  const blockedUntil = Math.max(accBlocked, ipBlocked);
  const blockedScope = ipBlocked > 0 ? "ip" : (accBlocked > 0 ? "account" : null);

  return {
    accountFailures: accResult.count,
    ipFailures: ipResult.count,
    blockedUntil,
    blockedScope,
    progressiveDelay,
  };
}

async function clearAccountLoginFailures(env, clientIp, username) {
  try {
    const accKey = await getAccountGuardKey(env, clientIp, username);
    await env.R2.delete(accKey);
  } catch {
    // Cleanup non-blocking
  }
}

async function createSession(env, request, role, username, authVersion, sessionEpoch = 0, teacherUid = null) {
  const token = bytesToBase64Url(randomBytes(32));
  const tokenHash = await sha256Base64Url(token);
  const csrf = bytesToBase64Url(randomBytes(24));
  const maxAge = role === "admin" ? SESSION_ADMIN_SECONDS : SESSION_TEACHER_SECONDS;
  const issuedAt = Date.now();
  const session = {
    schemaVersion: 1,
    role,
    username,
    authVersion,
    sessionEpoch: role === "teacher" ? Number(sessionEpoch || 0) : 0,
    teacherUid: role === "teacher" ? (teacherUid || null) : null,
    adminFingerprint: role === "admin" ? await sha256Base64Url(env.ADMIN) : null,
    csrf,
    issuedAt,
    expiresAt: issuedAt + maxAge * 1000,
  };
  const stored = await putJsonObject(env.R2, `sessions/${tokenHash}.json`, session, new Headers({ "If-None-Match": "*" }));
  if (!stored) throw new ApiError(503, "SESSION_CREATE_FAILED", "无法创建登录会话，请重试。" );
  return { token, session, maxAge, cookie: sessionCookie(request, token, maxAge) };
}

async function authenticate(env, request, requiredRole, options = {}) {
  const cookies = parseCookies(request.headers.get("cookie"));
  const expectedCookie = cookieName(request);
  if (cookies.__duplicates.has(expectedCookie)) {
    throw new ApiError(401, "SESSION_INVALID", "登录状态无效。" );
  }
  const token = cookies[expectedCookie];
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new ApiError(401, "AUTH_REQUIRED", "请重新登录。" );
  const tokenHash = await sha256Base64Url(token);
  const record = await readJsonObject(env.R2, `sessions/${tokenHash}.json`);
  if (!record || Number(record.data.expiresAt || 0) <= Date.now()) {
    if (record) {
      try { await env.R2.delete(`sessions/${tokenHash}.json`); } catch {}
    }
    throw new ApiError(401, "SESSION_EXPIRED", "登录已过期，请重新登录。" );
  }
  const session = record.data;
  let catalogRecord = null;
  let teacherRecord = null;
  if (session.role === "admin") {
    const fingerprint = await sha256Base64Url(env.ADMIN);
    if (!(await constantTimeDigestEqual(fingerprint, session.adminFingerprint || ""))) {
      try { await env.R2.delete(`sessions/${tokenHash}.json`); } catch {}
      throw new ApiError(401, "SESSION_REVOKED", "管理员凭据已变更，请重新登录。" );
    }
  } else if (session.role === "teacher") {
    catalogRecord = await loadCatalog(env.R2, false);
    const teacher = catalogRecord.data.teachers[session.username];
    const catalogEpoch = Number(catalogRecord.data.security?.sessionEpoch || 0);
    const sessionEpoch = Number(session.sessionEpoch || 0);
    const teacherUid = teacher?.uid || null;
    const sessionUid = session.teacherUid || null;
    if (
      !teacher ||
      !teacher.active ||
      Number(teacher.authVersion || 0) !== Number(session.authVersion || 0) ||
      sessionEpoch !== catalogEpoch ||
      teacherUid !== sessionUid
    ) {
      try { await env.R2.delete(`sessions/${tokenHash}.json`); } catch {}
      throw new ApiError(401, "SESSION_REVOKED", "账号已停用、凭据已变更或系统已恢复备份，请重新登录。" );
    }
    teacherRecord = teacher;
  } else {
    throw new ApiError(401, "SESSION_INVALID", "登录状态无效。" );
  }
  if (requiredRole && session.role !== requiredRole) throw new ApiError(403, "FORBIDDEN", "没有执行此操作的权限。" );
  if (session.role === "teacher" && !options.allowUnchangedPassword) {
    const policy = migratePasswordPolicy(catalogRecord.data.passwordPolicy);
    if (policy.promptMode === "mandatory" && teacherRecord?.initialPasswordChanged === false) {
      throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "管理员已启用强制改密策略，请先修改初始密码后再继续操作。");
    }
  }
  return { session, tokenHash, catalogRecord };
}

async function assertCsrf(request, session) {
  assertSameOrigin(request);
  const token = request.headers.get("x-csrf-token") || "";
  const expected = typeof session?.csrf === "string" ? session.csrf : "";
  if (!token || !expected || !(await constantTimeDigestEqual(token, expected))) {
    throw new ApiError(403, "CSRF_REJECTED", "安全令牌无效，请刷新页面。");
  }
}

function sanitizeCatalog(catalog) {
  const teachers = Object.values(catalog.teachers).map((teacher) => ({
    username: teacher.username,
    active: Boolean(teacher.active),
    classIds: Array.isArray(teacher.classIds) ? teacher.classIds : [],
    authVersion: Number(teacher.authVersion || 0),
    version: Number(teacher.version || 0),
    initialPasswordChanged: Boolean(teacher.initialPasswordChanged ?? true),
    passwordUpdatedAt: teacher.passwordUpdatedAt || null,
    createdAt: teacher.createdAt,
    updatedAt: teacher.updatedAt,
  }));
  const classes = Object.values(catalog.classes).map((item) => ({
    id: item.id,
    name: item.name,
    active: Boolean(item.active),
    version: Number(item.version || 0),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }));
  teachers.sort((a, b) => a.username.localeCompare(b.username));
  classes.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh-CN"));
  return {
    schemaVersion: catalog.schemaVersion,
    revision: catalog.revision,
    passwordPolicy: migratePasswordPolicy(catalog.passwordPolicy),
    teachers,
    classes,
    updatedAt: catalog.updatedAt,
  };
}

function classSummaryForSession(catalog, session) {
  if (session.role === "admin") return [];
  const teacher = catalog.teachers[session.username];
  return (teacher?.classIds || [])
    .map((id) => catalog.classes[id])
    .filter((item) => item?.active)
    .map((item) => ({ id: item.id, name: item.name }));
}

function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
}

async function mutationHash(actor, target, body) {
  return sha256Base64Url(stableStringify({
    actor,
    target,
    periodId: body.periodId ?? null,
    baseRevision: body.baseRevision,
    baseStructureRevision: body.baseStructureRevision,
    operations: body.operations,
    changes: body.changes,
  }));
}

function checkReceipt(container, mutationId, payloadHash, actor) {
  if (!container.receipts || !Object.prototype.hasOwnProperty.call(container.receipts, mutationId)) {
    return null;
  }
  const receipt = container.receipts[mutationId];
  if (!receipt) return null;
  if (receipt.payloadHash !== payloadHash || receipt.actor !== actor) {
    throw new ApiError(409, "MUTATION_ID_REUSED", "mutationId 已被另一项操作使用。" );
  }
  return receipt;
}

function addReceipt(container, mutationId, payloadHash, actor, revision) {
  const receipts = { ...(container.receipts || {}) };
  receipts[mutationId] = { payloadHash, actor, committedRevision: revision, committedAt: nowIso() };
  const entries = Object.entries(receipts).sort((a, b) => String(a[1].committedAt).localeCompare(String(b[1].committedAt)));
  while (entries.length > 100) {
    const [oldest] = entries.shift();
    delete receipts[oldest];
  }
  container.receipts = receipts;
  container.recentMutations = Object.keys(receipts).slice(-50);
}

function normalizeEtag(value) {
  return String(value || "").trim().replace(/^W\//, "").replace(/^"|"$/g, "");
}

function requireIfMatch(request) {
  const value = request.headers.get("if-match");
  if (!value) throw new ApiError(428, "IF_MATCH_REQUIRED", "保存请求缺少 If-Match。" );
  return normalizeEtag(value);
}

function requireBaseRevision(value) {
  const revision = Number(value);
  if (!Number.isInteger(revision) || revision < 0) throw new ApiError(400, "INVALID_REVISION", "baseRevision 无效。" );
  return revision;
}

function requireOperations(value, max = 100) {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) {
    throw new ApiError(400, "INVALID_OPERATIONS", `操作数量须为 1–${max}。`);
  }
  return value;
}

function expectedVersion(entity, supplied, label) {
  const value = Number(supplied);
  if (!Number.isInteger(value) || value < 0 || Number(entity?.version || 0) !== value) {
    throw new ApiError(409, "ENTITY_CONFLICT", `${label}已被其他管理员修改，请刷新后重试。`, {
      currentVersion: Number(entity?.version || 0),
    });
  }
}

function sameActiveLabel(items, name, exceptId) {
  const key = name.normalize("NFKC").trim().toLocaleLowerCase("zh-CN");
  return items.some((item) => item.active && item.id !== exceptId && item.name.normalize("NFKC").trim().toLocaleLowerCase("zh-CN") === key);
}

function normalizeClassIds(values, catalog) {
  if (!Array.isArray(values)) throw new ApiError(400, "INVALID_CLASS_IDS", "班级绑定必须是数组。" );
  const ids = [...new Set(values.map((value) => normalizeIdentifier(value, "班级号")))];
  for (const id of ids) {
    if (!catalog.classes[id]?.active) throw new ApiError(400, "CLASS_NOT_ACTIVE", `班级 ${id} 不存在或已归档。`);
  }
  return ids;
}

function isEmptyInitialClassObject(data, classId) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  if (data.classId !== classId) return false;
  if (Number(data.revision || 0) !== 0 || Number(data.structureRevision || 0) !== 0) return false;
  if (!Array.isArray(data.students) || data.students.length > 0) return false;
  if (!Array.isArray(data.projects) || data.projects.length > 0) return false;
  if (!Array.isArray(data.groups) || data.groups.length > 0) return false;
  if (Array.isArray(data.seatingCharts) && data.seatingCharts.length > 0) return false;
  if (data.personalScores && typeof data.personalScores === "object" && Object.keys(data.personalScores).length > 0) return false;
  if (data.groupScores && typeof data.groupScores === "object" && Object.keys(data.groupScores).length > 0) return false;
  if (Array.isArray(data.periods) && (data.periods.length > 1 || (data.periods.length === 1 && data.periods[0]?.id !== "period_default"))) {
    return false;
  }
  if (data.periodScores && typeof data.periodScores === "object") {
    for (const entry of Object.values(data.periodScores)) {
      if (entry?.personalScores && Object.keys(entry.personalScores).length > 0) return false;
      if (entry?.groupScores && Object.keys(entry.groupScores).length > 0) return false;
    }
  }
  return true;
}

async function ensureClassObject(env, classId, name) {
  const initial = defaultClass(classId, name);
  const written = await putJsonObject(env.R2, classKey(classId), initial, new Headers({ "If-None-Match": "*" }));
  if (written) return { created: true };
  const existing = await readJsonObject(env.R2, classKey(classId));
  if (!existing || !isEmptyInitialClassObject(existing.data, classId)) {
    throw new ApiError(409, "CLASS_STORAGE_CONFLICT", "班级存储已存在且包含非空或不兼容数据。" );
  }
  return { created: false };
}

async function deleteClassAuxiliaryObjects(env, classId, options = {}) {
  const bucket = env?.R2;
  if (!bucket) return [];
  const draftsOnly = Boolean(options.draftsOnly);
  const includeClassObject = !draftsOnly && options.includeClassObject !== false;
  const includeSnapshots = !draftsOnly && options.includeSnapshots !== false;
  const includeDrafts = draftsOnly || options.includeDrafts !== false;
  const longerSiblingClassIds = [...new Set((options.knownClassIds || []).filter((id) => typeof id === "string" && id !== classId))]
    .filter((id) => id.startsWith(`${classId}_`));

  const keysToDelete = new Set();
  if (includeClassObject) keysToDelete.add(classKey(classId));

  if (includeSnapshots) {
    const snapIndexKey = classSnapshotsKey(classId);
    let canDeleteSnapIndex = false;
    let snapIndexData = null;
    try {
      const rec = await readJsonObject(bucket, snapIndexKey);
      if (!rec) {
        canDeleteSnapIndex = true;
      } else if (isClassSnapshotsIndexObject(rec.data, classId)) {
        canDeleteSnapIndex = true;
        snapIndexData = rec.data;
      }
    } catch {
      // Ignore unreadable or non-index object at snapshot index path during cascade deletion
      canDeleteSnapIndex = false;
    }
    if (canDeleteSnapIndex) {
      keysToDelete.add(snapIndexKey);
    }
    if (snapIndexData) {
      for (const snap of snapIndexData.snapshots || []) {
        if (typeof snap?.id === "string" && snap.id) {
          keysToDelete.add(classSnapshotDataKey(classId, snap.id));
        }
      }
    }
  }

  if (typeof bucket.list === "function") {
    if (includeSnapshots) {
      const snapPrefix = `classes/snapshots/${classId}_`;
      const listedSnaps = await listAllR2Objects(bucket, snapPrefix);
      for (const obj of listedSnaps) {
        const key = obj?.key;
        if (typeof key !== "string" || !key.startsWith(snapPrefix)) continue;
        const suffix = key.slice(snapPrefix.length);
        if (!/^snap_[A-Za-z0-9_-]+\.json$/.test(suffix)) continue;
        const hitsSibling = longerSiblingClassIds.some((sibId) => {
          const sibPrefix = `classes/snapshots/${sibId}_`;
          return key.startsWith(sibPrefix) && /^snap_[A-Za-z0-9_-]+\.json$/.test(key.slice(sibPrefix.length));
        });
        if (hitsSibling) continue;
        if (!keysToDelete.has(key) && /^snap_snap_/.test(suffix)) {
          try {
            const snapRec = await readJsonObject(bucket, key);
            if (snapRec?.data?.meta?.classId && snapRec.data.meta.classId !== classId) continue;
          } catch {}
        }
        keysToDelete.add(key);
      }
    }

    if (includeDrafts) {
      const newDraftPrefix = `drafts/${classId}/`;
      const listedNewDrafts = await listAllR2Objects(bucket, newDraftPrefix);
      for (const obj of listedNewDrafts) {
        const key = obj?.key;
        if (typeof key === "string" && key.startsWith(newDraftPrefix) && key.endsWith(".json")) {
          keysToDelete.add(key);
        }
      }

      const draftPrefix = `drafts/${classId}_`;
      const hasKnownClassIds = Array.isArray(options.knownClassIds);
      const listedDrafts = await listAllR2Objects(bucket, draftPrefix);
      for (const obj of listedDrafts) {
        const key = obj?.key;
        if (typeof key !== "string" || !key.startsWith(draftPrefix) || !key.endsWith(".json") || key.indexOf("/", 7) !== -1) continue;
        if (hasKnownClassIds) {
          const hitsSibling = longerSiblingClassIds.length > 0 && longerSiblingClassIds.some((sibId) => key.startsWith(`drafts/${sibId}_`));
          if (!hitsSibling) {
            keysToDelete.add(key);
            continue;
          }
          let matchesClass = false;
          try {
            const draftRec = await readJsonObject(bucket, key);
            if (draftRec?.data && typeof draftRec.data.classId === "string") {
              matchesClass = draftRec.data.classId === classId;
            }
          } catch {
            matchesClass = false;
          }
          if (!matchesClass) continue;
          keysToDelete.add(key);
          continue;
        }
        let matchesClass = null;
        try {
          const draftRec = await readJsonObject(bucket, key);
          if (draftRec?.data && typeof draftRec.data.classId === "string") {
            matchesClass = draftRec.data.classId === classId;
          }
        } catch {
          matchesClass = null;
        }
        if (matchesClass === false) continue;
        keysToDelete.add(key);
      }
    }

    return await deleteR2KeysBatch(bucket, [...keysToDelete]);
  }

  if (includeDrafts && typeof options.operatorUsername === "string" && options.operatorUsername && typeof bucket.list !== "function") {
    keysToDelete.add(draftKey(classId, options.operatorUsername));
    try {
      const legacyKey = legacyDraftKey(classId, options.operatorUsername);
      const legacyRec = await readJsonObject(bucket, legacyKey);
      if (legacyRec && isOwnedDraftRecord(legacyRec.data, classId, options.operatorUsername)) {
        keysToDelete.add(legacyKey);
      }
    } catch {}
  }

  const deleted = [];
  for (const key of keysToDelete) {
    try {
      await bucket.delete(key);
      deleted.push(key);
    } catch {}
  }
  return deleted;
}

async function deleteDraftsForTeachers(env, deletedUsernames) {
  const bucket = env?.R2;
  const targets = [...new Set((deletedUsernames || []).filter((u) => typeof u === "string" && u))];
  if (!bucket || targets.length === 0 || typeof bucket.list !== "function") return [];
  const targetSet = new Set(targets);
  const listed = await listAllR2Objects(bucket, "drafts/");
  const keysToDelete = [];
  for (const obj of listed) {
    const key = obj?.key;
    if (typeof key !== "string" || !key.startsWith("drafts/") || !key.endsWith(".json")) continue;
    const slashMatch = /^drafts\/([a-z0-9][a-z0-9_-]{0,31})\/([a-z0-9][a-z0-9_-]{0,31})\.json$/.exec(key);
    if (slashMatch) {
      if (targetSet.has(slashMatch[2])) {
        keysToDelete.push(key);
      }
      continue;
    }
    const matchesSuffix = targets.some((u) => key.endsWith(`_${u}.json`));
    if (!matchesSuffix) continue;
    try {
      const draftRec = await readJsonObject(bucket, key);
      const rawUser = draftRec?.data?.username;
      const draftUser = typeof rawUser === "string" ? rawUser.normalize("NFKC").trim().toLowerCase() : "";
      if (draftUser && targetSet.has(draftUser)) {
        keysToDelete.push(key);
      }
    } catch {
      // Skip unreadable draft rather than risking deleting another teacher's draft
    }
  }
  if (keysToDelete.length === 0) return [];
  return await deleteR2KeysBatch(bucket, keysToDelete);
}

async function planCatalogOperations(source, operations) {
  const catalog = structuredClone(source);
  const createdClassesMap = new Map();
  const deletedClasses = [];
  const deletedTeachers = [];
  const initialClassIds = new Set(Object.keys(source?.classes || {}));
  const initialTeacherIds = new Set(Object.keys(source?.teachers || {}));

  for (const operation of operations) {
    const type = String(operation?.type || "");
    if (type === "catalog.setPasswordPolicy") {
      catalog.passwordPolicy = migratePasswordPolicy(operation.policy);
      catalog.updatedAt = nowIso();
      continue;
    }
    if (type === "catalog.requireAllPasswordReset") {
      const timestamp = nowIso();
      for (const teacher of Object.values(catalog.teachers || {})) {
        if (teacher && typeof teacher === "object" && teacher.active) {
          teacher.initialPasswordChanged = false;
          teacher.passwordUpdatedAt = timestamp;
          teacher.version = Number(teacher.version || 0) + 1;
          teacher.authVersion = Number(teacher.authVersion || 0) + 1;
          teacher.updatedAt = timestamp;
        }
      }
      catalog.updatedAt = timestamp;
      continue;
    }
    if (type === "teacher.create") {
      const username = normalizeIdentifier(operation.username, "教师账号");
      if (username === "admin") throw new ApiError(409, "RESERVED_USERNAME", "admin 是保留账号。" );
      if (catalog.teachers[username]) throw new ApiError(409, "TEACHER_EXISTS", "教师账号已存在，可在归档列表中恢复。" );
      if (Object.values(catalog.teachers).filter((item) => item.active).length >= MAX_TEACHERS) {
        throw new ApiError(409, "TEACHER_LIMIT", `最多支持 ${MAX_TEACHERS} 个有效教师账号。`);
      }
      const classIds = normalizeClassIds(operation.classIds || [], catalog);
      const timestamp = nowIso();
      catalog.teachers[username] = {
        uid: randomId("t"),
        username,
        password: await createPasswordRecord(operation.password),
        active: true,
        classIds,
        authVersion: 1,
        version: 1,
        initialPasswordChanged: false,
        passwordUpdatedAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      continue;
    }
    if (type.startsWith("teacher.")) {
      const username = normalizeIdentifier(operation.username, "教师账号");
      const teacher = catalog.teachers[username];
      if (!teacher) throw new ApiError(404, "TEACHER_NOT_FOUND", "教师账号不存在。" );
      expectedVersion(teacher, operation.expectedVersion, "教师账号");
      if (type === "teacher.setClasses") teacher.classIds = normalizeClassIds(operation.classIds || [], catalog);
      else if (type === "teacher.resetPassword") {
        teacher.password = await createPasswordRecord(operation.password);
        teacher.initialPasswordChanged = false;
        teacher.passwordUpdatedAt = nowIso();
      }
      else if (type === "teacher.archive") teacher.active = false;
      else if (type === "teacher.restore") {
        if (!teacher.active && Object.values(catalog.teachers).filter((entry) => entry.active).length >= MAX_TEACHERS) {
          throw new ApiError(409, "TEACHER_LIMIT", `最多支持 ${MAX_TEACHERS} 个有效教师账号。`);
        }
        teacher.active = true;
      }
      else if (type === "teacher.delete") {
        delete catalog.teachers[username];
        if (initialTeacherIds.has(username) && !deletedTeachers.includes(username)) {
          deletedTeachers.push(username);
        }
        continue;
      }
      else throw new ApiError(400, "UNKNOWN_OPERATION", `不支持的操作：${type}`);
      teacher.version = Number(teacher.version || 0) + 1;
      teacher.authVersion = Number(teacher.authVersion || 0) + 1;
      teacher.updatedAt = nowIso();
      continue;
    }
    if (type === "class.create") {
      const classId = normalizeIdentifier(operation.classId, "班级号");
      if (classId.endsWith("_snapshots")) {
        throw new ApiError(400, "INVALID_CLASS_ID", "班级号不能以 _snapshots 结尾。");
      }
      const name = cleanLabel(operation.name || classId, "班级名称", 60);
      if (catalog.classes[classId]) throw new ApiError(409, "CLASS_EXISTS", "班级号已存在，可在归档列表中恢复。" );
      if (deletedClasses.some((entry) => entry.classId === classId)) {
        throw new ApiError(409, "CLASS_OPERATION_CONFLICT", "同一批次不能先删除再重建同一班级。");
      }
      if (Object.values(catalog.classes).filter((item) => item.active).length >= MAX_CLASSES) {
        throw new ApiError(409, "CLASS_LIMIT", `最多支持 ${MAX_CLASSES} 个有效班级。`);
      }
      if (Object.keys(catalog.classes).length >= MAX_TOTAL_CLASSES) {
        throw new ApiError(409, "CLASS_TOTAL_LIMIT", `班级总数（含已归档）最多支持 ${MAX_TOTAL_CLASSES} 个，请先彻底删除不再需要的已归档班级。`);
      }
      const timestamp = nowIso();
      catalog.classes[classId] = { id: classId, name, active: true, version: 1, createdAt: timestamp, updatedAt: timestamp };
      createdClassesMap.set(classId, { classId, name });
      continue;
    }
    if (type.startsWith("class.")) {
      const classId = normalizeIdentifier(operation.classId, "班级号");
      const item = catalog.classes[classId];
      if (!item) throw new ApiError(404, "CLASS_NOT_FOUND", "班级不存在。" );
      expectedVersion(item, operation.expectedVersion, "班级");
      if (type === "class.rename") {
        item.name = cleanLabel(operation.name, "班级名称", 60);
        if (createdClassesMap.has(classId)) {
          createdClassesMap.get(classId).name = item.name;
        }
      }
      else if (type === "class.archive") item.active = false;
      else if (type === "class.restore") {
        if (!item.active && Object.values(catalog.classes).filter((entry) => entry.active).length >= MAX_CLASSES) {
          throw new ApiError(409, "CLASS_LIMIT", `最多支持 ${MAX_CLASSES} 个有效班级。`);
        }
        item.active = true;
      }
      else if (type === "class.delete") {
        const knownClassIds = [...new Set([...initialClassIds, ...Object.keys(catalog.classes || {})])];
        delete catalog.classes[classId];
        for (const t of Object.values(catalog.teachers || {})) {
          if (Array.isArray(t?.classIds) && t.classIds.includes(classId)) {
            t.classIds = t.classIds.filter((id) => id !== classId);
            t.version = Number(t.version || 0) + 1;
            t.updatedAt = nowIso();
          }
        }
        if (createdClassesMap.has(classId)) {
          createdClassesMap.delete(classId);
        }
        if (initialClassIds.has(classId)) {
          deletedClasses.push({ classId, knownClassIds });
        }
        continue;
      }
      else throw new ApiError(400, "UNKNOWN_OPERATION", `不支持的操作：${type}`);
      item.version = Number(item.version || 0) + 1;
      item.updatedAt = nowIso();
      continue;
    }
    throw new ApiError(400, "UNKNOWN_OPERATION", `不支持的操作：${type}`);
  }
  return {
    catalog,
    createdClasses: [...createdClassesMap.values()],
    deletedClasses,
    deletedTeachers,
  };
}

async function applyCatalogOperations(env, source, operations) {
  const planned = await planCatalogOperations(source, operations);
  const newlyCreatedClassIds = [];
  try {
    for (const item of planned.createdClasses) {
      const res = await ensureClassObject(env, item.classId, item.name);
      if (res?.created) newlyCreatedClassIds.push(item.classId);
    }
  } catch (error) {
    for (const createdId of newlyCreatedClassIds) {
      try { await env?.R2?.delete(classKey(createdId)); } catch {}
    }
    throw error;
  }
  for (const item of planned.deletedClasses) {
    try {
      await deleteClassAuxiliaryObjects(env, item.classId, { knownClassIds: item.knownClassIds });
    } catch {
      // ignore cleanup failures
    }
  }
  if (planned.deletedTeachers.length > 0) {
    try {
      await deleteDraftsForTeachers(env, planned.deletedTeachers);
    } catch {
      // ignore cleanup failures
    }
  }
  return planned.catalog;
}

function publicClassData(value) {
  return {
    schemaVersion: value.schemaVersion,
    classId: value.classId,
    name: value.name,
    revision: value.revision,
    structureRevision: value.structureRevision,
    students: value.students,
    projects: value.projects,
    groups: value.groups,
    periods: value.periods,
    currentPeriodId: value.currentPeriodId,
    periodScores: value.periodScores,
    personalScores: value.personalScores,
    groupScores: value.groupScores,
    seatingCharts: Array.isArray(value.seatingCharts) ? value.seatingCharts : [],
    currentSeatingChartId: value.currentSeatingChartId || null,
    updatedAt: value.updatedAt,
  };
}

function findEntity(items, id, label) {
  const entity = items.find((item) => item.id === id);
  if (!entity) throw new ApiError(404, "ENTITY_NOT_FOUND", `${label}不存在。`);
  return entity;
}

function normalizeEntityId(value, prefix) {
  const id = String(value || "");
  if (!new RegExp(`^${prefix}_[A-Za-z0-9_-]{12,}$`).test(id)) throw new ApiError(400, "INVALID_ENTITY_ID", "实体 ID 无效。" );
  return id;
}

function reorderActive(items, orderedIds, label) {
  if (!Array.isArray(orderedIds)) throw new ApiError(400, "INVALID_ORDER", `${label}顺序无效。`);
  const activeIds = items.filter((item) => item.active).map((item) => item.id);
  if (orderedIds.length !== activeIds.length || new Set(orderedIds).size !== orderedIds.length || activeIds.some((id) => !orderedIds.includes(id))) {
    throw new ApiError(409, "ORDER_CONFLICT", `${label}列表已改变，请刷新后重试。`);
  }
  orderedIds.forEach((id, index) => {
    const item = items.find((entry) => entry.id === id);
    item.order = index;
    item.version = Number(item.version || 0) + 1;
    item.updatedAt = nowIso();
  });
}

function nextActiveOrder(items) {
  return items.reduce((maximum, item) => item.active ? Math.max(maximum, Number.isFinite(item.order) ? item.order : -1) : maximum, -1) + 1;
}

function assertProjectNameAllowed(name) {
  if (name === "个人总分" || name === "小组总分" || name === "小组共同荣誉") {
    throw new ApiError(409, "RESERVED_PROJECT_NAME", "该名称属于系统固定列或汇总列，请使用其他项目名称。" );
  }
}

function applyStructureOperations(source, operations, operator = "system") {
  const value = structuredClone(source);
  for (const operation of operations) {
    const type = String(operation?.type || "");
    if (type === "student.create") {
      if (value.students.filter((item) => item.active).length >= MAX_STUDENTS) throw new ApiError(409, "STUDENT_LIMIT", `每班最多 ${MAX_STUDENTS} 名有效学生。`);
      const name = cleanLabel(operation.name, "学生姓名", 50);
      if (sameActiveLabel(value.students, name)) throw new ApiError(409, "DUPLICATE_STUDENT", "有效学生中已存在同名记录。" );
      const groupId = operation.groupId ? normalizeEntityId(operation.groupId, "g") : null;
      if (groupId && !findEntity(value.groups, groupId, "小组").active) throw new ApiError(409, "GROUP_ARCHIVED", "所选小组已归档。" );
      const timestamp = nowIso();
      value.students.push({ id: randomId("s"), name, groupId, active: true, order: nextActiveOrder(value.students), version: 1, createdAt: timestamp, updatedAt: timestamp });
      continue;
    }
    if (type === "project.create") {
      if (value.projects.filter((item) => item.active).length >= MAX_PROJECTS) throw new ApiError(409, "PROJECT_LIMIT", `每班最多 ${MAX_PROJECTS} 个有效评分项目。`);
      const name = cleanLabel(operation.name, "项目名称", 40);
      assertProjectNameAllowed(name);
      if (sameActiveLabel(value.projects, name)) throw new ApiError(409, "DUPLICATE_PROJECT", "项目名称已存在。" );
      const timestamp = nowIso();
      value.projects.push({ id: randomId("p"), name, active: true, order: nextActiveOrder(value.projects), version: 1, createdAt: timestamp, updatedAt: timestamp });
      continue;
    }
    if (type === "group.create") {
      if (value.groups.filter((item) => item.active).length >= MAX_GROUPS) throw new ApiError(409, "GROUP_LIMIT", `每班最多 ${MAX_GROUPS} 个有效小组。`);
      const name = cleanLabel(operation.name, "小组名称", 40);
      if (sameActiveLabel(value.groups, name)) throw new ApiError(409, "DUPLICATE_GROUP", "有效小组中已存在同名记录。" );
      const color = normalizeGroupColor(operation.color);
      const timestamp = nowIso();
      value.groups.push({ id: randomId("g"), name, color, active: true, order: nextActiveOrder(value.groups), version: 1, createdAt: timestamp, updatedAt: timestamp });
      continue;
    }
    if (type === "class.purgeStudents") {
      value.students = [];
      value.personalScores = {};
      const clearGroupHonor = Boolean(operation.clearGroupHonor);
      if (clearGroupHonor) {
        value.groupScores = {};
      }
      if (value.periodScores && typeof value.periodScores === "object") {
        for (const pId of Object.keys(value.periodScores)) {
          if (value.periodScores[pId]) {
            value.periodScores[pId].personalScores = {};
            if (clearGroupHonor) {
              value.periodScores[pId].groupScores = {};
            }
          }
        }
      }
      const prunedSeating = pruneSeatingStudents(
        value.seatingCharts || [],
        value.currentSeatingChartId || null,
        { purgeAll: true, clearSeatingHistory: Boolean(operation.clearSeatingHistory), operator },
      );
      value.seatingCharts = prunedSeating.seatingCharts;
      value.currentSeatingChartId = prunedSeating.currentSeatingChartId;
      continue;
    }
    if (type === "period.create") {
      if (!Array.isArray(value.periods)) value.periods = [];
      if (value.periods.length >= MAX_PERIODS) throw new ApiError(409, "PERIOD_LIMIT", `每班最多支持 ${MAX_PERIODS} 个期次。`);
      const name = cleanLabel(operation.name, "期次名称", 50);
      const startDate = String(operation.startDate || "").slice(0, 30).trim();
      const endDate = String(operation.endDate || "").slice(0, 30).trim();
      const note = String(operation.note || "").slice(0, 200).trim();
      const timestamp = nowIso();
      for (const p of value.periods) {
        p.locked = true;
      }
      const newPeriodId = randomId("period");
      value.periods.push({
        id: newPeriodId,
        name,
        startDate,
        endDate,
        note,
        locked: false,
        active: true,
        createdAt: timestamp,
      });
      value.currentPeriodId = newPeriodId;
      if (!value.periodScores) value.periodScores = {};
      value.periodScores[newPeriodId] = {
        personalScores: {},
        groupScores: {},
      };
      value.personalScores = {};
      value.groupScores = {};
      continue;
    }
    if (type === "period.update") {
      const id = String(operation.id || "");
      const period = (value.periods || []).find((p) => p.id === id);
      if (!period) throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
      if (operation.name !== undefined) {
        period.name = cleanLabel(operation.name, "期次名称", 50);
      }
      if (operation.startDate !== undefined) {
        period.startDate = String(operation.startDate || "").slice(0, 30).trim();
      }
      if (operation.endDate !== undefined) {
        period.endDate = String(operation.endDate || "").slice(0, 30).trim();
      }
      if (operation.note !== undefined) {
        period.note = String(operation.note || "").slice(0, 200).trim();
      }
      continue;
    }
    if (type === "period.lock") {
      const id = String(operation.id || "");
      const period = (value.periods || []).find((p) => p.id === id);
      if (!period) throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
      const nextLocked = Boolean(operation.locked);
      if (period.active === false && nextLocked === false) {
        throw new ApiError(409, "PERIOD_ARCHIVED", "已归档期次禁止直接解锁，请先恢复期次。");
      }
      period.locked = nextLocked;
      continue;
    }
    if (type === "period.archive") {
      const id = String(operation.id || "");
      const period = (value.periods || []).find((p) => p.id === id);
      if (!period) throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
      const activePeriods = (value.periods || []).filter((p) => p.active !== false);
      if (activePeriods.length <= 1 && period.active !== false) {
        throw new ApiError(409, "PERIOD_CANNOT_ARCHIVE_LAST", "班级至少须保留一个使用中期次，无法归档。");
      }
      period.active = false;
      period.locked = true;
      if (value.currentPeriodId === id) {
        const remaining = (value.periods || []).filter((p) => p.active !== false);
        if (remaining.length > 0) {
          value.currentPeriodId = remaining[remaining.length - 1].id;
          const curScores = value.periodScores?.[value.currentPeriodId];
          value.personalScores = curScores?.personalScores || {};
          value.groupScores = curScores?.groupScores || {};
        }
      }
      continue;
    }
    if (type === "period.restore") {
      const id = String(operation.id || "");
      const period = (value.periods || []).find((p) => p.id === id);
      if (!period) throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
      period.active = true;
      continue;
    }
    if (type === "period.switch") {
      const id = String(operation.id || "");
      const period = (value.periods || []).find((p) => p.id === id);
      if (!period) throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
      if (period.active === false) {
        throw new ApiError(409, "PERIOD_ARCHIVED", "已归档期次无法切换为当前期次，请先恢复期次。");
      }
      value.currentPeriodId = id;
      if (!value.periodScores || typeof value.periodScores !== "object") value.periodScores = {};
      if (!value.periodScores[id] || typeof value.periodScores[id] !== "object") {
        value.periodScores[id] = { personalScores: {}, groupScores: {} };
      }
      value.personalScores = value.periodScores[id].personalScores || {};
      value.groupScores = value.periodScores[id].groupScores || {};
      continue;
    }
    if (type === "period.delete") {
      const id = String(operation.id || "");
      if (!Array.isArray(value.periods) || value.periods.length <= 1) {
        throw new ApiError(409, "PERIOD_CANNOT_DELETE_LAST", "班级至少须保留一个期次，无法删除。");
      }
      const periodIndex = value.periods.findIndex((p) => p.id === id);
      if (periodIndex === -1) throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
      const period = value.periods[periodIndex];
      const activePeriods = value.periods.filter((p) => p.active !== false);
      if (period.active !== false && activePeriods.length <= 1) {
        throw new ApiError(409, "PERIOD_CANNOT_DELETE_LAST_ACTIVE", "班级至少须保留一个使用中的期次，无法删除。");
      }
      const pScores = value.periodScores?.[id]?.personalScores || {};
      const gScores = value.periodScores?.[id]?.groupScores || {};
      const hasScores = Object.values(pScores).some((sub) => Object.keys(sub || {}).length > 0)
        || Object.values(gScores).some((sub) => Object.keys(sub || {}).length > 0);
      if (hasScores && !operation.force) {
        throw new ApiError(409, "PERIOD_HAS_SCORES", "该期次已包含积分记录，若确认删除请启用强制确认。");
      }
      value.periods.splice(periodIndex, 1);
      if (value.periodScores?.[id]) {
        delete value.periodScores[id];
      }
      if (value.currentPeriodId === id) {
        const remaining = (value.periods || []).filter((p) => p.active !== false);
        value.currentPeriodId = remaining.length ? remaining[remaining.length - 1].id : value.periods[value.periods.length - 1].id;
        const curScores = value.periodScores?.[value.currentPeriodId];
        value.personalScores = curScores?.personalScores || {};
        value.groupScores = curScores?.groupScores || {};
      }
      continue;
    }
    const match = /^(student|project|group)\.(update|archive|restore|delete|reorder)$/.exec(type);
    if (!match) throw new ApiError(400, "UNKNOWN_OPERATION", `不支持的操作：${type}`);
    const [, kind, action] = match;
    const collection = kind === "student" ? value.students : kind === "project" ? value.projects : value.groups;
    const label = kind === "student" ? "学生" : kind === "project" ? "项目" : "小组";
    if (action === "reorder") {
      reorderActive(collection, operation.orderedIds, label);
      continue;
    }
    const prefix = kind === "student" ? "s" : kind === "project" ? "p" : "g";
    const id = normalizeEntityId(operation.id, prefix);
    const entity = findEntity(collection, id, label);
    expectedVersion(entity, operation.expectedVersion, label);
    if (action === "update") {
      if (operation.name !== undefined) {
        const name = cleanLabel(operation.name, `${label}名称`, kind === "student" ? 50 : 40);
        if (kind === "project") assertProjectNameAllowed(name);
        if (sameActiveLabel(collection, name, id)) throw new ApiError(409, "DUPLICATE_NAME", `有效${label}中已存在同名记录。`);
        entity.name = name;
      }
      if (kind === "student" && operation.groupId !== undefined) {
        const groupId = operation.groupId ? normalizeEntityId(operation.groupId, "g") : null;
        if (groupId && !findEntity(value.groups, groupId, "小组").active) throw new ApiError(409, "GROUP_ARCHIVED", "所选小组已归档。" );
        entity.groupId = groupId;
      }
      if (kind === "group" && operation.color !== undefined) {
        entity.color = normalizeGroupColor(operation.color);
      }
    } else if (action === "archive") {
      entity.active = false;
      if (kind === "student") {
        const prunedSeating = pruneSeatingStudents(value.seatingCharts || [], value.currentSeatingChartId || null, { studentIds: [id] });
        value.seatingCharts = prunedSeating.seatingCharts;
        value.currentSeatingChartId = prunedSeating.currentSeatingChartId;
      }
      if (kind === "group") {
        for (const student of value.students) {
          if (student.groupId !== entity.id) continue;
          student.groupId = null;
          student.version = Number(student.version || 0) + 1;
          student.updatedAt = nowIso();
        }
      }
    }
    else if (action === "restore") {
      if (kind === "project") assertProjectNameAllowed(entity.name);
      if (sameActiveLabel(collection, entity.name, id)) throw new ApiError(409, "DUPLICATE_NAME", `恢复前请先处理同名${label}。`);
      const limit = kind === "student" ? MAX_STUDENTS : kind === "project" ? MAX_PROJECTS : MAX_GROUPS;
      if (!entity.active && collection.filter((item) => item.active).length >= limit) {
        throw new ApiError(409, `${kind.toUpperCase()}_LIMIT`, `${label}有效数量已达到上限 ${limit}。`);
      }
      if (kind === "student" && entity.groupId && !value.groups.find((group) => group.id === entity.groupId && group.active)) entity.groupId = null;
      if (!entity.active) entity.order = nextActiveOrder(collection);
      entity.active = true;
    }
    else if (action === "delete") {
      const entityIndex = collection.findIndex((entry) => entry.id === id);
      if (entityIndex !== -1) {
        collection.splice(entityIndex, 1);
      }
      if (kind === "student") {
        if (value.personalScores) {
          delete value.personalScores[id];
        }
        if (value.periodScores && typeof value.periodScores === "object") {
          for (const pId of Object.keys(value.periodScores)) {
            if (value.periodScores[pId]?.personalScores) {
              delete value.periodScores[pId].personalScores[id];
            }
          }
        }
        const prunedSeating = pruneSeatingStudents(value.seatingCharts || [], value.currentSeatingChartId || null, { studentIds: [id] });
        value.seatingCharts = prunedSeating.seatingCharts;
        value.currentSeatingChartId = prunedSeating.currentSeatingChartId;
      } else if (kind === "group") {
        for (const student of value.students) {
          if (student.groupId === id) {
            student.groupId = null;
            student.version = Number(student.version || 0) + 1;
            student.updatedAt = nowIso();
          }
        }
        if (value.groupScores) {
          delete value.groupScores[id];
        }
        if (value.periodScores && typeof value.periodScores === "object") {
          for (const pId of Object.keys(value.periodScores)) {
            if (value.periodScores[pId]?.groupScores) {
              delete value.periodScores[pId].groupScores[id];
            }
          }
        }
      } else if (kind === "project") {
        const cleanProjectScores = (container) => {
          if (!container || typeof container !== "object") return;
          for (const subjectId of Object.keys(container)) {
            if (container[subjectId] && typeof container[subjectId] === "object") {
              delete container[subjectId][id];
            }
          }
        };
        cleanProjectScores(value.personalScores);
        cleanProjectScores(value.groupScores);
        if (value.periodScores && typeof value.periodScores === "object") {
          for (const pId of Object.keys(value.periodScores)) {
            cleanProjectScores(value.periodScores[pId]?.personalScores);
            cleanProjectScores(value.periodScores[pId]?.groupScores);
          }
        }
      }
      continue;
    }
    entity.version = Number(entity.version || 0) + 1;
    entity.updatedAt = nowIso();
  }
  return value;
}

function getCell(container, subjectId, projectId) {
  return container?.[subjectId]?.[projectId] || { raw: "", score: 0, revision: 0, parserVersion: 1 };
}

function setCell(container, subjectId, projectId, cell) {
  if (!container[subjectId]) container[subjectId] = {};
  container[subjectId][projectId] = cell;
}

function applyScoreChanges(source, changes, actor, targetPeriodId = null) {
  const value = structuredClone(source);
  if (targetPeriodId !== null && targetPeriodId !== undefined) {
    if (typeof targetPeriodId !== "string" || !targetPeriodId || targetPeriodId.length > 64 || RESERVED_OBJECT_KEYS.has(targetPeriodId.toLowerCase())) {
      throw new ApiError(400, "INVALID_PERIOD_ID", "期次标识无效。");
    }
  }
  const periodId = targetPeriodId || value.currentPeriodId || (value.periods?.[0]?.id || "period_default");
  if (typeof periodId !== "string" || !periodId || RESERVED_OBJECT_KEYS.has(periodId.toLowerCase())) {
    throw new ApiError(400, "INVALID_PERIOD_ID", "期次标识无效。");
  }
  const periodObj = (value.periods || []).find((p) => p.id === periodId);
  if (!periodObj) {
    throw new ApiError(404, "PERIOD_NOT_FOUND", "期次不存在。");
  }
  if (periodObj.active === false) {
    throw new ApiError(409, "PERIOD_ARCHIVED", "该期次已归档，请先恢复后再修改积分。");
  }
  if (periodObj.locked) {
    throw new ApiError(409, "PERIOD_LOCKED", "该期次已被锁定，请先解锁后再修改积分。");
  }
  if (!value.periodScores) value.periodScores = {};
  if (!value.periodScores[periodId]) {
    value.periodScores[periodId] = { personalScores: {}, groupScores: {} };
  }
  const periodTarget = value.periodScores[periodId];

  const conflicts = [];
  const targets = new Set();
  const prepared = [];
  for (const change of changes) {
    const scope = change?.scope === "group" ? "group" : change?.scope === "student" ? "student" : null;
    if (!scope) throw new ApiError(400, "INVALID_SCOPE", "积分范围无效。" );
    const subjectId = normalizeEntityId(change.subjectId, scope === "student" ? "s" : "g");
    const projectId = normalizeEntityId(change.projectId, "p");
    const targetKey = `${scope}:${subjectId}:${projectId}`;
    if (targets.has(targetKey)) throw new ApiError(400, "DUPLICATE_TARGET", "同一批次不能重复修改同一单元格。" );
    targets.add(targetKey);
    const subject = findEntity(scope === "student" ? value.students : value.groups, subjectId, scope === "student" ? "学生" : "小组");
    if (scope === "group") {
      if (projectId !== GROUP_HONOR_PROJECT_ID) {
        throw new ApiError(400, "INVALID_GROUP_PROJECT", "小组积分仅支持记录固定的“小组共同荣誉”项目。");
      }
      if (!subject.active) throw new ApiError(409, "ENTITY_ARCHIVED", "学生、小组或项目已归档，请刷新后重试。" );
    } else {
      if (projectId === GROUP_HONOR_PROJECT_ID) {
        throw new ApiError(400, "INVALID_STUDENT_PROJECT", "“小组共同荣誉”属于小组积分项目，请在小组维度记录。");
      }
      const project = findEntity(value.projects, projectId, "项目");
      if (!subject.active || !project.active) throw new ApiError(409, "ENTITY_ARCHIVED", "学生、小组或项目已归档，请刷新后重试。" );
    }
    const raw = String(change.text ?? "");
    const parsed = parseScoreText(raw);
    if (parsed.error) throw new ApiError(400, "INVALID_SCORE_TEXT", parsed.error);
    const expected = Number(change.baseCellRevision);
    if (!Number.isInteger(expected) || expected < 0) throw new ApiError(400, "INVALID_CELL_REVISION", "单元格版本无效。" );
    const container = scope === "student" ? periodTarget.personalScores : periodTarget.groupScores;
    const current = getCell(container, subjectId, projectId);
    if (Number(current.revision || 0) !== expected && current.raw !== raw) {
      conflicts.push({ periodId, scope, subjectId, projectId, localText: raw, current });
    }
    prepared.push({ scope, subjectId, projectId, raw, parsed, current });
  }
  if (conflicts.length) throw new ApiError(409, "CELL_CONFLICT", "部分单元格已被其他教师修改。", { conflicts, currentRevision: value.revision });
  const nextRevision = Number(value.revision || 0) + 1;
  for (const item of prepared) {
    const container = item.scope === "student" ? periodTarget.personalScores : periodTarget.groupScores;
    setCell(container, item.subjectId, item.projectId, {
      raw: item.raw,
      score: item.parsed.score,
      hasUnsignedNumber: item.parsed.hasUnsignedNumber,
      parserVersion: 1,
      revision: Number(item.current.revision || 0) + 1,
      updatedBy: actor,
      updatedAt: nowIso(),
    });
  }
  if (periodId === value.currentPeriodId) {
    value.personalScores = periodTarget.personalScores;
    value.groupScores = periodTarget.groupScores;
  }
  value.revision = nextRevision;
  value.updatedAt = nowIso();
  return value;
}

async function assertClassAccess(env, auth, classId, role = "any") {
  const catalogRecord = auth.catalogRecord || await loadCatalog(env.R2, false);
  const item = catalogRecord.data.classes[classId];
  if (!item || !item.active) throw new ApiError(404, "CLASS_NOT_FOUND", "班级不存在或已归档。" );
  if (role === "admin" && auth.session.role !== "admin") throw new ApiError(403, "FORBIDDEN", "仅管理员可执行此操作。" );
  if (role === "teacher" && auth.session.role !== "teacher") throw new ApiError(403, "FORBIDDEN", "仅教师可编辑积分。" );
  if (auth.session.role === "teacher") {
    const teacher = catalogRecord.data.teachers[auth.session.username];
    if (!teacher?.active || !(teacher.classIds || []).includes(classId)) throw new ApiError(403, "CLASS_FORBIDDEN", "该账号未绑定此班级。" );
  }
  return { catalogRecord, classMeta: item };
}

async function handleCaptcha(context) {
  const { request, env } = context;
  const clientIp = getClientIp(request);
  const now = Date.now();
  const ipGuardKey = await getIpGuardKey(env, clientIp);
  const ipGuardRecord = await readJsonObject(env.R2, ipGuardKey);
  const ipBlockedUntil = Number(ipGuardRecord?.data?.blockedUntil || 0);
  if (ipBlockedUntil > now) {
    const retryAfter = Math.max(1, Math.ceil((ipBlockedUntil - now) / 1000));
    throw new ApiError(429, "IP_BLOCKED", "当前网络登录尝试过于频繁，已触发安全保护，请稍后再试。", { retryAfter });
  }
  const ipHash = await getIpHash(env, request);
  return okResponse(await createCaptcha(env, request, ipHash));
}

async function handleLogin(context) {
  const { request, env } = context;
  const startedAt = Date.now();
  let response;
  let extraDelay = 0;
  try {
    assertSameOrigin(request);
    const body = await readRequestJson(request);
    const clientIp = getClientIp(request);
    let username = "__invalid__";
    let validUsername = false;
    try {
      username = normalizeIdentifier(body.username, "账号");
      validUsername = true;
    } catch {
      username = "__invalid__";
      validUsername = false;
    }

    const guardCheck = await checkLoginGuards(env, clientIp, username);
    if (guardCheck.blocked) {
      response = jsonResponse(
        {
          ok: false,
          error: {
            code: guardCheck.code,
            message: guardCheck.message,
            details: {
              retryAfter: guardCheck.retryAfter,
              blockedScope: guardCheck.code === "IP_BLOCKED" ? "ip" : "account",
            },
          },
        },
        429,
        { "Retry-After": String(guardCheck.retryAfter) }
      );
    } else {
      const captchaValid = await consumeCaptcha(env, request, body.captchaId, body.captchaCode);
      if (!captchaValid) {
        const failure = await recordLoginFailure(env, clientIp, username);
        extraDelay = failure.progressiveDelay;
        response = jsonResponse(
          {
            ok: false,
            error: {
              code: "INVALID_CAPTCHA",
              message: "验证码错误或已过期，请重新获取。",
              details: { blockedUntil: failure.blockedUntil || 0, blockedScope: failure.blockedScope || null },
            },
          },
          400
        );
      } else {
        const password = String(body.password ?? "").slice(0, 128);
        let valid = false;
        let role = "teacher";
        let authVersion = 0;
        let sessionEpoch = 0;
        let teacherUid = null;
        if (!validUsername) {
          await verifyPasswordRecord(password, null);
          valid = false;
        } else if (username === "admin") {
          role = "admin";
          valid = await constantTimeDigestEqual(password, env.ADMIN);
        } else {
          const catalogRecord = await loadCatalog(env.R2, false);
          const teacher = catalogRecord.data.teachers[username];
          valid = await verifyPasswordRecord(password, teacher?.password);
          valid = Boolean(valid && teacher?.active);
          authVersion = Number(teacher?.authVersion || 0);
          sessionEpoch = Number(catalogRecord.data.security?.sessionEpoch || 0);
          teacherUid = teacher?.uid || null;
        }
        if (!valid) {
          const failure = await recordLoginFailure(env, clientIp, username);
          extraDelay = failure.progressiveDelay;
          response = jsonResponse(
            {
              ok: false,
              error: {
                code: "INVALID_CREDENTIALS",
                message: "账号、密码或验证码不正确。",
                details: { blockedUntil: failure.blockedUntil || 0, blockedScope: failure.blockedScope || null },
              },
            },
            401
          );
        } else {
          await clearAccountLoginFailures(env, clientIp, username);
          if (role === "admin") await loadCatalog(env.R2, true);
          const session = await createSession(env, request, role, username, authVersion, sessionEpoch, teacherUid);
          response = okResponse(
            { role, username, redirect: role === "admin" ? "/admin.html" : "/teacher.html" },
            {},
            200,
            { "Set-Cookie": session.cookie }
          );
        }
      }
    }
  } catch (error) {
    response = errorResponse(error);
  }
  const baseDelay = 500 + secureRandomInt(501);
  const totalTargetDelay = baseDelay + extraDelay;
  await wait(Math.max(0, totalTargetDelay - (Date.now() - startedAt)));
  return response;
}

async function handleSession(context) {
  const auth = await authenticate(context.env, context.request, null, { allowUnchangedPassword: true });
  const catalogRecord = auth.catalogRecord || (auth.session.role === "teacher" ? await loadCatalog(context.env.R2, false) : null);
  const classes = catalogRecord ? classSummaryForSession(catalogRecord.data, auth.session) : [];
  let initialPasswordChanged = true;
  let passwordPolicy = defaultPasswordPolicy();
  if (auth.session.role === "teacher" && catalogRecord) {
    const teacher = catalogRecord.data.teachers[auth.session.username];
    initialPasswordChanged = Boolean(teacher?.initialPasswordChanged ?? true);
    passwordPolicy = migratePasswordPolicy(catalogRecord.data.passwordPolicy);
  }
  return okResponse({
    role: auth.session.role,
    username: auth.session.username,
    csrf: auth.session.csrf,
    expiresAt: auth.session.expiresAt,
    classes,
    initialPasswordChanged,
    passwordPolicy,
  });
}

async function handleLogout(context) {
  assertSameOrigin(context.request);
  let auth = null;
  try { auth = await authenticate(context.env, context.request, null, { allowUnchangedPassword: true }); } catch { /* Clear stale cookie below. */ }
  if (auth) {
    await assertCsrf(context.request, auth.session);
    await context.env.R2.delete(`sessions/${auth.tokenHash}.json`);
  }
  const response = okResponse({ loggedOut: true });
  for (const cookie of clearSessionCookies(context.request)) response.headers.append("Set-Cookie", cookie);
  return response;
}

async function handleAdminCatalogGet(context) {
  await authenticate(context.env, context.request, "admin");
  const record = await loadCatalog(context.env.R2, true);
  return okResponse({ catalog: sanitizeCatalog(record.data) }, { revision: record.data.revision, etag: record.httpEtag }, 200, { ETag: record.httpEtag });
}

async function handleAdminCatalogPatch(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  const clientEtag = requireIfMatch(context.request);
  const body = await readRequestJson(context.request);
  const mutationId = assertMutationId(body.mutationId);
  const baseRevision = requireBaseRevision(body.baseRevision);
  const operations = requireOperations(body.operations, 20);
  const payloadHash = await mutationHash(auth.session.username, "catalog", body);
  const current = await loadCatalog(context.env.R2, true);
  const receipt = checkReceipt(current.data, mutationId, payloadHash, auth.session.username);
  if (receipt) return okResponse({ catalog: sanitizeCatalog(current.data), replayed: true }, { revision: current.data.revision, etag: current.httpEtag }, 200, { ETag: current.httpEtag });
  if (baseRevision !== current.data.revision || clientEtag !== current.etag) {
    throw new ApiError(409, "CATALOG_CONFLICT", "管理数据已更新，请刷新后重试。", { catalog: sanitizeCatalog(current.data), revision: current.data.revision, etag: current.httpEtag });
  }
  const planned = await planCatalogOperations(current.data, operations);
  const next = planned.catalog;
  next.revision = Number(current.data.revision || 0) + 1;
  next.updatedAt = nowIso();
  addReceipt(next, mutationId, payloadHash, auth.session.username, next.revision);

  const newlyCreatedClassIds = [];
  const rollbackCreatedClasses = async () => {
    if (newlyCreatedClassIds.length === 0) return;
    let latestCatalog = null;
    try {
      latestCatalog = (await loadCatalog(context.env.R2, false))?.data || null;
    } catch {
      return;
    }
    for (const createdId of newlyCreatedClassIds) {
      if (latestCatalog?.classes && Object.prototype.hasOwnProperty.call(latestCatalog.classes, createdId)) {
        continue;
      }
      try { await context.env.R2.delete(classKey(createdId)); } catch {}
    }
  };
  try {
    for (const item of planned.createdClasses) {
      const res = await ensureClassObject(context.env, item.classId, item.name);
      if (res?.created) newlyCreatedClassIds.push(item.classId);
    }
  } catch (error) {
    await rollbackCreatedClasses();
    throw error;
  }

  await throttleHotObject(current.data.lastWriteAtMs);
  next.lastWriteAtMs = Date.now();
  let written = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      written = await putJsonObject(context.env.R2, CATALOG_KEY, next, { etagMatches: current.etag });
      break;
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 2) {
        await rollbackCreatedClasses();
        throw new ApiError(503, "R2_WRITE_FAILED", "保存繁忙，请稍后重试。" );
      }
      await wait(1100 + secureRandomInt(300));
    }
  }
  if (!written) {
    await rollbackCreatedClasses();
    throw new ApiError(409, "CATALOG_CONFLICT", "管理数据已被其他操作更新，请刷新后重试。" );
  }
  for (const item of planned.deletedClasses) {
    try {
      await deleteClassAuxiliaryObjects(context.env, item.classId, { knownClassIds: item.knownClassIds });
    } catch {
      // ignore cleanup failures after catalog commit
    }
  }
  if (planned.deletedTeachers.length > 0) {
    try {
      await deleteDraftsForTeachers(context.env, planned.deletedTeachers);
    } catch {
      // ignore cleanup failures after catalog commit
    }
  }
  return okResponse({ catalog: sanitizeCatalog(next), replayed: false }, { revision: next.revision, etag: written.httpEtag }, 200, { ETag: written.httpEtag || `"${written.etag}"` });
}

function defaultAnnouncement() {
  return {
    enabled: false,
    notice: "",
    changelog: [],
    version: 0,
    updatedAt: 0,
  };
}

function sanitizeAnnouncement(data) {
  if (!data || typeof data !== "object") return defaultAnnouncement();
  const enabled = Boolean(data.enabled);
  const notice = typeof data.notice === "string" ? data.notice.slice(0, MAX_ANNOUNCEMENT_NOTICE_LENGTH) : "";
  const rawChangelog = Array.isArray(data.changelog) ? data.changelog : [];
  const changelog = [];
  for (const item of rawChangelog) {
    if (!item || typeof item !== "object") continue;
    changelog.push({
      id: typeof item.id === "string" && item.id ? item.id.slice(0, 64) : randomId("cl"),
      version: typeof item.version === "string" ? item.version.slice(0, MAX_CHANGELOG_VERSION_LENGTH) : "",
      date: typeof item.date === "string" ? item.date.slice(0, MAX_CHANGELOG_DATE_LENGTH) : "",
      content: typeof item.content === "string" ? item.content.slice(0, MAX_CHANGELOG_CONTENT_LENGTH) : "",
    });
    if (changelog.length >= MAX_CHANGELOG_ENTRIES) break;
  }
  const version = Number.isFinite(Number(data.version)) ? Number(data.version) : 0;
  const updatedAt = Number.isFinite(Number(data.updatedAt)) ? Number(data.updatedAt) : 0;
  return { enabled, notice, changelog, version, updatedAt };
}

async function loadAnnouncement(bucket) {
  const record = await readJsonObject(bucket, ANNOUNCEMENT_KEY);
  if (!record) return { data: defaultAnnouncement(), etag: null, httpEtag: null };
  return { ...record, data: sanitizeAnnouncement(record.data) };
}

async function handleAnnouncementGet(context, requiredRole = null) {
  await authenticate(context.env, context.request, requiredRole);
  const record = await loadAnnouncement(context.env.R2);
  return okResponse({ announcement: record.data }, { etag: record.httpEtag }, 200, { ETag: record.httpEtag || '""' });
}

async function handleAdminAnnouncementPut(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  const body = await readRequestJson(context.request);
  if (!body || typeof body !== "object") {
    throw new ApiError(400, "INVALID_ANNOUNCEMENT", "公告数据无效。");
  }

  const enabled = Boolean(body.enabled);
  const notice = typeof body.notice === "string" ? body.notice.trim().slice(0, MAX_ANNOUNCEMENT_NOTICE_LENGTH) : "";
  const rawChangelog = Array.isArray(body.changelog) ? body.changelog : [];
  if (rawChangelog.length > MAX_CHANGELOG_ENTRIES) {
    throw new ApiError(400, "TOO_MANY_ENTRIES", `更新记录最多 ${MAX_CHANGELOG_ENTRIES} 条。`);
  }
  const changelog = [];
  for (const entry of rawChangelog) {
    if (!entry || typeof entry !== "object") continue;
    const v = typeof entry.version === "string" ? entry.version.trim().slice(0, MAX_CHANGELOG_VERSION_LENGTH) : "";
    const d = typeof entry.date === "string" ? entry.date.trim().slice(0, MAX_CHANGELOG_DATE_LENGTH) : "";
    const c = typeof entry.content === "string" ? entry.content.trim().slice(0, MAX_CHANGELOG_CONTENT_LENGTH) : "";
    const id = typeof entry.id === "string" && entry.id.trim() ? entry.id.trim().slice(0, 64) : randomId("cl");
    changelog.push({ id, version: v, date: d, content: c });
  }

  const publishAsNew = body.publishAsNew !== false;
  const ifMatchRaw = context.request.headers.get("If-Match");
  const clientExpectedEtag = ifMatchRaw ? normalizeEtag(ifMatchRaw) : null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await loadAnnouncement(context.env.R2);
    if (clientExpectedEtag && current.etag && normalizeEtag(current.etag) !== clientExpectedEtag) {
      throw new ApiError(409, "ANNOUNCEMENT_CONFLICT", "系统公告已被其他页面更新，请刷新后重试。");
    }
    const now = Date.now();
    const nextVersion = publishAsNew ? Math.max(now, Number(current.data.version || 0) + 1) : (current.data.version || now);

    const next = {
      enabled,
      notice,
      changelog,
      version: nextVersion,
      updatedAt: now,
    };

    const condition = current.etag
      ? { etagMatches: current.etag }
      : new Headers({ "If-None-Match": "*" });
    let retryableR2Error = false;
    try {
      const written = await putJsonObject(context.env.R2, ANNOUNCEMENT_KEY, next, condition);
      if (written) {
        return okResponse({ announcement: next }, { etag: written.httpEtag }, 200, { ETag: written.httpEtag || `"${written.etag}"` });
      }
      if (clientExpectedEtag) {
        throw new ApiError(409, "ANNOUNCEMENT_CONFLICT", "系统公告已被其他页面更新，请刷新后重试。");
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (!isRetryableR2Error(error) || attempt === 2) {
        throw new ApiError(503, "R2_WRITE_FAILED", "保存公告失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 2) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }

  throw new ApiError(409, "ANNOUNCEMENT_CONFLICT", "系统公告正在并发更新，请稍后重试。");
}

async function handleAdminSecurityGuardsGet(context) {
  await authenticate(context.env, context.request, "admin");
  const listing = await context.env.R2.list({ prefix: "guards/", limit: 100 });
  const listedObjects = listing?.objects || [];
  const toScan = listedObjects.slice(0, GUARD_LIST_MAX_READS);
  const now = Date.now();
  const guards = [];
  const expiredKeys = [];
  for (const obj of toScan) {
    let record = null;
    try {
      record = await readJsonObject(context.env.R2, obj.key);
    } catch (err) {
      if (err instanceof SyntaxError || (err instanceof ApiError && err.code === "CORRUPT_DATA")) {
        expiredKeys.push(obj.key);
      }
      continue;
    }
    if (!record?.data || typeof record.data !== "object" || Array.isArray(record.data)) {
      expiredKeys.push(obj.key);
      continue;
    }
    const data = record.data;
    const blockedUntil = Number(data.blockedUntil || 0);
    const blocked = blockedUntil > now;
    const prevAnchor = Number(data.windowAnchor || 0);
    const effectiveAnchor = (!blocked && blockedUntil > 0) ? Math.max(prevAnchor, blockedUntil) : prevAnchor;
    const cutoff = Math.max(now - LOGIN_WINDOW_MS, effectiveAnchor);
    const failures = Array.isArray(data.failures)
      ? data.failures.map(Number).filter((v) => Number.isFinite(v) && v > cutoff)
      : [];
    if (blocked || failures.length > 0) {
      const keyShort = obj.key.replace(/^guards\//, "").replace(/\.json$/, "");
      guards.push({
        key: keyShort,
        type: data.type || (obj.key.includes("/acc_") ? "account" : "ip"),
        username: data.username || (data.type === "ip" ? "— (全局网络)" : "未知"),
        ipMasked: data.ipMasked || "未知",
        failureCount: failures.length,
        blocked,
        blockedUntil,
        retryAfter: blocked ? Math.max(1, Math.ceil((blockedUntil - now) / 1000)) : 0,
        updatedAt: data.updatedAt || "",
      });
    } else {
      expiredKeys.push(obj.key);
    }
  }
  if (expiredKeys.length > 0) {
    try {
      await deleteR2KeysBatch(context.env.R2, expiredKeys);
    } catch {}
  }
  const truncated = Boolean(listing?.truncated) || listedObjects.length > GUARD_LIST_MAX_READS;
  return okResponse({
    guards,
    truncated,
    totalListed: listedObjects.length,
  });
}

async function handleAdminSecurityGuardsClear(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  assertSameOrigin(context.request);
  await assertCsrf(context.request, auth.session);
  const body = await readRequestJson(context.request);
  let cleared = 0;
  let remaining = 0;
  if (body?.all) {
    const listMeta = { truncated: false };
    const allObjects = await listAllR2Objects(context.env.R2, "guards/", {
      maxObjects: GUARD_CLEAR_MAX_KEYS + 1,
      maxPages: 8,
      meta: listMeta,
    });
    const allKeys = allObjects.map((obj) => obj?.key).filter(Boolean);
    const batchKeys = allKeys.slice(0, GUARD_CLEAR_MAX_KEYS);
    const deletedKeys = batchKeys.length > 0
      ? await deleteR2KeysBatch(context.env.R2, batchKeys)
      : [];
    cleared = deletedKeys.length;
    const failedCount = Math.max(0, batchKeys.length - deletedKeys.length);
    const extraListed = Math.max(0, allKeys.length - batchKeys.length);
    remaining = extraListed + failedCount;
    if (remaining === 0 && listMeta.truncated) {
      remaining = 1;
    }
  } else if (typeof body?.key === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(body.key)) {
    await context.env.R2.delete(`guards/${body.key}.json`);
    cleared = 1;
  } else {
    throw new ApiError(400, "INVALID_PARAMS", "参数无效。");
  }
  return okResponse({ cleared, remaining });
}

function normalizeSnapshotId(value) {
  const id = typeof value === "string" ? value.trim() : "";
  if (!/^snap_[A-Za-z0-9_-]{3,80}$/.test(id)) {
    throw new ApiError(400, "INVALID_SNAPSHOT_ID", "快照 ID 格式无效。");
  }
  return id;
}

function defaultSnapshotsIndex() {
  return {
    schemaVersion: 1,
    updatedAt: nowIso(),
    snapshots: [],
  };
}

async function loadSnapshotsIndexWithMeta(bucket) {
  const record = await readJsonObject(bucket, SNAPSHOTS_KEY);
  if (!record || !record.data || typeof record.data !== "object") {
    return { data: defaultSnapshotsIndex(), etag: null, exists: false };
  }
  const data = record.data;
  return {
    data: {
      schemaVersion: 1,
      updatedAt: data.updatedAt || nowIso(),
      snapshots: Array.isArray(data.snapshots)
        ? data.snapshots.filter((s) => s && typeof s === "object" && !Array.isArray(s))
        : [],
    },
    etag: record.etag || null,
    exists: true,
  };
}

async function loadSnapshotsIndex(bucket) {
  const loaded = await loadSnapshotsIndexWithMeta(bucket);
  return loaded.data;
}

async function saveSnapshotsIndex(bucket, indexData, expectedEtag = undefined) {
  indexData.updatedAt = nowIso();
  const condition = expectedEtag === undefined
    ? undefined
    : (expectedEtag ? { etagMatches: expectedEtag } : new Headers({ "If-None-Match": "*" }));
  return putJsonObject(bucket, SNAPSHOTS_KEY, indexData, condition);
}

async function createFullBackupPayload(env, options = {}) {
  const catalogRecord = await loadCatalog(env.R2, true);
  const catalog = catalogRecord.data;
  const classIds = Object.keys(catalog.classes || {});

  const classes = {};
  let totalStudents = 0;
  let totalPeriods = 0;

  await Promise.all(
    classIds.map(async (classId) => {
      try {
        const classRecord = await loadClass(env.R2, classId, catalog.classes[classId]?.name || classId);
        classes[classId] = classRecord.data;
        totalStudents += (classRecord.data.students || []).filter((s) => s.active).length;
        totalPeriods += (classRecord.data.periods || []).length;
      } catch (err) {
        if (err instanceof ApiError && err.code === "CLASS_NOT_FOUND") {
          const fallback = defaultClass(classId, catalog.classes[classId]?.name || classId);
          classes[classId] = fallback;
          return;
        }
        throw err;
      }
    })
  );

  let announcement = null;
  try {
    const annRecord = await loadAnnouncement(env.R2);
    announcement = annRecord.data;
  } catch {}

  const note = options.note
    ? cleanLabel(options.note, "快照备注", 100)
    : (options.isAuto ? "[系统自动] 覆盖前急救快照" : "全量数据备份");

  return {
    meta: {
      app: "Cloud-Score",
      version: "1.20.0",
      schemaVersion: APP_SCHEMA_VERSION,
      createdAt: nowIso(),
      createdBy: options.createdBy || "admin",
      type: options.type || "full_backup",
      note,
      isAuto: Boolean(options.isAuto),
      summary: {
        classesCount: classIds.length,
        teachersCount: Object.keys(catalog.teachers || {}).length,
        studentsCount: totalStudents,
        periodsCount: totalPeriods,
      },
    },
    catalog,
    announcement,
    classes,
  };
}

async function createSnapshot(env, note, isAuto = false, options = {}) {
  const payload = await createFullBackupPayload(env, {
    note,
    isAuto,
    type: "snapshot",
    createdBy: "admin",
  });

  const id = `snap_${Date.now()}_${bytesToBase64Url(randomBytes(6))}`;
  const key = `snapshots/${id}.json`;
  const sizeBytes = encoder.encode(JSON.stringify(payload)).byteLength;

  await putJsonObject(env.R2, key, payload, new Headers({ "If-None-Match": "*" }));

  const metaEntry = {
    id,
    note: payload.meta.note,
    createdAt: payload.meta.createdAt,
    createdBy: payload.meta.createdBy,
    isAuto: payload.meta.isAuto,
    sizeBytes,
    summary: payload.meta.summary,
  };

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const loaded = await loadSnapshotsIndexWithMeta(env.R2);
    let toDelete = [];
    let nextSnapshots;
    if (isAuto) {
      let keptAutoCount = 1;
      const keptExisting = [];
      for (const snap of loaded.data.snapshots) {
        if (snap && snap.isAuto) {
          if (keptAutoCount < MAX_ADMIN_AUTO_SNAPSHOTS) {
            keptExisting.push(snap);
            keptAutoCount += 1;
          } else {
            toDelete.push(snap);
          }
        } else {
          keptExisting.push(snap);
        }
      }
      nextSnapshots = [metaEntry, ...keptExisting];
    } else {
      nextSnapshots = [metaEntry, ...loaded.data.snapshots];
    }
    const nextIndex = {
      ...loaded.data,
      snapshots: nextSnapshots,
    };
    const expectedEtag = loaded.exists ? loaded.etag : null;
    let retryableR2Error = false;
    try {
      const written = await saveSnapshotsIndex(env.R2, nextIndex, expectedEtag);
      if (written) {
        if (toDelete.length > 0) {
          const deleteKeys = toDelete
            .map((snap) => (typeof snap?.id === "string" && /^snap_[A-Za-z0-9_-]{3,80}$/.test(snap.id) ? `snapshots/${snap.id}.json` : ""))
            .filter(Boolean);
          if (deleteKeys.length > 0) {
            try { await deleteR2KeysBatch(env.R2, deleteKeys); } catch {}
          }
        }
        return options.returnPayload ? { metaEntry, payload } : metaEntry;
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 3) {
        try { await env.R2.delete(key); } catch {}
        throw new ApiError(503, "R2_WRITE_FAILED", "保存快照索引失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 3) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }

  try { await env.R2.delete(key); } catch {}
  throw new ApiError(409, "SNAPSHOT_CONFLICT", "快照索引正在并发更新，请稍后重试。");
}

async function deleteSnapshot(env, snapshotId) {
  const safeId = normalizeSnapshotId(snapshotId);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const loaded = await loadSnapshotsIndexWithMeta(env.R2);
    const found = loaded.data.snapshots.find((s) => s.id === safeId);
    if (!found) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");

    const nextIndex = {
      ...loaded.data,
      snapshots: loaded.data.snapshots.filter((s) => s.id !== safeId),
    };
    const expectedEtag = loaded.exists ? loaded.etag : null;
    let retryableR2Error = false;
    try {
      const written = await saveSnapshotsIndex(env.R2, nextIndex, expectedEtag);
      if (written) {
        try {
          await env.R2.delete(`snapshots/${safeId}.json`);
        } catch {}
        return { deleted: true, id: safeId };
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 3) {
        throw new ApiError(503, "R2_WRITE_FAILED", "删除快照索引失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 3) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }
  throw new ApiError(409, "SNAPSHOT_CONFLICT", "快照索引正在并发更新，请稍后重试。");
}

async function updateSnapshotNote(env, snapshotId, newNote) {
  const safeId = normalizeSnapshotId(snapshotId);
  const note = cleanLabel(newNote, "快照备注", 100);
  let updatedEntry = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const loaded = await loadSnapshotsIndexWithMeta(env.R2);
    const found = loaded.data.snapshots.find((s) => s.id === safeId);
    if (!found) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");

    const nextEntry = { ...found, note };
    const nextIndex = {
      ...loaded.data,
      snapshots: loaded.data.snapshots.map((s) => (s.id === safeId ? nextEntry : s)),
    };
    const expectedEtag = loaded.exists ? loaded.etag : null;
    let retryableR2Error = false;
    try {
      const written = await saveSnapshotsIndex(env.R2, nextIndex, expectedEtag);
      if (written) {
        updatedEntry = nextEntry;
        break;
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 3) {
        throw new ApiError(503, "R2_WRITE_FAILED", "更新快照备注失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 3) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }
  if (!updatedEntry) {
    throw new ApiError(409, "SNAPSHOT_CONFLICT", "快照索引正在并发更新，请稍后重试。");
  }

  try {
    const snapRecord = await readJsonObject(env.R2, `snapshots/${safeId}.json`);
    if (snapRecord?.data?.meta) {
      snapRecord.data.meta.note = note;
      await putJsonObject(env.R2, `snapshots/${safeId}.json`, snapRecord.data, { etagMatches: snapRecord.etag });
    }
  } catch {}

  return updatedEntry;
}

const RESTORE_CLASS_BATCH_LIMIT = 8;
const RESTORE_ORPHAN_BATCH_LIMIT = 5;

function prepareFullBackupPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ApiError(400, "INVALID_BACKUP", "备份文件内容格式无效。");
  }
  if (!payload.meta || payload.meta.app !== "Cloud-Score") {
    throw new ApiError(400, "INVALID_BACKUP", "非本系统 (Cloud-Score) 的有效备份文件。");
  }
  if (Number(payload.meta.schemaVersion || 1) > APP_SCHEMA_VERSION) {
    throw new ApiError(503, "SCHEMA_TOO_NEW", "该备份数据版本高于当前程序支持版本。");
  }
  if (!payload.catalog || typeof payload.catalog !== "object" || Array.isArray(payload.catalog)) {
    throw new ApiError(400, "INVALID_BACKUP", "备份缺少系统目录数据。");
  }
  if (!payload.classes || typeof payload.classes !== "object" || Array.isArray(payload.classes)) {
    throw new ApiError(400, "INVALID_BACKUP", "备份缺少班级数据。");
  }

  const targetCatalog = validateAndNormalizeCatalogPayload(payload.catalog, "INVALID_BACKUP");
  const targetClassIds = Object.keys(targetCatalog.classes || {});
  const migratedClasses = {};
  for (const classId of targetClassIds) {
    const rawClassData = payload.classes[classId];
    if (rawClassData !== undefined && (!rawClassData || typeof rawClassData !== "object" || Array.isArray(rawClassData))) {
      throw new ApiError(400, "INVALID_BACKUP", `备份中班级 ${classId} 数据格式无效。`);
    }
    const fallbackName = targetCatalog.classes[classId]?.name || classId;
    migratedClasses[classId] = migrateClass(rawClassData || defaultClass(classId, fallbackName), classId, fallbackName);
  }
  return { targetCatalog, targetClassIds, migratedClasses };
}

function mergeRestoredCatalogSecurity(currentCatalog, targetCatalog) {
  const targetSec = targetCatalog?.security && typeof targetCatalog.security === "object" && !Array.isArray(targetCatalog.security)
    ? { ...targetCatalog.security }
    : {};
  const curMasterKey = currentCatalog?.security?.backupMasterKey;
  const targetMasterKey = targetSec.backupMasterKey;
  const hasValidTargetKey = typeof targetMasterKey === "string" && /^[0-9a-fA-F]{64}$/.test(targetMasterKey);
  const hasValidCurrentKey = typeof curMasterKey === "string" && /^[0-9a-fA-F]{64}$/.test(curMasterKey);
  if (!hasValidTargetKey && hasValidCurrentKey) {
    targetSec.backupMasterKey = curMasterKey.toLowerCase();
  } else if (hasValidTargetKey) {
    targetSec.backupMasterKey = targetMasterKey.toLowerCase();
  }
  const nextSessionEpoch = Math.max(
    Number(currentCatalog?.security?.sessionEpoch || 0),
    Number(targetSec.sessionEpoch || 0),
  ) + 1;
  targetSec.sessionEpoch = nextSessionEpoch;
  return targetSec;
}

function applyRestoredClassRevisions(migrated, existingClassData) {
  const existingRev = Number(existingClassData?.revision || 0);
  const migratedRev = Number(migrated?.revision || 0);
  const existingStructRev = Number(existingClassData?.structureRevision || 0);
  const migratedStructRev = Number(migrated?.structureRevision || 0);
  migrated.revision = Math.max(
    Number.isSafeInteger(existingRev) && existingRev >= 0 ? existingRev : 0,
    Number.isSafeInteger(migratedRev) && migratedRev >= 0 ? migratedRev : 0,
  ) + 1;
  migrated.structureRevision = Math.max(
    Number.isSafeInteger(existingStructRev) && existingStructRev >= 0 ? existingStructRev : 0,
    Number.isSafeInteger(migratedStructRev) && migratedStructRev >= 0 ? migratedStructRev : 0,
  ) + 1;
  return migrated;
}

async function deleteDraftsForClasses(env, targetClassIds, knownClassIds = []) {
  const bucket = env?.R2;
  if (!bucket || typeof bucket.list !== "function") return [];
  const cleanSet = new Set((targetClassIds || []).filter((id) => typeof id === "string" && id));
  if (cleanSet.size === 0) return [];
  const allKnown = [...new Set([...(knownClassIds || []), ...cleanSet])].filter((id) => typeof id === "string" && id);
  const excludedKnown = allKnown.filter((id) => !cleanSet.has(id));
  const listed = await listAllR2Objects(bucket, "drafts/");
  const keysToDelete = [];
  for (const obj of listed) {
    const key = obj?.key;
    if (typeof key !== "string" || !key.startsWith("drafts/") || !key.endsWith(".json")) continue;
    let matchedNewFormat = false;
    for (const cid of cleanSet) {
      if (key.startsWith(`drafts/${cid}/`)) {
        keysToDelete.push(key);
        matchedNewFormat = true;
        break;
      }
    }
    if (matchedNewFormat || key.indexOf("/", 7) !== -1) continue;
    const matchedCleanIds = [];
    for (const cid of cleanSet) {
      if (key.startsWith(`drafts/${cid}_`)) matchedCleanIds.push(cid);
    }
    if (matchedCleanIds.length === 0) continue;
    const collidesWithExcluded = excludedKnown.some((otherId) =>
      matchedCleanIds.some((cid) => otherId.startsWith(`${cid}_`)) && key.startsWith(`drafts/${otherId}_`),
    );
    if (collidesWithExcluded) {
      try {
        const rec = await readJsonObject(bucket, key);
        const draftCid = typeof rec?.data?.classId === "string" ? rec.data.classId : null;
        if (!draftCid || !cleanSet.has(draftCid)) continue;
      } catch {
        continue;
      }
    }
    keysToDelete.push(key);
  }
  if (keysToDelete.length === 0) return [];
  return await deleteR2KeysBatch(bucket, keysToDelete);
}

async function restoreFullBackupPayload(env, payload, options = {}) {
  // Validate catalog & ALL classes via migrateClass BEFORE mutating anything or creating a safety snapshot
  const { targetCatalog, targetClassIds, migratedClasses } = prepareFullBackupPayload(payload);

  // 0. Check subrequest safety budget before mutating anything
  const currentCatalogRecord = await loadCatalog(env.R2, true);
  const currentCatalog = currentCatalogRecord.data;
  const currentClassIds = Object.keys(currentCatalog.classes || {});
  const currentClassSet = new Set(currentClassIds);
  const orphanedClassIds = currentClassIds.filter((id) => !targetClassIds.includes(id));
  if (currentClassIds.length + targetClassIds.length + orphanedClassIds.length * 3 > 32) {
    throw new ApiError(400, "RESTORE_TOO_LARGE_USE_STAGED", "当前数据规模超过单次恢复安全上限，请使用分阶段恢复接口。");
  }

  // 1. Take automatic safety snapshot of CURRENT LIVE DATA before modifying anything (reuse live classes!)
  let safetySnapshot = null;
  let liveClassesMap = {};
  try {
    const snapRes = await createSnapshot(env, "[系统自动] 覆盖前急救快照", true, { returnPayload: true });
    safetySnapshot = snapRes.metaEntry;
    liveClassesMap = snapRes.payload?.classes || {};
  } catch (err) {
    console.error("Auto safety snapshot failed:", err);
  }

  // 2. Overwrite target classes with monotonic revision & structureRevision
  await Promise.all(
    targetClassIds.map(async (classId) => {
      let existingData = liveClassesMap[classId] || null;
      if (!existingData && currentClassSet.has(classId)) {
        try {
          const existingRec = await readJsonObject(env.R2, classKey(classId));
          existingData = existingRec?.data || null;
        } catch {}
      }
      const migrated = applyRestoredClassRevisions(migratedClasses[classId], existingData);
      await throttleHotObject(existingData?.lastWriteAtMs);
      migrated.updatedAt = nowIso();
      migrated.lastWriteAtMs = Date.now();
      await putObjectWithRetry(env.R2, classKey(classId), migrated, undefined, { errorMessage: "写入班级恢复数据失败，请稍后重试。" });
    }),
  );

  // 3. Commit CATALOG_KEY via CAS FIRST (preserving backupMasterKey and bumping sessionEpoch & revision)
  targetCatalog.security = mergeRestoredCatalogSecurity(currentCatalog, targetCatalog);
  targetCatalog.revision = Math.max(Number(currentCatalog.revision || 0), Number(targetCatalog.revision || 0)) + 1;
  await throttleHotObject(currentCatalog.lastWriteAtMs);
  targetCatalog.updatedAt = nowIso();
  targetCatalog.lastWriteAtMs = Date.now();
  const catalogCondition = currentCatalogRecord.etag
    ? { etagMatches: currentCatalogRecord.etag }
    : new Headers({ "If-None-Match": "*" });
  const catalogWritten = await putObjectWithRetry(env.R2, CATALOG_KEY, targetCatalog, catalogCondition, { errorMessage: "提交恢复目录失败，请稍后重试。" });
  if (!catalogWritten) {
    throw new ApiError(409, "RESTORE_CONFLICT", "恢复期间系统目录已被并发修改，请刷新后重试。");
  }

  // 4. AFTER catalog CAS commit: clean cloud drafts for BOTH target and orphaned classes, then delete orphaned class objects & snapshots
  const allKnownClassIds = [...new Set([...currentClassIds, ...targetClassIds])];
  try {
    await deleteDraftsForClasses(env, allKnownClassIds, allKnownClassIds);
  } catch {}
  await Promise.all(
    orphanedClassIds.map(async (classId) => {
      try {
        await deleteClassAuxiliaryObjects(env, classId, { includeDrafts: false, knownClassIds: allKnownClassIds });
      } catch {}
    }),
  );

  // 5. Optionally restore announcement
  if (options.restoreAnnouncement && payload.announcement && typeof payload.announcement === "object") {
    try {
      const sanitized = sanitizeAnnouncement(payload.announcement);
      await putJsonObject(env.R2, ANNOUNCEMENT_KEY, sanitized);
    } catch {}
  }

  return {
    restored: true,
    safetySnapshot,
    summary: {
      classesCount: targetClassIds.length,
      teachersCount: Object.keys(targetCatalog.teachers || {}).length,
      orphanedClassesCleaned: orphanedClassIds.length,
    },
  };
}

async function handleAdminSnapshotsGet(context) {
  await authenticate(context.env, context.request, "admin");
  const indexData = await loadSnapshotsIndex(context.env.R2);

  const catalogRecord = await loadCatalog(context.env.R2, false);
  const catalog = catalogRecord.data;
  const classIds = Object.keys(catalog.classes || {});

  let studentsCount = 0;
  let periodsCount = 0;
  await Promise.all(
    classIds.map(async (classId) => {
      try {
        const c = await readJsonObject(context.env.R2, classKey(classId));
        if (c?.data) {
          studentsCount += (c.data.students || []).filter((s) => s.active).length;
          periodsCount += (c.data.periods || []).length;
        }
      } catch {}
    })
  );

  const current = {
    classesCount: classIds.length,
    teachersCount: Object.keys(catalog.teachers || {}).length,
    studentsCount,
    periodsCount,
    updatedAt: catalog.updatedAt || nowIso(),
  };

  return okResponse({
    current,
    snapshots: indexData.snapshots,
  });
}

async function handleAdminSnapshotsPost(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request);
  const isAuto = body.isAuto === true;
  const note = typeof body.note === "string" && body.note.trim()
    ? cleanLabel(body.note, "快照备注", 100)
    : (isAuto ? "[系统自动] 覆盖前急救快照" : "手动快照");
  const snapshot = await createSnapshot(context.env, note, isAuto);
  return okResponse({ snapshot }, {}, 201);
}

async function handleAdminSnapshotsPatch(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request);
  const snapshotId = normalizeSnapshotId(body?.snapshotId);
  const note = cleanLabel(body.note || "", "快照备注", 100);
  const updated = await updateSnapshotNote(context.env, snapshotId, note);
  return okResponse({ snapshot: updated });
}

async function handleAdminSnapshotsDelete(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request);
  const snapshotId = normalizeSnapshotId(body?.snapshotId);
  const result = await deleteSnapshot(context.env, snapshotId);
  return okResponse(result);
}

async function handleAdminSnapshotsRestore(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request);
  const snapshotId = normalizeSnapshotId(body?.snapshotId);
  const record = await readJsonObject(context.env.R2, `snapshots/${snapshotId}.json`);
  if (!record || !record.data) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照数据。");
  const result = await restoreFullBackupPayload(context.env, record.data, {
    restoreAnnouncement: Boolean(body.restoreAnnouncement),
  });
  return okResponse(result);
}

async function handleAdminBackupExport(context) {
  await authenticate(context.env, context.request, "admin");
  const url = new URL(context.request.url);
  const snapshotId = url.searchParams.has("snapshotId")
    ? normalizeSnapshotId(url.searchParams.get("snapshotId"))
    : null;
  if (snapshotId) {
    const r2Obj = await context.env.R2.get(`snapshots/${snapshotId}.json`);
    if (!r2Obj) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");
    const filename = `cloud-score-snapshot-${snapshotId}.json`;
    const safeFilename = String(filename).replace(/[^A-Za-z0-9_.-]/g, "_").replace(/^\.+/, "_") || "cloud-score-backup.json";
    const body = r2Obj.body !== undefined && r2Obj.body !== null
      ? r2Obj.body
      : (typeof r2Obj.arrayBuffer === "function" ? await r2Obj.arrayBuffer() : await r2Obj.text());
    return new Response(body, {
      status: 200,
      headers: apiHeaders({
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Download-Options": "noopen",
      }),
    });
  }

  const payload = await createFullBackupPayload(context.env, { type: "full_backup" });
  const dateStr = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `cloud-score-backup-${dateStr}.json`;
  const safeFilename = String(filename).replace(/[^A-Za-z0-9_.-]/g, "_").replace(/^\.+/, "_") || "cloud-score-backup.json";
  const jsonStr = JSON.stringify(payload, null, 2);
  return new Response(jsonStr, {
    status: 200,
    headers: apiHeaders({
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}"`,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Download-Options": "noopen",
    }),
  });
}

async function handleAdminBackupImport(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const backup = body.backup || body;
  const result = await restoreFullBackupPayload(context.env, backup, {
    restoreAnnouncement: Boolean(body.restoreAnnouncement),
  });
  return okResponse(result);
}

async function handleAdminRestorePrepare(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);

  let targetCatalog;
  if (body.snapshotId !== undefined && body.snapshotId !== null && body.snapshotId !== "") {
    const snapshotId = normalizeSnapshotId(body.snapshotId);
    const record = await readJsonObject(context.env.R2, `snapshots/${snapshotId}.json`);
    if (!record || !record.data) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照数据。");
    const prepared = prepareFullBackupPayload(record.data);
    targetCatalog = prepared.targetCatalog;
  } else {
    const backupLike = body.backup && typeof body.backup === "object" && !Array.isArray(body.backup) ? body.backup : body;
    const meta = backupLike.meta;
    if (meta !== undefined) {
      if (!meta || typeof meta !== "object" || Array.isArray(meta) || meta.app !== "Cloud-Score") {
        throw new ApiError(400, "INVALID_BACKUP", "非本系统 (Cloud-Score) 的有效备份文件。");
      }
      if (Number(meta.schemaVersion || 1) > APP_SCHEMA_VERSION) {
        throw new ApiError(503, "SCHEMA_TOO_NEW", "该备份数据版本高于当前程序支持版本。");
      }
    }
    if (backupLike.classes !== undefined) {
      const prepared = prepareFullBackupPayload({
        meta: meta || { app: "Cloud-Score", schemaVersion: APP_SCHEMA_VERSION },
        catalog: backupLike.catalog,
        classes: backupLike.classes,
      });
      targetCatalog = prepared.targetCatalog;
    } else {
      targetCatalog = validateAndNormalizeCatalogPayload(backupLike.catalog, "INVALID_BACKUP");
      if (body.classIds !== undefined) {
        if (!Array.isArray(body.classIds)) {
          throw new ApiError(400, "INVALID_BACKUP", "备份班级清单格式无效。");
        }
        for (const cid of body.classIds) normalizeIdentifier(cid, "班级号");
      }
    }
  }

  const currentCatalogRecord = await loadCatalog(context.env.R2, true);
  const currentCatalog = currentCatalogRecord.data;
  const targetClassIds = Object.keys(targetCatalog.classes || {});
  const currentClassIds = Object.keys(currentCatalog.classes || {});
  const targetSet = new Set(targetClassIds);
  const orphanedClassIds = currentClassIds.filter((id) => !targetSet.has(id));

  return okResponse({
    expectedCatalogRevision: Number(currentCatalog.revision || 0),
    targetClassIds,
    orphanedClassIds,
    batchLimit: RESTORE_CLASS_BATCH_LIMIT,
    orphanBatchLimit: RESTORE_ORPHAN_BATCH_LIMIT,
  });
}

async function handleAdminRestoreBatch(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);

  const itemsToProcess = [];
  if (body.snapshotId !== undefined && body.snapshotId !== null && body.snapshotId !== "") {
    const snapshotId = normalizeSnapshotId(body.snapshotId);
    if (!Array.isArray(body.classIds) || body.classIds.length < 1 || body.classIds.length > RESTORE_CLASS_BATCH_LIMIT) {
      throw new ApiError(400, "INVALID_RESTORE_BATCH", `单批恢复班级数须为 1–${RESTORE_CLASS_BATCH_LIMIT}。`);
    }
    const classIds = [...new Set(body.classIds.map((id) => normalizeIdentifier(id, "班级号")))];
    const record = await readJsonObject(context.env.R2, `snapshots/${snapshotId}.json`);
    if (!record || !record.data) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照数据。");
    const snap = record.data;
    if (!snap.meta || snap.meta.app !== "Cloud-Score") {
      throw new ApiError(400, "INVALID_BACKUP", "非本系统 (Cloud-Score) 的有效快照文件。");
    }
    if (Number(snap.meta.schemaVersion || 1) > APP_SCHEMA_VERSION) {
      throw new ApiError(503, "SCHEMA_TOO_NEW", "该快照数据版本高于当前程序支持版本。");
    }
    if (!snap.catalog || typeof snap.catalog !== "object" || !snap.classes || typeof snap.classes !== "object") {
      throw new ApiError(400, "INVALID_BACKUP", "快照内容缺失目录或班级数据。");
    }
    const targetCatalog = validateAndNormalizeCatalogPayload(snap.catalog, "INVALID_BACKUP");
    for (const classId of classIds) {
      if (!Object.hasOwn(targetCatalog.classes || {}, classId)) {
        throw new ApiError(400, "INVALID_RESTORE_BATCH", `快照目录中不包含班级 ${classId}。`);
      }
      const rawClassData = snap.classes[classId];
      if (rawClassData !== undefined && (!rawClassData || typeof rawClassData !== "object" || Array.isArray(rawClassData))) {
        throw new ApiError(400, "INVALID_BACKUP", `快照中班级 ${classId} 数据格式无效。`);
      }
      const fallbackName = targetCatalog.classes[classId]?.name || classId;
      itemsToProcess.push({
        classId,
        migrated: migrateClass(rawClassData || defaultClass(classId, fallbackName), classId, fallbackName),
      });
    }
  } else {
    const rawClasses = body.classes;
    if (!rawClasses || typeof rawClasses !== "object" || Array.isArray(rawClasses)) {
      throw new ApiError(400, "INVALID_RESTORE_BATCH", "恢复批次缺少 classes 对象。");
    }
    const entries = Object.entries(rawClasses);
    if (entries.length < 1 || entries.length > RESTORE_CLASS_BATCH_LIMIT) {
      throw new ApiError(400, "INVALID_RESTORE_BATCH", `单批恢复班级数须为 1–${RESTORE_CLASS_BATCH_LIMIT}。`);
    }
    const classNames = body.classNames && typeof body.classNames === "object" && !Array.isArray(body.classNames)
      ? body.classNames
      : {};
    const seenIds = new Set();
    for (const [rawId, rawClassData] of entries) {
      const classId = normalizeIdentifier(rawId, "班级号");
      if (seenIds.has(classId)) {
        throw new ApiError(400, "INVALID_RESTORE_BATCH", `恢复批次包含重复班级 ${classId}。`);
      }
      seenIds.add(classId);
      if (rawClassData !== undefined && rawClassData !== null && (typeof rawClassData !== "object" || Array.isArray(rawClassData))) {
        throw new ApiError(400, "INVALID_BACKUP", `备份中班级 ${classId} 数据格式无效。`);
      }
      const fallbackName = typeof classNames[classId] === "string" && classNames[classId].trim()
        ? classNames[classId].trim()
        : (typeof rawClassData?.name === "string" && rawClassData.name.trim() ? rawClassData.name.trim() : classId);
      itemsToProcess.push({
        classId,
        migrated: migrateClass(rawClassData || defaultClass(classId, fallbackName), classId, fallbackName),
      });
    }
  }

  // Read existing class revisions in parallel (<= 8 gets) then write in parallel (<= 8 puts)
  const existingEntries = await Promise.all(
    itemsToProcess.map(async (item) => {
      try {
        const rec = await readJsonObject(context.env.R2, classKey(item.classId));
        return rec?.data || null;
      } catch {
        return null;
      }
    }),
  );

  await Promise.all(
    itemsToProcess.map(async (item, index) => {
      applyRestoredClassRevisions(item.migrated, existingEntries[index]);
      await throttleHotObject(existingEntries[index]?.lastWriteAtMs);
      item.migrated.updatedAt = nowIso();
      item.migrated.lastWriteAtMs = Date.now();
      await putObjectWithRetry(context.env.R2, classKey(item.classId), item.migrated, undefined, { errorMessage: "写入班级恢复数据失败，请稍后重试。" });
    }),
  );

  return okResponse({
    writtenClassIds: itemsToProcess.map((item) => item.classId),
  });
}

async function handleAdminRestoreCleanup(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request);
  const phase = String(body.phase || "");

  if (phase === "drafts") {
    const rawIds = Array.isArray(body.classIds) ? body.classIds : [];
    const classIds = [...new Set(rawIds.map((id) => normalizeIdentifier(id, "班级号")))];
    if (classIds.length > 100) {
      throw new ApiError(400, "INVALID_CLEANUP_BATCH", "单次草稿清理班级数过多。");
    }
    const currentCatalogRecord = await loadCatalog(context.env.R2, false);
    const allKnownClassIds = [...new Set([...Object.keys(currentCatalogRecord.data.classes || {}), ...classIds])];
    const deleted = await deleteDraftsForClasses(context.env, classIds, allKnownClassIds);
    return okResponse({
      phase: "drafts",
      deletedDraftsCount: deleted.length,
    });
  }

  if (phase === "orphans") {
    const rawIds = Array.isArray(body.classIds) ? body.classIds : [];
    if (rawIds.length < 1 || rawIds.length > RESTORE_ORPHAN_BATCH_LIMIT) {
      throw new ApiError(400, "INVALID_CLEANUP_BATCH", `单批孤立班级清理数量须为 1–${RESTORE_ORPHAN_BATCH_LIMIT}。`);
    }
    const classIds = [...new Set(rawIds.map((id) => normalizeIdentifier(id, "班级号")))];
    const targetClassIds = Array.isArray(body.targetClassIds)
      ? [...new Set(body.targetClassIds.map((id) => normalizeIdentifier(id, "班级号")))]
      : [];
    const targetSet = new Set(targetClassIds);
    for (const cid of classIds) {
      if (targetSet.has(cid)) {
        throw new ApiError(400, "INVALID_CLEANUP_TARGET", `班级 ${cid} 属于恢复目标班级，禁止作为孤立班级清理。`);
      }
    }
    const currentCatalogRecord = await loadCatalog(context.env.R2, false);
    const currentCatalogClasses = currentCatalogRecord.data.classes || {};
    for (const cid of classIds) {
      if (Object.prototype.hasOwnProperty.call(currentCatalogClasses, cid)) {
        throw new ApiError(409, "INVALID_CLEANUP_TARGET", `班级 ${cid} 仍存在于当前系统目录中，请先提交恢复目录后再清理孤立班级。`);
      }
    }
    const allKnownClassIds = [...new Set([...Object.keys(currentCatalogClasses), ...classIds, ...targetClassIds])];
    await Promise.all(
      classIds.map(async (cid) => {
        try {
          await deleteClassAuxiliaryObjects(context.env, cid, { includeDrafts: false, knownClassIds: allKnownClassIds });
        } catch {}
      }),
    );
    return okResponse({
      phase: "orphans",
      cleanedClassIds: classIds,
    });
  }

  throw new ApiError(400, "INVALID_CLEANUP_PHASE", "不支持的恢复清理阶段。");
}

async function handleAdminRestoreCommit(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const expectedCatalogRevision = requireBaseRevision(body.expectedCatalogRevision);

  let rawCatalog;
  let rawAnnouncement = null;
  if (body.snapshotId !== undefined && body.snapshotId !== null && body.snapshotId !== "") {
    const snapshotId = normalizeSnapshotId(body.snapshotId);
    const record = await readJsonObject(context.env.R2, `snapshots/${snapshotId}.json`);
    if (!record || !record.data) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照数据。");
    rawCatalog = record.data.catalog;
    rawAnnouncement = record.data.announcement || null;
  } else {
    rawCatalog = body.catalog;
    rawAnnouncement = body.announcement || null;
  }

  const targetCatalog = validateAndNormalizeCatalogPayload(rawCatalog, "INVALID_BACKUP");
  const currentCatalogRecord = await loadCatalog(context.env.R2, true);
  const currentCatalog = currentCatalogRecord.data;
  if (Number(currentCatalog.revision || 0) !== expectedCatalogRevision) {
    throw new ApiError(409, "RESTORE_CONFLICT", "恢复期间系统目录已被其他操作修改，请刷新后重试。");
  }

  const targetClassIds = Object.keys(targetCatalog.classes || {});
  if (targetClassIds.length > 0 && typeof context.env.R2.list === "function") {
    const existingClassObjects = await listAllR2Objects(context.env.R2, "classes/");
    const existingKeySet = new Set(existingClassObjects.map((o) => o.key));
    const missingClasses = targetClassIds.filter((id) => !existingKeySet.has(classKey(id)));
    if (missingClasses.length > 0) {
      throw new ApiError(409, "RESTORE_INCOMPLETE", `仍有 ${missingClasses.length} 个目标班级数据未落盘，已中止提交。`, { missingClasses });
    }
  }

  targetCatalog.security = mergeRestoredCatalogSecurity(currentCatalog, targetCatalog);
  targetCatalog.revision = Math.max(Number(currentCatalog.revision || 0), Number(targetCatalog.revision || 0)) + 1;
  await throttleHotObject(currentCatalog.lastWriteAtMs);
  targetCatalog.updatedAt = nowIso();
  targetCatalog.lastWriteAtMs = Date.now();
  const catalogCondition = currentCatalogRecord.etag
    ? { etagMatches: currentCatalogRecord.etag }
    : new Headers({ "If-None-Match": "*" });
  const written = await putObjectWithRetry(context.env.R2, CATALOG_KEY, targetCatalog, catalogCondition, { errorMessage: "提交恢复目录失败，请稍后重试。" });
  if (!written) {
    throw new ApiError(409, "RESTORE_CONFLICT", "恢复提交时目录发生并发修改，请刷新后重试。");
  }

  if (body.restoreAnnouncement && rawAnnouncement && typeof rawAnnouncement === "object") {
    try {
      const sanitized = sanitizeAnnouncement(rawAnnouncement);
      await putJsonObject(context.env.R2, ANNOUNCEMENT_KEY, sanitized);
    } catch {}
  }

  return okResponse({
    restored: true,
    summary: {
      classesCount: targetClassIds.length,
      teachersCount: Object.keys(targetCatalog.teachers || {}).length,
      revision: targetCatalog.revision,
      sessionEpoch: targetCatalog.security.sessionEpoch,
    },
  });
}

// --- Full-Site Cross-Account Migration Engine ---

const MIGRATION_EXPORT_BATCH_LIMIT = 8;
const MIGRATION_IMPORT_BATCH_LIMIT = 8;
const MIGRATION_EXPORT_BATCH_MAX = 15;
const MIGRATION_IMPORT_BATCH_MAX = 15;
const MIGRATION_PURGE_BATCH_LIMIT = 50;
const MIGRATION_INLINE_PARSE_MAX_BYTES = 512 * 1024;
const MIGRATION_DELETE_CHUNK_SIZE = 1000;
const PORTABLE_MIGRATION_PREFIXES = ["system/", "snapshots/", "classes/", "drafts/"];

function classifyPortableMigrationKey(key) {
  if (typeof key !== "string" || !key || key.length > 180 || key.includes("..") || key.includes("\\") || key.startsWith("/")) {
    return null;
  }
  if (key === CATALOG_KEY) return { kind: "catalog" };
  if (key === ANNOUNCEMENT_KEY) return { kind: "announcement" };
  if (key === SNAPSHOTS_KEY) return { kind: "admin_snapshots_index" };
  let match = /^snapshots\/(snap_[A-Za-z0-9_-]{3,80})\.json$/.exec(key);
  if (match) return { kind: "admin_snapshot", snapshotId: match[1] };
  match = /^classes\/snapshots\/([a-z0-9][a-z0-9_-]{0,31})_(snap_[A-Za-z0-9_-]{3,80})\.json$/.exec(key);
  if (match && !RESERVED_OBJECT_KEYS.has(match[1])) {
    return { kind: "class_snapshot", classId: match[1], snapshotId: match[2] };
  }
  match = /^classes\/([a-z0-9][a-z0-9_-]{0,31})_snapshots\.json$/.exec(key);
  if (match && !RESERVED_OBJECT_KEYS.has(match[1])) {
    return { kind: "class_snapshots_index", classId: match[1] };
  }
  match = /^classes\/([a-z0-9][a-z0-9_-]{0,31})\.json$/.exec(key);
  if (match && !RESERVED_OBJECT_KEYS.has(match[1]) && !key.endsWith("_snapshots.json")) {
    return { kind: "class", classId: match[1] };
  }
  match = /^drafts\/([a-z0-9][a-z0-9_-]{0,31})\/([a-z0-9][a-z0-9_-]{0,31})\.json$/.exec(key);
  if (match && !RESERVED_OBJECT_KEYS.has(match[1]) && !RESERVED_OBJECT_KEYS.has(match[2])) {
    return { kind: "draft", classId: match[1], username: match[2], legacy: false };
  }
  const legacyDraftMatch = /^drafts\/([a-z0-9][a-z0-9_-]{2,64})\.json$/.exec(key);
  if (legacyDraftMatch) {
    const stem = legacyDraftMatch[1];
    for (let idx = stem.indexOf("_"); idx !== -1; idx = stem.indexOf("_", idx + 1)) {
      const left = stem.slice(0, idx);
      const right = stem.slice(idx + 1);
      if (ID_PATTERN.test(left) && ID_PATTERN.test(right) && !RESERVED_OBJECT_KEYS.has(left) && !RESERVED_OBJECT_KEYS.has(right)) {
        return { kind: "draft", classId: left, username: right, legacy: true };
      }
    }
  }
  return null;
}

function isPortableMigrationKey(key) {
  return classifyPortableMigrationKey(key) !== null;
}

function isEphemeralRuntimeKey(key) {
  return typeof key === "string" && /^(?:sessions|captchas|captchas_rl|guards)\/[A-Za-z0-9_-]{3,128}\.json$/.test(key);
}

function isPurgeableMigrationKey(key, selfTokenHash) {
  if (key === CATALOG_KEY) return false;
  if (isPortableMigrationKey(key)) return true;
  if (!isEphemeralRuntimeKey(key)) return false;
  if (selfTokenHash && key === `sessions/${selfTokenHash}.json`) return false;
  return true;
}

async function listAllR2Objects(bucket, prefix = "", options = {}) {
  const maxObjects = Number.isInteger(options?.maxObjects) && options.maxObjects > 0 ? options.maxObjects : Infinity;
  const maxPages = Number.isInteger(options?.maxPages) && options.maxPages > 0 ? options.maxPages : Infinity;
  const collected = [];
  let cursor;
  let pages = 0;
  let stoppedEarly = false;
  do {
    const remainingCapacity = Number.isFinite(maxObjects) ? Math.max(1, maxObjects - collected.length) : 1000;
    const limit = Math.min(1000, remainingCapacity);
    const listing = await bucket.list({ prefix, limit, ...(cursor ? { cursor } : {}) });
    pages += 1;
    for (const item of (listing?.objects || [])) {
      if (collected.length >= maxObjects) {
        stoppedEarly = true;
        break;
      }
      collected.push(item);
    }
    cursor = listing?.truncated ? listing.cursor : undefined;
    if (collected.length >= maxObjects || pages >= maxPages) {
      if (cursor) stoppedEarly = true;
      break;
    }
  } while (cursor);
  if (options?.meta && typeof options.meta === "object") {
    options.meta.truncated = stoppedEarly;
    options.meta.pages = pages;
  }
  return collected;
}

async function listPortableR2Objects(bucket) {
  const groups = await Promise.all(PORTABLE_MIGRATION_PREFIXES.map((prefix) => listAllR2Objects(bucket, prefix)));
  const deduped = new Map();
  for (const group of groups) {
    for (const item of group) {
      if (item && typeof item.key === "string") deduped.set(item.key, item);
    }
  }
  return [...deduped.values()].sort((a, b) => a.key.localeCompare(b.key));
}

async function deleteR2KeysBatch(bucket, keys) {
  const unique = [...new Set((keys || []).filter((k) => typeof k === "string" && k))];
  const deleted = [];
  for (let i = 0; i < unique.length; i += MIGRATION_DELETE_CHUNK_SIZE) {
    const chunk = unique.slice(i, i + MIGRATION_DELETE_CHUNK_SIZE);
    if (chunk.length === 1) {
      try {
        await bucket.delete(chunk[0]);
        deleted.push(chunk[0]);
      } catch {}
      continue;
    }
    try {
      await bucket.delete(chunk);
      deleted.push(...chunk);
    } catch {
      for (const key of chunk) {
        try {
          await bucket.delete(key);
          deleted.push(key);
        } catch {}
      }
    }
  }
  return deleted;
}

function encodeMigrationFrames(entries) {
  const parts = [];
  let totalLength = 0;
  for (const entry of entries) {
    const payload = entry.bytes instanceof Uint8Array ? entry.bytes : new Uint8Array(0);
    const headerObj = {
      type: entry.type || "object",
      key: entry.key,
      ...(entry.sha256 ? { sha256: entry.sha256 } : {}),
      byteLength: payload.byteLength,
    };
    const headerBytes = encoder.encode(`${JSON.stringify(headerObj)}\n`);
    parts.push(headerBytes);
    totalLength += headerBytes.byteLength;
    if (payload.byteLength > 0) {
      parts.push(payload);
      totalLength += payload.byteLength;
    }
  }
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

function decodeMigrationFrames(bytes, maxFrames = MIGRATION_IMPORT_BATCH_MAX) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new ApiError(400, "INVALID_MIGRATION_BATCH", "二进制迁移批次内容为空。");
  }
  const frames = [];
  const seenKeys = new Set();
  let offset = 0;
  while (offset < bytes.byteLength) {
    if (frames.length >= maxFrames) {
      throw new ApiError(400, "INVALID_MIGRATION_BATCH", `单批写入对象数量须为 1–${maxFrames}。`);
    }
    const nlIndex = bytes.indexOf(0x0a, offset);
    if (nlIndex === -1) {
      throw new ApiError(400, "INVALID_MIGRATION_BATCH", "迁移帧头缺少分隔符。");
    }
    let meta;
    try {
      meta = JSON.parse(utf8Decoder.decode(bytes.subarray(offset, nlIndex)));
    } catch {
      throw new ApiError(400, "INVALID_MIGRATION_BATCH", "迁移帧头 JSON 无效。");
    }
    offset = nlIndex + 1;
    const byteLength = Number(meta?.byteLength);
    if (!meta || typeof meta.key !== "string" || !Number.isInteger(byteLength) || byteLength < 0 || offset + byteLength > bytes.byteLength) {
      throw new ApiError(400, "INVALID_MIGRATION_BATCH", `迁移帧长度无效（${meta?.key || "unknown"}）。`);
    }
    if (seenKeys.has(meta.key)) {
      throw new ApiError(400, "INVALID_MIGRATION_BATCH", `同一批次包含重复对象键：${meta.key}`);
    }
    seenKeys.add(meta.key);
    const payloadBytes = bytes.subarray(offset, offset + byteLength);
    offset += byteLength;
    frames.push({ meta, payloadBytes });
  }
  if (frames.length === 0) {
    throw new ApiError(400, "INVALID_MIGRATION_BATCH", `单批写入对象数量须为 1–${maxFrames}。`);
  }
  return frames;
}

function isJsonWhitespaceByte(byte) {
  return byte === 0x20 || byte === 0x09 || byte === 0x0a || byte === 0x0d;
}

function assertLooksLikeJsonObjectBytes(bytes, key, classified = null) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2) {
    throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `对象 ${key} 内容格式无效。`);
  }
  let start = 0;
  while (start < bytes.byteLength && isJsonWhitespaceByte(bytes[start])) start += 1;
  let end = bytes.byteLength - 1;
  while (end >= start && isJsonWhitespaceByte(bytes[end])) end -= 1;
  if (start >= end || bytes[start] !== 0x7b || bytes[end] !== 0x7d) {
    throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `对象 ${key} 不是有效 JSON 对象。`);
  }
  let text;
  try {
    text = utf8Decoder.decode(bytes);
  } catch {
    throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `对象 ${key} 不是有效 UTF-8 编码。`);
  }
  if (classified?.kind === "admin_snapshot") {
    if (!text.includes('"meta"') || !text.includes('"catalog"') || !text.includes('"classes"')) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `全局快照文件 ${key} 缺少必要字段。`);
    }
  } else if (classified?.kind === "class_snapshot") {
    if (!text.includes('"meta"') || !text.includes('"class"')) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `班级快照文件 ${key} 缺少必要字段。`);
    }
  }
}

function canonicalJsonString(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map((item) => (item === undefined ? "null" : canonicalJsonString(item))).join(",") + "]";
  }
  const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
  return "{" + keys.map((key) => JSON.stringify(key) + ":" + canonicalJsonString(value[key])).join(",") + "}";
}

async function sha256Hex(value) {
  return bytesToHex(await sha256Bytes(value));
}

async function getMasterKeyFingerprint(keyHex) {
  if (typeof keyHex !== "string" || !/^[0-9a-fA-F]{64}$/.test(keyHex)) return null;
  return (await sha256Hex(keyHex.toLowerCase())).slice(0, 8);
}

function summarizeSiteObjects(objects, catalogData, announcementData) {
  const catalog = catalogData ? migrateCatalog(catalogData) : null;
  const classEntries = Object.values(catalog?.classes || {});
  const teacherEntries = Object.values(catalog?.teachers || {});
  const classesCount = classEntries.filter((item) => item?.active !== false).length;
  const archivedClassesCount = classEntries.filter((item) => item?.active === false).length;
  const teachersCount = teacherEntries.length;
  const activeTeachersCount = teacherEntries.filter((item) => item?.active !== false).length;

  let adminSnapshotsCount = 0;
  let classSnapshotsCount = 0;
  let draftsCount = 0;
  let classFilesCount = 0;
  let portableObjectsCount = 0;
  let totalBytes = 0;

  for (const obj of objects) {
    const classified = classifyPortableMigrationKey(obj.key);
    if (!classified) continue;
    portableObjectsCount += 1;
    totalBytes += Number(obj.size || 0);
    if (classified.kind === "admin_snapshot") adminSnapshotsCount += 1;
    else if (classified.kind === "class_snapshot") classSnapshotsCount += 1;
    else if (classified.kind === "draft") draftsCount += 1;
    else if (classified.kind === "class") classFilesCount += 1;
  }

  const backupMasterKey = catalog?.security?.backupMasterKey || "";
  const hasBackupMasterKey = /^[0-9a-fA-F]{64}$/.test(backupMasterKey);
  const hasAnnouncementContent = Boolean(
    announcementData && (announcementData.enabled || announcementData.notice || (announcementData.changelog || []).length > 0)
  );
  const isEmpty =
    classEntries.length === 0 &&
    classFilesCount === 0 &&
    teachersCount === 0 &&
    adminSnapshotsCount === 0 &&
    classSnapshotsCount === 0 &&
    draftsCount === 0 &&
    !hasBackupMasterKey &&
    !hasAnnouncementContent;

  return {
    isEmpty,
    classesCount,
    archivedClassesCount,
    classFilesCount,
    teachersCount,
    activeTeachersCount,
    adminSnapshotsCount,
    classSnapshotsCount,
    draftsCount,
    hasBackupMasterKey,
    hasAnnouncementContent,
    portableObjectsCount,
    totalBytes,
    catalogRevision: Number(catalog?.revision || 0),
    updatedAt: catalog?.updatedAt || "",
  };
}

function validateDraftItems(items, errorCode = "INVALID_DRAFT_ITEMS") {
  if (!Array.isArray(items)) {
    throw new ApiError(400, errorCode, "草稿修改项必须为数组。");
  }
  if (items.length > 500) {
    throw new ApiError(400, errorCode, "草稿修改项不能超过 500 项。");
  }
  const normalized = [];
  for (const entry of items) {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new ApiError(400, errorCode, "草稿修改项条目格式无效。");
    }
    const [itemKey, itemVal] = entry;
    if (typeof itemKey !== "string" || !itemKey.trim() || itemKey.length > 200) {
      throw new ApiError(400, errorCode, "草稿单元格键无效。");
    }
    if (
      RESERVED_OBJECT_KEYS.has(itemKey.toLowerCase()) ||
      itemKey.split(":").some((segment) => RESERVED_OBJECT_KEYS.has(segment.toLowerCase()))
    ) {
      throw new ApiError(400, errorCode, "草稿单元格键包含保留关键字。");
    }
    if (!itemVal || typeof itemVal !== "object" || Array.isArray(itemVal)) {
      throw new ApiError(400, errorCode, "草稿单元格值格式无效。");
    }
    if (typeof itemVal.text !== "string" || itemVal.text.length > MAX_CELL_LENGTH) {
      throw new ApiError(400, errorCode, `草稿单元格文本无效或超过 ${MAX_CELL_LENGTH} 字符。`);
    }
    const baseRev = itemVal.baseCellRevision;
    if (!Number.isInteger(baseRev) || baseRev < 0) {
      throw new ApiError(400, errorCode, "草稿单元格基础版本号无效。");
    }
    normalized.push([itemKey, { text: itemVal.text, baseCellRevision: baseRev }]);
  }
  return normalized;
}

function sanitizeSnapshotIndexEntries(rawSnapshots, expectedClassId = null) {
  const result = [];
  const seenIds = new Set();
  for (const item of rawSnapshots) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rawId = typeof item.id === "string" ? item.id.trim() : "";
    if (!/^snap_[A-Za-z0-9_-]{3,80}$/.test(rawId) || seenIds.has(rawId)) continue;
    if (expectedClassId && item.classId !== undefined && item.classId !== expectedClassId) continue;
    seenIds.add(rawId);
    result.push({ ...item, id: rawId, ...(expectedClassId ? { classId: expectedClassId } : {}) });
  }
  return result;
}

function validatePortableObjectForImport(key, classified, rawData) {
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
    throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `对象 ${key} 内容格式无效。`);
  }
  if (classified.kind === "announcement") {
    return sanitizeAnnouncement(rawData);
  }
  if (classified.kind === "admin_snapshots_index") {
    if (!Array.isArray(rawData.snapshots)) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `全局快照索引 ${key} 格式无效。`);
    }
    return {
      schemaVersion: 1,
      updatedAt: typeof rawData.updatedAt === "string" ? rawData.updatedAt : nowIso(),
      snapshots: sanitizeSnapshotIndexEntries(rawData.snapshots, null),
    };
  }
  if (classified.kind === "admin_snapshot") {
    if (rawData.meta?.app !== "Cloud-Score" || !rawData.catalog || !rawData.classes) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `全局快照文件 ${key} 格式无效。`);
    }
    return rawData;
  }
  if (classified.kind === "class") {
    const classId = normalizeIdentifier(classified.classId, "班级号");
    if (rawData.classId && normalizeIdentifier(rawData.classId, "班级号") !== classId) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `班级对象 ${key} 的 classId 不匹配。`);
    }
    return migrateClass(rawData, classId, rawData.name || classId);
  }
  if (classified.kind === "class_snapshots_index") {
    const classId = normalizeIdentifier(classified.classId, "班级号");
    if (!Array.isArray(rawData.snapshots)) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `班级快照索引 ${key} 格式无效。`);
    }
    return {
      schemaVersion: 1,
      classId,
      updatedAt: typeof rawData.updatedAt === "string" ? rawData.updatedAt : nowIso(),
      snapshots: sanitizeSnapshotIndexEntries(rawData.snapshots, classId),
    };
  }
  if (classified.kind === "class_snapshot") {
    if (rawData.meta?.app !== "Cloud-Score" || !rawData.class) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `班级快照文件 ${key} 格式无效。`);
    }
    return rawData;
  }
  if (classified.kind === "draft") {
    if (!Array.isArray(rawData.items) || !rawData.classId || !rawData.username) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `草稿对象 ${key} 格式无效。`);
    }
    const normClassId = normalizeIdentifier(rawData.classId, "班级号");
    const normUsername = normalizeIdentifier(rawData.username, "账号");
    if (key !== draftKey(normClassId, normUsername) && key !== legacyDraftKey(normClassId, normUsername)) {
      throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `草稿对象 ${key} 与内部归属标识不匹配。`);
    }
    const items = validateDraftItems(rawData.items, "INVALID_MIGRATION_OBJECT");
    if (rawData.periodId !== undefined && rawData.periodId !== null && rawData.periodId !== "") {
      if (typeof rawData.periodId !== "string" || rawData.periodId.length > 64 || RESERVED_OBJECT_KEYS.has(rawData.periodId.toLowerCase())) {
        throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `草稿对象 ${key} 的期次标识无效。`);
      }
    }
    return {
      classId: normClassId,
      username: normUsername,
      periodId: (typeof rawData.periodId === "string" && rawData.periodId) ? rawData.periodId : null,
      revision: Number.isInteger(Number(rawData.revision)) && Number(rawData.revision) >= 0 ? Number(rawData.revision) : 0,
      structureRevision: Number.isInteger(Number(rawData.structureRevision)) && Number(rawData.structureRevision) >= 0 ? Number(rawData.structureRevision) : 0,
      items,
      updatedAt: typeof rawData.updatedAt === "string" && rawData.updatedAt.trim() ? rawData.updatedAt : nowIso(),
    };
  }
  throw new ApiError(400, "INVALID_MIGRATION_KEY", `不支持导入的迁移键：${key}`);
}

function validateAndNormalizeCatalogPayload(rawCatalog, errorCode = "INVALID_MIGRATION_CATALOG") {
  if (!rawCatalog || typeof rawCatalog !== "object" || Array.isArray(rawCatalog)) {
    throw new ApiError(400, errorCode, "系统目录 system/catalog.json 格式无效。");
  }
  if (Number(rawCatalog.schemaVersion || 1) > APP_SCHEMA_VERSION) {
    throw new ApiError(503, "SCHEMA_TOO_NEW", "目录数据版本高于当前程序支持版本。");
  }
  let normalizedRevision = rawCatalog.revision;
  if (rawCatalog.revision !== undefined) {
    const parsedRevision = Number(rawCatalog.revision);
    if (typeof rawCatalog.revision === "boolean" || rawCatalog.revision === null || rawCatalog.revision === "" || !Number.isSafeInteger(parsedRevision) || parsedRevision < 0) {
      throw new ApiError(400, errorCode, "目录版本号 (revision) 格式无效。");
    }
    normalizedRevision = parsedRevision;
  }
  if (rawCatalog.security !== undefined && (!rawCatalog.security || typeof rawCatalog.security !== "object" || Array.isArray(rawCatalog.security))) {
    throw new ApiError(400, errorCode, "目录安全配置段格式无效。");
  }
  const security = rawCatalog.security ? { ...rawCatalog.security } : {};
  if (security.backupMasterKey !== undefined) {
    if (typeof security.backupMasterKey !== "string" || !/^[0-9a-fA-F]{64}$/.test(security.backupMasterKey)) {
      throw new ApiError(400, errorCode, "目录中的加密根密钥 (backupMasterKey) 格式无效。");
    }
    security.backupMasterKey = security.backupMasterKey.toLowerCase();
  }
  if (security.sessionEpoch !== undefined) {
    const parsedEpoch = Number(security.sessionEpoch);
    if (typeof security.sessionEpoch === "boolean" || security.sessionEpoch === null || security.sessionEpoch === "" || !Number.isSafeInteger(parsedEpoch) || parsedEpoch < 0) {
      throw new ApiError(400, errorCode, "目录中的会话纪元 (sessionEpoch) 格式无效。");
    }
    security.sessionEpoch = parsedEpoch;
  }

  const normalizedTeachers = {};
  if (rawCatalog.teachers && typeof rawCatalog.teachers === "object" && !Array.isArray(rawCatalog.teachers)) {
    for (const [key, teacher] of Object.entries(rawCatalog.teachers)) {
      const username = normalizeIdentifier(key, "教师账号");
      if (username === "admin") {
        throw new ApiError(400, errorCode, "教师目录中不得包含保留账号 admin。");
      }
      if (Object.prototype.hasOwnProperty.call(normalizedTeachers, username)) {
        throw new ApiError(400, errorCode, `教师目录包含重复账号：${username}`);
      }
      if (!teacher || typeof teacher !== "object" || Array.isArray(teacher)) {
        throw new ApiError(400, errorCode, `教师 ${username} 记录格式无效。`);
      }
      if (teacher.uid !== undefined && teacher.uid !== null && (typeof teacher.uid !== "string" || teacher.uid.length > 64)) {
        throw new ApiError(400, errorCode, `教师 ${username} 的唯一标识 (uid) 格式无效。`);
      }
      const pwd = teacher.password;
      if (!pwd || typeof pwd !== "object" || Array.isArray(pwd) || typeof pwd.hash !== "string" || !pwd.hash || typeof pwd.salt !== "string" || !pwd.salt) {
        throw new ApiError(400, errorCode, `教师 ${username} 的密码哈希记录无效。`);
      }
      if (pwd.iterations !== undefined) {
        const iters = Number(pwd.iterations);
        if (typeof pwd.iterations === "boolean" || pwd.iterations === null || pwd.iterations === "" || !Number.isSafeInteger(iters) || iters < 50_000 || iters > PBKDF2_ITERATIONS) {
          throw new ApiError(400, errorCode, `教师 ${username} 的密码迭代次数无效。`);
        }
      }
      let classIds = [];
      if (teacher.classIds !== undefined) {
        if (!Array.isArray(teacher.classIds)) {
          throw new ApiError(400, errorCode, `教师 ${username} 的班级绑定格式无效。`);
        }
        classIds = [...new Set(teacher.classIds.map((cid) => normalizeIdentifier(cid, "班级号")))];
      }
      normalizedTeachers[username] = {
        ...teacher,
        username,
        classIds,
      };
    }
  } else if (rawCatalog.teachers !== undefined) {
    throw new ApiError(400, errorCode, "目录教师列表格式无效。");
  }

  const normalizedClasses = {};
  if (rawCatalog.classes && typeof rawCatalog.classes === "object" && !Array.isArray(rawCatalog.classes)) {
    for (const [key, item] of Object.entries(rawCatalog.classes)) {
      const classId = normalizeIdentifier(key, "班级号");
      if (classId.endsWith("_snapshots")) {
        throw new ApiError(400, "INVALID_CLASS_ID", "班级号不能以 _snapshots 结尾。");
      }
      if (Object.prototype.hasOwnProperty.call(normalizedClasses, classId)) {
        throw new ApiError(400, errorCode, `目录包含重复的班级号：${classId}`);
      }
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new ApiError(400, errorCode, `班级 ${classId} 元数据无效。`);
      }
      if (typeof item.name !== "string") {
        throw new ApiError(400, errorCode, `班级 ${classId} 名称格式无效。`);
      }
      const className = cleanLabel(item.name, "班级名称", 60);
      normalizedClasses[classId] = {
        ...item,
        id: classId,
        name: className,
      };
    }
    if (Object.keys(normalizedClasses).length > MAX_TOTAL_CLASSES) {
      throw new ApiError(400, errorCode, `目录班级总数（含已归档）不能超过 ${MAX_TOTAL_CLASSES} 个。`);
    }
  } else if (rawCatalog.classes !== undefined) {
    throw new ApiError(400, errorCode, "目录班级列表格式无效。");
  }

  return migrateCatalog({
    ...rawCatalog,
    ...(normalizedRevision !== undefined ? { revision: normalizedRevision } : {}),
    security,
    teachers: normalizedTeachers,
    classes: normalizedClasses,
  });
}

function validateAndBuildMigrationCatalog(rawCatalog, targetWasEmpty, expectedTargetRevision) {
  const migrated = validateAndNormalizeCatalogPayload(rawCatalog, "INVALID_MIGRATION_CATALOG");
  const incomingRevision = Number.isInteger(Number(rawCatalog.revision)) && Number(rawCatalog.revision) >= 0 ? Number(rawCatalog.revision) : 0;
  migrated.revision = targetWasEmpty ? incomingRevision : Math.max(incomingRevision, Number(expectedTargetRevision || 0) + 1);
  migrated.lastWriteAtMs = Date.now();
  migrated.updatedAt = rawCatalog.updatedAt || nowIso();
  return migrated;
}

async function handleAdminMigrationStatusGet(context) {
  await authenticate(context.env, context.request, "admin");
  const [objects, catalogRec, announcementRec] = await Promise.all([
    listPortableR2Objects(context.env.R2),
    readJsonObject(context.env.R2, CATALOG_KEY),
    readJsonObject(context.env.R2, ANNOUNCEMENT_KEY),
  ]);
  const summary = summarizeSiteObjects(objects, catalogRec?.data || null, announcementRec?.data || null);
  const masterKeyFingerprint = await getMasterKeyFingerprint(catalogRec?.data?.security?.backupMasterKey);
  return okResponse({
    status: {
      ...summary,
      masterKeyFingerprint,
    },
  });
}

async function handleAdminMigrationExportInit(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);

  const { keyHex, catalogRecord } = await getOrInitBackupMasterKey(context.env);
  const [objects, announcementRec] = await Promise.all([
    listPortableR2Objects(context.env.R2),
    readJsonObject(context.env.R2, ANNOUNCEMENT_KEY),
  ]);

  const manifestItems = [];
  for (const obj of objects) {
    if (!isPortableMigrationKey(obj.key)) continue;
    manifestItems.push({
      key: obj.key,
      sizeBytes: Number(obj.size || 0),
    });
  }
  if (!manifestItems.some((item) => item.key === CATALOG_KEY)) {
    const catalogBytes = encoder.encode(JSON.stringify(catalogRecord.data)).byteLength;
    manifestItems.push({ key: CATALOG_KEY, sizeBytes: catalogBytes });
  }
  manifestItems.sort((a, b) => a.key.localeCompare(b.key));

  const summary = summarizeSiteObjects(objects, catalogRecord.data, announcementRec?.data || null);
  const masterKeyFingerprint = await getMasterKeyFingerprint(keyHex);
  return okResponse({
    summary,
    masterKeyFingerprint,
    manifest: manifestItems,
    batchLimit: MIGRATION_EXPORT_BATCH_LIMIT,
  });
}

async function handleAdminMigrationExportBatch(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request);
  const keys = Array.isArray(body.keys) ? [...new Set(body.keys)] : null;
  if (!keys || keys.length === 0 || keys.length > MIGRATION_EXPORT_BATCH_MAX) {
    throw new ApiError(400, "INVALID_MIGRATION_BATCH", `单批拉取键数量须为 1–${MIGRATION_EXPORT_BATCH_MAX}。`);
  }

  const useFramed = body.format === "framed";
  const now = Date.now();

  if (useFramed) {
    const frames = [];
    for (const key of keys) {
      const classified = classifyPortableMigrationKey(key);
      if (!classified) {
        throw new ApiError(400, "INVALID_MIGRATION_KEY", `非法迁移对象键：${String(key)}`);
      }
      const r2Obj = await context.env.R2.get(key);
      if (!r2Obj) {
        frames.push({ type: "missing", key });
        continue;
      }
      const rawBytes = typeof r2Obj.arrayBuffer === "function"
        ? new Uint8Array(await r2Obj.arrayBuffer())
        : encoder.encode(await r2Obj.text());
      if (classified.kind === "draft") {
        let draftObj;
        try {
          draftObj = JSON.parse(utf8Decoder.decode(rawBytes));
        } catch {
          throw new ApiError(500, "CORRUPT_DATA", `R2 对象 ${key} 不是有效 JSON。`);
        }
        const updatedAtMs = draftObj?.updatedAt ? new Date(draftObj.updatedAt).getTime() : 0;
        if (!updatedAtMs || now - updatedAtMs > DRAFT_EXPIRY_MS) {
          frames.push({ type: "skipped", key });
          continue;
        }
      }
      frames.push({
        type: "object",
        key,
        sha256: await sha256Hex(rawBytes),
        bytes: rawBytes,
      });
    }
    return binaryResponse(encodeMigrationFrames(frames), 200, { "X-Migration-Format": "framed-v1" });
  }

  const objects = {};
  const digests = {};
  const skippedExpiredKeys = [];
  const missingKeys = [];

  for (const key of keys) {
    const classified = classifyPortableMigrationKey(key);
    if (!classified) {
      throw new ApiError(400, "INVALID_MIGRATION_KEY", `非法迁移对象键：${String(key)}`);
    }
    const record = await readJsonObject(context.env.R2, key);
    if (!record) {
      missingKeys.push(key);
      continue;
    }
    if (classified.kind === "draft") {
      const updatedAtMs = record.data?.updatedAt ? new Date(record.data.updatedAt).getTime() : 0;
      if (!updatedAtMs || now - updatedAtMs > DRAFT_EXPIRY_MS) {
        skippedExpiredKeys.push(key);
        continue;
      }
    }
    objects[key] = record.data;
    digests[key] = {
      sha256: await sha256Hex(canonicalJsonString(record.data)),
      sizeBytes: encoder.encode(JSON.stringify(record.data)).byteLength,
    };
  }

  return okResponse({
    objects,
    digests,
    skippedExpiredKeys,
    missingKeys,
  });
}

async function handleAdminMigrationImportPrepare(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const manifestKeysRaw = Array.isArray(body.manifestKeys) ? [...new Set(body.manifestKeys)] : null;
  if (!manifestKeysRaw || manifestKeysRaw.length === 0 || !manifestKeysRaw.includes(CATALOG_KEY)) {
    throw new ApiError(400, "INVALID_MIGRATION_MANIFEST", "迁移清单无效或缺少核心目录 system/catalog.json。");
  }
  for (const key of manifestKeysRaw) {
    if (!isPortableMigrationKey(key)) {
      throw new ApiError(400, "INVALID_MIGRATION_KEY", `迁移清单包含非法对象键：${String(key)}`);
    }
  }
  const manifestSet = new Set(manifestKeysRaw);
  const allowOverwriteNonEmpty = Boolean(body.allowOverwriteNonEmpty);

  const [existingObjects, catalogRec, announcementRec] = await Promise.all([
    listAllR2Objects(context.env.R2, ""),
    readJsonObject(context.env.R2, CATALOG_KEY),
    readJsonObject(context.env.R2, ANNOUNCEMENT_KEY),
  ]);

  const targetSummary = summarizeSiteObjects(existingObjects, catalogRec?.data || null, announcementRec?.data || null);
  if (!targetSummary.isEmpty && !allowOverwriteNonEmpty) {
    throw new ApiError(409, "TARGET_NOT_EMPTY", "目标 R2 桶已有站点数据，需要显式确认镜像覆盖。", { targetSummary });
  }

  const ephemeralKeys = [];
  const orphanKeys = [];
  for (const obj of existingObjects) {
    if (isEphemeralRuntimeKey(obj.key)) {
      if (obj.key !== `sessions/${auth.tokenHash}.json`) ephemeralKeys.push(obj.key);
    } else if (isPortableMigrationKey(obj.key) && obj.key !== CATALOG_KEY && !manifestSet.has(obj.key)) {
      orphanKeys.push(obj.key);
    }
  }

  const inlinePurgeCount = Math.min(MIGRATION_PURGE_BATCH_LIMIT, ephemeralKeys.length);
  await deleteR2KeysBatch(context.env.R2, ephemeralKeys.slice(0, inlinePurgeCount));

  return okResponse({
    targetWasEmpty: targetSummary.isEmpty,
    targetSummary,
    expectedTargetRevision: Number(catalogRec?.data?.revision || 0),
    prePurgeKeys: ephemeralKeys.slice(inlinePurgeCount),
    postPurgeKeys: orphanKeys,
    purgeBatchLimit: MIGRATION_PURGE_BATCH_LIMIT,
    importBatchLimit: MIGRATION_IMPORT_BATCH_LIMIT,
  });
}

async function handleAdminMigrationImportBatch(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const contentType = (context.request.headers.get("content-type") || "").split(";", 1)[0].trim().toLowerCase();

  if (contentType === "application/octet-stream") {
    const rawBody = await readRequestBinary(context.request, MAX_BACKUP_BODY_BYTES);
    const frames = decodeMigrationFrames(rawBody, MIGRATION_IMPORT_BATCH_MAX);
    const writtenKeys = [];

    for (const { meta, payloadBytes } of frames) {
      if (meta.type !== undefined && meta.type !== "object") {
        throw new ApiError(400, "INVALID_MIGRATION_BATCH", `不支持的迁移帧类型：${String(meta.type)}`);
      }
      const key = meta.key;
      if (key === CATALOG_KEY) {
        throw new ApiError(400, "INVALID_MIGRATION_BATCH", "system/catalog.json 必须留待最终原子提交阶段写入。");
      }
      const classified = classifyPortableMigrationKey(key);
      if (!classified) {
        throw new ApiError(400, "INVALID_MIGRATION_KEY", `不允许写入迁移键：${String(key)}`);
      }
      const actualSha = await sha256Hex(payloadBytes);
      if (typeof meta.sha256 !== "string" || meta.sha256.toLowerCase() !== actualSha) {
        throw new ApiError(400, "INVALID_MIGRATION_CHECKSUM", `对象 ${key} 传输 SHA-256 校验失败。`);
      }

      const allowRawSingle = (
        frames.length === 1 &&
        payloadBytes.byteLength > MIGRATION_INLINE_PARSE_MAX_BYTES &&
        (classified.kind === "admin_snapshot" || classified.kind === "class_snapshot")
      );
      if (allowRawSingle) {
        assertLooksLikeJsonObjectBytes(payloadBytes, key, classified);
        await putRawJsonBytes(context.env.R2, key, payloadBytes);
        writtenKeys.push(key);
        continue;
      }

      let rawData;
      try {
        rawData = JSON.parse(utf8Decoder.decode(payloadBytes));
      } catch {
        throw new ApiError(400, "INVALID_MIGRATION_OBJECT", `对象 ${key} 内容格式无效。`);
      }
      const normalized = validatePortableObjectForImport(key, classified, rawData);
      if (classified.kind === "admin_snapshot" || classified.kind === "class_snapshot") {
        await putRawJsonBytes(context.env.R2, key, payloadBytes);
      } else {
        await putJsonObject(context.env.R2, key, normalized);
      }
      writtenKeys.push(key);
    }

    return okResponse({ writtenKeys });
  }

  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const entries = body.objects && typeof body.objects === "object" && !Array.isArray(body.objects)
    ? Object.entries(body.objects)
    : null;
  if (!entries || entries.length === 0 || entries.length > MIGRATION_IMPORT_BATCH_MAX) {
    throw new ApiError(400, "INVALID_MIGRATION_BATCH", `单批写入对象数量须为 1–${MIGRATION_IMPORT_BATCH_MAX}。`);
  }

  const writtenKeys = [];
  for (const [key, rawData] of entries) {
    if (key === CATALOG_KEY) {
      throw new ApiError(400, "INVALID_MIGRATION_BATCH", "system/catalog.json 必须留待最终原子提交阶段写入。");
    }
    const classified = classifyPortableMigrationKey(key);
    if (!classified) {
      throw new ApiError(400, "INVALID_MIGRATION_KEY", `不允许写入迁移键：${String(key)}`);
    }
    const normalized = validatePortableObjectForImport(key, classified, rawData);
    await putJsonObject(context.env.R2, key, normalized);
    writtenKeys.push(key);
  }

  return okResponse({ writtenKeys });
}

async function handleAdminMigrationImportPurge(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const keys = Array.isArray(body.keys) ? [...new Set(body.keys)] : null;
  if (!keys || keys.length === 0 || keys.length > MIGRATION_PURGE_BATCH_LIMIT) {
    throw new ApiError(400, "INVALID_MIGRATION_BATCH", `单批清理键数量须为 1–${MIGRATION_PURGE_BATCH_LIMIT}。`);
  }

  for (const key of keys) {
    if (!isPurgeableMigrationKey(key, auth.tokenHash)) {
      throw new ApiError(400, "INVALID_MIGRATION_KEY", `不允许在清理阶段删除键：${String(key)}`);
    }
  }
  const deletedKeys = await deleteR2KeysBatch(context.env.R2, keys);
  return okResponse({ deletedKeys });
}

async function handleAdminMigrationImportCommit(context) {
  const auth = await authenticate(context.env, context.request, "admin");
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const manifestKeys = Array.isArray(body.manifestKeys) ? [...new Set(body.manifestKeys)] : null;
  if (!manifestKeys || manifestKeys.length === 0 || !manifestKeys.includes(CATALOG_KEY)) {
    throw new ApiError(400, "INVALID_MIGRATION_MANIFEST", "提交参数缺少有效迁移清单。");
  }
  for (const key of manifestKeys) {
    if (!isPortableMigrationKey(key)) {
      throw new ApiError(400, "INVALID_MIGRATION_KEY", `提交清单包含非法对象键：${String(key)}`);
    }
  }

  const [existingObjects, currentCatalogRec] = await Promise.all([
    listAllR2Objects(context.env.R2, ""),
    readJsonObject(context.env.R2, CATALOG_KEY),
  ]);
  const currentRevision = Number(currentCatalogRec?.data?.revision || 0);
  if (body.expectedTargetRevision !== undefined && Number(body.expectedTargetRevision) !== currentRevision) {
    throw new ApiError(409, "MIGRATION_CONFLICT", "导入期间目标站点目录发生并发变更，请重新验证后提交。");
  }

  const existingSet = new Set(existingObjects.map((obj) => obj.key));
  for (const key of manifestKeys) {
    if (key !== CATALOG_KEY && !existingSet.has(key)) {
      throw new ApiError(409, "MIGRATION_INCOMPLETE", `目标 R2 尚缺少声明对象，无法原子提交：${key}`);
    }
  }

  const curCat = currentCatalogRec?.data;
  const targetCatalogWasEmpty = !curCat || (
    Object.keys(curCat.classes || {}).length === 0 &&
    Object.keys(curCat.teachers || {}).length === 0 &&
    !/^[0-9a-fA-F]{64}$/.test(curCat.security?.backupMasterKey || "")
  );
  const committedCatalog = validateAndBuildMigrationCatalog(body.catalog, targetCatalogWasEmpty, currentRevision);
  for (const classId of Object.keys(committedCatalog.classes || {})) {
    const classKey = `classes/${classId}.json`;
    if (!existingSet.has(classKey)) {
      throw new ApiError(409, "MIGRATION_INCOMPLETE", `目标 R2 尚缺少目录引用的班级数据文件，无法原子提交：${classKey}`);
    }
  }
  if (!targetCatalogWasEmpty) {
    committedCatalog.security = {
      ...(committedCatalog.security || {}),
      sessionEpoch: Math.max(
        Number(committedCatalog.security?.sessionEpoch || 0),
        Number(curCat?.security?.sessionEpoch || 0),
      ) + 1,
    };
  }
  await throttleHotObject(curCat?.lastWriteAtMs);
  committedCatalog.lastWriteAtMs = Date.now();
  const committedCatalogBytes = encoder.encode(JSON.stringify(committedCatalog));
  const catalogCondition = currentCatalogRec
    ? { etagMatches: currentCatalogRec.etag }
    : new Headers({ "If-None-Match": "*" });
  const writtenCatalog = await putObjectWithRetry(context.env.R2, CATALOG_KEY, committedCatalogBytes, catalogCondition, {
    isRawBytes: true,
    errorMessage: "提交迁移目录失败，请稍后重试。",
  });
  if (!writtenCatalog) {
    throw new ApiError(409, "MIGRATION_CONFLICT", "提交目录时目标站点发生并发变更，请重新验证后提交。");
  }

  const strayKeys = [];
  for (const obj of existingObjects) {
    if (strayKeys.length >= MIGRATION_PURGE_BATCH_LIMIT) break;
    if (isEphemeralRuntimeKey(obj.key) && obj.key !== `sessions/${auth.tokenHash}.json`) {
      strayKeys.push(obj.key);
    }
  }
  if (strayKeys.length > 0) {
    await deleteR2KeysBatch(context.env.R2, strayKeys);
  }
  const deletedStraySet = new Set(strayKeys);

  const announcementRec = await readJsonObject(context.env.R2, ANNOUNCEMENT_KEY);
  const finalObjects = [
    ...existingObjects.filter((obj) => obj.key !== CATALOG_KEY && !deletedStraySet.has(obj.key)),
    { key: CATALOG_KEY, size: committedCatalogBytes.byteLength },
  ];
  const finalStatus = summarizeSiteObjects(finalObjects, committedCatalog, announcementRec?.data || null);
  const masterKeyFingerprint = await getMasterKeyFingerprint(committedCatalog.security?.backupMasterKey);

  return okResponse({
    committed: true,
    status: {
      ...finalStatus,
      masterKeyFingerprint,
    },
    message: "全站迁移数据已原子提交完成。",
  });
}

// --- Class-Level Encrypted Backup & Snapshots Engine (v1.12.0) ---

function hexToBytes(hex) {
  const clean = String(hex || "").trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes) {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

async function getOrInitBackupMasterKey(env) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const catalogRecord = await loadCatalog(env.R2, true);
    const catalog = catalogRecord.data;
    const existingKey = catalog?.security?.backupMasterKey;
    if (typeof existingKey === "string" && /^[0-9a-fA-F]{64}$/.test(existingKey)) {
      return { keyHex: existingKey.toLowerCase(), catalogRecord };
    }
    const hex = bytesToHex(randomBytes(32));
    const nextCatalog = {
      ...catalog,
      security: {
        ...(catalog.security || {}),
        backupMasterKey: hex,
      },
      updatedAt: nowIso(),
    };
    await throttleHotObject(catalog.lastWriteAtMs);
    nextCatalog.lastWriteAtMs = Date.now();
    const condition = catalogRecord.etag
      ? { etagMatches: catalogRecord.etag }
      : new Headers({ "If-None-Match": "*" });
    let written = null;
    try {
      written = await putJsonObject(env.R2, CATALOG_KEY, nextCatalog, condition);
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 2) {
        throw new ApiError(503, "R2_WRITE_FAILED", "初始化备份根密钥失败，请稍后重试。");
      }
      await wait(1100 + secureRandomInt(300));
      continue;
    }
    if (written) {
      return {
        keyHex: hex,
        catalogRecord: {
          data: nextCatalog,
          etag: written.etag,
          httpEtag: written.httpEtag || `"${written.etag}"`,
        },
      };
    }
    await wait(100 + secureRandomInt(150));
  }
  const finalRecord = await loadCatalog(env.R2, false);
  const finalKey = finalRecord?.data?.security?.backupMasterKey;
  if (typeof finalKey === "string" && /^[0-9a-fA-F]{64}$/.test(finalKey)) {
    return { keyHex: finalKey.toLowerCase(), catalogRecord: finalRecord };
  }
  throw new ApiError(409, "CATALOG_CONFLICT", "系统目录并发更新中，请稍后重试。");
}

async function deriveClassBackupKey(masterKeyHex, classId) {
  const masterKeyBytes = hexToBytes(masterKeyHex);
  const baseKey = await crypto.subtle.importKey(
    "raw",
    masterKeyBytes,
    "HKDF",
    false,
    ["deriveKey"]
  );
  return await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encoder.encode(String(classId)),
      info: encoder.encode("cloud-score-teacher-backup-v2"),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

function buildClassBackupEnvelopeAad(envelope) {
  return encoder.encode(canonicalJsonString({
    app: envelope.app,
    format: envelope.format,
    type: envelope.type,
    version: envelope.version,
    classId: envelope.classId,
    className: envelope.className,
    createdAt: envelope.createdAt,
    createdBy: envelope.createdBy,
    summary: envelope.summary && typeof envelope.summary === "object" && !Array.isArray(envelope.summary)
      ? envelope.summary
      : {},
  }));
}

async function encryptClassBackupEnvelope(env, classPayload, classId, className, operatorUsername) {
  const { keyHex } = await getOrInitBackupMasterKey(env);
  const derivedKey = await deriveClassBackupKey(keyHex, classId);
  const iv = randomBytes(12);
  const plaintextBytes = encoder.encode(JSON.stringify(classPayload));
  const envelopeMeta = {
    app: "Cloud-Score",
    format: "cloud-score-encrypted-class-backup",
    type: "class_backup_envelope",
    version: 2,
    classId,
    className: className || classId,
    createdAt: nowIso(),
    createdBy: operatorUsername,
    summary: classPayload.meta?.summary || {},
  };
  const aad = buildClassBackupEnvelopeAad(envelopeMeta);
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    derivedKey,
    plaintextBytes
  );

  return {
    ...envelopeMeta,
    iv: bytesToBase64Url(iv),
    ciphertext: bytesToBase64Url(new Uint8Array(ciphertextBuffer)),
  };
}

async function decryptClassBackupEnvelope(env, envelope, expectedClassId) {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
    throw new ApiError(400, "INVALID_BACKUP_FILE", "备份文件格式无效。");
  }
  if (
    envelope.app !== "Cloud-Score" ||
    envelope.format !== "cloud-score-encrypted-class-backup" ||
    envelope.type !== "class_backup_envelope"
  ) {
    throw new ApiError(400, "INVALID_BACKUP_FORMAT", "非本系统有效班级加密备份文件 (.csbak)。");
  }
  if (envelope.version !== 2) {
    throw new ApiError(400, "UNSUPPORTED_BACKUP_VERSION", "备份文件版本已过时或不受支持，请重新导出。");
  }
  if (envelope.classId !== expectedClassId) {
    throw new ApiError(400, "CLASS_ID_MISMATCH", `此备份文件属于班级【${envelope.className || envelope.classId}】，禁止导入到当前班级！`);
  }
  if (
    typeof envelope.className !== "string" ||
    typeof envelope.createdAt !== "string" ||
    typeof envelope.createdBy !== "string" ||
    !envelope.summary ||
    typeof envelope.summary !== "object" ||
    Array.isArray(envelope.summary)
  ) {
    throw new ApiError(400, "INVALID_BACKUP_FORMAT", "备份文件元数据不完整或格式无效。");
  }

  const iv = parseBase64UrlStrict(envelope.iv, 12, 12);
  const ciphertext = parseBase64UrlStrict(envelope.ciphertext, null, 16);

  const { keyHex } = await getOrInitBackupMasterKey(env);
  const derivedKey = await deriveClassBackupKey(keyHex, expectedClassId);
  const aad = buildClassBackupEnvelopeAad(envelope);

  let decryptedBuffer;
  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: aad },
      derivedKey,
      ciphertext
    );
  } catch {
    throw new ApiError(400, "BACKUP_TAMPERED", "备份文件解密失败！文件可能已被篡改、损坏，或非本系统生成。");
  }

  let classPayload;
  try {
    const jsonStr = utf8Decoder.decode(decryptedBuffer);
    classPayload = JSON.parse(jsonStr);
  } catch {
    throw new ApiError(400, "BACKUP_CORRUPT", "解密后数据格式损坏。");
  }

  if (classPayload.meta?.classId !== expectedClassId) {
    throw new ApiError(400, "CLASS_ID_MISMATCH", "解密数据校验失败：内嵌班级标识与当前班级不符。");
  }
  const innerSummary = classPayload.meta?.summary && typeof classPayload.meta.summary === "object" && !Array.isArray(classPayload.meta.summary)
    ? classPayload.meta.summary
    : {};
  if (canonicalJsonString(innerSummary) !== canonicalJsonString(envelope.summary)) {
    throw new ApiError(400, "BACKUP_TAMPERED", "备份文件校验失败：摘要与加密载荷不一致。");
  }

  return classPayload;
}

function classSnapshotsKey(classId) {
  return `classes/${classId}_snapshots.json`;
}

function classSnapshotDataKey(classId, snapshotId) {
  return `classes/snapshots/${classId}_${snapshotId}.json`;
}

function defaultClassSnapshotsIndex(classId) {
  return {
    schemaVersion: 1,
    classId,
    updatedAt: nowIso(),
    snapshots: [],
  };
}

function isClassSnapshotsIndexObject(data, classId) {
  return Boolean(
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    Array.isArray(data.snapshots) &&
    !Array.isArray(data.students) &&
    (!data.classId || data.classId === classId),
  );
}

async function loadClassSnapshotsIndexWithMeta(bucket, classId) {
  const record = await readJsonObject(bucket, classSnapshotsKey(classId));
  if (!record) {
    return { data: defaultClassSnapshotsIndex(classId), etag: null, exists: false };
  }
  if (!isClassSnapshotsIndexObject(record.data, classId)) {
    throw new ApiError(409, "SNAPSHOT_STORAGE_CONFLICT", "班级快照索引存储路径与已有数据冲突，已阻止覆盖。");
  }
  return {
    data: {
      schemaVersion: 1,
      classId,
      updatedAt: record.data.updatedAt || nowIso(),
      snapshots: record.data.snapshots.filter((s) => s && typeof s === "object" && !Array.isArray(s)),
    },
    etag: record.etag || null,
    exists: true,
  };
}

async function loadClassSnapshotsIndex(bucket, classId) {
  const loaded = await loadClassSnapshotsIndexWithMeta(bucket, classId);
  return loaded.data;
}

async function saveClassSnapshotsIndex(bucket, classId, indexData, expectedEtag = undefined) {
  indexData.updatedAt = nowIso();
  const condition = expectedEtag === undefined
    ? undefined
    : (expectedEtag ? { etagMatches: expectedEtag } : new Headers({ "If-None-Match": "*" }));
  return putJsonObject(bucket, classSnapshotsKey(classId), indexData, condition);
}

function createClassBackupPayload(classData, options = {}) {
  const activeStudents = (classData.students || []).filter((s) => s.active).length;
  const activeProjects = (classData.projects || []).filter((p) => p.active).length;
  const activeGroups = (classData.groups || []).filter((g) => g.active).length;
  const periodsCount = (classData.periods || []).length;

  return {
    meta: {
      app: "Cloud-Score",
      type: "class_backup",
      format: "cloud-score-class-backup-v1",
      schemaVersion: APP_SCHEMA_VERSION,
      classId: options.classId || classData.classId || classData.id || "",
      className: classData.name || options.className || options.classId || "",
      createdAt: nowIso(),
      createdBy: options.createdBy || "unknown",
      note: options.note || (options.isAuto ? "[系统自动] 教师覆盖前急救快照" : "班级数据备份"),
      isAuto: Boolean(options.isAuto),
      summary: {
        studentCount: activeStudents,
        projectCount: activeProjects,
        groupCount: activeGroups,
        periodCount: periodsCount,
      },
    },
    class: classData,
  };
}

async function createClassSnapshot(env, classId, className, note, createdBy, isAuto = false) {
  const classRecord = await loadClass(env.R2, classId, className);
  const cleanNote = cleanLabel(note || (isAuto ? "[系统自动] 教师覆盖前急救快照" : "班级数据快照"), "快照备注", 100);
  const payload = createClassBackupPayload(classRecord.data, {
    classId,
    className,
    note: cleanNote,
    createdBy,
    isAuto,
  });

  const snapshotId = `snap_cls_${Date.now()}_${bytesToBase64Url(randomBytes(6))}`;
  const dataKey = classSnapshotDataKey(classId, snapshotId);
  const sizeBytes = encoder.encode(JSON.stringify(payload)).byteLength;

  const initialLoaded = await loadClassSnapshotsIndexWithMeta(env.R2, classId);
  if (!isAuto && initialLoaded.data.snapshots.filter((s) => !s.isAuto).length >= 10) {
    throw new ApiError(400, "SNAPSHOT_LIMIT_EXCEEDED", "当前班级手动快照已达 10 个上限，请先清理旧快照。");
  }

  const metaEntry = {
    id: snapshotId,
    classId,
    note: payload.meta.note,
    createdAt: payload.meta.createdAt,
    createdBy: payload.meta.createdBy,
    isAuto: payload.meta.isAuto,
    sizeBytes,
    summary: payload.meta.summary,
  };

  await putJsonObject(env.R2, dataKey, payload, new Headers({ "If-None-Match": "*" }));

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const loaded = attempt === 0 ? initialLoaded : await loadClassSnapshotsIndexWithMeta(env.R2, classId);
    const nextIndex = { ...loaded.data };
    let toDelete = [];
    if (isAuto) {
      let keptAutoCount = 1;
      const keptExisting = [];
      for (const snap of loaded.data.snapshots) {
        if (snap && snap.isAuto) {
          if (keptAutoCount < 2) {
            keptExisting.push(snap);
            keptAutoCount += 1;
          } else {
            toDelete.push(snap);
          }
        } else {
          keptExisting.push(snap);
        }
      }
      nextIndex.snapshots = [metaEntry, ...keptExisting];
    } else {
      const manualCount = loaded.data.snapshots.filter((s) => !s.isAuto).length;
      if (manualCount >= 10) {
        try { await env.R2.delete(dataKey); } catch {}
        throw new ApiError(400, "SNAPSHOT_LIMIT_EXCEEDED", "当前班级手动快照已达 10 个上限，请先清理旧快照。");
      }
      nextIndex.snapshots = [metaEntry, ...loaded.data.snapshots];
    }

    const expectedEtag = loaded.exists ? loaded.etag : null;
    let retryableR2Error = false;
    try {
      const written = await saveClassSnapshotsIndex(env.R2, classId, nextIndex, expectedEtag);
      if (written) {
        for (const snap of toDelete) {
          try { await env.R2.delete(classSnapshotDataKey(classId, snap.id)); } catch {}
        }
        return metaEntry;
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 3) {
        try { await env.R2.delete(dataKey); } catch {}
        throw new ApiError(503, "R2_WRITE_FAILED", "保存班级快照索引失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 3) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }

  try { await env.R2.delete(dataKey); } catch {}
  throw new ApiError(409, "SNAPSHOT_CONFLICT", "班级快照索引正在并发更新，请稍后重试。");
}

async function deleteClassSnapshot(env, classId, snapshotId) {
  const safeId = normalizeSnapshotId(snapshotId);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const loaded = await loadClassSnapshotsIndexWithMeta(env.R2, classId);
    const found = loaded.data.snapshots.find((s) => s.id === safeId);
    if (!found) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");

    const nextIndex = {
      ...loaded.data,
      snapshots: loaded.data.snapshots.filter((s) => s.id !== safeId),
    };
    const expectedEtag = loaded.exists ? loaded.etag : null;
    let retryableR2Error = false;
    try {
      const written = await saveClassSnapshotsIndex(env.R2, classId, nextIndex, expectedEtag);
      if (written) {
        try {
          await env.R2.delete(classSnapshotDataKey(classId, safeId));
        } catch {}
        return { deleted: true, id: safeId, classId };
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 3) {
        throw new ApiError(503, "R2_WRITE_FAILED", "删除班级快照索引失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 3) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }
  throw new ApiError(409, "SNAPSHOT_CONFLICT", "班级快照索引正在并发更新，请稍后重试。");
}

async function updateClassSnapshotNote(env, classId, snapshotId, newNote) {
  const safeId = normalizeSnapshotId(snapshotId);
  const note = cleanLabel(newNote, "快照备注", 100);
  let updatedEntry = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const loaded = await loadClassSnapshotsIndexWithMeta(env.R2, classId);
    const found = loaded.data.snapshots.find((s) => s.id === safeId);
    if (!found) throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");

    const nextEntry = { ...found, note };
    const nextIndex = {
      ...loaded.data,
      snapshots: loaded.data.snapshots.map((s) => (s.id === safeId ? nextEntry : s)),
    };
    const expectedEtag = loaded.exists ? loaded.etag : null;
    let retryableR2Error = false;
    try {
      const written = await saveClassSnapshotsIndex(env.R2, classId, nextIndex, expectedEtag);
      if (written) {
        updatedEntry = nextEntry;
        break;
      }
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 3) {
        throw new ApiError(503, "R2_WRITE_FAILED", "更新班级快照备注失败，请稍后重试。");
      }
      retryableR2Error = true;
    }
    if (attempt < 3) await wait(retryableR2Error ? 1100 + secureRandomInt(300) : 50 + secureRandomInt(80));
  }
  if (!updatedEntry) {
    throw new ApiError(409, "SNAPSHOT_CONFLICT", "班级快照索引正在并发更新，请稍后重试。");
  }

  try {
    const snapRecord = await readJsonObject(env.R2, classSnapshotDataKey(classId, safeId));
    if (snapRecord?.data?.meta) {
      snapRecord.data.meta.note = note;
      await putJsonObject(env.R2, classSnapshotDataKey(classId, safeId), snapRecord.data, { etagMatches: snapRecord.etag });
    }
  } catch {}

  return updatedEntry;
}

async function restoreClassPayload(env, targetClassId, payload, operatorUsername, authSession = null) {
  if (!payload || typeof payload !== "object") {
    throw new ApiError(400, "INVALID_BACKUP", "班级备份数据无效。");
  }
  if (!payload.meta || payload.meta.app !== "Cloud-Score" || payload.meta.type !== "class_backup") {
    throw new ApiError(400, "INVALID_BACKUP", "非本系统 (Cloud-Score) 的有效班级备份文件。");
  }
  if (payload.meta.classId !== targetClassId) {
    throw new ApiError(400, "CLASS_ID_MISMATCH", `此备份属于班级【${payload.meta.className || payload.meta.classId}】，禁止导入到当前班级！`);
  }
  if (Number(payload.meta.schemaVersion || 1) > APP_SCHEMA_VERSION) {
    throw new ApiError(503, "SCHEMA_TOO_NEW", "该备份数据版本高于当前程序支持版本。");
  }
  if (!payload.class || typeof payload.class !== "object") {
    throw new ApiError(400, "INVALID_BACKUP", "备份文件缺少班级核心数据。");
  }

  // 1. Take automatic safety snapshot of CURRENT class state before overwriting!
  let safetySnapshot = null;
  try {
    const currentClassRecord = await loadClass(env.R2, targetClassId);
    safetySnapshot = await createClassSnapshot(env, targetClassId, currentClassRecord.data.name, "[系统自动] 教师覆盖前急救快照", operatorUsername, true);
  } catch (err) {
    console.error("Auto class safety snapshot failed:", err);
  }

  // 2. Load current class
  const currentClassRecord = await loadClass(env.R2, targetClassId);
  const currentRevision = Number(currentClassRecord.data.revision || 0);

  // 3. Migrate target class data
  const targetClassData = migrateClass(payload.class, targetClassId, currentClassRecord.data.name);
  targetClassData.name = currentClassRecord.data.name; // preserve class name
  targetClassData.revision = currentRevision + 1;
  targetClassData.structureRevision = (Number(currentClassRecord.data.structureRevision || 0)) + 1;
  targetClassData.updatedAt = nowIso();

  await throttleHotObject(currentClassRecord.data.lastWriteAtMs);
  if (authSession?.role === "teacher") {
    await verifyFreshTeacherAccess(env, authSession, targetClassId);
  }
  targetClassData.lastWriteAtMs = Date.now();
  const written = await putObjectWithRetry(
    env.R2,
    classKey(targetClassId),
    targetClassData,
    { etagMatches: currentClassRecord.etag },
    { errorMessage: "恢复班级数据失败，请稍后重试。" },
  );
  if (!written) {
    throw new ApiError(409, "CLASS_CONFLICT", "恢复期间班级数据已被其他操作修改，请刷新后重试。");
  }

  // 4. Clean up all cloud drafts belonging to this class (F-08) to prevent stale draft rebound
  let knownClassIds = [targetClassId];
  try {
    const catRec = await readJsonObject(env.R2, CATALOG_KEY);
    if (catRec?.data?.classes && typeof catRec.data.classes === "object") {
      knownClassIds = [...new Set([targetClassId, ...Object.keys(catRec.data.classes)])];
    }
  } catch {}
  try {
    await deleteClassAuxiliaryObjects(env, targetClassId, {
      draftsOnly: true,
      knownClassIds,
      operatorUsername,
    });
  } catch {}

  return {
    restored: true,
    classId: targetClassId,
    safetySnapshot,
    summary: payload.meta.summary,
    revision: targetClassData.revision,
  };
}

function formatClassBackupFilename(className, classId, username, snapshotId = null) {
  const safeClassName = String(className || "class").replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, "_").slice(0, 30);
  const safeUsername = String(username || "user").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const dateStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

  if (snapshotId) {
    return `cloud-score-backup_${safeClassName}_${classId}_${safeUsername}_snapshot-${snapshotId}.csbak`;
  }
  return `cloud-score-backup_${safeClassName}_${classId}_${safeUsername}_${dateStr}.csbak`;
}

async function handleClassSnapshotsGet(context, classId) {
  const auth = await authenticate(context.env, context.request);
  const access = await assertClassAccess(context.env, auth, classId, "any");
  const index = await loadClassSnapshotsIndex(context.env.R2, classId);
  const classRecord = await loadClass(context.env.R2, classId, access.classMeta.name);
  const currentData = classRecord.data;
  const currentSummary = {
    classId,
    className: access.classMeta.name,
    studentCount: (currentData.students || []).filter((s) => s.active).length,
    projectCount: (currentData.projects || []).filter((p) => p.active).length,
    groupCount: (currentData.groups || []).filter((g) => g.active).length,
    periodCount: (currentData.periods || []).length,
    updatedAt: currentData.updatedAt,
  };
  return okResponse({
    snapshots: index.snapshots,
    current: currentSummary,
  });
}

async function handleClassSnapshotsPost(context, classId) {
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  const access = await assertClassAccess(context.env, auth, classId, "any");
  const body = await readRequestJson(context.request);
  const note = cleanLabel(body?.note || "", "快照备注", 100);
  const snapshot = await createClassSnapshot(context.env, classId, access.classMeta.name, note, auth.session.username, false);
  return okResponse({ snapshot }, {}, 201);
}

async function handleClassSnapshotsPatch(context, classId) {
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  await assertClassAccess(context.env, auth, classId, "any");
  const body = await readRequestJson(context.request);
  const snapshotId = normalizeSnapshotId(body?.snapshotId);
  const note = cleanLabel(body?.note || "", "快照备注", 100);
  const updated = await updateClassSnapshotNote(context.env, classId, snapshotId, note);
  return okResponse({ snapshot: updated });
}

async function handleClassSnapshotsDelete(context, classId) {
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  await assertClassAccess(context.env, auth, classId, "any");
  const body = await readRequestJson(context.request);
  const snapshotId = normalizeSnapshotId(body?.snapshotId);
  const result = await deleteClassSnapshot(context.env, classId, snapshotId);
  return okResponse(result);
}

async function handleClassSnapshotsRestore(context, classId) {
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  await assertClassAccess(context.env, auth, classId, "any");
  const body = await readRequestJson(context.request);
  const snapshotId = normalizeSnapshotId(body?.snapshotId);
  const index = await loadClassSnapshotsIndex(context.env.R2, classId);
  if (!index.snapshots.some((s) => s?.id === snapshotId)) {
    throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照数据。");
  }
  const record = await readJsonObject(context.env.R2, classSnapshotDataKey(classId, snapshotId));
  if (!record || !record.data || record.data?.meta?.classId !== classId) {
    throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照数据。");
  }
  const result = await restoreClassPayload(context.env, classId, record.data, auth.session.username, auth.session);
  return okResponse(result);
}

async function handleClassBackupExport(context, classId) {
  const auth = await authenticate(context.env, context.request);
  const access = await assertClassAccess(context.env, auth, classId, "any");
  const url = new URL(context.request.url);
  const snapshotId = url.searchParams.has("snapshotId")
    ? normalizeSnapshotId(url.searchParams.get("snapshotId"))
    : null;
  let payload;
  if (snapshotId) {
    const index = await loadClassSnapshotsIndex(context.env.R2, classId);
    if (!index.snapshots.some((s) => s?.id === snapshotId)) {
      throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");
    }
    const record = await readJsonObject(context.env.R2, classSnapshotDataKey(classId, snapshotId));
    if (!record || !record.data || record.data?.meta?.classId !== classId) {
      throw new ApiError(404, "SNAPSHOT_NOT_FOUND", "未找到指定快照。");
    }
    payload = record.data;
  } else {
    const classRecord = await loadClass(context.env.R2, classId, access.classMeta.name);
    payload = createClassBackupPayload(classRecord.data, {
      classId,
      className: access.classMeta.name,
      createdBy: auth.session.username,
      note: "班级数据导出",
    });
  }

  const envelope = await encryptClassBackupEnvelope(context.env, payload, classId, access.classMeta.name, auth.session.username);
  const filename = formatClassBackupFilename(access.classMeta.name, classId, auth.session.username, snapshotId);
  const asciiFallback = `cloud-score-backup_${classId}_${auth.session.username}.csbak`.replace(/[^A-Za-z0-9_.-]/g, "_");
  const utf8Filename = encodeURIComponent(filename);

  return new Response(JSON.stringify(envelope, null, 2), {
    status: 200,
    headers: apiHeaders({
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${utf8Filename}`,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Download-Options": "noopen",
    }),
  });
}

async function handleClassBackupImport(context, classId) {
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  assertSameOrigin(context.request);
  await assertClassAccess(context.env, auth, classId, "any");
  const body = await readRequestJson(context.request, MAX_BACKUP_BODY_BYTES);
  const envelope = body?.envelope || body;
  const decryptedPayload = await decryptClassBackupEnvelope(context.env, envelope, classId);
  const result = await restoreClassPayload(context.env, classId, decryptedPayload, auth.session.username, auth.session);
  return okResponse(result);
}

async function handleClassGet(context, classId) {
  const auth = await authenticate(context.env, context.request);
  const access = await assertClassAccess(context.env, auth, classId, "any");
  const record = await loadClass(context.env.R2, classId, access.classMeta.name);
  const value = { ...record.data, name: access.classMeta.name };
  return okResponse({ class: publicClassData(value) }, { revision: value.revision, etag: record.httpEtag }, 200, { ETag: record.httpEtag });
}

async function handleClassStructurePatch(context, classId) {
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  const access = await assertClassAccess(context.env, auth, classId, "any");
  const clientEtag = requireIfMatch(context.request);
  const body = await readRequestJson(context.request);
  const mutationId = assertMutationId(body.mutationId);
  const baseRevision = requireBaseRevision(body.baseRevision);
  const operations = requireOperations(body.operations, 100);
  const payloadHash = await mutationHash(auth.session.username, `class:${classId}:structure`, body);
  const current = await loadClass(context.env.R2, classId, access.classMeta.name);
  const receipt = checkReceipt(current.data, mutationId, payloadHash, auth.session.username);
  if (receipt) return okResponse({ class: publicClassData({ ...current.data, name: access.classMeta.name }), replayed: true }, { revision: current.data.revision, etag: current.httpEtag }, 200, { ETag: current.httpEtag });
  if (baseRevision !== current.data.revision || clientEtag !== current.etag) {
    throw new ApiError(409, "CLASS_CONFLICT", "班级结构已更新，请刷新后重试。", {
      class: publicClassData({ ...current.data, name: access.classMeta.name }),
      revision: current.data.revision,
      etag: current.httpEtag,
    });
  }
  const next = applyStructureOperations(current.data, operations, auth.session.username);
  next.name = access.classMeta.name;
  next.revision = Number(current.data.revision || 0) + 1;
  next.structureRevision = Number(current.data.structureRevision || 0) + 1;
  next.updatedAt = nowIso();
  addReceipt(next, mutationId, payloadHash, auth.session.username, next.revision);
  await throttleHotObject(current.data.lastWriteAtMs);
  if (auth.session.role === "teacher") {
    await verifyFreshTeacherAccess(context.env, auth.session, classId);
  }
  next.lastWriteAtMs = Date.now();
  let written = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      written = await putJsonObject(context.env.R2, classKey(classId), next, { etagMatches: current.etag });
      break;
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 2) {
        throw new ApiError(503, "R2_WRITE_FAILED", "保存繁忙，请稍后重试。" );
      }
      await wait(1100 + secureRandomInt(300));
    }
  }
  if (!written) throw new ApiError(409, "CLASS_CONFLICT", "班级已被其他操作更新，请刷新后重试。" );
  if (operations.some((op) => op?.type === "class.purgeStudents")) {
    const knownClassIds = [...new Set([classId, ...Object.keys(access.catalogRecord?.data?.classes || {})])];
    try {
      await deleteClassAuxiliaryObjects(context.env, classId, {
        draftsOnly: true,
        knownClassIds,
        operatorUsername: auth.session.username,
      });
    } catch {
      // Non-critical cloud draft cleanup after structure commit
    }
  }
  return okResponse({ class: publicClassData(next), replayed: false }, { revision: next.revision, etag: written.httpEtag }, 200, { ETag: written.httpEtag || `"${written.etag}"` });
}

function revokedSessionResponse(request, message = "原密码连续错误次数过多，当前会话已失效，请重新登录。") {
  const response = errorResponse(new ApiError(401, "SESSION_REVOKED", message));
  for (const cookie of clearSessionCookies(request)) response.headers.append("Set-Cookie", cookie);
  return response;
}

async function recordPasswordChangeFailure(env, request, tokenHash) {
  const sessionKey = `sessions/${tokenHash}.json`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const record = await readJsonObject(env.R2, sessionKey);
    if (!record || Number(record.data?.expiresAt || 0) <= Date.now()) {
      return revokedSessionResponse(request, "登录会话已失效，请重新登录。");
    }
    const nextFailures = Number(record.data.pwdFailures || 0) + 1;
    if (nextFailures >= PASSWORD_CHANGE_FAILURE_LIMIT) {
      try {
        await env.R2.delete(sessionKey);
      } catch (error) {
        if (isRetryableR2Error(error) && attempt < 4) {
          await wait(50 + secureRandomInt(50));
          continue;
        }
        throw new ApiError(503, "R2_WRITE_FAILED", "安全状态更新失败，请稍后重试。");
      }
      return revokedSessionResponse(request);
    }
    try {
      const saved = await putJsonObject(
        env.R2,
        sessionKey,
        { ...record.data, pwdFailures: nextFailures },
        { etagMatches: record.etag },
      );
      if (saved) return null;
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 4) {
        throw new ApiError(503, "R2_WRITE_FAILED", "安全状态更新失败，请稍后重试。");
      }
    }
    if (attempt < 4) await wait(50 + secureRandomInt(50));
  }
  throw new ApiError(503, "SESSION_UPDATE_BUSY", "操作过于频繁，请稍后重试。");
}

async function handlePasswordChange(context) {
  assertSameOrigin(context.request);
  const auth = await authenticate(context.env, context.request, "teacher", { allowUnchangedPassword: true });
  await assertCsrf(context.request, auth.session);
  const body = await readRequestJson(context.request);
  const currentPassword = String(body.currentPassword ?? "").slice(0, 128);
  if (!currentPassword) {
    throw new ApiError(400, "INVALID_CURRENT_PASSWORD", "请输入当前密码。");
  }
  const catalogRecord = await loadCatalog(context.env.R2, false);
  const teacher = catalogRecord.data.teachers[auth.session.username];
  if (!teacher || !teacher.active) {
    throw new ApiError(401, "SESSION_REVOKED", "账号已停用，请联系管理员。");
  }
  const valid = await verifyPasswordRecord(currentPassword, teacher.password);
  if (!valid) {
    const revokedResponse = await recordPasswordChangeFailure(context.env, context.request, auth.tokenHash);
    if (revokedResponse) return revokedResponse;
    throw new ApiError(400, "INVALID_CREDENTIALS", "当前密码不正确。");
  }
  if (typeof body.newPassword === "string" && body.newPassword === currentPassword) {
    throw new ApiError(400, "PASSWORD_UNCHANGED", "新密码不能与当前密码相同，请设置新的密码。");
  }
  const newPassword = validatePasswordWithPolicy(body.newPassword, catalogRecord.data.passwordPolicy);
  if (newPassword === currentPassword) {
    throw new ApiError(400, "PASSWORD_UNCHANGED", "新密码不能与当前密码相同，请设置新的密码。");
  }
  const newPasswordRecord = await createPasswordRecord(newPassword);
  const nextAuthVersion = Number(teacher.authVersion || 0) + 1;
  const nextTeacherVersion = Number(teacher.version || 0) + 1;
  const nextCatalog = {
    ...catalogRecord.data,
    teachers: {
      ...catalogRecord.data.teachers,
      [auth.session.username]: {
        ...teacher,
        password: newPasswordRecord,
        authVersion: nextAuthVersion,
        version: nextTeacherVersion,
        initialPasswordChanged: true,
        passwordUpdatedAt: nowIso(),
        updatedAt: nowIso(),
      },
    },
    revision: Number(catalogRecord.data.revision || 0) + 1,
    updatedAt: nowIso(),
  };
  await throttleHotObject(catalogRecord.data.lastWriteAtMs);
  nextCatalog.lastWriteAtMs = Date.now();
  let written = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      written = await putJsonObject(context.env.R2, CATALOG_KEY, nextCatalog, { etagMatches: catalogRecord.etag });
      break;
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 2) {
        throw new ApiError(503, "R2_WRITE_FAILED", "修改密码繁忙，请稍后重试。");
      }
      await wait(1100 + secureRandomInt(300));
    }
  }
  if (!written) throw new ApiError(409, "CATALOG_CONFLICT", "账号信息已被其他操作更新，请刷新后重试。");
  const sessionEpoch = Number(nextCatalog.security?.sessionEpoch || 0);
  const newSession = await createSession(context.env, context.request, "teacher", auth.session.username, nextAuthVersion, sessionEpoch, teacher.uid || null);
  try {
    await context.env.R2.delete(`sessions/${auth.tokenHash}.json`);
  } catch {
    // Non-critical cleanup
  }
  return okResponse(
    { message: "密码已成功修改。", initialPasswordChanged: true, csrf: newSession.session.csrf },
    {},
    200,
    { "Set-Cookie": newSession.cookie },
  );
}

async function verifyFreshTeacherAccess(env, session, classId) {
  const fresh = await loadCatalog(env.R2, false);
  const teacher = fresh.data.teachers[session.username];
  const catalogEpoch = Number(fresh.data.security?.sessionEpoch || 0);
  const sessionEpoch = Number(session.sessionEpoch || 0);
  const teacherUid = teacher?.uid || null;
  const sessionUid = session.teacherUid || null;
  if (
    !teacher?.active ||
    Number(teacher.authVersion || 0) !== Number(session.authVersion || 0) ||
    sessionEpoch !== catalogEpoch ||
    teacherUid !== sessionUid
  ) {
    throw new ApiError(401, "SESSION_REVOKED", "账号权限已变更，请重新登录。" );
  }
  if (migratePasswordPolicy(fresh.data.passwordPolicy).promptMode === "mandatory" && teacher.initialPasswordChanged === false) {
    throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "管理员已启用强制改密策略，请先修改初始密码后再继续操作。");
  }
  if (!fresh.data.classes[classId]?.active || !(teacher.classIds || []).includes(classId)) {
    throw new ApiError(403, "CLASS_FORBIDDEN", "该账号已不再绑定此班级。" );
  }
}

async function handleClassScoresPatch(context, classId) {
  const auth = await authenticate(context.env, context.request, "teacher");
  await assertCsrf(context.request, auth.session);
  const access = await assertClassAccess(context.env, auth, classId, "teacher");
  const clientEtag = requireIfMatch(context.request);
  const body = await readRequestJson(context.request);
  const mutationId = assertMutationId(body.mutationId);
  const baseRevision = requireBaseRevision(body.baseRevision);
  const baseStructureRevision = requireBaseRevision(body.baseStructureRevision);
  let periodId = null;
  if (body.periodId !== undefined && body.periodId !== null && body.periodId !== "") {
    if (typeof body.periodId !== "string") {
      throw new ApiError(400, "INVALID_PERIOD_ID", "期次标识无效。");
    }
    periodId = body.periodId;
  }
  const changes = Array.isArray(body.changes) ? body.changes : [];
  if (changes.length < 1 || changes.length > 500) throw new ApiError(400, "INVALID_CHANGES", "积分修改数量须为 1–500。" );
  const payloadHash = await mutationHash(auth.session.username, `class:${classId}:scores`, body);
  let merged = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await loadClass(context.env.R2, classId, access.classMeta.name);
    const receipt = checkReceipt(current.data, mutationId, payloadHash, auth.session.username);
    if (receipt) {
      if (!body.keepCloudDraft) {
        try { await context.env.R2.delete(draftKey(classId, auth.session.username)); } catch {}
        await deleteOwnedLegacyDraft(context.env.R2, classId, auth.session.username);
      }
      return okResponse({ class: publicClassData({ ...current.data, name: access.classMeta.name }), replayed: true, merged }, { revision: current.data.revision, etag: current.httpEtag }, 200, { ETag: current.httpEtag });
    }
    if (baseStructureRevision !== Number(current.data.structureRevision || 0)) {
      throw new ApiError(409, "STRUCTURE_CONFLICT", "班级结构已变化，请核对本地草稿后重试。", {
        class: publicClassData({ ...current.data, name: access.classMeta.name }),
        revision: current.data.revision,
        etag: current.httpEtag,
      });
    }
    if (baseRevision > current.data.revision) throw new ApiError(409, "REVISION_AHEAD", "本地版本无效，请重新加载班级。" );
    merged ||= baseRevision !== current.data.revision || clientEtag !== current.etag;
    let next;
    try {
      next = applyScoreChanges(current.data, changes, auth.session.username, periodId);
    } catch (error) {
      if (error instanceof ApiError && error.code === "CELL_CONFLICT") {
        error.details = {
          ...error.details,
          class: publicClassData({ ...current.data, name: access.classMeta.name }),
          revision: current.data.revision,
          etag: current.httpEtag,
        };
      }
      throw error;
    }
    next.name = access.classMeta.name;
    addReceipt(next, mutationId, payloadHash, auth.session.username, next.revision);
    await throttleHotObject(current.data.lastWriteAtMs);
    await verifyFreshTeacherAccess(context.env, auth.session, classId);
    next.lastWriteAtMs = Date.now();
    try {
      const written = await putJsonObject(context.env.R2, classKey(classId), next, { etagMatches: current.etag });
      if (written) {
        if (!body.keepCloudDraft) {
          try { await context.env.R2.delete(draftKey(classId, auth.session.username)); } catch {}
          await deleteOwnedLegacyDraft(context.env.R2, classId, auth.session.username);
        }
        return okResponse({ class: publicClassData(next), replayed: false, merged }, { revision: next.revision, etag: written.httpEtag }, 200, { ETag: written.httpEtag || `"${written.etag}"` });
      }
    } catch (error) {
      if (!isRetryableR2Error(error)) throw new ApiError(503, "R2_WRITE_FAILED", "保存失败，请稍后重试。" );
    }
    if (attempt < 2) await wait(1100 + secureRandomInt(300));
  }
  throw new ApiError(503, "WRITE_CONTENTION", "多人同时保存较频繁，请稍后重试。", { retryAfter: 1 });
}

async function handleClassDraftGet(context, classId) {
  const auth = await authenticate(context.env, context.request, "teacher");
  await assertClassAccess(context.env, auth, classId, "teacher");
  const username = auth.session.username;
  const key = draftKey(classId, username);
  const record = await readJsonObject(context.env.R2, key);
  if (record && isOwnedDraftRecord(record.data, classId, username)) {
    const updatedAtMs = record.data.updatedAt ? new Date(record.data.updatedAt).getTime() : 0;
    if (!updatedAtMs || (Date.now() - updatedAtMs > DRAFT_EXPIRY_MS)) {
      try { await context.env.R2.delete(key); } catch {}
      await deleteOwnedLegacyDraft(context.env.R2, classId, username);
      return okResponse({ draft: null, exists: false });
    }
    return okResponse({ draft: record.data, exists: true });
  }
  const legacyKey = legacyDraftKey(classId, username);
  const legacyRecord = await readJsonObject(context.env.R2, legacyKey);
  if (!legacyRecord || !isOwnedDraftRecord(legacyRecord.data, classId, username)) {
    return okResponse({ draft: null, exists: false });
  }
  const legacyUpdatedAtMs = legacyRecord.data.updatedAt ? new Date(legacyRecord.data.updatedAt).getTime() : 0;
  if (!legacyUpdatedAtMs || (Date.now() - legacyUpdatedAtMs > DRAFT_EXPIRY_MS)) {
    try { await context.env.R2.delete(legacyKey); } catch {}
    return okResponse({ draft: null, exists: false });
  }
  return okResponse({ draft: legacyRecord.data, exists: true });
}

async function handleClassDraftPut(context, classId) {
  const auth = await authenticate(context.env, context.request, "teacher");
  await assertCsrf(context.request, auth.session);
  await assertClassAccess(context.env, auth, classId, "teacher");
  const body = await readRequestJson(context.request);
  const items = validateDraftItems(body.items, "INVALID_DRAFT_ITEMS");
  let periodId = null;
  if (body.periodId !== undefined && body.periodId !== null && body.periodId !== "") {
    if (typeof body.periodId !== "string" || body.periodId.length > 64 || RESERVED_OBJECT_KEYS.has(body.periodId.toLowerCase())) {
      throw new ApiError(400, "INVALID_DRAFT_ITEMS", "草稿期次标识无效。");
    }
    periodId = body.periodId;
  }
  const key = draftKey(classId, auth.session.username);
  if (items.length === 0) {
    try { await context.env.R2.delete(key); } catch {}
    await deleteOwnedLegacyDraft(context.env.R2, classId, auth.session.username);
    return okResponse({ message: "草稿已清空", exists: false });
  }
  const now = new Date().toISOString();
  const revision = Number.isInteger(Number(body.revision)) && Number(body.revision) >= 0 ? Number(body.revision) : 0;
  const structureRevision = Number.isInteger(Number(body.structureRevision)) && Number(body.structureRevision) >= 0 ? Number(body.structureRevision) : 0;
  const draftData = {
    classId,
    username: auth.session.username,
    periodId,
    revision,
    structureRevision,
    items,
    updatedAt: now,
  };
  await putJsonObject(context.env.R2, key, draftData);
  await deleteOwnedLegacyDraft(context.env.R2, classId, auth.session.username);
  return okResponse({ message: "草稿已保存", updatedAt: now, exists: true });
}

async function handleClassDraftDelete(context, classId) {
  const auth = await authenticate(context.env, context.request, "teacher");
  await assertCsrf(context.request, auth.session);
  await assertClassAccess(context.env, auth, classId, "teacher");
  const key = draftKey(classId, auth.session.username);
  try {
    await context.env.R2.delete(key);
  } catch {}
  await deleteOwnedLegacyDraft(context.env.R2, classId, auth.session.username);
  return okResponse({ message: "草稿已清空", exists: false });
}

const SEATING_CONTENT_FIELDS = [
  "rows", "cols", "aisleAfterCols", "podiumZone", "axes", "options",
  "assignments", "seatTags", "specialCells", "extraSeats", "podiums", "openings", "periodId",
];

async function commitClassSeatingMutation(context, classId, mutate) {
  assertSameOrigin(context.request);
  const auth = await authenticate(context.env, context.request);
  await assertCsrf(context.request, auth.session);
  const access = await assertClassAccess(context.env, auth, classId, "any");
  const clientEtag = requireIfMatch(context.request);
  const body = await readRequestJson(context.request);
  const current = await loadClass(context.env.R2, classId, access.classMeta.name);
  const hasBaseRevision = body.baseRevision !== undefined && body.baseRevision !== null;
  const baseRevision = hasBaseRevision ? requireBaseRevision(body.baseRevision) : null;
  if ((hasBaseRevision && baseRevision !== current.data.revision) || clientEtag !== current.etag) {
    throw new ApiError(409, "CLASS_CONFLICT", "班级数据已更新，请刷新后重试。", {
      class: publicClassData({ ...current.data, name: access.classMeta.name }),
      revision: current.data.revision,
      etag: current.httpEtag,
    });
  }
  const next = structuredClone(current.data);
  next.name = access.classMeta.name;
  if (!Array.isArray(next.seatingCharts)) next.seatingCharts = [];
  const seatingChart = mutate(next, body, auth.session.username);
  next.revision = Number(current.data.revision || 0) + 1;
  // 座位表变更绝不递增 structureRevision，避免干扰教师在编积分草稿
  next.structureRevision = Number(current.data.structureRevision || 0);
  next.updatedAt = nowIso();
  await throttleHotObject(current.data.lastWriteAtMs);
  if (auth.session.role === "teacher") {
    await verifyFreshTeacherAccess(context.env, auth.session, classId);
  }
  next.lastWriteAtMs = Date.now();
  let written = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      written = await putJsonObject(context.env.R2, classKey(classId), next, { etagMatches: current.etag });
      break;
    } catch (error) {
      if (!isRetryableR2Error(error) || attempt === 2) {
        throw new ApiError(503, "R2_WRITE_FAILED", "保存座位表繁忙，请稍后重试。");
      }
      await wait(1100 + secureRandomInt(300));
    }
  }
  if (!written) {
    throw new ApiError(409, "CLASS_CONFLICT", "班级已被其他操作更新，请刷新后重试。");
  }
  return okResponse(
    {
      class: publicClassData(next),
      seatingChart,
      currentSeatingChartId: next.currentSeatingChartId || null,
    },
    { revision: next.revision, etag: written.httpEtag },
    200,
    { ETag: written.httpEtag || `"${written.etag}"` },
  );
}

async function handleClassSeatingPost(context, classId) {
  return commitClassSeatingMutation(context, classId, (next, body, username) => {
    if (next.seatingCharts.length >= MAX_SEATING_CHARTS) {
      throw new ApiError(409, "SEATING_LIMIT", `每班最多保留 ${MAX_SEATING_CHARTS} 套座位表，请先删除旧的座位表。`);
    }
    const rawInput = body.chart && typeof body.chart === "object" && !Array.isArray(body.chart) ? body.chart : body;
    const defaults = defaultSeatingLayout();
    const stamp = nowIso();
    const newId = randomId("seat");
    const merged = {
      ...defaults,
      ...rawInput,
      id: newId,
      locked: false,
      rosterSnapshot: {},
      createdAt: stamp,
      createdBy: username,
      updatedAt: stamp,
      updatedBy: username,
    };
    const sanitized = sanitizeSeatingChart(merged, next, {
      preserveHistoricalRoster: false,
      operator: username,
      forceId: newId,
    });
    for (const existing of next.seatingCharts) {
      existing.locked = true;
    }
    next.seatingCharts.push(sanitized);
    next.currentSeatingChartId = sanitized.id;
    return sanitized;
  });
}

async function handleClassSeatingPut(context, classId) {
  return commitClassSeatingMutation(context, classId, (next, body, username) => {
    const rawChartObj = body.chart && typeof body.chart === "object" && !Array.isArray(body.chart) ? body.chart : null;
    const chartId = normalizeSeatingChartId(body.chartId ?? rawChartObj?.id ?? body.id);
    const index = next.seatingCharts.findIndex((c) => c.id === chartId);
    if (index === -1) {
      throw new ApiError(404, "SEATING_CHART_NOT_FOUND", "指定的座位表不存在。");
    }
    const existing = next.seatingCharts[index];
    const sourcePatch = rawChartObj || body;
    const targetLocked = body.locked !== undefined
      ? Boolean(body.locked)
      : (rawChartObj && rawChartObj.locked !== undefined ? Boolean(rawChartObj.locked) : existing.locked);
    const hasContentPatch = SEATING_CONTENT_FIELDS.some((field) => sourcePatch[field] !== undefined);
    if (existing.locked === true && targetLocked !== false && hasContentPatch) {
      throw new ApiError(409, "SEATING_LOCKED", "该座位表已锁定为只读，请先解锁后再修改内容。");
    }
    const hasMetaPatch = (
      body.name !== undefined ||
      body.note !== undefined ||
      sourcePatch.name !== undefined ||
      sourcePatch.note !== undefined ||
      targetLocked !== existing.locked
    );
    const stamp = nowIso();
    const merged = hasContentPatch
      ? {
          ...existing,
          ...sourcePatch,
          id: existing.id,
          name: body.name !== undefined ? body.name : (sourcePatch.name !== undefined ? sourcePatch.name : existing.name),
          note: body.note !== undefined ? body.note : (sourcePatch.note !== undefined ? sourcePatch.note : existing.note),
          locked: targetLocked,
          rosterSnapshot: existing.rosterSnapshot || {},
          createdAt: existing.createdAt,
          createdBy: existing.createdBy,
          updatedAt: stamp,
          updatedBy: username,
        }
      : {
          ...existing,
          name: body.name !== undefined ? body.name : (sourcePatch.name !== undefined ? sourcePatch.name : existing.name),
          note: body.note !== undefined ? body.note : (sourcePatch.note !== undefined ? sourcePatch.note : existing.note),
          locked: targetLocked,
          rosterSnapshot: existing.rosterSnapshot || {},
          createdAt: existing.createdAt,
          createdBy: existing.createdBy,
          updatedAt: hasMetaPatch ? stamp : existing.updatedAt,
          updatedBy: hasMetaPatch ? username : existing.updatedBy,
        };
    const sanitized = sanitizeSeatingChart(merged, next, {
      preserveHistoricalRoster: !hasContentPatch,
      operator: username,
      existingChart: existing,
      forceId: existing.id,
    });
    next.seatingCharts[index] = sanitized;
    if (body.setCurrent === true) {
      next.currentSeatingChartId = sanitized.id;
    }
    return sanitized;
  });
}

async function handleClassSeatingDelete(context, classId) {
  return commitClassSeatingMutation(context, classId, (next, body) => {
    const chartId = normalizeSeatingChartId(body.chartId ?? body.id);
    const index = next.seatingCharts.findIndex((c) => c.id === chartId);
    if (index === -1) {
      throw new ApiError(404, "SEATING_CHART_NOT_FOUND", "指定的座位表不存在。");
    }
    const [removed] = next.seatingCharts.splice(index, 1);
    if (next.currentSeatingChartId === chartId) {
      next.currentSeatingChartId = next.seatingCharts.length > 0
        ? next.seatingCharts[next.seatingCharts.length - 1].id
        : null;
    }
    return removed;
  });
}

function methodNotAllowed(allowed) {
  return jsonResponse({ ok: false, error: { code: "METHOD_NOT_ALLOWED", message: "请求方法不受支持。" } }, 405, { Allow: allowed.join(", ") });
}

function isProductionPagesDev(hostname) {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  return normalized === "pages.dev" || normalized.endsWith(".pages.dev");
}

export async function onRequest(context) {
  try {
    if (!context.env?.R2 || typeof context.env.ADMIN !== "string" || !context.env.ADMIN) {
      throw new ApiError(503, "CONFIGURATION_ERROR", "服务尚未完成 R2 或 ADMIN 配置。" );
    }
    const request = context.request;
    const url = new URL(request.url);
    if (!isLocalRequest(request) && isProductionPagesDev(url.hostname)) {
      throw new ApiError(421, "CUSTOM_DOMAIN_REQUIRED", "生产 API 仅允许通过已绑定的自定义域名访问。" );
    }
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();
    if (path === "/api/auth/captcha") return method === "GET" ? await handleCaptcha(context) : methodNotAllowed(["GET"]);
    if (path === "/api/auth/login") return method === "POST" ? await handleLogin(context) : methodNotAllowed(["POST"]);
    if (path === "/api/auth/session") return method === "GET" ? await handleSession(context) : methodNotAllowed(["GET"]);
    if (path === "/api/auth/logout") return method === "POST" ? await handleLogout(context) : methodNotAllowed(["POST"]);
    if (path === "/api/auth/password") return method === "POST" ? await handlePasswordChange(context) : methodNotAllowed(["POST"]);
    if (path === "/api/admin/catalog") {
      if (method === "GET") return await handleAdminCatalogGet(context);
      if (method === "PATCH") return await handleAdminCatalogPatch(context);
      return methodNotAllowed(["GET", "PATCH"]);
    }
    if (path === "/api/announcement") {
      if (method === "GET") return await handleAnnouncementGet(context);
      return methodNotAllowed(["GET"]);
    }
    if (path === "/api/admin/announcement") {
      if (method === "GET") return await handleAnnouncementGet(context, "admin");
      if (method === "PUT") return await handleAdminAnnouncementPut(context);
      return methodNotAllowed(["GET", "PUT"]);
    }
    if (path === "/api/admin/security/guards") {
      if (method === "GET") return await handleAdminSecurityGuardsGet(context);
      return methodNotAllowed(["GET"]);
    }
    if (path === "/api/admin/security/guards/clear") {
      if (method === "POST") return await handleAdminSecurityGuardsClear(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/snapshots") {
      if (method === "GET") return await handleAdminSnapshotsGet(context);
      if (method === "POST") return await handleAdminSnapshotsPost(context);
      if (method === "PATCH") return await handleAdminSnapshotsPatch(context);
      if (method === "DELETE") return await handleAdminSnapshotsDelete(context);
      return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
    }
    if (path === "/api/admin/snapshots/restore") {
      if (method === "POST") return await handleAdminSnapshotsRestore(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/backup/export") {
      if (method === "GET") return await handleAdminBackupExport(context);
      return methodNotAllowed(["GET"]);
    }
    if (path === "/api/admin/backup/import") {
      if (method === "POST") return await handleAdminBackupImport(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/restore/prepare") {
      if (method === "POST") return await handleAdminRestorePrepare(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/restore/batch") {
      if (method === "POST") return await handleAdminRestoreBatch(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/restore/cleanup") {
      if (method === "POST") return await handleAdminRestoreCleanup(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/restore/commit") {
      if (method === "POST") return await handleAdminRestoreCommit(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/migration/status") {
      if (method === "GET") return await handleAdminMigrationStatusGet(context);
      return methodNotAllowed(["GET"]);
    }
    if (path === "/api/admin/migration/export-init") {
      if (method === "POST") return await handleAdminMigrationExportInit(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/migration/export-batch") {
      if (method === "POST") return await handleAdminMigrationExportBatch(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/migration/import-prepare") {
      if (method === "POST") return await handleAdminMigrationImportPrepare(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/migration/import-batch") {
      if (method === "POST") return await handleAdminMigrationImportBatch(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/migration/import-purge") {
      if (method === "POST") return await handleAdminMigrationImportPurge(context);
      return methodNotAllowed(["POST"]);
    }
    if (path === "/api/admin/migration/import-commit") {
      if (method === "POST") return await handleAdminMigrationImportCommit(context);
      return methodNotAllowed(["POST"]);
    }
    const classRoute = /^\/api\/classes\/([a-zA-Z0-9_-]+)(?:\/(.*))?$/.exec(path);
    if (classRoute) {
      const classId = normalizeIdentifier(classRoute[1], "班级号");
      const subPath = classRoute[2] || "";
      if (!subPath) {
        if (method === "GET") return await handleClassGet(context, classId);
        return methodNotAllowed(["GET"]);
      }
      if (subPath === "structure") {
        if (method === "PATCH") return await handleClassStructurePatch(context, classId);
        return methodNotAllowed(["PATCH"]);
      }
      if (subPath === "scores") {
        if (method === "PATCH") return await handleClassScoresPatch(context, classId);
        return methodNotAllowed(["PATCH"]);
      }
      if (subPath === "draft") {
        if (method === "GET") return await handleClassDraftGet(context, classId);
        if (method === "PUT") return await handleClassDraftPut(context, classId);
        if (method === "DELETE") return await handleClassDraftDelete(context, classId);
        return methodNotAllowed(["GET", "PUT", "DELETE"]);
      }
      if (subPath === "seating") {
        if (method === "POST") return await handleClassSeatingPost(context, classId);
        if (method === "PUT") return await handleClassSeatingPut(context, classId);
        if (method === "DELETE") return await handleClassSeatingDelete(context, classId);
        return methodNotAllowed(["POST", "PUT", "DELETE"]);
      }
      if (subPath === "snapshots") {
        if (method === "GET") return await handleClassSnapshotsGet(context, classId);
        if (method === "POST") return await handleClassSnapshotsPost(context, classId);
        if (method === "PATCH") return await handleClassSnapshotsPatch(context, classId);
        if (method === "DELETE") return await handleClassSnapshotsDelete(context, classId);
        return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
      }
      if (subPath === "snapshots/restore") {
        if (method === "POST") return await handleClassSnapshotsRestore(context, classId);
        return methodNotAllowed(["POST"]);
      }
      if (subPath === "backup/export") {
        if (method === "GET") return await handleClassBackupExport(context, classId);
        return methodNotAllowed(["GET"]);
      }
      if (subPath === "backup/import") {
        if (method === "POST") return await handleClassBackupImport(context, classId);
        return methodNotAllowed(["POST"]);
      }
    }
    throw new ApiError(404, "NOT_FOUND", "API 路径不存在。" );
  } catch (error) {
    return errorResponse(error);
  }
}

export const __test = Object.freeze({
  parseScoreText,
  normalizeIdentifier,
  migrateCatalog,
  migrateClass,
  applyStructureOperations,
  applyScoreChanges,
  createMathChallenge,
  defaultCatalog,
  defaultClass,
  defaultAnnouncement,
  sanitizeAnnouncement,
  loadAnnouncement,
  validatePasswordWithPolicy,
  defaultPasswordPolicy,
  migratePasswordPolicy,
  planCatalogOperations,
  applyCatalogOperations,
  maskIp,
  loadSnapshotsIndex,
  saveSnapshotsIndex,
  createFullBackupPayload,
  createSnapshot,
  deleteSnapshot,
  updateSnapshotNote,
  prepareFullBackupPayload,
  mergeRestoredCatalogSecurity,
  applyRestoredClassRevisions,
  deleteDraftsForClasses,
  restoreFullBackupPayload,
  getOrInitBackupMasterKey,
  deriveClassBackupKey,
  parseBase64UrlStrict,
  buildClassBackupEnvelopeAad,
  encryptClassBackupEnvelope,
  decryptClassBackupEnvelope,
  loadClassSnapshotsIndex,
  saveClassSnapshotsIndex,
  createClassSnapshot,
  deleteClassSnapshot,
  updateClassSnapshotNote,
  restoreClassPayload,
  createClassBackupPayload,
  formatClassBackupFilename,
  deleteClassAuxiliaryObjects,
  isEmptyInitialClassObject,
  ensureClassObject,
  draftKey,
  legacyDraftKey,
  isOwnedDraftRecord,
  isClassSnapshotsIndexObject,
  MAX_TOTAL_CLASSES,
  DRAFT_EXPIRY_MS,
  classifyPortableMigrationKey,
  isPortableMigrationKey,
  isPurgeableMigrationKey,
  PORTABLE_MIGRATION_PREFIXES,
  listAllR2Objects,
  listPortableR2Objects,
  deleteR2KeysBatch,
  encodeMigrationFrames,
  decodeMigrationFrames,
  MIGRATION_EXPORT_BATCH_LIMIT,
  MIGRATION_IMPORT_BATCH_LIMIT,
  MIGRATION_PURGE_BATCH_LIMIT,
  canonicalJsonString,
  getMasterKeyFingerprint,
  validateAndBuildMigrationCatalog,
  isLocalRequest,
  normalizeClientIp,
  toGuardNetworkKey,
  incrementLoginGuardCounter,
  normalizeSnapshotId,
  validateDraftItems,
  validateAndNormalizeCatalogPayload,
  verifyFreshTeacherAccess,
  deleteDraftsForTeachers,
  assertCsrf,
  MAX_ADMIN_AUTO_SNAPSHOTS,
  GROUP_HONOR_PROJECT_ID,
  normalizeGroupColor,
  assertProjectNameAllowed,
  MAX_SEATING_CHARTS,
  normalizeSeatingChartId,
  sanitizeSeatingChart,
  pruneSeatingStudents,
  defaultSeatingLayout,
  bytesToBase64Url,
  base64UrlToBytes,
  throttleHotObject,
  assertMutationId,
  checkReceipt,
  validatePortableObjectForImport,
  sanitizeSnapshotIndexEntries,
});

// Flat Cloudflare Pages Advanced Mode adapter. Generated by scripts/build-release.mjs.
const PAGE_CSP = {
  "/login": "default-src 'self'; script-src 'sha256-TUDekNR40oe1OPLpwNiPAlEB5SKIFoZLt9upOS8VWy8='; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  "/login.html": "default-src 'self'; script-src 'sha256-TUDekNR40oe1OPLpwNiPAlEB5SKIFoZLt9upOS8VWy8='; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  "/admin": "default-src 'self'; script-src 'sha256-ynPEy5ZaVz/mjIHTmlQ1hZcx8cQ9WOtebwEyP0ySSd8='; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  "/admin.html": "default-src 'self'; script-src 'sha256-ynPEy5ZaVz/mjIHTmlQ1hZcx8cQ9WOtebwEyP0ySSd8='; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  "/teacher": "default-src 'self'; script-src 'sha256-Er/Cs4Pd25Hv8c6XlZWP6u6gFVsGPe4A3NtWTXWczvo='; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  "/teacher.html": "default-src 'self'; script-src 'sha256-Er/Cs4Pd25Hv8c6XlZWP6u6gFVsGPe4A3NtWTXWczvo='; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
};

const advancedModeWorker = {
  async fetch(request, env, executionContext) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(new RegExp("/+$"), "") || "/";
    const method = request.method.toUpperCase();
    const isRead = method === "GET" || method === "HEAD";

    const applyEdgeSecurityHeaders = (headers) => {
      headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "no-referrer");
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Cross-Origin-Resource-Policy", "same-origin");
      headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
      return headers;
    };

    const edgeTextResponse = (text, status, extraHeaders = {}) => {
      const headers = new Headers({
        "Content-Type": "text/plain; charset=utf-8",
        ...extraHeaders,
      });
      applyEdgeSecurityHeaders(headers);
      return new Response(text, { status, headers });
    };

    const edgeRedirect = (targetPath, cookies = []) => {
      const headers = new Headers({
        Location: new URL(targetPath, url).toString(),
      });
      applyEdgeSecurityHeaders(headers);
      for (const cookie of cookies) headers.append("Set-Cookie", cookie);
      return new Response(null, { status: 302, headers });
    };

    // 1. API routing (handles its own pages.dev 421, method checks, and JSON responses)
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return onRequest({
        request,
        env,
        params: {},
        data: {},
        functionPath: "/api/[[path]]",
        waitUntil: (promise) => {
          if (executionContext && typeof executionContext.waitUntil === "function") {
            executionContext.waitUntil(promise);
          }
        },
        passThroughOnException: () => {},
        next: () => env.ASSETS.fetch(request),
      });
    }

    // 2. Non-API production pages.dev block (421, zero R2 access) & read-only method gate (405)
    if (!isLocalRequest(request) && isProductionPagesDev(url.hostname)) {
      return edgeTextResponse("生产站点仅允许通过已绑定的自定义域名访问。", 421);
    }
    if (!isRead) {
      return edgeTextResponse("Method Not Allowed.", 405, { Allow: "GET, HEAD" });
    }

    // 3. Root redirect
    if (pathname === "/" || pathname === "/index.html" || pathname === "/index") {
      return edgeRedirect("/login.html");
    }

    // 4. Permitted pages whitelist (both pretty URLs and .html paths)
    const allowedPages = new Set([
      "/login", "/login.html",
      "/admin", "/admin.html",
      "/teacher", "/teacher.html",
    ]);

    if (!allowedPages.has(pathname)) {
      // Strictly redirect any unauthorized or unknown non-API path to /login.html
      return edgeRedirect("/login.html");
    }

    // 5. Server-side session & role gate for protected pages (/admin* and /teacher*)
    const isAdminPage = pathname === "/admin" || pathname === "/admin.html";
    const isTeacherPage = pathname === "/teacher" || pathname === "/teacher.html";
    if (isAdminPage || isTeacherPage) {
      const allowLocalDemo = isTeacherPage && isLocalRequest(request) && url.searchParams.get("demo") === "1";
      if (!allowLocalDemo) {
        if (!env?.R2 || typeof env.ADMIN !== "string" || !env.ADMIN) {
          return edgeTextResponse("Service configuration is unavailable.", 503);
        }
        let auth;
        try {
          auth = await authenticate(env, request, null, { allowUnchangedPassword: true });
        } catch (error) {
          if (error instanceof ApiError && error.code === "AUTH_REQUIRED") {
            return edgeRedirect("/login.html");
          }
          if (error instanceof ApiError && ["SESSION_INVALID", "SESSION_EXPIRED", "SESSION_REVOKED"].includes(error.code)) {
            return edgeRedirect("/login.html", clearSessionCookies(request));
          }
          return edgeTextResponse("Service temporarily unavailable.", 503);
        }
        if (isAdminPage && auth.session.role !== "admin") {
          return edgeRedirect("/teacher.html");
        }
        if (isTeacherPage && auth.session.role !== "teacher") {
          return edgeRedirect("/admin.html");
        }
      }
    }

    if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return edgeTextResponse("Static asset binding is unavailable.", 503);
    }
    let asset;
    try {
      asset = await env.ASSETS.fetch(request);
    } catch {
      return edgeTextResponse("Static asset fetch failed.", 503);
    }
    if (asset.status === 404) {
      return edgeRedirect("/login.html");
    }
    const headers = new Headers(asset.headers);
    applyEdgeSecurityHeaders(headers);
    if (PAGE_CSP[pathname]) {
      headers.set("Content-Security-Policy", PAGE_CSP[pathname]);
    }
    return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
  },
};

export default advancedModeWorker;
