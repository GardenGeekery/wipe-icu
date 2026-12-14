import { renderChrome, $, $$, esc, banner } from "/shared.js";
import { inspect, stripJpeg, stripPng, stripWebp, cleanName, makeZip } from "/metadata.js";

renderChrome("cleanup");

const MAX_FILES = 20, MAX_BYTES = 30 * 1024 * 1024;
const items = new Map(); // id -> {name, bytes, parsed, cleaned}
let seq = 0;

const dropZone = $("#dropZone"), fileInput = $("#fileInput"), errBox = $("#dropError");

["dragover", "dragenter"].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add("drag"); }));
["dragleave", "drop"].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove("drag"); }));
dropZone.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
fileInput.addEventListener("change", () => addFiles(fileInput.files));

async function addFiles(fileList) {
  banner(errBox, "err", "");
  const files = [...fileList];
  if (!files.length) return;
  if (items.size + files.length > MAX_FILES) {
    banner(errBox, "err", `That's a lot at once — add up to ${MAX_FILES} files total please.`);
    files.length = Math.max(0, MAX_FILES - items.size);
  }
  for (const file of files) {
    const id = `f${++seq}`;
    if (file.size > MAX_BYTES) {
      items.set(id, { name: file.name, error: `${(file.size / 1048576).toFixed(1)} MB exceeds the 30 MB per-file limit on this page (browser memory safety).` });
      continue;
    }
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const parsed = inspect(buf);
      items.set(id, { name: file.name, bytes: buf, parsed });
    } catch (e) {
      items.set(id, { name: file.name, error: `Couldn't read that file (${e?.name || "error"}).` });
    }
  }
  render();
}

function riskBadge(r) { return `<span class="badge ${r}">${r === "high" ? "High risk" : r === "medium" ? "Medium" : "Low"}</span>`; }
function fmtBytes(n) { return n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`; }

function render() {
  const list = $("#fileList");
  if (!items.size) { list.innerHTML = ""; $("#batchRow").hidden = true; $("#batchNote").textContent = ""; return; }
  const keepIcc = $("#keepIcc").checked;
  let cleanable = 0;
  list.innerHTML = [...items.entries()].map(([id, it]) => {
    if (it.error) return `<div class="file-row"><div><strong>${esc(it.name)}</strong><p class="small" style="color:var(--red);margin:4px 0 0">${esc(it.error)}</p></div><div class="spacer"></div><button type="button" class="btn ghost small" data-remove="${id}">Remove</button></div>`;
    const p = it.parsed;
    if (!p.ok) return `<div class="file-row"><div><strong>${esc(it.name)}</strong><p class="small" style="color:var(--red);margin:4px 0 0">${esc(p.error || "Could not parse this file.")}</p></div><div class="spacer"></div><button type="button" class="btn ghost small" data-remove="${id}">Remove</button></div>`;
    const r = p.report;
    const cleaned = p.kind === "jpeg" ? stripJpeg(p, { keepIcc }) : p.kind === "png" ? stripPng(p, { keepIcc }) : stripWebp(p, { keepIcc });
    it.cleaned = cleaned; cleanable++;
    const saved = it.bytes.length - cleaned.length;
    const rows = r.findings.length
      ? `<table><thead><tr><th>Field</th><th>Value</th><th>Risk</th></tr></thead><tbody>${r.findings.map((f) => `<tr><td>${esc(f.name)}</td><td>${f.gps ? `<a href="${esc(f.gps.mapsUrl)}" rel="noopener" target="_blank">${esc(f.value)} — view on map</a>` : esc(f.value)}</td><td>${riskBadge(f.risk)}</td></tr>`).join("")}</tbody></table>`
      : `<p class="small muted">No supported metadata fields found.</p>`;
    const flags = r.flags.map((f) => `<p class="banner ${f.severity === "high" ? "err" : f.severity === "medium" ? "warn" : "ok"}" style="margin:8px 0">${esc(f.label)}</p>`).join("");
    const orient = r.orientationNeedsFix
      ? `<p class="banner warn" style="margin:8px 0">This photo uses an orientation tag (value ${r.orientation}). Stripping metadata without fixing it may leave the photo sideways. The clean copy below keeps the tag's <em>effect</em> only if you use the orientation fix — see the note under the download button.</p>`
      : "";
    return `<div class="file-row">
      <div style="flex:1 1 100%">
        <strong>${esc(it.name)}</strong> <span class="muted small">${p.kind.toUpperCase()} · ${fmtBytes(it.bytes.length)} → ${fmtBytes(cleaned.length)}${saved > 0 ? ` (saved ${fmtBytes(saved)})` : ""}</span>
        <p style="margin:6px 0 0">${esc(r.summary)}</p>
        ${flags}${orient}
        ${rows}
        <div class="row no-print" style="margin-top:10px">
          <button type="button" class="btn small" data-download="${id}">Download clean copy (${esc(cleanName(it.name))})</button>
          ${r.orientationNeedsFix ? `<button type="button" class="btn ghost small" data-orientfix="${id}">Download with orientation baked in</button>` : ""}
          <button type="button" class="btn ghost small" data-remove="${id}">Remove</button>
        </div>
        <p class="small muted" data-verify="${id}" aria-live="polite"></p>
      </div>
    </div>`;
  }).join("");
  $("#batchRow").hidden = cleanable < 1;
  $("#batchNote").textContent = cleanable > 1 ? `${cleanable} files ready. ZIP downloads use stored (uncompressed) entries so your pixels are untouched.` : "";

  $$("#fileList [data-remove]").forEach((b) => b.addEventListener("click", () => { items.delete(b.dataset.remove); render(); }));
  $$("#fileList [data-download]").forEach((b) => b.addEventListener("click", () => downloadItem(b.dataset.download, false)));
  $$("#fileList [data-orientfix]").forEach((b) => b.addEventListener("click", () => downloadItem(b.dataset.orientfix, true)));
}

function triggerDownload(bytes, name, mime = "application/octet-stream") {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function orientFixJpeg(bytes) {
  // Re-encode through canvas so EXIF orientation is baked into pixels.
  const blob = new Blob([bytes], { type: "image/jpeg" });
  const img = await createImageBitmap(blob, { imageOrientation: "from-image" }).catch(() => null);
  if (!img) throw new Error("orientation_fix_unavailable");
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  c.getContext("2d").drawImage(img, 0, 0);
  const out = await new Promise((res) => c.toBlob((b) => res(b), "image/jpeg", 0.92));
  if (!out) throw new Error("encode_failed");
  return new Uint8Array(await out.arrayBuffer());
}

async function downloadItem(id, bakeOrientation) {
  const it = items.get(id);
  if (!it || !it.parsed?.ok) return;
  const verifyEl = $(`[data-verify="${id}"]`);
  let out = it.cleaned;
  let name = cleanName(it.name);
  try {
    if (bakeOrientation) {
      out = await orientFixJpeg(it.bytes);
      // Re-strip any metadata the encoder added (canvas output is usually clean, verify anyway).
      const re = inspect(out);
      const keepIcc = $("#keepIcc").checked;
      if (re.ok) out = re.kind === "jpeg" ? stripJpeg(re, { keepIcc }) : re.kind === "png" ? stripPng(re, { keepIcc }) : stripWebp(re, { keepIcc });
      name = name.replace(/-clean\./, "-clean-fixed.");
    }
  } catch {
    if (verifyEl) verifyEl.textContent = "Orientation fix isn't supported in this browser — use the plain clean copy and rotate manually if needed.";
    return;
  }
  const mime = it.parsed.kind === "png" ? "image/png" : it.parsed.kind === "webp" ? "image/webp" : "image/jpeg";
  triggerDownload(out, name, mime);
  // Verify the actual bytes we produced.
  const check = inspect(out);
  if (verifyEl) {
    if (check.ok) {
      const left = check.report.findings.length + (check.report.flags.filter((f) => f.severity !== "low").length ? 1 : 0);
      verifyEl.textContent = check.report.gps
        ? "⚠ Verification: GPS still present in the output — do not share this copy."
        : `✓ Verified: output re-scanned — ${check.report.findings.length} identifying field(s) remain${check.report.findings.length ? " (see summary above)" : ""}.`;
    } else if (verifyEl) verifyEl.textContent = "Downloaded, but verification re-scan failed — check the file before sharing.";
  }
}

$("#keepIcc").addEventListener("change", render);
$("#clearBtn").addEventListener("click", () => { items.clear(); fileInput.value = ""; render(); });
$("#downloadAllBtn").addEventListener("click", () => {
  const ready = [...items.values()].filter((it) => it.parsed?.ok && it.cleaned);
  if (!ready.length) return;
  const zip = makeZip(ready.map((it) => ({ name: cleanName(it.name), bytes: it.cleaned })));
  triggerDownload(zip, "wipe-icu-cleaned-photos.zip", "application/zip");
});
