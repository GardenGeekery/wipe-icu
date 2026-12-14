// Metadata inspector/remover — pure byte-level parsing, no DOM, no network.
// Runs identically in the browser and under `node --test`.
// Removal strategy: segment/chunk stripping (lossless — compressed pixels
// are never re-encoded), except an explicit opt-in orientation fix path
// handled by the UI layer (canvas re-encode), never silently here.

const EXIF_TAG_NAMES = {
  0x010f: "Camera make", 0x0110: "Camera model", 0x0131: "Software",
  0x0132: "Date & time (file)", 0x013b: "Artist", 0x8298: "Copyright",
  0x010e: "Image description", 0x0112: "Orientation",
  0x8769: "EXIF data", 0x8825: "GPS data",
  0x9003: "Date taken (original)", 0x9004: "Date digitized",
  0xa405: "Focal length (35mm equiv.)", 0xa431: "Camera serial number",
  0xa434: "Lens model", 0xa433: "Lens make",
  0x927c: "Maker notes", 0x9286: "User comment",
};

function u16le(v, o) { return v[o] | (v[o + 1] << 8); }
function u16be(v, o) { return (v[o] << 8) | v[o + 1]; }
function u32le(v, o) { return (v[o] | (v[o + 1] << 8) | (v[o + 2] << 16) | (v[o + 3] << 24)) >>> 0; }
function u32be(v, o) { return (((v[o] << 24) | (v[o + 1] << 16) | (v[o + 2] << 8) | v[o + 3])) >>> 0; }

function readAscii(bytes, off, len) {
  let s = "";
  for (let i = 0; i < len; i++) {
    const c = bytes[off + i];
    if (c === 0) break;
    s += c < 128 ? String.fromCharCode(c) : "·";
  }
  return s.trim();
}

/** Parse a TIFF block (the payload after "Exif\0\0", or a PNG eXIf chunk). */
export function parseTiff(bytes, base = 0) {
  const out = { fields: [], gps: null, orientation: null, hasThumbnail: false };
  if (!bytes || bytes.length < 8) return out;
  const le = bytes[base] === 0x49 && bytes[base + 1] === 0x49; // "II"
  const be = bytes[base] === 0x4d && bytes[base + 1] === 0x4d; // "MM"
  if (!le && !be) return out;
  const u16 = le ? u16le : u16be;
  const u32 = le ? u32le : u32be;
  const magic = u16(bytes, base + 2);
  if (magic !== 42) return out;
  const ifd0 = u32(bytes, base + 4);
  const TYPE_SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

  function valueBytes(ifdOff, entryOff) {
    const type = u16(bytes, entryOff + 2);
    const count = u32(bytes, entryOff + 4);
    const size = (TYPE_SIZES[type] || 1) * count;
    if (size <= 4) return { type, count, inlineAt: entryOff + 8, size };
    return { type, count, inlineAt: base + u32(bytes, entryOff + 8), size };
  }
  function rationalAt(off, signed) {
    const n = u32(bytes, off), d = u32(bytes, off + 4);
    if (!d) return null;
    return signed ? (n | 0) / d : n / d;
  }
  function readIfd(ifdRel, gpsCtx) {
    const ifdOff = base + ifdRel;
    if (ifdOff + 2 > bytes.length) return;
    const count = u16(bytes, ifdOff);
    for (let i = 0; i < count; i++) {
      const e = ifdOff + 2 + i * 12;
      if (e + 12 > bytes.length) break;
      const tag = u16(bytes, e);
      const v = valueBytes(ifdRel, e);
      if (tag === 0x8825) continue; // GPS pointer: handled by the dedicated pass below
      if (tag === 0x8769) { readIfd(u32(bytes, e + 8), null); continue; } // EXIF IFD
      if (tag === 0x0112 && v.type === 3 && v.count >= 1) {
        out.orientation = u16(bytes, v.inlineAt);
      }
      if (tag === 0x0201) out.hasThumbnail = true; // JPEGInterchangeFormat (IFD1)
      const name = EXIF_TAG_NAMES[tag];
      if (!name || v.count === 0) continue;
      let value = "";
      if (v.type === 2) value = readAscii(bytes, v.inlineAt, v.count);
      else if (v.type === 3) value = String(u16(bytes, v.inlineAt));
      else if (v.type === 4) value = String(u32(bytes, v.inlineAt));
      else if (v.type === 5 && v.count >= 1) {
        const r = rationalAt(v.inlineAt, false);
        value = r == null ? "" : String(Math.round(r * 100) / 100);
      } else if (v.type === 7) {
        value = `[${v.count} bytes of binary data]`;
      }
      if (value) out.fields.push({ tag: "0x" + tag.toString(16).padStart(4, "0"), name, value: value.slice(0, 240) });
    }
  }
  // GPS needs raw reads; do a dedicated pass rather than reusing field logic.
  function parseGpsIfd(ifdRel) {
    const ifdOff = base + ifdRel;
    if (ifdOff + 2 > bytes.length) return null;
    const tags = {};
    const count = u16(bytes, ifdOff);
    for (let i = 0; i < count; i++) {
      const e = ifdOff + 2 + i * 12;
      if (e + 12 > bytes.length) break;
      const tag = u16(bytes, e);
      const type = u16(bytes, e + 2);
      const cnt = u32(bytes, e + 4);
      const at = (TYPE_SIZES[type] || 1) * cnt <= 4 ? e + 8 : base + u32(bytes, e + 8);
      if (tag === 1 || tag === 3) tags[tag === 1 ? "latRef" : "lonRef"] = readAscii(bytes, at, cnt);
      if (tag === 2 || tag === 4) {
        const parts = [];
        for (let k = 0; k < Math.min(cnt, 3); k++) {
          const r = rationalAt(at + k * 8, false);
          parts.push(r == null ? NaN : r);
        }
        tags[tag === 2 ? "lat" : "lon"] = parts;
      }
      if (tag === 16) tags.altRef = bytes[at];
      if (tag === 6) {
        const r = rationalAt(at, false);
        tags.altitude = r;
      }
    }
    const toDecimal = (p, ref) => {
      if (!p || p.length < 3 || p.some((n) => Number.isNaN(n))) return null;
      let d = p[0] + p[1] / 60 + p[2] / 3600;
      if (ref === "S" || ref === "W") d = -d;
      return Math.round(d * 1e7) / 1e7;
    };
    const lat = toDecimal(tags.lat, tags.latRef);
    const lon = toDecimal(tags.lon, tags.lonRef);
    if (lat == null || lon == null) return null;
    return { latitude: lat, longitude: lon, altitude: tags.altitude ?? null, mapsUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}` };
  }

  readIfd(ifd0, null);
  // Second pass for GPS (readIfd above already recursed with a throwaway ctx).
  // Find the GPS pointer again directly:
  try {
    const n = u16(bytes, base + ifd0);
    for (let i = 0; i < n; i++) {
      const e = base + ifd0 + 2 + i * 12;
      if (u16(bytes, e) === 0x8825) { out.gps = parseGpsIfd(u32(bytes, e + 8)); break; }
    }
  } catch { /* keep null */ }
  return out;
}

function riskFor(fieldName, gps) {
  const n = fieldName.toLowerCase();
  if (gps) return "high";
  if (/serial/.test(n)) return "high";
  if (/date|time/.test(n)) return "medium";
  if (/make|model|software|lens/.test(n)) return "medium";
  if (/artist|copyright|description|comment/.test(n)) return "medium";
  return "low";
}

function buildReport(kind, fields, gps, extraFlags, orientation) {
  const findings = fields.map((f) => ({ ...f, risk: riskFor(f.name, gps) }));
  if (gps) findings.unshift({ tag: "GPS", name: "GPS location", value: `${gps.latitude}, ${gps.longitude}`, risk: "high", gps });
  const flags = [];
  if (gps) flags.push({ kind: "gps", label: "Exact GPS location embedded — anyone receiving this file can map where it was taken.", severity: "high" });
  for (const f of extraFlags) flags.push(f);
  const sensitive = findings.some((f) => f.risk === "high" || f.risk === "medium");
  return {
    kind, findings, flags, orientation, gps,
    orientationNeedsFix: orientation != null && orientation !== 1,
    summary: gps
      ? "This file contains your exact location. Remove metadata before sharing."
      : sensitive
        ? "This file carries device or timing details. Worth cleaning before you share it."
        : findings.length
          ? "Some metadata is present, but nothing obviously identifying."
          : "No identifying metadata found in the supported fields.",
  };
}

// ---------- JPEG ----------
export function parseJpeg(bytes) {
  const segments = [];
  let i = 2; // skip SOI
  let scanStart = -1;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) break;
    const marker = bytes[i + 1];
    if (marker === 0xda) { scanStart = i; break; } // SOS: entropy data follows
    const len = u16be(bytes, i + 2);
    if (len < 2 || i + 2 + len > bytes.length + 2) break;
    segments.push({ marker, start: i, end: i + 2 + len, len });
    i += 2 + len;
  }
  const fields = [];
  const extra = [];
  let gps = null, orientation = null;
  for (const s of segments) {
    const payloadAt = s.start + 4;
    const payloadLen = s.len - 2;
    if (s.marker === 0xe1 && payloadLen > 6 && bytes[payloadAt] === 0x45 && bytes[payloadAt + 1] === 0x78) {
      const t = parseTiff(bytes, payloadAt + 6);
      fields.push(...t.fields);
      if (t.gps) gps = t.gps;
      if (t.orientation != null) orientation = t.orientation;
      if (t.hasThumbnail) extra.push({ kind: "thumbnail", label: "An embedded thumbnail (a second, smaller copy of the photo) is present and will be removed with the EXIF block.", severity: "medium" });
    } else if (s.marker === 0xe1) {
      const head = readAscii(bytes, payloadAt, Math.min(32, payloadLen));
      if (/xmp/i.test(head)) extra.push({ kind: "xmp", label: "XMP packet present — editing history, author or location notes may be inside.", severity: "medium" });
      else if (/c2pa|jumbf/i.test(head)) extra.push({ kind: "c2pa", label: "Content Credentials (C2PA) block present — provenance data will be removed; the image itself is unchanged.", severity: "low" });
    } else if (s.marker === 0xed) {
      extra.push({ kind: "iptc", label: "IPTC caption block present — captions and author fields may be inside.", severity: "medium" });
    } else if (s.marker === 0xfe) {
      extra.push({ kind: "comment", label: "A JPEG comment segment is present.", severity: "low" });
    } else if (s.marker === 0xeb) {
      extra.push({ kind: "jpegxt", label: "JPEG XT segment present (may carry HDR/motion data).", severity: "low" });
    }
  }
  if (scanStart < 0) return { kind: "jpeg", ok: false, error: "Could not find the image data — this JPEG looks truncated or corrupt.", segments, bytes };
  const report = buildReport("jpeg", fields, gps, extra, orientation);
  return { kind: "jpeg", ok: true, report, segments, scanStart, bytes };
}

const JPEG_STRIP_MARKERS = new Set([0xe1, 0xed, 0xfe, 0xeb]); // APP1, APP13, COM, APP11
export function stripJpeg(parsed, { keepIcc = true } = {}) {
  const { bytes, segments, scanStart } = parsed;
  const out = [];
  out.push(bytes.slice(0, 2)); // SOI
  for (const s of segments) {
    if (JPEG_STRIP_MARKERS.has(s.marker)) continue;
    if (s.marker === 0xe2 && !keepIcc) continue; // APP2 ICC profile (optional)
    out.push(bytes.slice(s.start, s.end));
  }
  out.push(bytes.slice(scanStart));
  return concat(out);
}

// ---------- PNG ----------
export function parsePng(bytes) {
  const chunks = [];
  let i = 8;
  let fields = [], gps = null, orientation = null;
  const extra = [];
  const textValues = [];
  while (i + 8 <= bytes.length) {
    const len = u32be(bytes, i);
    const type = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
    const end = i + 8 + len + 4;
    if (end > bytes.length) break;
    chunks.push({ type, start: i, end, len });
    const dataAt = i + 8;
    if (type === "eXIf") {
      const t = parseTiff(bytes, dataAt);
      fields.push(...t.fields);
      if (t.gps) gps = t.gps;
      if (t.orientation != null) orientation = t.orientation;
    } else if (type === "tEXt" || type === "iTXt") {
      const raw = new TextDecoder("latin1").decode(bytes.slice(dataAt, dataAt + Math.min(len, 4096)));
      const nul = raw.indexOf("\0");
      const key = nul >= 0 ? raw.slice(0, nul) : raw.slice(0, 80);
      const val = nul >= 0 ? raw.slice(nul + 1).replace(/\0.*$/, "") : "";
      textValues.push({ key: key.slice(0, 80), value: val.slice(0, 240) });
      if (/gps|location|lat|lon/i.test(key + val)) extra.push({ kind: "pngtext", label: `Text chunk "${key}" may carry location or identifying text.`, severity: "high" });
      else if (/author|creator|software|title|comment|description/i.test(key)) extra.push({ kind: "pngtext", label: `Text chunk "${key}" present — check the value in the table below.`, severity: "medium" });
    } else if (type === "tIME") {
      extra.push({ kind: "time", label: "A tIME chunk records the last-modification time to the second.", severity: "low" });
    } else if (type === "iCCP") {
      extra.push({ kind: "icc", label: "Embedded ICC color profile — kept by default (removing it can shift colors).", severity: "low" });
    }
    i = end;
    if (type === "IEND") break;
  }
  for (const t of textValues) fields.push({ tag: "PNG", name: `Text: ${t.key || "(unnamed)"}`, value: t.value || "(empty)" });
  const report = buildReport("png", fields, gps, extra, orientation);
  return { kind: "png", ok: chunks.length > 0, report, chunks, bytes };
}

const PNG_STRIP = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);
export function stripPng(parsed, { keepIcc = true } = {}) {
  const { bytes, chunks } = parsed;
  const out = [bytes.slice(0, 8)];
  for (const c of chunks) {
    if (PNG_STRIP.has(c.type)) continue;
    if (c.type === "iCCP" && !keepIcc) continue;
    out.push(bytes.slice(c.start, c.end));
  }
  return concat(out);
}

// ---------- WebP ----------
export function parseWebp(bytes) {
  const chunks = [];
  let fields = [], gps = null, orientation = null;
  const extra = [];
  let i = 12;
  let vp8xFlags = 0;
  while (i + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
    const size = u32le(bytes, i + 4);
    const start = i, end = i + 8 + size + (size % 2);
    if (end > bytes.length + 1) break;
    chunks.push({ type, start, end, size });
    const dataAt = i + 8;
    if (type === "VP8X") { vp8xFlags = bytes[dataAt]; if (bytes[dataAt] & 0x20) extra.push({ kind: "icc", label: "Embedded ICC color profile — kept by default.", severity: "low" }); }
    if (type === "EXIF") {
      const t = parseTiff(bytes, dataAt);
      fields.push(...t.fields);
      if (t.gps) gps = t.gps;
      if (t.orientation != null) orientation = t.orientation;
    }
    if (type === "XMP ") extra.push({ kind: "xmp", label: "XMP packet present — editing history or author fields may be inside.", severity: "medium" });
    i = end;
  }
  const report = buildReport("webp", fields, gps, extra, orientation);
  return { kind: "webp", ok: chunks.length > 0, report, chunks, vp8xFlags, bytes };
}

export function stripWebp(parsed, { keepIcc = true } = {}) {
  const { bytes, chunks } = parsed;
  const kept = chunks.filter((c) => c.type !== "EXIF" && c.type !== "XMP " && (keepIcc || c.type !== "ICCP"));
  const body = kept.map((c) => {
    if (c.type === "VP8X") {
      const copy = bytes.slice(c.start, c.end);
      copy[8 + 0] &= ~(0x08 | 0x10); // clear EXIF + XMP feature flags (only if actually removed)
      if (!keepIcc) copy[8 + 0] &= ~0x20;
      return copy;
    }
    return bytes.slice(c.start, c.end);
  });
  const payload = concat(body);
  const header = new Uint8Array(12);
  header.set(bytes.slice(0, 4), 0); // RIFF
  header.set(bytes.slice(8, 12), 8); // WEBP
  const total = 4 + payload.length;
  header[4] = total & 0xff; header[5] = (total >> 8) & 0xff; header[6] = (total >> 16) & 0xff; header[7] = (total >> 24) & 0xff;
  return concat([header, payload]);
}

// ---------- dispatch ----------
export function sniffKind(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45) return "webp";
  return null;
}

export function inspect(bytes) {
  const kind = sniffKind(bytes);
  if (!kind) return { kind: null, ok: false, error: "Not a JPEG, PNG or WebP photo. (HEIC/TIFF/RAW need a desktop tool like ExifTool — see the guide.)" };
  if (kind === "jpeg") return parseJpeg(bytes);
  if (kind === "png") return parsePng(bytes);
  return parseWebp(bytes);
}

export function cleanName(name) {
  const base = name.replace(/\.[^.]+$/, "");
  const ext = (name.match(/\.[^.]+$/) || [".jpg"])[0].toLowerCase();
  const safe = base.replace(/[^A-Za-z0-9-_]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "photo";
  return `${safe}-clean${ext}`;
}

export function concat(parts) {
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

// Minimal stored (no-compression) ZIP writer — enough for "download all".
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function makeZip(files) {
  // files: [{name, bytes}]
  const locals = [], centrals = [];
  let offset = 0;
  const enc = new TextEncoder();
  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const crc = crc32(f.bytes);
    const local = new Uint8Array(30);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true); dv.setUint32(14, crc, true);
    dv.setUint32(18, f.bytes.length, true); dv.setUint32(22, f.bytes.length, true);
    dv.setUint16(26, nameBytes.length, true);
    locals.push(local, nameBytes, f.bytes);
    const central = new Uint8Array(46);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, f.bytes.length, true); cv.setUint32(24, f.bytes.length, true);
    cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, offset, true);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + f.bytes.length;
  }
  const centralSize = centrals.reduce((a, p) => a + p.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return concat([...locals, ...centrals, end]);
}
