import {
  INDUSTRY_PRESETS,
  TemplateBlockConfig,
  migrateConfigV1ToV2,
  normalizeConfig,
} from "@/lib/blocks/template-engine";
import { isHarnessEnabled, renderHtmlViaHarness } from "@/lib/harness-client";
import { IndustryType } from "@/lib/types";

export interface IndustryTemplateItem {
  slug: string;
  title: string;
  category: "Làm đẹp" | "Y tế" | "Giáo dục" | "Bất động sản" | "F&B" | "B2B";
  industry: IndustryType;
  tagline: string;
  badge: string;
  highlightMetrics: string;
  config: Partial<TemplateBlockConfig>;
}

export const INDUSTRY_TEMPLATES: IndustryTemplateItem[] = [
  {
    slug: "spa-luxury",
    title: "Viện Thẩm Mỹ & Spa Công Nghệ Cao",
    category: "Làm đẹp",
    industry: "spa",
    tagline: "Tối ưu đặt lịch soi da & bán combo liệu trình trẻ hóa",
    badge: "Chuyển đổi cao",
    highlightMetrics: "Tỷ lệ đặt lịch TB 6.8%",
    config: {
      brandName: "Lumina Beauty Clinic",
      tagline: "VIỆN THẨM MỸ DA LIỄU CHUẨN Y KHOA",
      headline: "Trẻ Hóa Da Không Xâm Lấn — Lấy Lại 5 Tuổi Thanh Xuân Sau 1 Liệu Trình",
      subheadline: "Công nghệ HIFU Ultherapy chuẩn FDA Hoa Kỳ, bác sĩ da liễu trực tiếp thăm khám 1:1. Cam kết hiệu quả bằng văn bản.",
      discountText: "ƯU ĐÃI 45% + TẶNG SOI DA AI MIỄN PHÍ CHO 20 SUẤT HÔM NAY",
      primaryColorHex: "#be185d",
      accentColorHex: "#f43f5e",
      heroImage: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1200&q=80",
      hotline: "0909 888 234",
      features: [
        { title: "Bác sĩ da liễu 10+ năm kinh nghiệm", desc: "Thăm khám trực tiếp, lên phác đồ cá nhân hóa theo cấu trúc da từng khách hàng.", icon: "🩺" },
        { title: "Công nghệ chuẩn FDA & CE", desc: "Máy móc nhập khẩu chính hãng, không đau rát, không cần nghỉ dưỡng sau làm.", icon: "✨" },
        { title: "Cam kết hoàn tiền 100%", desc: "Ký cam kết hiệu quả rõ ràng trước khi thực hiện liệu trình.", icon: "🛡️" },
      ],
      pricing: [
        { name: "Chăm Sóc Phục Hồi", price: "790.000đ", originalPrice: "1.450.000đ", desc: "Soi da AI + Điện di tinh chất HA + Đắp mặt nạ sinh học" },
        { name: "Trẻ Hóa HIFU Pro", price: "4.900.000đ", originalPrice: "8.900.000đ", desc: "Nâng cơ toàn mặt + Xóa nhăn rãnh cười + Bảo hành 12 tháng", badge: "BÁN CHẠY NHẤT" },
        { name: "VIP Tái Sinh Toàn Diện", price: "9.500.000đ", originalPrice: "16.000.000đ", desc: "3 buổi HIFU + Mesotherapy + Bộ dưỡng phục hồi tại nhà" },
      ],
    },
  },
  {
    slug: "dental-clinic",
    title: "Nha Khoa Thẩm Mỹ & Niềng Răng",
    category: "Y tế",
    industry: "spa",
    tagline: "Thu hút khách đặt lịch chụp phim CT 3D & tư vấn niềng/răng sứ",
    badge: "Chuẩn Y Khoa",
    highlightMetrics: "Giảm 35% chi phí/lead",
    config: {
      brandName: "Nha Khoa Quốc Tế SmileCare",
      tagline: "NHA KHOA CHUẨN ĐỨC — TRẢ GÓP 0% LÃI SUẤT",
      headline: "Bọc Răng Sứ & Niềng Răng Trong Suốt — Tự Tin Tỏa Sáng Nụ Cười Chuẩn Tỷ Lệ Vàng",
      subheadline: "Miễn phí chụp phim CT ConeBeam 3D và thiết kế nụ cười kỹ thuật số DSD trước khi làm. Bảo hành chính hãng lên đến 15 năm.",
      discountText: "GIẢM NGAY 30% + TRẢ GÓP 0% CHỈ TỪ 990K/THÁNG",
      primaryColorHex: "#0284c7",
      accentColorHex: "#0ea5e9",
      heroImage: "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?auto=format&fit=crop&w=1200&q=80",
      hotline: "1900 6868",
      features: [
        { title: "Phòng vô trùng chuẩn Bộ Y Tế", desc: "Mỗi khách hàng 1 bộ dụng cụ riêng biệt, đảm bảo an toàn tuyệt đối.", icon: "🏥" },
        { title: "Xem trước kết quả 3D", desc: "Biết trước nụ cười hoàn thiện nhờ phần mềm quét dấu răng iTero 5D.", icon: "🦷" },
        { title: "Hỗ trợ trả góp 0%", desc: "Thủ tục nhanh gọn trong 5 phút, không phát sinh chi phí ẩn.", icon: "💳" },
      ],
      pricing: [
        { name: "Tẩy Trắng Laser Whitening", price: "1.490.000đ", originalPrice: "2.500.000đ", desc: "Bật 3-5 tone sau 45 phút, không ê buốt" },
        { name: "Răng Sứ Toàn Sứ Đức", price: "3.200.000đ/răng", originalPrice: "5.500.000đ", desc: "Tự nhiên như răng thật, thẻ bảo hành 15 năm", badge: "PHỔ BIẾN NHẤT" },
        { name: "Niềng Răng Trọn Gói", price: "24.900.000đ", originalPrice: "36.000.000đ", desc: "Trả góp 0%, tặng máy tăm nước & hàm duy trì" },
      ],
    },
  },
  {
    slug: "course-academy",
    title: "Khóa Học Thực Chiến & Coaching",
    category: "Giáo dục",
    industry: "course",
    tagline: "Bán khóa học online/offline, hội thảo & đăng ký học thử",
    badge: "EdTech Pro",
    highlightMetrics: "Tăng 2.1x đơn đăng ký",
    config: {
      brandName: "NextGen AI & Marketing Academy",
      tagline: "HỌC THỰC CHIẾN — LÀM ĐƯỢC NGAY TRONG 4 TUẦN",
      headline: "Làm Chủ AI & Tự Động Hóa Marketing Để Nhân Đôi Doanh Số Trong 30 Ngày",
      subheadline: "Lộ trình cầm tay chỉ việc từ con số 0 cùng chuyên gia 12 năm kinh nghiệm. Sở hữu trọn bộ 50+ template và prompt thực chiến.",
      discountText: "ƯU ĐÃI HỌC PHÍ EARLY BIRD GIẢM 40% — CÒN 12 SUẤT KHÓA K18",
      primaryColorHex: "#4f46e5",
      accentColorHex: "#2563eb",
      heroImage: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80",
      hotline: "0988 555 999",
      features: [
        { title: "80% thực hành trên dự án thật", desc: "Không học lý thuyết suông — ra sản phẩm và chiến dịch chạy thật ngay trên lớp.", icon: "🚀" },
        { title: "Mentor chữa bài 1:1 hàng tuần", desc: "Đội ngũ trợ giảng hỗ trợ trực tiếp qua nhóm Zalo riêng suốt khóa học.", icon: "👨‍🏫" },
        { title: "Cập nhật trọn đời", desc: "Truy cập kho video bài giảng, tài liệu và công cụ mới miễn phí mãi mãi.", icon: "📚" },
      ],
      pricing: [
        { name: "Tự Học Video", price: "1.290.000đ", originalPrice: "2.490.000đ", desc: "40 bài giảng HD + 50 template thực chiến" },
        { name: "Thực Chiến Zoom Live", price: "3.490.000đ", originalPrice: "5.900.000đ", desc: "8 buổi live cùng chuyên gia + Chữa bài 1:1 + Cộng đồng VIP", badge: "ĐƯỢC CHỌN NHIỀU" },
        { name: "Coaching Doanh Nghiệp", price: "12.900.000đ", originalPrice: "18.000.000đ", desc: "Đào tạo riêng cho team 5-10 người + Setup hệ thống" },
      ],
    },
  },
  {
    slug: "realestate-prime",
    title: "Dự Án Bất Động Sản & Căn Hộ",
    category: "Bất động sản",
    industry: "general",
    tagline: "Thu lead nhận bảng giá gốc CĐT & đặt lịch tham quan nhà mẫu",
    badge: "High-Ticket",
    highlightMetrics: "Chuẩn form nhận bảng giá",
    config: {
      brandName: "The Grand Riverside",
      tagline: "BIỂU TƯỢNG SỐNG XANH VEN SÔNG — PHÁP LÝ SỔ HỒNG LÂU DÀI",
      headline: "Căn Hộ Cao Cấp Trung Tâm — Thanh Toán 20% Nhận Nhà Ở Ngay, Hỗ Trợ Lãi Suất 0%",
      subheadline: "Tâm điểm kết nối 5 phút vào trung tâm, hệ tiện ích resort 5 sao với hồ bơi vô cực và công viên ven sông 3.5ha.",
      discountText: "CHIẾT KHẤU THANH TOÁN SỚM LÊN ĐẾN 12% + TẶNG GÓI NỘI THẤT 200 TRIỆU",
      primaryColorHex: "#0f766e",
      accentColorHex: "#d97706",
      heroImage: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
      hotline: "0901 234 567",
      features: [
        { title: "Vị trí kim cương ven sông", desc: "Kết nối trực tiếp trục đại lộ chính, 5 phút tới trường quốc tế và trung tâm thương mại.", icon: "📍" },
        { title: "Pháp lý minh bạch 100%", desc: "Đã có giấy phép xây dựng và bảo lãnh ngân hàng, sổ hồng sở hữu lâu dài.", icon: "📜" },
        { title: "Chính sách thanh toán linh hoạt", desc: "Ngân hàng hỗ trợ vay 70%, ân hạn nợ gốc và miễn lãi suất 24 tháng.", icon: "🏦" },
      ],
      pricing: [
        { name: "Căn 1PN+ (52m²)", price: "Từ 2.6 Tỷ", originalPrice: "2.9 Tỷ", desc: "Phù hợp gia đình trẻ & đầu tư cho thuê sinh lời 8%/năm" },
        { name: "Căn 2PN Corner (74m²)", price: "Từ 3.8 Tỷ", originalPrice: "4.2 Tỷ", desc: "2 mặt thoáng view sông, tặng gói nội thất bếp cao cấp", badge: "QUỸ CĂN ĐẸP NHẤT" },
        { name: "Căn 3PN VIP (105m²)", price: "Từ 5.4 Tỷ", originalPrice: "6.0 Tỷ", desc: "Thang máy riêng, ban công panorama, ưu tiên suất đỗ ô tô" },
      ],
    },
  },
  {
    slug: "fnb-signature",
    title: "Quán Cà Phê, Nhà Hàng & Nhượng Quyền",
    category: "F&B",
    industry: "coffee",
    tagline: "Đặt bàn tiệc, bán combo voucher hoặc thu hồ sơ nhượng quyền",
    badge: "F&B Hot",
    highlightMetrics: "Đặt bàn & combo cực nhanh",
    config: {
      brandName: "Mộc Vị Specialty Coffee",
      tagline: "CÀ PHÊ ĐẶC SẢN RANG MỘC ĐÀ LẠT — KHÔNG GIAN ĐƯƠNG ĐẠI",
      headline: "Hương Vị Cà Phê Rang Mộc Nguyên Bản & Thực Đơn Brunch Chuẩn Vị Thủ Công",
      subheadline: "100% hạt Arabica Cầu Đất thu hoạch chín đỏ, rang mới mỗi tuần. Nhận đặt tiệc công ty, đặt bàn nhóm và hợp tác nhượng quyền.",
      discountText: "TẶNG VOUCHER GIẢM 25% CHO NHÓM TỪ 4 NGƯỜI ĐẶT BÀN TRƯỚC",
      primaryColorHex: "#92400e",
      accentColorHex: "#d97706",
      heroImage: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80",
      hotline: "0933 456 789",
      features: [
        { title: "Hạt đặc sản chuẩn SCA 84+", desc: "Truy xuất nguồn gốc tận nông trại Cầu Đất, giữ trọn vị ngọt hậu tự nhiên.", icon: "☕" },
        { title: "Không gian làm việc & gặp gỡ", desc: "Wi-Fi tốc độ cao, ổ cắm từng bàn và phòng họp nhỏ cho nhóm 6–12 người.", icon: "🌿" },
        { title: "Giao hàng hỏa tốc 20 phút", desc: "Đóng gói giữ nhiệt chuyên dụng, miễn phí ship đơn từ 199.000đ.", icon: "🛵" },
      ],
      pricing: [
        { name: "Combo Sáng Năng Lượng", price: "89.000đ", originalPrice: "120.000đ", desc: "1 Cà phê đặc sản + 1 Bánh sừng bò bơ Pháp nướng nóng" },
        { name: "Set Tiệc Văn Phòng (10 phần)", price: "590.000đ", originalPrice: "780.000đ", desc: "10 đồ uống tự chọn + 10 bánh ngọt, giao tận nơi miễn phí", badge: "DOANH NGHIỆP CHỌN" },
        { name: "Gói Hạt Rang Mộc 1Kg", price: "360.000đ", originalPrice: "450.000đ", desc: "Tặng phin nhôm cao cấp hoặc xay miễn phí theo máy" },
      ],
    },
  },
  {
    slug: "agency-growth",
    title: "Dịch Vụ Agency Marketing & Phần Mềm B2B",
    category: "B2B",
    industry: "general",
    tagline: "Thu lịch hẹn tư vấn 1:1 & nhận đề xuất giải pháp tăng trưởng",
    badge: "B2B Ready",
    highlightMetrics: "Tối ưu đặt lịch Audit",
    config: {
      brandName: "NovaGrowth Digital Agency",
      tagline: "ĐỐI TÁC TĂNG TRƯỞNG PERFORMANCE MARKETING CHO SME",
      headline: "Xây Dựng Hệ Thống Quảng Cáo Đa Kênh — Cam Kết KPI Lead Thật & Minh Bạch 100%",
      subheadline: "Giúp hơn 180+ doanh nghiệp giảm 40% chi phí chuyển đổi nhờ chiến lược nội dung, tối ưu Landing Page và đo lường CAPI thời gian thực.",
      discountText: "TẶNG GÓI AUDIT TÀI KHOẢN QUẢNG CÁO & LANDING PAGE TRỊ GIÁ 5 TRIỆU",
      primaryColorHex: "#1d4ed8",
      accentColorHex: "#0891b2",
      heroImage: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
      hotline: "0912 345 678",
      features: [
        { title: "Báo cáo realtime minh bạch", desc: "Theo dõi từng đồng ngân sách, CPA và ROAS trực tiếp trên dashboard 24/7.", icon: "📊" },
        { title: "Đội ngũ chuyên gia trọn gói", desc: "Gồm Performance Ads, Copywriter, Designer và Tracking Engineer đồng hành.", icon: "🤝" },
        { title: "Tối ưu phễu bán hàng khép kín", desc: "Không chỉ chạy ads mà tối ưu cả Landing Page, CRM và kịch bản chốt sale.", icon: "⚡" },
      ],
      pricing: [
        { name: "Gói Khởi Động SME", price: "8.500.000đ/tháng", originalPrice: "12.000.000đ", desc: "Quản trị 1 kênh Ads + 1 Landing Page + Báo cáo tuần" },
        { name: "Gói Tăng Trưởng Đa Kênh", price: "16.900.000đ/tháng", originalPrice: "22.000.000đ", desc: "Facebook + TikTok + Google + A/B Testing + Setup CAPI", badge: "HIỆU QUẢ NHẤT" },
        { name: "Phòng Marketing Thuê Ngoài", price: "29.000.000đ/tháng", originalPrice: "38.000.000đ", desc: "Full team triển khai nội dung, video ngắn, ads & CRM" },
      ],
    },
  },
];

export function getIndustryTemplateBySlug(slug: string): IndustryTemplateItem | undefined {
  return INDUSTRY_TEMPLATES.find((t) => t.slug === slug);
}

const templateHtmlCache = new Map<string, string>();

export function buildTemplatePayload(item: IndustryTemplateItem) {
  const config = normalizeConfig(item.config, INDUSTRY_PRESETS[item.industry]);
  const blockDocument = migrateConfigV1ToV2(config, item.industry);
  return { config, blockDocument };
}

const READONLY_GUARD_STYLE =
  "<style>.p2s-block-ai-btn,.edit-mode-badge,.edit-image-btn{display:none!important}body.p2s-in-studio [data-p2s-block]:hover,body.p2s-in-studio [data-p2s-block].p2s-block-selected{outline:none!important;box-shadow:none!important}</style>";

export async function renderTemplateHtml(item: IndustryTemplateItem): Promise<string> {
  const cached = templateHtmlCache.get(item.slug);
  if (cached) return cached;
  if (!isHarnessEnabled()) return "";
  const { blockDocument } = buildTemplatePayload(item);
  const rawHtml = await renderHtmlViaHarness("system", blockDocument, {
    disablePixels: true,
    readOnly: true,
  });
  const html = rawHtml.includes("</head>")
    ? rawHtml.replace("</head>", `${READONLY_GUARD_STYLE}</head>`)
    : `${READONLY_GUARD_STYLE}${rawHtml}`;
  templateHtmlCache.set(item.slug, html);
  return html;
}
