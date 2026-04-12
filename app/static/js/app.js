const state = {
  templatePath: "",
  sheetPath: "",
  columns: [],
  sampleRow: { name: "Jane Doe", department: "Computer Science", certificate_id: "EVT2026-0001" },
  fields: [
    { id: crypto.randomUUID(), placeholder: "{{name}}", x: 600, y: 350, font_family: "Poppins", font_size: 56, color: "#111827", bold: true, italic: false, align: "center", letter_spacing: 0 },
    { id: crypto.randomUUID(), placeholder: "{{department}}", x: 600, y: 450, font_family: "Inter", font_size: 30, color: "#374151", bold: false, italic: false, align: "center", letter_spacing: 0 },
    { id: crypto.randomUUID(), placeholder: "{{certificate_id}}", x: 120, y: 800, font_family: "Inter", font_size: 20, color: "#4b5563", bold: false, italic: false, align: "left", letter_spacing: 0 },
  ],
  mapping: { name: "name", department: "department", certificate_id: "certificate_id" },
};

const templateInput = document.getElementById("templateInput");
const uploadTemplateBtn = document.getElementById("uploadTemplateBtn");
const sheetInput = document.getElementById("sheetInput");
const uploadSheetBtn = document.getElementById("uploadSheetBtn");
const fieldSelector = document.getElementById("fieldSelector");
const placeholderInput = document.getElementById("placeholderInput");
const newPlaceholderInput = document.getElementById("newPlaceholderInput");
const xInput = document.getElementById("xInput");
const yInput = document.getElementById("yInput");
const fontFamilyInput = document.getElementById("fontFamilyInput");
const fontSizeInput = document.getElementById("fontSizeInput");
const letterSpacingInput = document.getElementById("letterSpacingInput");
const colorInput = document.getElementById("colorInput");
const boldInput = document.getElementById("boldInput");
const italicInput = document.getElementById("italicInput");
const alignInput = document.getElementById("alignInput");
const saveFieldBtn = document.getElementById("saveFieldBtn");
const removeFieldBtn = document.getElementById("removeFieldBtn");
const addFieldBtn = document.getElementById("addFieldBtn");
const previewBtn = document.getElementById("previewBtn");
const generateBtn = document.getElementById("generateBtn");
const idPrefixInput = document.getElementById("idPrefixInput");
const formatInput = document.getElementById("formatInput");
const statusBox = document.getElementById("statusBox");
const dataPreview = document.getElementById("dataPreview");
const mappingContainer = document.getElementById("mappingContainer");
const progressFill = document.getElementById("progressFill");
const darkModeToggle = document.getElementById("darkModeToggle");
const downloadLink = document.getElementById("downloadLink");
const canvas = document.getElementById("previewCanvas");
const ctx = canvas.getContext("2d");

let bgImage = null;
let activeDragField = null;
let progressTimer = null;

function setStatus(msg, type = "") {
  statusBox.textContent = msg;
  statusBox.className = `status ${type}`;
}

function normalizeToken(token) {
  return String(token || "").trim().replace(/^\{\{/, "").replace(/\}\}$/, "").trim().toLowerCase();
}

function toPlaceholder(token) {
  return `{{${normalizeToken(token)}}}`;
}

function getSelectedField() {
  return state.fields.find((f) => f.id === fieldSelector.value) || null;
}

function getTextForField(field) {
  const token = normalizeToken(field.placeholder);
  const mappedColumn = normalizeToken(state.mapping[token] || token);
  return String(state.sampleRow[mappedColumn] || (token === "certificate_id" ? state.sampleRow.certificate_id : ""));
}

function initFieldSelector() {
  fieldSelector.innerHTML = "";
  state.fields.forEach((field) => {
    const option = document.createElement("option");
    option.value = field.id;
    option.textContent = field.placeholder;
    fieldSelector.appendChild(option);
  });
  if (state.fields[0]) {
    fieldSelector.value = state.fields[0].id;
    loadFieldToInputs(state.fields[0].id);
  }
  renderMappingUI();
}

function loadFieldToInputs(fieldId) {
  const cfg = state.fields.find((f) => f.id === fieldId);
  if (!cfg) return;
  placeholderInput.value = cfg.placeholder;
  xInput.value = cfg.x;
  yInput.value = cfg.y;
  fontFamilyInput.value = cfg.font_family;
  fontSizeInput.value = cfg.font_size;
  letterSpacingInput.value = cfg.letter_spacing || 0;
  colorInput.value = cfg.color;
  boldInput.checked = cfg.bold;
  italicInput.checked = cfg.italic;
  alignInput.value = cfg.align;
}

function saveInputsToField() {
  const field = getSelectedField();
  if (!field) return;
  Object.assign(field, {
    placeholder: toPlaceholder(placeholderInput.value),
    x: Number(xInput.value || 0),
    y: Number(yInput.value || 0),
    font_family: fontFamilyInput.value,
    font_size: Number(fontSizeInput.value || 30),
    letter_spacing: Number(letterSpacingInput.value || 0),
    color: colorInput.value,
    bold: !!boldInput.checked,
    italic: !!italicInput.checked,
    align: alignInput.value,
  });

  const token = normalizeToken(field.placeholder);
  if (!state.mapping[token]) state.mapping[token] = token;
  initFieldSelector();
}

function drawText(text, cfg) {
  const style = `${cfg.italic ? "italic " : ""}${cfg.bold ? "bold " : ""}${cfg.font_size}px ${cfg.font_family}`;
  ctx.font = style;
  ctx.fillStyle = cfg.color;
  ctx.textBaseline = "top";
  let drawX = cfg.x;
  const width = ctx.measureText(text).width;
  const spacing = Number(cfg.letter_spacing || 0);
  const totalWidth = width + Math.max(0, text.length - 1) * spacing;
  if (cfg.align === "center") drawX = cfg.x - totalWidth / 2;
  if (cfg.align === "right") drawX = cfg.x - totalWidth;

  if (!spacing) {
    ctx.fillText(text, drawX, cfg.y);
    return;
  }

  let cursor = drawX;
  for (const ch of text) {
    ctx.fillText(ch, cursor, cfg.y);
    cursor += ctx.measureText(ch).width + spacing;
  }
}

function drawPreview() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (bgImage) ctx.drawImage(bgImage, 0, 0, canvas.width, canvas.height);
  else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#777";
    ctx.font = "24px Arial";
    ctx.fillText("Upload a certificate template to begin.", 320, 410);
  }

  const centerX = canvas.width / 2;
  ctx.strokeStyle = "rgba(99, 102, 241, 0.18)";
  ctx.beginPath();
  ctx.moveTo(centerX, 0);
  ctx.lineTo(centerX, canvas.height);
  ctx.stroke();

  state.fields.forEach((field) => drawText(getTextForField(field), field));
}

function fieldAtPosition(mx, my) {
  for (const cfg of state.fields) {
    const text = getTextForField(cfg);
    ctx.font = `${cfg.italic ? "italic " : ""}${cfg.bold ? "bold " : ""}${cfg.font_size}px ${cfg.font_family}`;
    const width = ctx.measureText(text).width + Math.max(0, text.length - 1) * Number(cfg.letter_spacing || 0);
    const height = cfg.font_size + 10;
    let x0 = cfg.x;
    if (cfg.align === "center") x0 = cfg.x - width / 2;
    if (cfg.align === "right") x0 = cfg.x - width;
    if (mx >= x0 && mx <= x0 + width && my >= cfg.y && my <= cfg.y + height) return cfg.id;
  }
  return null;
}

function renderMappingUI() {
  const uniqueTokens = [...new Set(state.fields.map((f) => normalizeToken(f.placeholder)).filter(Boolean))];
  mappingContainer.innerHTML = "";

  uniqueTokens.forEach((token) => {
    const row = document.createElement("div");
    row.className = "map-row";
    const lbl = document.createElement("span");
    lbl.textContent = `{{${token}}}`;

    const select = document.createElement("select");
    const emptyOpt = document.createElement("option");
    emptyOpt.value = "";
    emptyOpt.textContent = "-- Skip / Unmapped --";
    select.appendChild(emptyOpt);

    ["certificate_id", ...state.columns].forEach((col) => {
      const opt = document.createElement("option");
      opt.value = col;
      opt.textContent = col;
      select.appendChild(opt);
    });

    select.value = state.mapping[token] || "";
    select.addEventListener("change", () => {
      state.mapping[token] = select.value;
      drawPreview();
    });

    row.appendChild(lbl);
    row.appendChild(select);
    mappingContainer.appendChild(row);
  });
}

canvas.addEventListener("mousedown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  activeDragField = fieldAtPosition(x, y);
  if (activeDragField) {
    fieldSelector.value = String(activeDragField);
    loadFieldToInputs(activeDragField);
  }
});

canvas.addEventListener("mousemove", (e) => {
  if (!activeDragField) return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  const field = state.fields.find((f) => f.id === activeDragField);
  if (!field) return;
  field.x = Math.round(x);
  field.y = Math.round(y);
  if (fieldSelector.value === String(activeDragField)) loadFieldToInputs(activeDragField);
  drawPreview();
});

["mouseup", "mouseleave"].forEach((evt) => {
  canvas.addEventListener(evt, () => {
    activeDragField = null;
  });
});

fieldSelector.addEventListener("change", () => loadFieldToInputs(fieldSelector.value));
saveFieldBtn.addEventListener("click", () => {
  saveInputsToField();
  drawPreview();
  setStatus("Field style/position saved.", "success");
});
removeFieldBtn.addEventListener("click", () => {
  const id = fieldSelector.value;
  state.fields = state.fields.filter((f) => f.id !== id);
  initFieldSelector();
  drawPreview();
});

addFieldBtn.addEventListener("click", () => {
  const raw = newPlaceholderInput.value.trim();
  const token = normalizeToken(raw);
  if (!token) {
    setStatus("Enter placeholder name first.", "error");
    return;
  }
  state.fields.push({
    id: crypto.randomUUID(),
    placeholder: `{{${token}}}`,
    x: 600,
    y: 420,
    font_family: "Inter",
    font_size: 28,
    color: "#111827",
    bold: false,
    italic: false,
    align: "center",
    letter_spacing: 0,
  });
  if (!state.mapping[token]) state.mapping[token] = token;
  newPlaceholderInput.value = "";
  initFieldSelector();
  drawPreview();
});

previewBtn.addEventListener("click", drawPreview);

uploadTemplateBtn.addEventListener("click", async () => {
  if (!templateInput.files.length) {
    setStatus("Please choose a template image first.", "error");
    return;
  }

  const formData = new FormData();
  formData.append("template", templateInput.files[0]);
  setStatus("Uploading template...");

  const res = await fetch("/upload-template", { method: "POST", body: formData });
  const data = await res.json();
  if (!res.ok) {
    setStatus(data.error || "Template upload failed.", "error");
    return;
  }

  state.templatePath = data.template_path;
  const imgUrl = URL.createObjectURL(templateInput.files[0]);
  bgImage = new Image();
  bgImage.onload = () => drawPreview();
  bgImage.src = imgUrl;
  setStatus("Template uploaded successfully.", "success");
});

uploadSheetBtn.addEventListener("click", async () => {
  if (!sheetInput.files.length) {
    setStatus("Please choose a CSV/Excel file first.", "error");
    return;
  }

  const formData = new FormData();
  formData.append("sheet", sheetInput.files[0]);
  setStatus("Uploading sheet...");
  const res = await fetch("/upload-excel", { method: "POST", body: formData });
  const data = await res.json();

  if (!res.ok) {
    setStatus(data.error || "Sheet upload failed.", "error");
    return;
  }

  state.sheetPath = data.sheet_path;
  state.columns = (data.columns || []).map((c) => String(c).trim().toLowerCase());
  if (data.rows_preview.length > 0) {
    const row0 = {};
    Object.entries(data.rows_preview[0]).forEach(([k, v]) => {
      row0[String(k).trim().toLowerCase()] = v;
    });
    state.sampleRow = { ...state.sampleRow, ...row0 };
    drawPreview();
  }

  const columns = state.columns.join(", ");
  dataPreview.innerHTML = `<div><strong>Rows:</strong> ${data.rows_count}</div><div><strong>Detected Columns:</strong> ${columns}</div>`;
  renderMappingUI();
  setStatus("Sheet uploaded and preview loaded.", "success");
});

function startProgressAnimation() {
  clearInterval(progressTimer);
  let width = 5;
  progressFill.style.width = "5%";
  progressTimer = setInterval(() => {
    width = Math.min(92, width + Math.random() * 9);
    progressFill.style.width = `${width}%`;
  }, 250);
}

function stopProgressAnimation(success = true) {
  clearInterval(progressTimer);
  progressFill.style.width = success ? "100%" : "0%";
}

generateBtn.addEventListener("click", async () => {
  if (!state.templatePath || !state.sheetPath) {
    setStatus("Upload both template and participant sheet before generating.", "error");
    return;
  }

  saveInputsToField();
  setStatus("Generating certificates, please wait...");
  startProgressAnimation();
  downloadLink.classList.add("hidden");

  const payload = {
    template_path: state.templatePath,
    sheet_path: state.sheetPath,
    fields: state.fields,
    mapping: state.mapping,
    id_prefix: idPrefixInput.value.trim() || "EVT2026",
    output_format: formatInput.value,
  };

  const res = await fetch("/generate-certificates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) {
    stopProgressAnimation(false);
    setStatus(data.error || "Generation failed.", "error");
    return;
  }

  stopProgressAnimation(true);
  setStatus(`Generated ${data.generated_count} certificates successfully. Skipped ${data.skipped_rows || 0} rows.`, "success");
  downloadLink.href = data.download_url;
  downloadLink.textContent = "Download ZIP";
  downloadLink.classList.remove("hidden");
});

darkModeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
});

initFieldSelector();
drawPreview();
