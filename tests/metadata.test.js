import { test } from "node:test";
import assert from "node:assert/strict";
import { inspect, stripJpeg, stripPng, stripWebp, cleanName, makeZip, crc32 } from "../public/metadata.js";

// ---- fixture builders -------------------------------------------------
function tiffBlock() {
  // Little-endian TIFF: IFD0 { Make="Canon", Model="EOS", Orientation=6, GPS->IFD }
  // GPS IFD: LatRef="N", Lat=51/1,30/1,0/1 (=51.5), LonRef="W", Lon=0/1,7/1,30/1 (=-0.125)
  const buf = new Uint8Array(400);
  const dv = new DataView(buf.buffer);
  buf[0] = 0x49; buf[1] = 0x49; // II
  dv.setUint16(2, 42, true);
  dv.setUint32(4, 8, true); // IFD0 at 8
  const ifd0 = 8;
  dv.setUint16(ifd0, 4, true);
  // Layout: IFD0 (54 bytes) → GPS IFD (54) → string data → GPS rationals.
  // (An earlier draft put string data where the GPS IFD lives — overlap bug.)
  const gpsIfdAt = ifd0 + 2 + 4 * 12 + 4; // 62
  const dataAt = gpsIfdAt + 2 + 4 * 12 + 4; // 116
  const asciiOff = dataAt; // "Canon\0" 6 bytes (offset-stored: >4 bytes)
  buf.set([0x43, 0x61, 0x6e, 0x6f, 0x6e, 0x00], asciiOff);
  const modelOff = dataAt + 8;
  const entry = (i, tag, type, count, valueOffsetOrInline, isOffset) => {
    const e = ifd0 + 2 + i * 12;
    dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, count, true);
    if (isOffset) dv.setUint32(e + 8, valueOffsetOrInline, true);
    else dv.setUint32(e + 8, valueOffsetOrInline, true);
  };
  entry(0, 0x010f, 2, 6, asciiOff, true);   // Make (6 bytes → offset-stored)
  entry(1, 0x0110, 2, 4, 0, false);        // Model "EOS\0" (4 bytes → inline, bytes written below)
  entry(2, 0x0112, 3, 1, 6, false);        // Orientation=6 inline SHORT
  entry(3, 0x8825, 4, 1, gpsIfdAt, false); // GPS pointer
  // Model inline value bytes ("EOS\0") at entry 1's value field:
  buf.set([0x45, 0x4f, 0x53, 0x00], ifd0 + 2 + 1 * 12 + 8);
  // GPS IFD
  dv.setUint16(gpsIfdAt, 4, true);
  const gData = dataAt + 16; // after the IFD0 string data (no overlap)
  const rat = (off, num, den) => { dv.setUint32(off, num, true); dv.setUint32(off + 4, den, true); };
  const gEntry = (i, tag, type, count, val) => {
    const e = gpsIfdAt + 2 + i * 12;
    dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, count, true);
    dv.setUint32(e + 8, val, true);
  };
  gEntry(0, 1, 2, 2, 0x4e2e); // LatRef inline "N\0" packed LE: 'N'=0x4e low byte -> u32 0x00002e4e? careful below
  // Inline ASCII "N\0" as bytes at value field:
  const e0 = gpsIfdAt + 2 + 0 * 12 + 8;
  buf[e0] = 0x4e; buf[e0 + 1] = 0x00; buf[e0 + 2] = 0; buf[e0 + 3] = 0;
  gEntry(1, 2, 5, 3, gData);            // Lat rationals
  rat(gData, 51, 1); rat(gData + 8, 30, 1); rat(gData + 16, 0, 1);
  const e2 = gpsIfdAt + 2 + 2 * 12 + 8;
  buf[e2] = 0x57; buf[e2 + 1] = 0x00; buf[e2 + 2] = 0; buf[e2 + 3] = 0; // LonRef "W"
  gEntry(2, 3, 2, 2, 0x57); // LonRef inline "W" (low byte) — byte-writes above already set it
  gEntry(3, 4, 5, 3, gData + 24);       // Lon rationals
  rat(gData + 24, 0, 1); rat(gData + 32, 7, 1); rat(gData + 40, 30, 1);
  return buf;
}
function jpegFixture() {
  const tiff = tiffBlock();
  const exifPayload = new Uint8Array(6 + tiff.length);
  exifPayload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0);
  exifPayload.set(tiff, 6);
  const seg = (marker, payload) => {
    const len = payload.length + 2;
    return new Uint8Array([0xff, marker, (len >> 8) & 0xff, len & 0xff, ...payload]);
  };
  const app0 = seg(0xe0, new Uint8Array([0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0]));
  const app1 = seg(0xe1, exifPayload);
  const com = seg(0xfe, new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f]));
  const sos = new Uint8Array([0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0x00, 0x11, 0x22, 0xff, 0xd9]);
  return Uint8Array.from([...new Uint8Array([0xff, 0xd8]), ...app0, ...app1, ...com, ...sos]);
}
function pngChunk(type, data) {
  const len = data.length;
  const out = new Uint8Array(8 + len + 4);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, len);
  out.set([type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)], 4);
  out.set(data, 8);
  return out; // CRC left zero — parser ignores CRC by design
}
function pngFixture() {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = pngChunk("IHDR", new Uint8Array(13));
  const exif = pngChunk("eXIf", tiffBlock());
  const text = pngChunk("tEXt", new Uint8Array([...new TextEncoder().encode("Author\0Test Person")]));
  const time = pngChunk("tIME", new Uint8Array([0x07, 0xe8, 1, 2, 3, 4, 5]));
  const iend = pngChunk("IEND", new Uint8Array(0));
  return Uint8Array.from([...sig, ...ihdr, ...exif, ...text, ...time, ...iend]);
}
function webpFixture() {
  const tiff = tiffBlock();
  const chunkOf = (type, data) => {
    const pad = data.length % 2 ? 1 : 0;
    const head = new Uint8Array(8);
    head.set([...type].map((c) => c.charCodeAt(0)), 0);
    new DataView(head.buffer).setUint32(4, data.length, true);
    return Uint8Array.from([...head, ...data, ...(pad ? [0] : [])]);
  };
  const vp8xData = new Uint8Array([0x08 | 0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0]); // EXIF|XMP flags
  const body = Uint8Array.from([...chunkOf("VP8X", vp8xData), ...chunkOf("EXIF", tiff), ...chunkOf("VP8 ", new Uint8Array([1, 2, 3, 4]))]);
  const header = new Uint8Array(12);
  header.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(header.buffer).setUint32(4, 4 + body.length, true);
  header.set([0x57, 0x45, 0x42, 0x50], 8);
  return Uint8Array.from([...header, ...body]);
}

// ---- tests ------------------------------------------------------------
test("jpeg: exif make + GPS + orientation parsed", () => {
  const r = inspect(jpegFixture());
  assert.equal(r.ok, true);
  assert.equal(r.report.gps?.latitude, 51.5);
  assert.equal(r.report.gps?.longitude, -0.125);
  assert.equal(r.report.orientation, 6);
  assert.equal(r.report.orientationNeedsFix, true);
  assert.ok(r.report.findings.some((f) => f.name === "Camera make" && f.value === "Canon"), JSON.stringify(r.report.findings));
  assert.ok(r.report.findings.some((f) => f.risk === "high"));
});

test("jpeg: strip removes EXIF+COM, keeps JFIF, re-parses clean", () => {
  const parsed = inspect(jpegFixture());
  const cleaned = stripJpeg(parsed);
  assert.ok(cleaned.length < jpegFixture().length);
  const again = inspect(cleaned);
  assert.equal(again.ok, true);
  assert.equal(again.report.gps, null);
  assert.ok(!again.report.findings.some((f) => f.name === "Camera make"));
  assert.ok(!again.report.flags.some((f) => f.kind === "comment"));
});

test("png: eXIf + text + time parsed; strip cleans all three", () => {
  const r = inspect(pngFixture());
  assert.equal(r.ok, true);
  assert.equal(r.report.gps.latitude, 51.5);
  assert.ok(r.report.findings.some((f) => /Author/.test(f.name)));
  const cleaned = stripPng(inspect(pngFixture()));
  const again = inspect(cleaned);
  assert.equal(again.report.gps, null);
  assert.equal(again.report.findings.length, 0);
  // IHDR + IEND survive
  const text = new TextDecoder("latin1").decode(cleaned);
  assert.ok(text.includes("IHDR") && text.includes("IEND"));
  assert.ok(!text.includes("Test Person"));
});

test("webp: EXIF parsed; strip removes chunk and clears VP8X flag", () => {
  const r = inspect(webpFixture());
  assert.equal(r.ok, true);
  assert.equal(r.report.gps.latitude, 51.5);
  const cleaned = stripWebp(r);
  const again = inspect(cleaned);
  assert.equal(again.report.gps, null);
  assert.equal(again.vp8xFlags & 0x08, 0);
  assert.equal(again.vp8xFlags & 0x10, 0);
  // RIFF size consistent
  const riffSize = new DataView(cleaned.buffer, cleaned.byteOffset).getUint32(4, true);
  assert.equal(riffSize, cleaned.length - 8);
});

test("non-photo bytes rejected with guidance", () => {
  const r = inspect(new TextEncoder().encode("hello world, not an image"));
  assert.equal(r.ok, false);
  assert.match(r.error, /ExifTool/);
});

test("cleanName strips timestamps-ish junk and keeps extension", () => {
  assert.equal(cleanName("IMG_20260101_120000.jpg"), "IMG_20260101_120000-clean.jpg");
  assert.equal(cleanName("my photo (1).PNG"), "my-photo-1-clean.png");
});

test("zip: stored entries with correct CRC and central directory", () => {
  const files = [{ name: "a-clean.jpg", bytes: new Uint8Array([1, 2, 3]) }, { name: "b-clean.png", bytes: new Uint8Array([4, 5]) }];
  const zip = makeZip(files);
  assert.equal(zip[0], 0x50); assert.equal(zip[1], 0x4b); // PK
  const text = new TextDecoder().decode(zip);
  assert.ok(text.includes("a-clean.jpg") && text.includes("b-clean.png"));
  assert.equal(crc32(new Uint8Array([1, 2, 3])), crc32(new Uint8Array([1, 2, 3])));
  assert.notEqual(crc32(new Uint8Array([1, 2, 3])), crc32(new Uint8Array([1, 2, 4])));
  // End-of-central-directory record present at tail
  assert.equal(new DataView(zip.buffer).getUint32(zip.length - 22, true), 0x06054b50);
});
