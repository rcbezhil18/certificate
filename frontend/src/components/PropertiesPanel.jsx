export default function PropertiesPanel({
  selected,
  selectionCount,
  onChangeField,
  onAlign,
  onCenter,
  onLayer,
  onGroup,
  onUngroup,
}) {
  if (!selected) {
    return <aside className="glass p-4 text-sm text-slate-300">Select a text layer to edit properties.</aside>;
  }

  const update = (key, value) => onChangeField(selected.id, { [key]: value });

  return (
    <aside className="glass space-y-2 p-4 text-sm">
      <h3 className="text-base font-semibold">Properties</h3>
      <label className="text-xs text-slate-300">Text Content</label>
      <input
        className="w-full rounded-xl bg-white/10 p-2"
        value={selected.text ?? ""}
        onChange={(e) => update("text", e.target.value)}
        placeholder="New Field"
      />
      <label className="text-xs text-slate-300">Placeholder Token</label>
      <input className="w-full rounded-xl bg-white/10 p-2" value={selected.placeholder} onChange={(e) => update("placeholder", e.target.value)} />
      <input type="number" className="w-full rounded-xl bg-white/10 p-2" value={selected.x} onChange={(e) => update("x", Number(e.target.value))} />
      <input type="number" className="w-full rounded-xl bg-white/10 p-2" value={selected.y} onChange={(e) => update("y", Number(e.target.value))} />
      <input type="range" min="12" max="140" value={selected.font_size} onChange={(e) => update("font_size", Number(e.target.value))} />
      <select className="w-full rounded-xl bg-white/10 p-2" value={selected.font_family || "Inter"} onChange={(e) => update("font_family", e.target.value)}>
        <option value="Inter">Inter</option>
        <option value="Poppins">Poppins</option>
        <option value="Playfair Display">Playfair Display</option>
        <option value="Montserrat">Montserrat</option>
        <option value="Roboto">Roboto</option>
      </select>
      <select className="w-full rounded-xl bg-white/10 p-2" value={selected.font_weight || 400} onChange={(e) => update("font_weight", Number(e.target.value))}>
        <option value={300}>Light</option>
        <option value={400}>Regular</option>
        <option value={600}>Semibold</option>
        <option value={700}>Bold</option>
      </select>
      <input type="color" className="h-10 w-full rounded-xl bg-white/10 p-1" value={selected.color} onChange={(e) => update("color", e.target.value)} />
      <label className="text-xs text-slate-300">Letter Spacing</label>
      <input type="range" min="0" max="20" step="0.5" value={selected.letter_spacing || 0} onChange={(e) => update("letter_spacing", Number(e.target.value))} />
      <label className="text-xs text-slate-300">Line Height</label>
      <input type="range" min="0.8" max="2.4" step="0.05" value={selected.line_height || 1.2} onChange={(e) => update("line_height", Number(e.target.value))} />
      <label className="text-xs text-slate-300">Opacity</label>
      <input type="range" min="0.1" max="1" step="0.05" value={selected.opacity ?? 1} onChange={(e) => update("opacity", Number(e.target.value))} />
      <label className="flex items-center gap-2 text-xs text-slate-300">
        <input type="checkbox" checked={!!selected.shadow} onChange={(e) => update("shadow", e.target.checked)} />
        Text Shadow
      </label>
      <select className="w-full rounded-xl bg-white/10 p-2" value={selected.align} onChange={(e) => update("align", e.target.value)}>
        <option value="left">Left</option>
        <option value="center">Center</option>
        <option value="right">Right</option>
      </select>
      <div className="grid grid-cols-2 gap-2">
        <button className="rounded-xl bg-indigo-500/80 p-2" onClick={() => onAlign("left")}>Align L</button>
        <button className="rounded-xl bg-indigo-500/80 p-2" onClick={() => onAlign("right")}>Align R</button>
      </div>
      <button className="w-full rounded-xl bg-emerald-500/80 p-2" onClick={onCenter}>Auto Center</button>
      <div className="grid grid-cols-2 gap-2">
        <button className="rounded-xl bg-fuchsia-500/70 p-2" onClick={() => onLayer("front")}>Bring Front</button>
        <button className="rounded-xl bg-fuchsia-500/70 p-2" onClick={() => onLayer("back")}>Send Back</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="rounded-xl bg-cyan-500/70 p-2 disabled:opacity-50" disabled={selectionCount < 2} onClick={onGroup}>Group</button>
        <button className="rounded-xl bg-cyan-500/70 p-2" onClick={onUngroup}>Ungroup</button>
      </div>
    </aside>
  );
}
