import { IndustryType } from "../types";
import { BlockDocumentV2 } from "./v2/types";
import { isBlockDocumentV2, migrateConfigV1ToV2, normalizeBlockDocument, extractV1FromV2 } from "./v2/migrate";
import { renderBlockDocumentHtml } from "./v2/renderer";

export * from "./v2/types";
export {
  isBlockDocumentV2,
  migrateConfigV1ToV2,
  normalizeBlockDocument,
  extractV1FromV2,
} from "./v2/migrate";
export { renderBlockDocumentHtml, renderSingleBlockHtml } from "./v2/renderer";
export {
  applyBlockFieldEdit,
  applyLegacyKeyEdit,
  applyThemeFont,
  toggleBlockVisibility,
  setBlockVariant,
  moveBlock,
  reorderBlocks,
  addBlockListItem,
  removeBlockListItem,
  patchSingleBlockProps,
} from "./v2/patch";
export {
  SHOWCASE_TEMPLATES,
  buildDocFromTemplatePreset,
  type TemplatePresetItem,
  type TemplateCategory,
} from "./templates-catalog";

export interface TemplateBlockConfig {
  brandName: string;
  tagline: string;
  headline: string;
  subheadline: string;
  discountText: string;
  primaryColorHex: string;
  accentColorHex: string;
  heroImage: string;
  hotline: string;
  features: { title: string; desc: string; icon: string }[];
  pricing: { name: string; price: string; originalPrice: string; desc: string; badge?: string }[];
  testimonials: { name: string; role: string; comment: string; rating: number }[];
}

export interface ColorTheme {
  id: string;
  name: string;
  primary: string;
  accent: string;
  previewBg: string;
}

// Bảng màu chuẩn mực, nhã nhặn, cao cấp (Không chói, không sến, chuẩn SaaS quốc tế)
export const COLOR_THEMES: ColorTheme[] = [
  { id: "blue", name: "Xanh Hoàng Gia (Chuẩn mực SaaS)", primary: "#1d4ed8", accent: "#0284c7", previewBg: "bg-blue-600" },
  { id: "teal", name: "Ngọc Lam Nhã Nhặn (Spa / Y Tế)", primary: "#0f766e", accent: "#0d9488", previewBg: "bg-teal-700" },
  { id: "slate", name: "Xám Đen Hiện Đại (Minimalist / Tech)", primary: "#0f172a", accent: "#334155", previewBg: "bg-slate-900" },
  { id: "emerald", name: "Xanh Rừng Sinh Thái (Eco / F&B)", primary: "#047857", accent: "#059669", previewBg: "bg-emerald-700" },
  { id: "rose", name: "Hồng Rượu Vang (Thời Trang / Mỹ Phẩm)", primary: "#be123c", accent: "#e11d48", previewBg: "bg-rose-700" },
  { id: "amber", name: "Nâu Ấm Cà Phê (F&B / Thủ Công)", primary: "#78350f", accent: "#92400e", previewBg: "bg-amber-800" },
];

export const INDUSTRY_PRESETS: Record<IndustryType, TemplateBlockConfig> = {
  spa: {
    brandName: "Viện Thẩm Mỹ Ban Mai",
    tagline: "CHĂM SÓC SẮC ĐẸP CHUẨN Y KHOA",
    headline: "Lấy lại vóc dáng thon gọn và làn da căng mịn tự nhiên",
    subheadline: "Liệu trình trẻ hóa đa tầng kết hợp công nghệ tế bào gốc Hoa Kỳ. Thăm khám trực tiếp cùng bác sĩ chuyên khoa 15 năm kinh nghiệm.",
    discountText: "Ưu đãi tuần lễ khai trương: Giảm 40% cho 50 lượt đặt hẹn đầu tiên",
    primaryColorHex: "#1d4ed8",
    accentColorHex: "#0284c7",
    heroImage: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80",
    hotline: "0988.123.456",
    features: [
      { title: "Bác sĩ trực tiếp thăm khám", desc: "Soi da, phân tích chỉ số cơ thể và lên phác đồ điều trị riêng biệt cho từng cơ địa.", icon: "👩‍⚕️" },
      { title: "Cam kết văn bản minh bạch", desc: "Ký văn bản cam kết hiệu quả rõ ràng trước khi bắt đầu thực hiện liệu trình.", icon: "📜" },
      { title: "Bảo mật thông tin khách hàng", desc: "Dữ liệu hồ sơ bệnh án được bảo mật tuyệt đối theo tiêu chuẩn Luật DLCN 91/2025.", icon: "🛡️" }
    ],
    pricing: [
      { name: "Buổi Trải Nghiệm", price: "299.000đ", originalPrice: "500.000đ", desc: "Thăm khám chuyên sâu và 01 buổi massage giải cơ săn chắc bụng." },
      { name: "Liệu Trình Điêu Khắc VIP", price: "1.890.000đ", originalPrice: "3.200.000đ", desc: "Trọn gói 5 buổi công nghệ cao + tặng kèm gói thải độc da collagen.", badge: "ĐƯỢC CHỌN NHIỀU NHẤT" },
      { name: "Gói Tái Sinh Toàn Diện", price: "4.500.000đ", originalPrice: "7.500.000đ", desc: "Cam kết giảm 10-15cm vòng eo và bảo hành duy trì vóc dáng 2 năm." }
    ],
    testimonials: [
      { name: "Chị Minh Thư (32 tuổi, Hà Nội)", role: "Khách hàng thân thiết", comment: "Sau khi sinh bé thứ 2 mình rất tự ti về vòng eo. Sau gói 5 buổi ở Ban Mai eo mình gọn hẳn 8cm, dịch vụ rất nhẹ nhàng và chu đáo.", rating: 5 },
      { name: "Chị Lan Anh (28 tuổi, Cầu Giấy)", role: "Chủ cửa hàng thời trang", comment: "Không gian spa yên tĩnh, sạch sẽ, bác sĩ tư vấn rất kỹ chứ không chèo kéo bán thêm gói. Rất hài lòng!", rating: 5 }
    ]
  },
  coffee: {
    brandName: "The Mộc Specialty Coffee",
    tagline: "CÀ PHÊ NGUYÊN BẢN TÂY NGUYÊN",
    headline: "Khởi đầu ngày mới với tách cà phê mộc rang tay thượng hạng",
    subheadline: "100% hạt Arabica Cầu Đất và Robusta Pleiku hái chín cây. Rang mới mỗi mẻ bằng máy Probat, không tẩm ướp hương liệu nhân tạo.",
    discountText: "Ưu đãi trải nghiệm: Mua 1 tặng 1 toàn bộ menu cà phê hạt trong tuần này",
    primaryColorHex: "#78350f",
    accentColorHex: "#92400e",
    heroImage: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80",
    hotline: "0905.888.999",
    features: [
      { title: "Hạt chín cây tuyển thủ công", desc: "Thu hoạch từng quả cà phê chín mọng từ các nông hộ trồng tự nhiên tại Cầu Đất, Đà Lạt.", icon: "🌱" },
      { title: "Rang mộc chuẩn quốc tế", desc: "Quy trình rang kiểm soát nhiệt độ nghiêm ngặt, giữ trọn hậu vị ngọt thanh và hương hoa tự nhiên.", icon: "🔥" },
      { title: "Đóng gói van một chiều", desc: "Bảo quản độ tươi mới tối ưu trong 6 tháng, giao hàng tận nơi nhanh chóng trong ngày.", icon: "📦" }
    ],
    pricing: [
      { name: "Gói Mộc Truyền Thống (250g)", price: "125.000đ", originalPrice: "160.000đ", desc: "Blend 70% Robusta & 30% Arabica, đậm đà, thích hợp pha phin mỗi sáng." },
      { name: "Gói Cầu Đất Đặc Biệt (500g)", price: "249.000đ", originalPrice: "320.000đ", desc: "100% Arabica Cầu Đất thơm nồng nàn hương trái cây, chua dịu tự nhiên.", badge: "BÁN CHẠY NHẤT" },
      { name: "Hộp Quà Tinh Hoa (1kg)", price: "480.000đ", originalPrice: "650.000đ", desc: "Tặng kèm 01 phin nhôm anot cao cấp và thiệp cảm ơn trang nhã." }
    ],
    testimonials: [
      { name: "Anh Tuấn (35 tuổi, Quận 1)", role: "Khách hàng đặt định kỳ", comment: "Vị cà phê rất mộc và sạch, uống êm bụng chứ không bị cồn cào hay say như cà phê pha độn ở quán ngoài.", rating: 5 },
      { name: "Chị Thảo (29 tuổi, Bình Thạnh)", role: "Thiết kế đồ họa", comment: "Bao bì đẹp mắt, hạt rang đều màu và thơm nức. Đã giới thiệu cho cả văn phòng cùng mua.", rating: 5 }
    ]
  },
  course: {
    brandName: "NextGen AI Academy",
    tagline: "HỌC VIỆN ĐÀO TẠO KỸ NĂNG CÔNG NGHỆ THỰC CHIẾN",
    headline: "Làm chủ công nghệ Generative AI để tăng 5x hiệu suất công việc",
    subheadline: "Khóa huấn luyện 30 ngày từ cơ bản đến chuyên sâu: Viết prompt chính xác, tự động hóa quy trình với n8n và xây dựng ứng dụng AI không cần code.",
    discountText: "Học bổng trợ giá 50% – Dành cho 20 học viên đăng ký sớm trong tháng",
    primaryColorHex: "#1d4ed8",
    accentColorHex: "#0284c7",
    heroImage: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80",
    hotline: "0912.333.444",
    features: [
      { title: "Giáo trình cập nhật liên tục", desc: "Thực hành trực tiếp trên các mô hình mới nhất năm 2026: Claude 3.7, GPT-4.5, Gemini 2.0.", icon: "💻" },
      { title: "Kèm cặp đồ án thực tế 1:1", desc: "Đội ngũ mentor đồng hành hướng dẫn giải quyết bài toán cụ thể của từng học viên.", icon: "🤝" },
      { title: "Cấp chứng chỉ hoàn thành", desc: "Chứng chỉ xác thực năng lực thực hành, hỗ trợ kết nối cơ hội việc làm sau khóa học.", icon: "🎓" }
    ],
    pricing: [
      { name: "Khóa Tự Học (Self-paced)", price: "990.000đ", originalPrice: "1.990.000đ", desc: "Truy cập trọn đời kho 40 video bài giảng và thư viện câu lệnh mẫu." },
      { name: "Lớp Trực Tuyến Cùng Mentor", price: "2.490.000đ", originalPrice: "4.990.000đ", desc: "8 buổi học tương tác trực tiếp qua Zoom + sửa đồ án tốt nghiệp 1:1.", badge: "KHUYÊN DÙNG" },
      { name: "Đào Tạo Doanh Nghiệp (In-house)", price: "9.990.000đ", originalPrice: "18.000.000đ", desc: "Chuyển giao quy trình tự động hóa AI may đo riêng cho nhóm 5 người." }
    ],
    testimonials: [
      { name: "Hoàng Nam (24 tuổi, Đà Nẵng)", role: "Chuyên viên nội dung", comment: "Trước đây mình mất 2 ngày mới soạn xong kịch bản tiếp thị. Giờ áp dụng quy trình học chỉ mất 40 phút mà chất lượng tốt hơn hẳn.", rating: 5 },
      { name: "Thanh Hương (31 tuổi, TP.HCM)", role: "Quản lý kinh doanh", comment: "Nội dung rất thực tế, không lý thuyết rườm rà. Đã giúp đội ngũ của mình tiết kiệm được rất nhiều thời gian mỗi tuần.", rating: 5 }
    ]
  },
  fashion: {
    brandName: "L'AURA Studio",
    tagline: "THỜI TRANG TỐI GIẢN & THANH LỊCH",
    headline: "Bộ sưu tập mùa hè: Vẻ đẹp tinh tế trong từng đường may",
    subheadline: "Chất liệu lụa satin và tơ tằm thiên nhiên cao cấp, thoáng mát tuyệt đối. Phom dáng tôn nét đẹp tự nhiên của người phụ nữ hiện đại.",
    discountText: "Ưu đãi đặc biệt: Giảm 30% cho mọi đơn hàng từ 2 sản phẩm trở lên",
    primaryColorHex: "#be123c",
    accentColorHex: "#e11d48",
    heroImage: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80",
    hotline: "0977.654.321",
    features: [
      { title: "Vải dệt tự nhiên tuyển chọn", desc: "Thoáng mát, mềm mại, thấm hút mồ hôi tối ưu và an toàn với làn da nhạy cảm.", icon: "✨" },
      { title: "Đổi size tận nơi trong 7 ngày", desc: "Hỗ trợ đổi mẫu hoặc đổi size miễn phí nếu chưa vừa ý, đảm bảo sự an tâm tuyệt đối.", icon: "🔄" },
      { title: "Đóng gói hộp quà sang trọng", desc: "Mỗi sản phẩm đều đi kèm hộp cứng và thiệp cảm ơn trang nhã, sẵn sàng làm quà tặng.", icon: "🎁" }
    ],
    pricing: [
      { name: "Đầm Lụa Dạo Phố", price: "485.000đ", originalPrice: "690.000đ", desc: "Thiết kế cổ V thanh thoát, dáng suông xếp ly nhẹ nhàng che khuyết điểm." },
      { name: "Set Blazer Công Sở", price: "890.000đ", originalPrice: "1.250.000đ", desc: "Áo vest cúc bọc kèm chân váy chữ A cao cấp, phong cách thanh lịch hiện đại.", badge: "BST BÁN CHẠY" },
      { name: "Đầm Dạ Hội Tơ Tằm", price: "1.650.000đ", originalPrice: "2.300.000đ", desc: "Chất liệu tơ tằm cao cấp thêu hoa văn thủ công, mềm mại và trang nhã." }
    ],
    testimonials: [
      { name: "Chị Ngọc Hà (27 tuổi, Hà Nội)", role: "MC sự kiện", comment: "Váy mặc lên form rất chuẩn, chất vải mướt mịn và thoáng mát. Chắc chắn sẽ tiếp tục ủng hộ các bộ sưu tập tiếp theo.", rating: 5 },
      { name: "Chị Mai Linh (33 tuổi, Hải Phòng)", role: "Trưởng phòng đối ngoại", comment: "Set blazer đi làm vừa kín đáo vừa sang trọng, đồng nghiệp trong công ty ai cũng khen đẹp.", rating: 5 }
    ]
  },
  general: {
    brandName: "Việt Phát Solutions",
    tagline: "GIẢI PHÁP PHÁT TRIỂN DOANH NGHIỆP BỀN VỮNG",
    headline: "Đột phá doanh thu và tiếp cận khách hàng tiềm năng hiệu quả",
    subheadline: "Hệ sinh thái giải pháp dịch vụ chuyên nghiệp, giúp tối ưu chi phí vận hành và nâng cao tỷ lệ chuyển đổi đơn hàng vượt trội.",
    discountText: "Ưu đãi tháng này: Hỗ trợ 35% chi phí triển khai cho khách hàng đăng ký mới",
    primaryColorHex: "#1d4ed8",
    accentColorHex: "#0284c7",
    heroImage: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80",
    hotline: "0968.999.888",
    features: [
      { title: "Đội ngũ chuyên môn giàu kinh nghiệm", desc: "Tư vấn tận tình, xây dựng phác thảo giải pháp phù hợp với từng mô hình kinh doanh.", icon: "⭐" },
      { title: "Số liệu minh bạch rõ ràng", desc: "Báo cáo tiến độ và hiệu quả công việc chi tiết theo tuần, đảm bảo đúng cam kết.", icon: "📊" },
      { title: "Chăm sóc khách hàng 24/7", desc: "Kênh hỗ trợ kỹ thuật tận tâm, xử lý các vướng mắc phát sinh trong vòng 15 phút.", icon: "⚡" }
    ],
    pricing: [
      { name: "Gói Khởi Động", price: "499.000đ", originalPrice: "800.000đ", desc: "Phù hợp cho cá nhân kinh doanh hoặc cửa hàng nhỏ bắt đầu chuyển đổi số." },
      { name: "Gói Chuyên Nghiệp", price: "1.990.000đ", originalPrice: "3.500.000đ", desc: "Tối ưu hiệu quả toàn diện, hỗ trợ kỹ thuật ưu tiên và cam kết số liệu.", badge: "PHỔ BIẾN NHẤT" },
      { name: "Gói Doanh Nghiệp VIP", price: "4.990.000đ", originalPrice: "8.000.000đ", desc: "Tùy biến riêng theo quy mô và yêu cầu đặc thù của doanh nghiệp." }
    ],
    testimonials: [
      { name: "Anh Quang Huy (Hà Nội)", role: "Chủ doanh nghiệp nhỏ", comment: "Dịch vụ rất chu đáo và đúng cam kết. Tôi rất yên tâm khi hợp tác lâu dài.", rating: 5 },
      { name: "Chị Phương Thảo (Đà Nẵng)", role: "Quản lý kinh doanh", comment: "Đội ngũ hỗ trợ nhanh nhẹn và nhiệt tình. Hiệu quả mang lại rất rõ ràng sau tháng đầu tiên.", rating: 5 }
    ]
  }
};

// ---------------------------------------------------------------------------
// Tiện ích an toàn: escape HTML, kiểm tra màu / URL, chuẩn hóa cấu hình từ LLM
// ---------------------------------------------------------------------------
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const safeHex = (v: unknown, fallback: string) => (typeof v === "string" && HEX_RE.test(v.trim()) ? v.trim() : fallback);
const safeImageUrl = (v: unknown, fallback: string) =>
  typeof v === "string" && (/^https:\/\//i.test(v.trim()) || /^data:image\/(jpeg|png|webp);base64,/i.test(v.trim()) || /^\/uploads\//i.test(v.trim()))
    ? v.trim()
    : fallback;
const telHref = (v: string) => v.replace(/[^\d+]/g, "");
/** Nhúng giá trị vào <script> an toàn (chặn </script>). */
const jsLiteral = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/|/g, "");

const str = (v: unknown, fallback: string, max = 400) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;

/**
 * Chuẩn hóa JSON do LLM trả về: trường nào thiếu hoặc sai kiểu sẽ lấy từ preset,
 * nên template không bao giờ nhận dữ liệu lệch schema.
 */
export function normalizeConfig(raw: unknown, base: TemplateBlockConfig): TemplateBlockConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const list = <T,>(value: unknown, fallback: T[], count: number, map: (item: any, fb: T) => T): T[] => {
    const arr = Array.isArray(value) ? value : [];
    return fallback.slice(0, count).map((fb, i) => (arr[i] && typeof arr[i] === "object" ? map(arr[i], fb) : fb));
  };

  return {
    brandName: str(r.brandName, base.brandName, 60),
    tagline: str(r.tagline, base.tagline, 100),
    headline: str(r.headline, base.headline, 160),
    subheadline: str(r.subheadline, base.subheadline, 320),
    discountText: str(r.discountText, base.discountText, 160),
    primaryColorHex: safeHex(r.primaryColorHex, base.primaryColorHex),
    accentColorHex: safeHex(r.accentColorHex, base.accentColorHex),
    heroImage: safeImageUrl(r.heroImage, base.heroImage),
    hotline: str(r.hotline, base.hotline, 20),
    features: list(r.features, base.features, 3, (it, fb) => ({
      title: str(it.title, fb.title, 80),
      desc: str(it.desc, fb.desc, 220),
      icon: str(it.icon, fb.icon, 8),
    })),
    pricing: list(r.pricing, base.pricing, 3, (it, fb) => ({
      name: str(it.name, fb.name, 70),
      price: str(it.price, fb.price, 30),
      originalPrice: str(it.originalPrice, fb.originalPrice, 30),
      desc: str(it.desc, fb.desc, 220),
      badge: typeof it.badge === "string" && it.badge.trim() ? it.badge.trim().slice(0, 30) : fb.badge,
    })),
    testimonials: list(r.testimonials, base.testimonials, 2, (it, fb) => ({
      name: str(it.name, fb.name, 70),
      role: str(it.role, fb.role, 70),
      comment: str(it.comment, fb.comment, 300),
      rating: Math.min(5, Math.max(1, Math.round(Number(it.rating) || fb.rating))),
    })),
  };
}

/** Áp dụng một chỉnh sửa trực tiếp (theo data-key trong preview) vào cấu hình. */
export function applyFieldEdit(cfg: TemplateBlockConfig, key: string, value: string): TemplateBlockConfig {
  const v = value.trim();
  if (!v) return cfg;
  const next: TemplateBlockConfig = {
    ...cfg,
    features: cfg.features.map((f) => ({ ...f })),
    pricing: cfg.pricing.map((p) => ({ ...p })),
    testimonials: cfg.testimonials.map((t) => ({ ...t })),
  };

  switch (key) {
    case "discountText": next.discountText = v; return next;
    case "brandName":
    case "brandNameFooter": next.brandName = v; return next;
    case "tagline": next.tagline = v; return next;
    case "hotline":
    case "hotlineFooter": next.hotline = v; return next;
    case "headline": next.headline = v; return next;
    case "subheadline": next.subheadline = v; return next;
    case "heroImage": next.heroImage = safeImageUrl(v, cfg.heroImage); return next;
  }

  const m = key.match(/^(feature-title|feature-desc|price-name|price-desc|price-val|price-orig|testi-comment|testi-name|testi-role)-(\d+)$/);
  if (!m) return cfg;
  const i = Number(m[2]);
  switch (m[1]) {
    case "feature-title": if (next.features[i]) next.features[i].title = v; break;
    case "feature-desc": if (next.features[i]) next.features[i].desc = v; break;
    case "price-name": if (next.pricing[i]) next.pricing[i].name = v; break;
    case "price-desc": if (next.pricing[i]) next.pricing[i].desc = v; break;
    case "price-val": if (next.pricing[i]) next.pricing[i].price = v; break;
    case "price-orig": if (next.pricing[i]) next.pricing[i].originalPrice = v; break;
    case "testi-comment": if (next.testimonials[i]) next.testimonials[i].comment = v; break;
    case "testi-name": if (next.testimonials[i]) next.testimonials[i].name = v; break;
    case "testi-role": if (next.testimonials[i]) next.testimonials[i].role = v; break;
  }
  return next;
}

export interface GenerateOptions {
  /** Bật sẵn chế độ sửa trực tiếp. */
  editMode?: boolean;
  /** Endpoint nhận lead khi trang chạy độc lập (ngoài Studio). */
  leadEndpoint?: string;
  /** Đường dẫn trang Chính sách bảo mật dữ liệu cá nhân (Luật BVDLCN 91/2025). */
  privacyUrl?: string;
  /** Ẩn huy hiệu nền tảng cho gói trả phí (Pro / Agency). */
  hidePlatformBadge?: boolean;
  /** URL chính thức của trang xuất bản cho thẻ og:url & canonical. */
  canonicalUrl?: string;
  /** Tắt script Ads Pixel khi xem trước trong Studio để không làm nhiễu số liệu quảng cáo. */
  disablePixels?: boolean;
}

export function generateLandingPageHtml(
  cfgOrDoc: TemplateBlockConfig | BlockDocumentV2,
  options?: GenerateOptions
): string {
  const doc = isBlockDocumentV2(cfgOrDoc)
    ? cfgOrDoc
    : migrateConfigV1ToV2(cfgOrDoc, "general");
  return renderBlockDocumentHtml(doc, {
    editMode: options?.editMode,
    leadEndpoint: options?.leadEndpoint,
    privacyUrl: options?.privacyUrl,
    hidePlatformBadge: options?.hidePlatformBadge,
    canonicalUrl: options?.canonicalUrl,
    disablePixels: options?.disablePixels,
  });
}
