"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { BLOCK_CATALOG, BlockDocumentV2 } from "@/lib/blocks/v2/types";

interface Props {
  doc: BlockDocumentV2;
  selectedBlockId: string | null;
  patchingBlockId: string | null;
  onSelectBlock: (blockId: string) => void;
  onToggleVisible: (blockId: string) => void;
  onMoveBlock: (blockId: string, dir: "up" | "down") => void;
  onReorderBlocks: (orderedIds: string[]) => void;
  onChangeVariant: (blockId: string, variant: string) => void;
  onAddListItem: (blockId: string) => void;
  onRemoveListItem: (blockId: string, idx: number) => void;
  onUpdateField?: (blockId: string, field: string, value: string) => void;
  onAiPatchBlock: (blockId: string, prompt: string, quickAction?: string) => Promise<void>;
}

const LIST_BLOCK_TYPES = new Set(["socialProof", "features", "gallery", "pricing", "testimonials", "faq"]);

export function BlockOutlinePanel({
  doc,
  selectedBlockId,
  patchingBlockId,
  onSelectBlock,
  onToggleVisible,
  onMoveBlock,
  onReorderBlocks,
  onChangeVariant,
  onAddListItem,
  onRemoveListItem,
  onUpdateField,
  onAiPatchBlock,
}: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [patchPrompts, setPatchPrompts] = useState<Record<string, string>>({});
  const [videoInputs, setVideoInputs] = useState<Record<string, string>>({});

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50/50">
      <div className="px-1 pb-1 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
          <Layers className="w-4 h-4 text-blue-600" />
          <span>Bố Cục Trang ({doc.blocks.length} Khối)</span>
        </div>
        <span className="text-[10px] font-bold text-slate-400">
          {doc.blocks.filter((b) => b.visible).length}/{doc.blocks.length} bật
        </span>
      </div>

      {doc.blocks.map((block, index) => {
        const meta = BLOCK_CATALOG[block.type];
        const isSelected = selectedBlockId === block.id;
        const hasItems = LIST_BLOCK_TYPES.has(block.type) && Array.isArray(block.props.items);
        const items: any[] = hasItems ? block.props.items : [];
        const promptVal = patchPrompts[block.id] || "";
        const isPatching = patchingBlockId === block.id;

        return (
          <div
            key={block.id}
            draggable
            onDragStart={() => setDragId(block.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragId || dragId === block.id) return;
              const ids = doc.blocks.map((b) => b.id);
              const from = ids.indexOf(dragId);
              const to = ids.indexOf(block.id);
              if (from !== -1 && to !== -1) {
                ids.splice(from, 1);
                ids.splice(to, 0, dragId);
                onReorderBlocks(ids);
              }
              setDragId(null);
            }}
            onClick={() => onSelectBlock(block.id)}
            className={`rounded-2xl border bg-white p-3 space-y-2.5 transition cursor-pointer ${
              isSelected
                ? "border-blue-500 ring-2 ring-blue-100 shadow-sm"
                : "border-slate-200/80 hover:border-slate-300"
            } ${!block.visible ? "opacity-60" : ""}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <GripVertical className="hidden lg:block w-3.5 h-3.5 text-slate-300 flex-shrink-0 cursor-grab" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{meta?.label || block.type}</p>
                  <p className="text-[10px] text-slate-400 truncate">{meta?.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => onMoveBlock(block.id, "up")}
                  className="p-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  title="Đẩy lên trên"
                  aria-label="Đẩy lên trên"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === doc.blocks.length - 1}
                  onClick={() => onMoveBlock(block.id, "down")}
                  className="p-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  title="Đẩy xuống dưới"
                  aria-label="Đẩy xuống dưới"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleVisible(block.id)}
                  className={`p-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    block.visible ? "text-emerald-600 hover:bg-emerald-50" : "text-slate-400 hover:bg-slate-100"
                  }`}
                  title={block.visible ? "Ẩn khối này" : "Hiện khối này"}
                  aria-label={block.visible ? "Ẩn khối này" : "Hiện khối này"}
                >
                  {block.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Chọn biến thể bố cục */}
            {meta && (
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap">Biến thể:</span>
                <select
                  value={block.variant}
                  onChange={(e) => onChangeVariant(block.id, e.target.value)}
                  className="flex-1 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500"
                >
                  {meta.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Mở rộng quản lý item & sửa bằng AI khi chọn khối */}
            {isSelected && (
              <div className="pt-2 border-t border-slate-100 space-y-2.5" onClick={(e) => e.stopPropagation()}>
                {block.type === "video" && onUpdateField && (
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">
                      Link YouTube hoặc Vimeo
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        value={videoInputs[block.id] ?? String(block.props.videoUrl || "")}
                        onChange={(e) => setVideoInputs((prev) => ({ ...prev, [block.id]: e.target.value }))}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const url = (videoInputs[block.id] ?? String(block.props.videoUrl || "")).trim();
                          if (url) onUpdateField(block.id, "videoUrl", url);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold transition"
                      >
                        Gắn video
                      </button>
                    </div>
                  </div>
                )}

                {hasItems && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">
                        Danh sách mục ({items.length})
                      </span>
                      <button
                        type="button"
                        disabled={items.length >= 6}
                        onClick={() => onAddListItem(block.id)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:text-blue-700 disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" /> Thêm mục
                      </button>
                    </div>
                    <div className="space-y-1">
                      {items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50 text-[11px] text-slate-700">
                          <span className="truncate">
                            #{idx + 1}: {it.title || it.name || it.question || it.caption || it.label || it.value || "Mục"}
                          </span>
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onRemoveListItem(block.id, idx)}
                              className="text-slate-400 hover:text-rose-600 p-0.5"
                              title="Xóa mục"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Rút gọn", action: "shorter", prompt: "Rút gọn câu chữ ngắn hơn 30%" },
                      { label: "Thuyết phục hơn", action: "persuasive", prompt: "Tối ưu văn phong CRO thuyết phục hơn" },
                      { label: "Tăng FOMO", action: "urgent", prompt: "Tăng tính khẩn cấp và ưu đãi có hạn" },
                      { label: "Sang trọng", action: "luxury", prompt: "Nâng cấp giọng văn sang trọng cao cấp" },
                    ].map((preset) => (
                      <button
                        key={preset.action}
                        type="button"
                        disabled={isPatching}
                        onClick={() => void onAiPatchBlock(block.id, preset.prompt, preset.action)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200/70 text-slate-700 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-40"
                      >
                        <Wand2 className="w-2.5 h-2.5 text-blue-600" />
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={promptVal}
                      onChange={(e) => setPatchPrompts((prev) => ({ ...prev, [block.id]: e.target.value }))}
                      placeholder={`Yêu cầu AI sửa riêng khối ${meta?.label.toLowerCase()}...`}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      disabled={isPatching || !promptVal.trim()}
                      onClick={async () => {
                        await onAiPatchBlock(block.id, promptVal);
                        setPatchPrompts((prev) => ({ ...prev, [block.id]: "" }));
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Sparkles className="w-3 h-3" />
                      {isPatching ? "..." : "Sửa AI"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
