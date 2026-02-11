import JSZip from "jszip";

const pasteArea = document.getElementById("pasteArea");
const rowCountEl = document.getElementById("rowCount");
const statusEl = document.getElementById("status");
const downloadBtn = document.getElementById("downloadBtn");

const MAX_ROWS = 100;

function parseRows(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const rows = [];

  for (const line of lines) {
    // Split by tab first (Excel), fallback to comma
    let parts = line.split("\t");
    if (parts.length < 2) {
      parts = line.split(",");
    }
    if (parts.length < 2) continue;

    const sku = (parts[0] || "").trim();
    const url = (parts[1] || "").trim();

    if (!sku || !url) continue;

    rows.push({ sku, url });
    if (rows.length >= MAX_ROWS) break;
  }

  return rows;
}

function updateRowCount() {
  const rows = parseRows(pasteArea.value);
  rowCountEl.textContent = `${rows.length} / ${MAX_ROWS} rows`;
}

pasteArea.addEventListener("input", () => {
  updateRowCount();
  statusEl.textContent = "";
});

async function downloadImagesAsZip(rows) {
  const zip = new JSZip();
  const folder = zip.folder("images");

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const { sku, url } = rows[i];
    statusEl.textContent = `Downloading ${i + 1} / ${rows.length}`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();

      let ext = "";
      const urlPath = new URL(url, window.location.href).pathname;
      const dotIndex = urlPath.lastIndexOf(".");
      if (dotIndex !== -1 && dotIndex < urlPath.length - 1) {
        ext = urlPath.slice(dotIndex);
      } else if (blob.type) {
        // Basic type -> extension mapping
        if (blob.type === "image/jpeg") ext = ".jpg";
        else if (blob.type === "image/png") ext = ".png";
        else if (blob.type === "image/gif") ext = ".gif";
        else if (blob.type === "image/webp") ext = ".webp";
        else ext = "";
      }

      const filename = (sku || `image_${i + 1}`) + ext;
      folder.file(filename, blob);
      successCount++;
    } catch (e) {
      console.error("Failed to fetch", url, e);
      failCount++;
    }
  }

  statusEl.textContent = "Creating ZIP…";
  const content = await zip.generateAsync({ type: "blob" });

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 19);
  const zipName = `images_${timestamp}.zip`;

  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = zipName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);

  statusEl.textContent = `Done: ${successCount} ok, ${failCount} failed`;
}

downloadBtn.addEventListener("click", async () => {
  const rows = parseRows(pasteArea.value);

  if (rows.length === 0) {
    statusEl.textContent = "No valid rows found.";
    return;
  }

  downloadBtn.disabled = true;
  pasteArea.disabled = true;
  statusEl.textContent = "Starting…";

  try {
    await downloadImagesAsZip(rows);
  } catch (e) {
    console.error(e);
    statusEl.textContent = "Error while creating ZIP.";
  } finally {
    downloadBtn.disabled = false;
    pasteArea.disabled = false;
  }
});

// Initial count
updateRowCount();