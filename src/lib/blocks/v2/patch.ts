import { BlockDocumentV2, BlockItem, BlockType, resolveFontOption } from "./types";
import { parseSafeVideoEmbedUrl } from "../../marketing";

function cloneDoc(doc: BlockDocumentV2): BlockDocumentV2 {
  return JSON.parse(JSON.stringify(doc)) as BlockDocumentV2;
}

function setNestedValue(obj: Record<string, any>, path: string, value: string): boolean {
  const parts = path.split(".").filter(Boolean);
  if (parts.length === 0) return false;
  let cur: any = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    const key = /^\d+$/.test(k) ? Number(k) : k;
    if (cur == null || typeof cur !== "object" || !(key in cur)) return false;
    cur = cur[key];
  }
  const last = parts[parts.length - 1];
  const lastKey = /^\d+$/.test(last) ? Number(last) : last;
  if (cur == null || typeof cur !== "object") return false;
  cur[lastKey] = value;
  return true;
}

const safeImageUrl = (v: string, fallback: string) =>
  /^https:\/\//i.test(v.trim()) || /^data:image\/(jpeg|png|webp);base64,/i.test(v.trim()) || /^\/uploads\//i.test(v.trim())
    ? v.trim()
    : fallback;

export function applyBlockFieldEdit(
  doc: BlockDocumentV2,
  blockId: string,
  fieldPath: string,
  value: string
): BlockDocumentV2 {
  const v = value.trim();
  if (!v) return doc;
  const next = cloneDoc(doc);
  const block = next.blocks.find((b) => b.id === blockId);
  if (!block) return doc;

  if (
    fieldPath === "heroImage" ||
    fieldPath === "beforeImage" ||
    fieldPath === "afterImage" ||
    /(?:^|\.)image$/i.test(fieldPath)
  ) {
    const safe = safeImageUrl(v, "");
    if (!safe) return doc;
    if (!setNestedValue(block.props, fieldPath, safe)) return doc;
    return next;
  }

  if (block.type === "video" && fieldPath === "videoUrl") {
    const embedUrl = parseSafeVideoEmbedUrl(v);
    if (!embedUrl) return doc;
    block.props.videoUrl = v;
    block.props.embedUrl = embedUrl;
    return next;
  }

  if (!setNestedValue(block.props, fieldPath, v)) return doc;

  if ((block.type === "navbar" || block.type === "footer") && fieldPath === "brandName") {
    next.theme.brandName = v;
    for (const b of next.blocks) {
      if ((b.type === "navbar" || b.type === "footer") && b.id !== block.id) {
        b.props.brandName = v;
      }
    }
  }
  if ((block.type === "navbar" || block.type === "footer" || block.type === "cta") && fieldPath === "hotline") {
    for (const b of next.blocks) {
      if ((b.type === "navbar" || b.type === "footer" || b.type === "cta") && b.id !== block.id) {
        b.props.hotline = v;
      }
    }
  }

  return next;
}

export function applyLegacyKeyEdit(doc: BlockDocumentV2, key: string, value: string): BlockDocumentV2 {
  const v = value.trim();
  if (!v) return doc;
  const next = cloneDoc(doc);

  const findBlock = (type: BlockType) => next.blocks.find((b) => b.type === type);

  if (key === "brandName" || key === "brandNameFooter") {
    next.theme.brandName = v;
    const nav = findBlock("navbar");
    const foot = findBlock("footer");
    if (nav) nav.props.brandName = v;
    if (foot) foot.props.brandName = v;
    return next;
  }
  if (key === "discountText") {
    const nav = findBlock("navbar");
    if (nav) nav.props.discountText = v;
    return next;
  }
  if (key === "tagline") {
    const nav = findBlock("navbar");
    if (nav) nav.props.tagline = v;
    return next;
  }
  if (key === "hotline" || key === "hotlineFooter") {
    for (const t of ["navbar", "cta", "footer"] as BlockType[]) {
      const b = findBlock(t);
      if (b) b.props.hotline = v;
    }
    return next;
  }
  if (key === "headline" || key === "subheadline" || key === "heroImage") {
    const hero = findBlock("hero");
    if (hero) {
      hero.props[key] = key === "heroImage" ? safeImageUrl(v, String(hero.props.heroImage || "")) : v;
    }
    return next;
  }

  const m = key.match(/^(feature-title|feature-desc|price-name|price-desc|price-val|price-orig|testi-comment|testi-name|testi-role)-(\d+)$/);
  if (!m) return doc;
  const idx = Number(m[2]);
  const map: Record<string, { type: BlockType; field: string }> = {
    "feature-title": { type: "features", field: "title" },
    "feature-desc": { type: "features", field: "desc" },
    "price-name": { type: "pricing", field: "name" },
    "price-desc": { type: "pricing", field: "desc" },
    "price-val": { type: "pricing", field: "price" },
    "price-orig": { type: "pricing", field: "originalPrice" },
    "testi-comment": { type: "testimonials", field: "comment" },
    "testi-name": { type: "testimonials", field: "name" },
    "testi-role": { type: "testimonials", field: "role" },
  };
  const target = map[m[1]];
  const blk = target ? findBlock(target.type) : undefined;
  if (blk && Array.isArray(blk.props.items) && blk.props.items[idx]) {
    blk.props.items[idx][target.field] = v;
  }
  return next;
}

export function toggleBlockVisibility(doc: BlockDocumentV2, blockId: string): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const b = next.blocks.find((x) => x.id === blockId);
  if (b) b.visible = !b.visible;
  return next;
}

export function setBlockVariant(doc: BlockDocumentV2, blockId: string, variant: string): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const b = next.blocks.find((x) => x.id === blockId);
  if (b) b.variant = variant;
  return next;
}

export function moveBlock(doc: BlockDocumentV2, blockId: string, direction: "up" | "down"): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const idx = next.blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) return doc;
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= next.blocks.length) return doc;
  const [item] = next.blocks.splice(idx, 1);
  next.blocks.splice(swapIdx, 0, item);
  return next;
}

export function reorderBlocks(doc: BlockDocumentV2, orderedIds: string[]): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const byId = new Map<string, BlockItem>(next.blocks.map((b) => [b.id, b]));
  const reordered: BlockItem[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      reordered.push(found);
      byId.delete(id);
    }
  }
  for (const leftover of byId.values()) {
    reordered.push(leftover);
  }
  next.blocks = reordered;
  return next;
}

export function addBlockListItem(doc: BlockDocumentV2, blockId: string): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const b = next.blocks.find((x) => x.id === blockId);
  if (!b || !Array.isArray(b.props.items)) return doc;
  if (b.props.items.length >= 6) return doc;

  const sample: Record<string, Record<string, any>> = {
    socialProof: { value: "100%", label: "Khách hài lòng" },
    features: { icon: "✨", title: "Lợi thế mới", desc: "Mô tả ngắn gọn giá trị nổi bật cho khách hàng." },
    pricing: { name: "Gói Mở Rộng", price: "990.000đ", originalPrice: "1.490.000đ", desc: "Trải nghiệm trọn vẹn dịch vụ cao cấp." },
    testimonials: { name: "Khách hàng mới", role: "Khách hàng thân thiết", comment: "Dịch vụ rất tận tâm và chuyên nghiệp.", rating: 5 },
    faq: { question: "Thời gian hỗ trợ và bảo hành như thế nào?", answer: "Chúng tôi hỗ trợ trực tiếp 7 ngày/tuần qua hotline và bảo hành theo văn bản cam kết." },
    gallery: {
      image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80",
      caption: "Hình ảnh thực tế mới",
    },
  };
  if (sample[b.type]) {
    b.props.items.push({ ...sample[b.type] });
  }
  return next;
}

export function removeBlockListItem(doc: BlockDocumentV2, blockId: string, index: number): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const b = next.blocks.find((x) => x.id === blockId);
  if (!b || !Array.isArray(b.props.items) || b.props.items.length <= 1) return doc;
  if (index < 0 || index >= b.props.items.length) return doc;
  b.props.items.splice(index, 1);
  return next;
}

export function patchSingleBlockProps(
  doc: BlockDocumentV2,
  blockId: string,
  newProps: Record<string, any>,
  newVariant?: string
): BlockDocumentV2 {
  const next = cloneDoc(doc);
  const b = next.blocks.find((x) => x.id === blockId);
  if (!b) return doc;
  b.props = { ...b.props, ...newProps };
  if (newVariant) b.variant = newVariant;
  if ((b.type === "navbar" || b.type === "footer") && typeof newProps.brandName === "string") {
    next.theme.brandName = newProps.brandName;
  }
  return next;
}

export function applyThemeFont(doc: BlockDocumentV2, fontId: string): BlockDocumentV2 {
  const next = cloneDoc(doc);
  next.theme.fontFamily = resolveFontOption(fontId).id;
  return next;
}
