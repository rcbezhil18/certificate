import { useEffect, useMemo, useRef, useState } from "react";
import Konva from "konva";
import { Group, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";

export default function CertificateCanvas({
  templateImage,
  originalSize,
  previewSize,
  fields,
  onDragEnd,
  sampleData,
  mapping,
  zoom,
  pan,
  setPan,
  showGrid,
  snapToGrid,
  selectedIds,
  setSelectedIds,
  onDragMove,
  onSelectionBox,
  guides,
  spacingLines,
  showRulers,
  onTransformEnd,
}) {
  const scaleX = previewSize.width / originalSize.width;
  const scaleY = previewSize.height / originalSize.height;
  const measurer = useMemo(() => document.createElement("canvas").getContext("2d"), []);
  const stageRef = useRef(null);
  const trRef = useRef(null);
  const nodeRefs = useRef({});
  const [selectionRect, setSelectionRect] = useState(null);
  const gridSize = 40;

  const textWidth = (field, value) => {
    if (!measurer) return 0;
    const fontStyle = `${field.italic ? "italic " : ""}${field.bold ? "bold " : ""}${Math.max(12, field.font_size * scaleY)}px ${field.font_family || "Inter"}`;
    measurer.font = fontStyle;
    return measurer.measureText(value).width;
  };

  const resolveText = (placeholder) => {
    const key = String(placeholder || "").replace(/[{}]/g, "").trim().toLowerCase();
    const column = (mapping[key] || key).toLowerCase();
    if (key === "certificate_id") return sampleData.certificate_id || "PREVIEW-0001";
    return String(sampleData[column] || "");
  };

  const renderValue = (field) => {
    const manualText = String(field.text ?? "").trim();
    if (manualText) return manualText;
    const mapped = resolveText(field.placeholder);
    return mapped || field.placeholder || "New Field";
  };

  useEffect(() => {
    const transformer = trRef.current;
    if (!transformer) return;
    const nodes = selectedIds.map((id) => nodeRefs.current[id]).filter(Boolean);
    transformer.nodes(nodes);
    transformer.getLayer()?.batchDraw();
  }, [selectedIds, fields]);

  const stagePointerToCanvas = () => {
    const stage = stageRef.current;
    if (!stage) return { x: 0, y: 0 };
    const pos = stage.getPointerPosition();
    if (!pos) return { x: 0, y: 0 };
    return { x: pos.x / zoom, y: pos.y / zoom };
  };

  const renderedRect = (f) => {
    const value = resolveText(f.placeholder) || f.placeholder;
    const width = textWidth(f, value);
    const height = f.font_size * scaleY;
    return {
      x1: f.x * scaleX - width / 2,
      y1: f.y * scaleY - height / 2,
      x2: f.x * scaleX + width / 2,
      y2: f.y * scaleY + height / 2,
    };
  };

  return (
    <div className="glass overflow-auto p-3">
      <div className="mx-auto w-fit rounded-2xl border border-white/10 bg-slate-900/50 p-3">
        <Stage
          ref={stageRef}
          width={previewSize.width * zoom}
          height={previewSize.height * zoom}
          draggable={false}
          onMouseDown={(e) => {
            const isEmpty = e.target === e.target.getStage();
            if (isEmpty && e.evt.shiftKey) {
              const p = stagePointerToCanvas();
              setSelectionRect({ x: p.x, y: p.y, width: 0, height: 0 });
              return;
            }
            if (isEmpty) setSelectedIds([]);
          }}
          onMouseMove={() => {
            if (!selectionRect) return;
            const p = stagePointerToCanvas();
            setSelectionRect({
              ...selectionRect,
              width: p.x - selectionRect.x,
              height: p.y - selectionRect.y,
            });
          }}
          onMouseUp={() => {
            if (!selectionRect) return;
            const sx = Math.min(selectionRect.x, selectionRect.x + selectionRect.width);
            const sy = Math.min(selectionRect.y, selectionRect.y + selectionRect.height);
            const ex = Math.max(selectionRect.x, selectionRect.x + selectionRect.width);
            const ey = Math.max(selectionRect.y, selectionRect.y + selectionRect.height);
            const hits = fields
              .filter((f) => {
                const r = renderedRect(f);
                return r.x1 < ex && r.x2 > sx && r.y1 < ey && r.y2 > sy;
              })
              .map((f) => f.id);
            setSelectedIds(hits);
            onSelectionBox?.(hits);
            setSelectionRect(null);
          }}
        >
          <Layer>
            <Group scaleX={zoom} scaleY={zoom}>
              {templateImage && <KonvaImage image={templateImage} x={0} y={0} width={previewSize.width} height={previewSize.height} draggable={false} listening={false} />}
              {showGrid &&
                Array.from({ length: Math.ceil(previewSize.width / gridSize) }).map((_, i) => (
                  <Line key={`gv-${i}`} points={[i * gridSize, 0, i * gridSize, previewSize.height]} stroke="rgba(148,163,184,0.18)" strokeWidth={1} />
                ))}
              {showGrid &&
                Array.from({ length: Math.ceil(previewSize.height / gridSize) }).map((_, i) => (
                  <Line key={`gh-${i}`} points={[0, i * gridSize, previewSize.width, i * gridSize]} stroke="rgba(148,163,184,0.18)" strokeWidth={1} />
                ))}
            {fields.map((f) => {
              const value = renderValue(f);
              const width = textWidth(f, value);
              const isSelected = selectedIds.includes(f.id);
              return (
              <Text
                key={f.id}
                ref={(node) => {
                  if (node) nodeRefs.current[f.id] = node;
                }}
                id={f.id}
                text={value}
                x={f.x * scaleX}
                y={f.y * scaleY}
                fontSize={f.font_size * scaleY}
                fontVariant={f.font_weight >= 700 ? "small-caps" : "normal"}
                fontStyle={`${f.bold ? "bold " : ""}${f.italic ? "italic" : ""}`.trim()}
                fontFamily={f.font_family || "Inter"}
                fill={f.color || "#ffffff"}
                align="center"
                letterSpacing={Number(f.letter_spacing || 0) * scaleX}
                lineHeight={Number(f.line_height || 1.2)}
                opacity={typeof f.opacity === "number" ? f.opacity : 1}
                shadowEnabled={!!f.shadow}
                shadowBlur={f.shadow ? 8 : 0}
                shadowColor={f.shadow ? "rgba(0,0,0,0.65)" : undefined}
                offsetX={width / 2}
                offsetY={(f.font_size * scaleY) / 2}
                draggable
                onDragStart={(e) => {
                  e.cancelBubble = true;
                }}
                onClick={(e) => {
                  if (e.evt.shiftKey) {
                    if (isSelected) setSelectedIds(selectedIds.filter((id) => id !== f.id));
                    else setSelectedIds([...selectedIds, f.id]);
                  } else {
                    setSelectedIds([f.id]);
                  }
                }}
                onTap={() => setSelectedIds([f.id])}
                onDragMove={(e) => {
                  e.cancelBubble = true;
                  onDragMove(f.id, e.target.x() / scaleX, e.target.y() / scaleY, snapToGrid);
                }}
                onDragEnd={(e) => {
                  e.cancelBubble = true;
                  onDragEnd(f.id, e.target.x() / scaleX, e.target.y() / scaleY, snapToGrid);
                }}
                onTransformEnd={(e) => {
                  const node = e.target;
                  onTransformEnd?.(f.id, {
                    x: node.x() / scaleX,
                    y: node.y() / scaleY,
                    font_size: Math.max(12, (node.fontSize() * node.scaleY()) / scaleY),
                  });
                  node.scaleX(1);
                  node.scaleY(1);
                }}
                stroke={isSelected ? "#38bdf8" : undefined}
                strokeWidth={isSelected ? 0.6 : 0}
              />
              );
            })}
            {selectionRect && (
              <Rect
                x={selectionRect.x}
                y={selectionRect.y}
                width={selectionRect.width}
                height={selectionRect.height}
                fill="rgba(56,189,248,0.15)"
                stroke="#38bdf8"
                dash={[4, 4]}
              />
            )}
            {spacingLines.map((line, i) => (
              <Line key={`spacing-${i}`} points={[line.x1 * scaleX, line.y1 * scaleY, line.x2 * scaleX, line.y2 * scaleY]} stroke="#f472b6" dash={[4, 3]} />
            ))}
            {guides.v != null && (
              <Line points={[guides.v * scaleX, 0, guides.v * scaleX, previewSize.height]} stroke="#22d3ee" dash={[5, 5]} />
            )}
            {guides.h != null && (
              <Line points={[0, guides.h * scaleY, previewSize.width, guides.h * scaleY]} stroke="#22d3ee" dash={[5, 5]} />
            )}
            <Transformer
              ref={trRef}
              rotateEnabled={false}
              enabledAnchors={["middle-left", "middle-right"]}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 30) return oldBox;
                return newBox;
              }}
            />
            </Group>
          </Layer>
          {showRulers && (
            <Layer listening={false}>
              <Rect x={0} y={0} width={previewSize.width * zoom} height={20} fill="rgba(15,23,42,0.9)" />
              <Rect x={0} y={0} width={20} height={previewSize.height * zoom} fill="rgba(15,23,42,0.9)" />
              {Array.from({ length: Math.ceil((previewSize.width * zoom) / 100) }).map((_, i) => (
                <Text key={`rx-${i}`} x={24 + i * 100} y={2} text={`${i * 100}`} fontSize={10} fill="#cbd5e1" />
              ))}
              {Array.from({ length: Math.ceil((previewSize.height * zoom) / 100) }).map((_, i) => (
                <Text key={`ry-${i}`} x={2} y={24 + i * 100} text={`${i * 100}`} fontSize={10} fill="#cbd5e1" />
              ))}
            </Layer>
          )}
        </Stage>
      </div>
    </div>
  );
}
