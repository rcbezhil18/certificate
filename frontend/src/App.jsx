import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Download, Plus, Redo2, Save, Sparkles, Undo2, Upload } from "lucide-react";
import CertificateCanvas from "./components/CertificateCanvas";
import PropertiesPanel from "./components/PropertiesPanel";
import Sidebar from "./components/Sidebar";
import useHistory from "./hooks/useHistory";
import { apiForm, apiJson } from "./utils/api";

const initialFields = [
  { id: crypto.randomUUID(), placeholder: "{{name}}", text: "", x: 500, y: 350, font_size: 54, font_family: "Inter", color: "#ffffff", bold: true, italic: false, align: "center", letter_spacing: 0 },
];

export default function App() {
  const history = useHistory(initialFields);
  const fields = history.present;
  const [selectedIds, setSelectedIds] = useState(fields[0]?.id ? [fields[0].id] : []);
  const [templatePath, setTemplatePath] = useState("");
  const [templateImage, setTemplateImage] = useState(null);
  const [originalSize, setOriginalSize] = useState({ width: 1200, height: 900 });
  const [previewSize, setPreviewSize] = useState({ width: 980, height: 735 });
  const [mapping, setMapping] = useState({ name: "name", certificate_id: "certificate_id" });
  const [columns, setColumns] = useState([]);
  const [rowsPreview, setRowsPreview] = useState([]);
  const [rowsCount, setRowsCount] = useState(0);
  const [sheetPath, setSheetPath] = useState("");
  const [sampleData, setSampleData] = useState({ name: "Jane Doe", certificate_id: "PREVIEW-0001" });
  const [idPrefix, setIdPrefix] = useState("EVT2026");
  const [outputFormat, setOutputFormat] = useState("png");
  const [status, setStatus] = useState("Ready");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [progress, setProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [guides, setGuides] = useState({ v: null, h: null });
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState("templates");
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [generatedCount, setGeneratedCount] = useState(0);
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.body.classList.toggle("light-theme", !darkMode);
  }, [darkMode]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        history.undo();
      }
      if (e.ctrlKey && e.key.toLowerCase() === "y") {
        e.preventDefault();
        history.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [history]);

  useEffect(() => {
    apiJson("/saved-templates")
      .then((res) => setSavedTemplates(res.templates || []))
      .catch(() => {});
  }, []);

  const selected = useMemo(() => fields.find((f) => f.id === selectedIds[0]) || null, [fields, selectedIds]);
  const spacingLines = useMemo(() => {
    if (!selected) return [];
    const others = fields.filter((f) => f.id !== selected.id);
    if (!others.length) return [];
    let nearestX = others[0];
    let nearestY = others[0];
    for (const item of others) {
      if (Math.abs(item.x - selected.x) < Math.abs(nearestX.x - selected.x)) nearestX = item;
      if (Math.abs(item.y - selected.y) < Math.abs(nearestY.y - selected.y)) nearestY = item;
    }
    return [
      { x1: selected.x, y1: selected.y, x2: nearestX.x, y2: selected.y },
      { x1: selected.x, y1: selected.y, x2: selected.x, y2: nearestY.y },
    ];
  }, [fields, selected]);
  const showToast = (message) => {
    const id = crypto.randomUUID();
    setToasts((t) => [...t, { id, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2400);
  };

  const updateFields = (next) => history.set(next);
  const updateOne = (id, patch) => updateFields(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const onUploadTemplate = async (file) => {
    const form = new FormData();
    form.append("template", file);
    const res = await apiForm("/upload-template", form);
    setTemplatePath(res.template_path);
    setOriginalSize({ width: res.original_width, height: res.original_height });
    const ratio = res.original_width / res.original_height;
    const width = 980;
    setPreviewSize({ width, height: Math.round(width / ratio) });
    const img = new window.Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => setTemplateImage(img);
  };

  const onUploadSheet = async (file) => {
    const form = new FormData();
    form.append("sheet", file);
    const res = await apiForm("/upload-excel", form);
    setSheetPath(res.sheet_path);
    setColumns(res.columns.map((c) => String(c).trim().toLowerCase()));
    if (res.rows_preview?.[0]) {
      const row = {};
      Object.entries(res.rows_preview[0]).forEach(([k, v]) => {
        row[String(k).trim().toLowerCase()] = v;
      });
      setSampleData((prev) => ({ ...prev, ...row }));
    }
    setRowsPreview(res.rows_preview || []);
    setRowsCount(res.rows_count || 0);
    showToast("Excel uploaded");
  };

  const onGenerate = async () => {
    if (!templatePath || !sheetPath) return setStatus("Upload template and data first.");
    setStatus("Generating...");
    setProgress(10);
    const tick = setInterval(() => setProgress((p) => Math.min(92, p + 6)), 180);
    try {
      const payload = { template_path: templatePath, sheet_path: sheetPath, fields, mapping, id_prefix: idPrefix, output_format: outputFormat };
      const out = await apiJson("/generate-certificates", { method: "POST", body: JSON.stringify(payload) });
      setProgress(100);
      setDownloadUrl(out.download_url);
      setGeneratedCount(out.generated_count || 0);
      setStatus(`Generated ${out.generated_count} certificates.`);
      showToast("Certificates generated");
    } catch (e) {
      setStatus(e.message);
      setProgress(0);
    } finally {
      clearInterval(tick);
    }
  };

  const onSaveTemplate = async () => {
    await apiJson("/save-template", {
      method: "POST",
      body: JSON.stringify({ name: "Studio Template", template_path: templatePath, fields, mapping }),
    });
    setStatus("Template saved.");
    showToast("Template saved");
    const res = await apiJson("/saved-templates");
    setSavedTemplates(res.templates || []);
  };

  const addField = () => {
    const id = crypto.randomUUID();
    const next = [
      ...fields,
      {
        id,
        placeholder: "{{field}}",
        text: "New Field",
        x: Math.round(originalSize.width / 2),
        y: Math.round(originalSize.height / 2),
        font_size: 32,
        font_family: "Inter",
        color: "#ffffff",
        bold: false,
        italic: false,
        align: "center",
        letter_spacing: 0,
      },
    ];
    updateFields(next);
    setSelectedIds([id]);
    showToast("Field added");
  };

  const align = (side) => {
    if (!selected) return;
    if (side === "left") updateOne(selected.id, { x: 40 });
    if (side === "right") updateOne(selected.id, { x: originalSize.width - 40 });
  };

  const onDragMove = (id, x, y, doSnap) => {
    const threshold = 8;
    let nx = x;
    let ny = y;
    let v = null;
    let h = null;
    const centerX = originalSize.width / 2;
    const centerY = originalSize.height / 2;
    if (Math.abs(nx - centerX) < threshold) {
      nx = centerX;
      v = centerX;
    }
    if (Math.abs(ny - centerY) < threshold) {
      ny = centerY;
      h = centerY;
    }
    for (const other of fields) {
      if (other.id === id) continue;
      if (Math.abs(nx - other.x) < threshold) {
        nx = other.x;
        v = other.x;
      }
      if (Math.abs(ny - other.y) < threshold) {
        ny = other.y;
        h = other.y;
      }
    }
    if (doSnap && snapToGrid) {
      const grid = 20;
      nx = Math.round(nx / grid) * grid;
      ny = Math.round(ny / grid) * grid;
    }
    setGuides({ v, h });
    updateOne(id, { x: Math.round(nx), y: Math.round(ny) });
  };

  const onDragEnd = (id, x, y, doSnap) => {
    onDragMove(id, x, y, doSnap);
    setTimeout(() => setGuides({ v: null, h: null }), 300);
  };

  const onLayer = (dir) => {
    if (!selectedIds.length) return;
    const idx = fields.findIndex((f) => f.id === selectedIds[0]);
    if (idx < 0) return;
    const next = [...fields];
    const [item] = next.splice(idx, 1);
    const newIndex = dir === "front" ? Math.min(next.length, idx + 1) : Math.max(0, idx - 1);
    next.splice(newIndex, 0, item);
    updateFields(next);
  };

  const onGroup = () => {
    if (selectedIds.length < 2) return;
    const groupId = crypto.randomUUID();
    updateFields(fields.map((f) => (selectedIds.includes(f.id) ? { ...f, groupId } : f)));
    showToast("Grouped");
  };
  const onUngroup = () => {
    if (!selected) return;
    updateFields(fields.map((f) => (f.groupId && f.groupId === selected.groupId ? { ...f, groupId: null } : f)));
    showToast("Ungrouped");
  };

  const loadTemplate = (tpl) => {
    if (tpl.fields?.length) updateFields(tpl.fields);
    if (tpl.mapping) setMapping(tpl.mapping);
    if (tpl.template_path) setTemplatePath(tpl.template_path);
    showToast("Template loaded");
  };

  const onTransformEnd = (id, payload) => {
    updateOne(id, {
      x: Math.round(payload.x),
      y: Math.round(payload.y),
      font_size: Math.round(payload.font_size),
    });
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const autoLayout = () => {
    if (!fields.length) return;
    const width = originalSize.width;
    const height = originalSize.height;
    const safeXMin = width * 0.08;
    const safeXMax = width * 0.92;
    const safeYMin = height * 0.1;
    const safeYMax = height * 0.92;

    const usedY = [];
    const next = fields.map((field) => {
      const token = String(field.placeholder || "").replace(/[{}]/g, "").trim().toLowerCase();
      let xPct = 50;
      let yPct = 55;

      if (token.includes("name")) {
        xPct = 50;
        yPct = 45;
      } else if (token.includes("event")) {
        xPct = 50;
        yPct = 56;
      } else if (token.includes("date")) {
        xPct = 50;
        yPct = 87;
      } else if (token.includes("college")) {
        xPct = 50;
        yPct = 64;
      } else if (token.includes("certificate_id") || token.includes("id")) {
        xPct = 50;
        yPct = 93;
      }

      let x = (xPct / 100) * width;
      let y = (yPct / 100) * height;
      x = clamp(x, safeXMin, safeXMax);
      y = clamp(y, safeYMin, safeYMax);

      // Prevent stacking collisions by nudging fields down if near existing Y lanes.
      const minGap = Math.max(32, Number(field.font_size || 32) * 1.15);
      while (usedY.some((prevY) => Math.abs(prevY - y) < minGap) && y + minGap <= safeYMax) {
        y += minGap;
      }
      usedY.push(y);

      return {
        ...field,
        x: Math.round(x),
        y: Math.round(y),
        align: "center",
        layout_pct: { x: xPct, y: yPct },
      };
    });

    updateFields(next);
    setGuides({ v: width / 2, h: null });
    showToast("Auto layout applied");
    setTimeout(() => setGuides({ v: null, h: null }), 700);
  };

  return (
    <div
      className={`grid min-h-screen gap-4 p-4 transition-colors ${
        darkMode ? "text-slate-100" : "text-slate-800"
      } ${collapsedSidebar ? "xl:grid-cols-[72px_1fr_320px]" : "xl:grid-cols-[240px_1fr_320px]"}`}
    >
      <div className="space-y-2">
        <button className="glass w-full rounded-xl px-3 py-2 text-xs" onClick={() => setCollapsedSidebar((v) => !v)}>
          {collapsedSidebar ? "Expand" : "Collapse"}
        </button>
        {!collapsedSidebar && <Sidebar darkMode={darkMode} setDarkMode={setDarkMode} activeTab={activeTab} setActiveTab={setActiveTab} />}
      </div>

      <main className="space-y-3">
        <motion.div layout className="glass p-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="rounded-xl bg-white/10 px-3 py-2 text-sm hover:bg-white/20">
              <Upload size={14} className="mr-1 inline" /> Template
              <input type="file" className="hidden" accept=".png,.jpg,.jpeg" onChange={(e) => e.target.files?.[0] && onUploadTemplate(e.target.files[0])} />
            </label>
            <label className="rounded-xl bg-white/10 px-3 py-2 text-sm hover:bg-white/20">
              <Upload size={14} className="mr-1 inline" /> Excel/CSV
              <input type="file" className="hidden" accept=".csv,.xlsx,.xls" onChange={(e) => e.target.files?.[0] && onUploadSheet(e.target.files[0])} />
            </label>
            <button className="rounded-xl bg-indigo-500/80 px-3 py-2" onClick={addField}><Plus size={14} className="mr-1 inline" />Add Field</button>
            <button className="rounded-xl bg-gradient-to-r from-purple-500 via-blue-500 to-pink-500 px-3 py-2 text-white" onClick={autoLayout}>
              <Sparkles size={14} className="mr-1 inline" />
              Auto Layout
            </button>
            <button className="rounded-xl bg-white/10 px-3 py-2 disabled:opacity-50" disabled={!history.canUndo} onClick={history.undo}><Undo2 size={14} className="mr-1 inline" />Undo</button>
            <button className="rounded-xl bg-white/10 px-3 py-2 disabled:opacity-50" disabled={!history.canRedo} onClick={history.redo}><Redo2 size={14} className="mr-1 inline" />Redo</button>
            <button className="rounded-xl bg-emerald-500/80 px-3 py-2" onClick={onSaveTemplate}><Save size={14} className="mr-1 inline" />Save Template</button>
            <div className="rounded-xl bg-white/10 px-3 py-2">
              <label className="mr-2 text-xs">Zoom</label>
              <input type="range" min="0.4" max="2.2" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
            </div>
            <label className="rounded-xl bg-white/10 px-3 py-2 text-xs"><input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> Grid</label>
            <label className="rounded-xl bg-white/10 px-3 py-2 text-xs"><input type="checkbox" checked={showRulers} onChange={(e) => setShowRulers(e.target.checked)} /> Rulers</label>
            <label className="rounded-xl bg-white/10 px-3 py-2 text-xs"><input type="checkbox" checked={snapToGrid} onChange={(e) => setSnapToGrid(e.target.checked)} /> Snap</label>
          </div>
          <div className="mt-3 h-2 rounded bg-white/10"><div className="h-2 rounded bg-gradient-to-r from-indigo-400 to-cyan-300 transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="mt-2 text-sm text-slate-300">{status} {rowsCount > 0 ? `(${generatedCount}/${rowsCount})` : ""}</p>
        </motion.div>

        {activeTab === "templates" && (
          <motion.div layout className="glass p-3 text-sm text-slate-300">
            <strong className="text-slate-100">Templates panel</strong>
            <p className="mt-1">Upload a certificate image, arrange text layers, and save reusable template JSON.</p>
          </motion.div>
        )}
        {activeTab === "excel" && (
          <motion.div layout className="glass p-3 text-sm text-slate-300">
            <strong className="text-slate-100">Upload Excel panel</strong>
            <p className="mt-1">Use the Excel/CSV upload button in toolbar to parse rows and auto-map placeholders.</p>
          </motion.div>
        )}
        {activeTab === "assets" && (
          <motion.div layout className="glass p-3 text-sm text-slate-300">
            <strong className="text-slate-100">Assets panel</strong>
            <p className="mt-1">Manage text layers from the right panel and add unlimited dynamic placeholders.</p>
          </motion.div>
        )}
        {activeTab === "settings" && (
          <motion.div layout className="glass p-3 text-sm text-slate-300">
            <strong className="text-slate-100">Settings panel</strong>
            <p className="mt-1">Change theme, output format, and generation preferences from this workspace.</p>
          </motion.div>
        )}

        <CertificateCanvas
          templateImage={templateImage}
          originalSize={originalSize}
          previewSize={previewSize}
          fields={fields}
          selectedIds={selectedIds}
          setSelectedIds={setSelectedIds}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          sampleData={sampleData}
          mapping={mapping}
          zoom={zoom}
          pan={pan}
          setPan={setPan}
          showGrid={showGrid}
          showRulers={showRulers}
          snapToGrid={snapToGrid}
          guides={guides}
          spacingLines={spacingLines}
          onSelectionBox={() => {}}
          onTransformEnd={onTransformEnd}
        />

        <div className="glass grid grid-cols-3 gap-2 p-3 text-sm">
          <input className="rounded-xl bg-white/10 p-2" value={idPrefix} onChange={(e) => setIdPrefix(e.target.value)} />
          <select className="rounded-xl bg-white/10 p-2" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value)}>
            <option value="png">PNG</option>
            <option value="pdf">PDF</option>
          </select>
          <button className="rounded-xl bg-indigo-500 px-3 py-2" onClick={onGenerate}>Generate Bulk</button>
          {downloadUrl && (
            <a className="col-span-3 rounded-xl bg-emerald-500/80 px-3 py-2 text-center" href={downloadUrl}>
              <Download size={14} className="mr-1 inline" />Download ZIP
            </a>
          )}
        </div>
      </main>

      <div className="space-y-3">
        <PropertiesPanel
          selected={selected}
          selectionCount={selectedIds.length}
          onChangeField={updateOne}
          onAlign={align}
          onCenter={() => selected && updateOne(selected.id, { x: Math.round(originalSize.width / 2), align: "center" })}
          onLayer={onLayer}
          onGroup={onGroup}
          onUngroup={onUngroup}
        />
        <div className="glass p-4 text-sm">
          <h3 className="mb-2 font-semibold">Field Mapping</h3>
          {Array.from(new Set(fields.map((f) => String(f.placeholder).replace(/[{}]/g, "").toLowerCase()))).map((key) => (
            <div className="mb-2 grid grid-cols-2 gap-2" key={key}>
              <span className={`rounded px-2 py-1 ${mapping[key] ? "bg-white/10" : "bg-rose-500/20 text-rose-200"}`}>{`{{${key}}}`}</span>
              <select
                className="rounded bg-white/10 px-2 py-1"
                value={mapping[key] || ""}
                onChange={(e) => setMapping((m) => ({ ...m, [key]: e.target.value }))}
              >
                <option value="">Skip</option>
                <option value="certificate_id">certificate_id</option>
                {columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
        {activeTab === "templates" && (
          <div className="glass p-4 text-sm">
            <h3 className="mb-2 font-semibold">Saved Template Cards</h3>
            <div className="space-y-2">
              {savedTemplates.slice(0, 6).map((tpl) => (
                <button key={tpl.file} className="w-full rounded-xl bg-white/10 p-2 text-left hover:bg-white/20" onClick={() => loadTemplate(tpl)}>
                  <div className="font-medium">{tpl.name}</div>
                  <div className="text-xs text-slate-300">{tpl.created_at || "Saved"}</div>
                </button>
              ))}
            </div>
          </div>
        )}
        {activeTab === "excel" && (
          <div className="glass overflow-auto p-4 text-xs">
            <h3 className="mb-2 text-sm font-semibold">Excel Preview</h3>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="border border-white/10 px-2 py-1 text-left">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rowsPreview.slice(0, 5).map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td key={`${idx}-${col}`} className={`border border-white/10 px-2 py-1 ${row[col] ? "" : "bg-rose-500/20"}`}>
                        {String(row[col] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="pointer-events-none fixed right-4 top-4 z-50 space-y-2">
        {toasts.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-white/20 bg-slate-900/80 px-4 py-2 text-sm shadow-lg backdrop-blur">
            {t.message}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
