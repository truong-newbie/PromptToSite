import { IndustryType } from "../types";
import type { MarketingConfig } from "../marketing";
import { TEMPLATE_BASE_UNSPLASH } from "./templates-presets-images";
import type { BlockDocumentV2, FontOption } from "./v2/types";
import type { TemplateBlockConfig } from "./template-engine";
import { migrateConfigV1ToV2 } from "./v2/migrate";

export type TemplateCategory = "beauty" | "fnb-retail" | "education-event" | "b2b-realestate";

export interface TemplatePresetItem {
  id: string;
  name: string;
  category: TemplateCategory;
  categoryLabel: string;
  industry: IndustryType;
  badge: string;
  description: string;
  fontFamily: FontOption["id"];
  heroVariant: "split-image" | "centered-banner" | "dark-spotlight";
  galleryVariant: "grid-showcase" | "before-after";
  galleryProps: {
    eyebrow: string;
    heading: string;
    subheading: string;
    beforeLabel: string;
    afterLabel: string;
    beforeImage: string;
    afterImage: string;
    items: { image: string; caption: string }[];
  };
  config: TemplateBlockConfig;
}

export const SHOWCASE_TEMPLATES: TemplatePresetItem[] = [
  {
    id: "dental-smilecare",
    name: "Nha khoa Thẩm mỹ",
    category: "beauty",
    categoryLabel: "Thẩm mỹ & Y tế",
    industry: "spa",
    badge: "Before–After",
    description: "Tối ưu đặt lịch bọc răng sứ, niềng răng & so sánh Trước – Sau.",
    fontFamily: "be-vietnam",
    heroVariant: "split-image",
    galleryVariant: "before-after",
    galleryProps: {
      eyebrow: "Kết Quả Thực Tế",
      heading: "Thay Đổi Nụ Cười Trước & Sau Điều Trị",
      subheading: "Kéo thanh trượt để kiểm chứng ca chỉnh nha & dán sứ Veneer tại phòng khám.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.dentalBefore,
      afterImage: TEMPLATE_BASE_UNSPLASH.dentalAfter,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.dentalAfter, caption: "Dán sứ Veneer siêu mỏng bảo tồn răng thật" },
        { image: TEMPLATE_BASE_UNSPLASH.dentalClinic, caption: "Phòng điều trị vô trùng chuẩn châu Âu" },
        { image: TEMPLATE_BASE_UNSPLASH.dentalScan, caption: "Scan dấu răng 3D chính xác từng milimet" },
      ],
    },
    config: {
      brandName: "Nha Khoa SmileCare",
      tagline: "KIẾN TẠO NỤ CƯỜI CHUẨN Y KHOA",
      headline: "Nụ cười trắng sáng đều đẹp chỉ sau 2 lần hẹn cùng bác sĩ RHM",
      subheadline: "Công nghệ scan răng 3D không đau, bảo hành sứ chính hãng 15 năm bằng văn bản minh bạch.",
      discountText: "Ưu đãi tháng này: Tặng gói chụp CT ConeBeam & cạo vôi trị giá 1.200.000đ",
      primaryColorHex: "#1d4ed8",
      accentColorHex: "#0284c7",
      heroImage: TEMPLATE_BASE_UNSPLASH.dentalClinic,
      hotline: "0988.246.357",
      features: [
        { title: "Bác sĩ chuyên khoa I trực tiếp", desc: "Trên 12 năm kinh nghiệm phục hình sứ thẩm mỹ và niềng răng trong suốt.", icon: "🦷" },
        { title: "Không mài nhỏ, bảo tồn tủy", desc: "Ứng dụng công nghệ Veneer 0.2mm hạn chế tối đa xâm lấn mô răng thật.", icon: "✨" },
        { title: "Hợp đồng & Thẻ bảo hành điện tử", desc: "Truy xuất nguồn gốc phôi sứ Đức/Thụy Sĩ rõ ràng, trả góp 0% lãi suất.", icon: "🛡️" },
      ],
      pricing: [
        { name: "Chăm Sóc & Tẩy Trắng Laser", price: "1.490.000đ", originalPrice: "2.500.000đ", desc: "Cạo vôi siêu âm + tẩy trắng Laser Whitening bật 3 tông sau 45 phút." },
        { name: "Bọc Sứ Zirconia Cao Cấp", price: "2.990.000đ", originalPrice: "4.500.000đ", desc: "Bảo hành chính hãng 10 năm, tặng trọn gói thiết kế dáng cười cá nhân hóa.", badge: "ĐƯỢC CHỌN NHIỀU NHẤT" },
        { name: "Dán Sứ Veneer Emax Press", price: "5.800.000đ", originalPrice: "8.000.000đ", desc: "Siêu mỏng 0.2mm không mài răng, độ trong tự nhiên như men răng thật." },
      ],
      testimonials: [
        { name: "Chị Bảo Trâm (29 tuổi, Hà Nội)", role: "MC – Biên tập viên", comment: "Lên hình tự tin hơn hẳn sau khi làm 16 răng sứ ở SmileCare. Bác sĩ làm rất êm tay, không ê buốt chút nào.", rating: 5 },
        { name: "Anh Minh Đức (34 tuổi, Cầu Giấy)", role: "Quản lý dự án", comment: "Chi phí báo sao làm vậy, hợp đồng rõ ràng và phòng khám sạch sẽ như khách sạn.", rating: 5 },
      ],
    },
  },
  {
    id: "spa-luxury",
    name: "Viện Thẩm Mỹ & Spa",
    category: "beauty",
    categoryLabel: "Thẩm mỹ & Y tế",
    industry: "spa",
    badge: "Bán chạy",
    description: "Liệu trình chăm sóc da, giảm béo công nghệ cao kèm bảng giá 3 bậc.",
    fontFamily: "plus-jakarta",
    heroVariant: "split-image",
    galleryVariant: "before-after",
    galleryProps: {
      eyebrow: "Hiệu Quả Lâm Sàng",
      heading: "So Sánh Làn Da Trước & Sau Liệu Trình",
      subheading: "Ảnh chụp thật bằng máy soi da Visia không chỉnh sửa.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.spaRoom,
      afterImage: TEMPLATE_BASE_UNSPLASH.spaCare,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.spaRoom, caption: "Phòng trị liệu riêng tư thư giãn" },
        { image: TEMPLATE_BASE_UNSPLASH.spaCare, caption: "Liệu trình phục hồi chuyên sâu" },
        { image: TEMPLATE_BASE_UNSPLASH.spaOil, caption: "Tinh chất thiên nhiên an toàn cho da nhạy cảm" },
      ],
    },
    config: {
      brandName: "Viện Thẩm Mỹ Ban Mai",
      tagline: "CHĂM SÓC SẮC ĐẸP CHUẨN Y KHOA",
      headline: "Lấy lại làn da căng bóng & vóc dáng thon gọn chỉ sau 1 liệu trình",
      subheadline: "Phác đồ cá nhân hóa cùng bác sĩ da liễu 15 năm kinh nghiệm. Ký cam kết hiệu quả bằng văn bản.",
      discountText: "Ưu đãi khai trương: Giảm 40% cho 50 khách đặt hẹn đầu tiên",
      primaryColorHex: "#0f766e",
      accentColorHex: "#0d9488",
      heroImage: TEMPLATE_BASE_UNSPLASH.spaRoom,
      hotline: "0988.123.456",
      features: [
        { title: "Soi da Visia miễn phí", desc: "Phân tích chính xác 8 chỉ số da tầng sâu trước khi lên phác đồ.", icon: "👩‍⚕️" },
        { title: "Cam kết hoàn tiền 100%", desc: "Minh bạch bằng văn bản nếu không cải thiện đúng cam kết.", icon: "📜" },
        { title: "Không nghỉ dưỡng, không xâm lấn", desc: "Ra về trang điểm và sinh hoạt bình thường ngay sau buổi đầu.", icon: "🛡️" },
      ],
      pricing: [
        { name: "Buổi Trải Nghiệm Chuyên Sâu", price: "299.000đ", originalPrice: "500.000đ", desc: "Soi da 1:1 cùng bác sĩ và 01 buổi thải độc collagen tầng sâu." },
        { name: "Liệu Trình Trẻ Hóa VIP", price: "1.890.000đ", originalPrice: "3.200.000đ", desc: "Trọn gói 5 buổi công nghệ cao + mặt nạ phục hồi tế bào gốc.", badge: "PHỔ BIẾN NHẤT" },
        { name: "Gói Tái Sinh Toàn Diện", price: "4.500.000đ", originalPrice: "7.500.000đ", desc: "Theo sát liệu trình 90 ngày kèm bảo hành kết quả dài lâu." },
      ],
      testimonials: [
        { name: "Chị Minh Thư (32 tuổi, Hà Nội)", role: "Kinh doanh tự do", comment: "Da mình sáng đều màu và căng mướt ngay từ buổi thứ 2, nhân viên chăm sóc rất nhẹ nhàng.", rating: 5 },
        { name: "Chị Lan Anh (28 tuổi, TP.HCM)", role: "Chủ shop thời trang", comment: "Không gian sạch đẹp, không hề chèo kéo mua thêm gói.", rating: 5 },
      ],
    },
  },
  {
    id: "coffee-artisan",
    name: "Cà phê & F&B Rang Mộc",
    category: "fnb-retail",
    categoryLabel: "F&B & Bán lẻ",
    industry: "coffee",
    badge: "Mới",
    description: "Giới thiệu hạt rang xay, combo dùng thử & đặt hàng giao tận nơi.",
    fontFamily: "plus-jakarta",
    heroVariant: "split-image",
    galleryVariant: "grid-showcase",
    galleryProps: {
      eyebrow: "Không Gian & Sản Phẩm",
      heading: "Rang Mới Mỗi Sáng Tại Xưởng Cầu Đất",
      subheading: "Từng hạt cà phê chín mọng được tuyển chọn kỹ lưỡng và đóng gói van 1 chiều.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.coffeeBeans,
      afterImage: TEMPLATE_BASE_UNSPLASH.coffeeLatte,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.coffeeShop, caption: "Không gian rang xay mở tại xưởng" },
        { image: TEMPLATE_BASE_UNSPLASH.coffeeLatte, caption: "Espresso & Latte nguyên bản vị socola đen" },
        { image: TEMPLATE_BASE_UNSPLASH.coffeeBeans, caption: "100% hạt chín cây hái lựa thủ công" },
      ],
    },
    config: {
      brandName: "The Mộc Specialty Coffee",
      tagline: "CÀ PHÊ NGUYÊN BẢN TÂY NGUYÊN",
      headline: "Khởi đầu ngày mới tỉnh táo với tách cà phê mộc rang tay sạch 100%",
      subheadline: "Arabica Cầu Đất & Robusta Pleiku rang mới mỗi ngày bằng máy Probat, giữ trọn hương hoa quả ngọt hậu.",
      discountText: "Tuần lễ ra mắt: Mua 1 tặng 1 + Freeship đơn từ 2 túi",
      primaryColorHex: "#78350f",
      accentColorHex: "#92400e",
      heroImage: TEMPLATE_BASE_UNSPLASH.coffeeShop,
      hotline: "0905.888.999",
      features: [
        { title: "Hạt chín cây 100%", desc: "Không pha tạp bắp, đậu nành hay bơ tẩm hương liệu nhân tạo.", icon: "🌱" },
        { title: "Xay theo dụng cụ pha", desc: "Phin truyền thống, Espresso, Moka Pot hay Pour Over V60.", icon: "🔥" },
        { title: "Giao nhanh trong 2–4 giờ", desc: "Đóng gói van một chiều giữ hương thơm tươi mới suốt 6 tháng.", icon: "📦" },
      ],
      pricing: [
        { name: "Gói Phin Đậm Đà (250g)", price: "125.000đ", originalPrice: "160.000đ", desc: "Blend 70% Fine Robusta & 30% Arabica hậu ngọt dịu." },
        { name: "Arabica Cầu Đất (500g)", price: "249.000đ", originalPrice: "320.000đ", desc: "Thơm hương caramen & trái cây chín, phù hợp pha máy và Pour Over.", badge: "BÁN CHẠY NHẤT" },
        { name: "Hộp Quà Tinh Hoa (1kg)", price: "480.000đ", originalPrice: "650.000đ", desc: "Tặng kèm phin nhôm cao cấp và túi giấy quà biếu sang trọng." },
      ],
      testimonials: [
        { name: "Anh Tuấn (35 tuổi, Quận 1)", role: "Khách đặt định kỳ", comment: "Uống rất êm bụng, vị ngọt hậu rõ rệt chứ không đắng gắt như cà phê tẩm.", rating: 5 },
        { name: "Chị Thảo (29 tuổi, Bình Thạnh)", role: "Thiết kế đồ họa", comment: "Mở túi là thơm nức cả văn phòng, đóng gói chắc chắn.", rating: 5 },
      ],
    },
  },
  {
    id: "fashion-boutique",
    name: "Thời trang & Mỹ phẩm",
    category: "fnb-retail",
    categoryLabel: "F&B & Bán lẻ",
    industry: "fashion",
    badge: "Lookbook",
    description: "Trưng bày BST mới, kích thích đặt mua & đổi size tận nơi.",
    fontFamily: "playfair",
    heroVariant: "centered-banner",
    galleryVariant: "grid-showcase",
    galleryProps: {
      eyebrow: "Lookbook 2026",
      heading: "Chất Liệu Lụa Satin & Tơ Tằm Cao Cấp",
      subheading: "Ảnh thật 100% do Studio thực hiện dưới ánh sáng tự nhiên.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.fashionMain,
      afterImage: TEMPLATE_BASE_UNSPLASH.fashionLook,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.fashionMain, caption: "Thiết kế tối giản tôn dáng thanh lịch" },
        { image: TEMPLATE_BASE_UNSPLASH.fashionOffice, caption: "Set Blazer công sở đường cắt chuẩn may đo" },
        { image: TEMPLATE_BASE_UNSPLASH.fashionLook, caption: "Chất tơ nhẹ thoáng mát cả ngày dài" },
      ],
    },
    config: {
      brandName: "L'AURA Studio",
      tagline: "THỜI TRANG TỐI GIẢN & THANH LỊCH",
      headline: "Vẻ đẹp tinh tế từ chất liệu lụa tự nhiên trong từng đường kim mũi chỉ",
      subheadline: "Thiết kế độc quyền may đo số lượng giới hạn. Kiểm tra hàng thoải mái và đổi size miễn phí tại nhà trong 7 ngày.",
      discountText: "Ưu đãi BST mới: Giảm ngay 30% khi đặt từ 2 sản phẩm",
      primaryColorHex: "#be123c",
      accentColorHex: "#e11d48",
      heroImage: TEMPLATE_BASE_UNSPLASH.fashionMain,
      hotline: "0977.654.321",
      features: [
        { title: "Tơ tằm & Lụa Satin tuyển chọn", desc: "Thoáng nhẹ, ít nhăn, an toàn dịu nhẹ cho làn da nhạy cảm.", icon: "✨" },
        { title: "Đổi size tận nhà 7 ngày", desc: "Shipper đến tận nơi đổi miễn phí nếu chưa ưng phom dáng.", icon: "🔄" },
        { title: "Hộp quà cao cấp sẵn sàng", desc: "Đóng gói lụa giấy thơm sang trọng cho mọi đơn hàng.", icon: "🎁" },
      ],
      pricing: [
        { name: "Đầm Lụa Dạo Phố", price: "485.000đ", originalPrice: "690.000đ", desc: "Dáng suông che khuyết điểm tinh tế, có đủ size S–XL." },
        { name: "Set Blazer Công Sở", price: "890.000đ", originalPrice: "1.250.000đ", desc: "Áo vest lót lụa kèm chân váy chữ A thanh lịch.", badge: "BST BÁN CHẠY" },
        { name: "Đầm Dạ Hội Tơ Tằm", price: "1.650.000đ", originalPrice: "2.300.000đ", desc: "Phiên bản giới hạn thêu tay thủ công sang trọng." },
      ],
      testimonials: [
        { name: "Chị Ngọc Hà (27 tuổi, Hà Nội)", role: "MC Sự kiện", comment: "Vải mướt mát và lên dáng rất gọn, mặc cả ngày vẫn giữ nếp.", rating: 5 },
        { name: "Chị Mai Linh (33 tuổi, Hải Phòng)", role: "Trưởng phòng", comment: "Set blazer mặc đi họp ai cũng hỏi chỗ mua.", rating: 5 },
      ],
    },
  },
  {
    id: "course-ai",
    name: "Khóa học & Học viện",
    category: "education-event",
    categoryLabel: "Giáo dục & Sự kiện",
    industry: "course",
    badge: "Học bổng",
    description: "Bán khóa học online/offline, lịch khai giảng & nhận tư vấn lộ trình.",
    fontFamily: "inter",
    heroVariant: "dark-spotlight",
    galleryVariant: "grid-showcase",
    galleryProps: {
      eyebrow: "Trải Nghiệm Lớp Học",
      heading: "Thực Hành Dự Án Thật Cùng Mentor 1:1",
      subheading: "Không lý thuyết sáo rỗng — học viên hoàn thành sản phẩm ngay tại lớp.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.courseMain,
      afterImage: TEMPLATE_BASE_UNSPLASH.courseGroup,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.courseMain, caption: "Cầm tay chỉ việc trên case study thực tế" },
        { image: TEMPLATE_BASE_UNSPLASH.courseSeminar, caption: "Workshop trao đổi cùng chuyên gia đầu ngành" },
        { image: TEMPLATE_BASE_UNSPLASH.courseGroup, caption: "Cộng đồng cựu học viên hỗ trợ trọn đời" },
      ],
    },
    config: {
      brandName: "NextGen AI Academy",
      tagline: "ĐÀO TẠO THỰC CHIẾN AI & TỰ ĐỘNG HÓA",
      headline: "Làm chủ AI thực chiến để tăng 5x hiệu suất và bứt phá thu nhập",
      subheadline: "Lộ trình 30 ngày bài bản cho người mới: xây dựng trợ lý AI, quy trình tự động hóa công việc không cần biết lập trình.",
      discountText: "Học bổng tháng này: Trợ giá 50% cho 20 suất đăng ký sớm",
      primaryColorHex: "#1d4ed8",
      accentColorHex: "#0284c7",
      heroImage: TEMPLATE_BASE_UNSPLASH.courseMain,
      hotline: "0912.333.444",
      features: [
        { title: "Giáo trình cập nhật hàng tuần", desc: "Thực hành công cụ AI & workflow tự động hóa mới nhất.", icon: "💻" },
        { title: "Sửa bài tập thực tế 1:1", desc: "Mentor giải đáp trực tiếp trên bài toán công việc của bạn.", icon: "🤝" },
        { title: "Video lưu trữ trọn đời", desc: "Học lại bất kỳ lúc nào kèm kho prompt mẫu độc quyền.", icon: "🎓" },
      ],
      pricing: [
        { name: "Khóa Tự Học Qua Video", price: "990.000đ", originalPrice: "1.990.000đ", desc: "Truy cập trọn đời 40 bài giảng HD + 200 prompt thực chiến." },
        { name: "Lớp Trực Tuyến Cùng Mentor", price: "2.490.000đ", originalPrice: "4.990.000đ", desc: "8 buổi Zoom trực tiếp + sửa đồ án tốt nghiệp 1:1.", badge: "KHUYÊN DÙNG" },
        { name: "Đào Tạo Doanh Nghiệp", price: "9.990.000đ", originalPrice: "18.000.000đ", desc: "Huấn luyện riêng cho team 5–10 nhân sự kèm quy trình bàn giao." },
      ],
      testimonials: [
        { name: "Hoàng Nam (24 tuổi, Đà Nẵng)", role: "Content Lead", comment: "Trước mất 2 ngày viết plan, giờ áp dụng workflow học xong chỉ mất 40 phút.", rating: 5 },
        { name: "Thanh Hương (31 tuổi, TP.HCM)", role: "Quản lý vận hành", comment: "Rất thực tế, ứng dụng được ngay vào việc tổng hợp báo cáo.", rating: 5 },
      ],
    },
  },
  {
    id: "event-summit",
    name: "Sự kiện & Hội thảo",
    category: "education-event",
    categoryLabel: "Giáo dục & Sự kiện",
    industry: "course",
    badge: "Đếm ngược",
    description: "Mở bán vé sự kiện, giới thiệu diễn giả & thu đăng ký giữ chỗ.",
    fontFamily: "be-vietnam",
    heroVariant: "dark-spotlight",
    galleryVariant: "grid-showcase",
    galleryProps: {
      eyebrow: "Khoảnh Khắc Mùa Trước",
      heading: "Quy Tụ 800+ Founder & Giám Đốc Kinh Doanh",
      subheading: "Kết nối trực tiếp cùng các diễn giả hàng đầu trong ngành.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.courseSeminar,
      afterImage: TEMPLATE_BASE_UNSPLASH.courseGroup,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.courseSeminar, caption: "Sân khấu chia sẻ case study tăng trưởng thật" },
        { image: TEMPLATE_BASE_UNSPLASH.courseGroup, caption: "Phiên Networking kết nối đối tác B2B" },
        { image: TEMPLATE_BASE_UNSPLASH.b2bMeeting, caption: "Bàn tròn Q&A giải đáp trực tiếp 1:1" },
      ],
    },
    config: {
      brandName: "Vietnam Growth Summit",
      tagline: "DIỄN ĐÀN CHIẾN LƯỢC KINH DOANH 2026",
      headline: "Giải mã tăng trưởng doanh thu bền vững cùng 12 lãnh đạo đầu ngành",
      subheadline: "1 ngày chuyên sâu tại TP.HCM & Trực tuyến: Case study chạy Ads, tối ưu chuyển đổi và ứng dụng AI thực tế.",
      discountText: "Vé Early Bird: Giảm 45% trước khi đóng cổng đăng ký",
      primaryColorHex: "#0f172a",
      accentColorHex: "#2563eb",
      heroImage: TEMPLATE_BASE_UNSPLASH.courseSeminar,
      hotline: "0934.777.555",
      features: [
        { title: "100% Case Study số liệu thật", desc: "Không lý thuyết chung chung — chia sẻ thẳng bài học tăng trưởng.", icon: "🎤" },
        { title: "Kết nối 800+ chủ doanh nghiệp", desc: "Tea-break giao lưu và mở rộng mạng lưới đối tác tiềm năng.", icon: "🤝" },
        { title: "Tặng trọn bộ Slide & Record", desc: "Nhận đầy đủ tài liệu chuyên đề ngay sau sự kiện.", icon: "📂" },
      ],
      pricing: [
        { name: "Vé Standard", price: "490.000đ", originalPrice: "890.000đ", desc: "Tham dự toàn bộ các phiên hội thảo + file tài liệu PDF." },
        { name: "Vé VIP Hàng Đầu", price: "1.290.000đ", originalPrice: "2.200.000đ", desc: "Ghế VIP gần sân khấu, ăn trưa riêng cùng diễn giả & trọn bộ video.", badge: "SẮP HẾT VÉ" },
        { name: "Vé Nhóm 5 Người", price: "4.500.000đ", originalPrice: "8.000.000đ", desc: "Dành cho Ban Giám Đốc & đội ngũ Marketing đi cùng công ty." },
      ],
      testimonials: [
        { name: "Anh Quốc Bảo (TP.HCM)", role: "CEO Công ty F&B", comment: "Chỉ riêng phiên chia sẻ tối ưu phễu CRM đã giúp team mình tăng thêm 30% đơn.", rating: 5 },
        { name: "Chị Minh Châu (Hà Nội)", role: "Growth Lead", comment: "Tổ chức chuyên nghiệp, diễn giả chia sẻ rất có tâm và thẳng thắn.", rating: 5 },
      ],
    },
  },
  {
    id: "real-estate",
    name: "Bất động sản & Dự án",
    category: "b2b-realestate",
    categoryLabel: "BĐS & Doanh nghiệp",
    industry: "general",
    badge: "Dự án VIP",
    description: "Giới thiệu phân khu, chính sách thanh toán & đặt lịch xem nhà mẫu.",
    fontFamily: "playfair",
    heroVariant: "centered-banner",
    galleryVariant: "grid-showcase",
    galleryProps: {
      eyebrow: "Phối Cảnh & Tiện Ích",
      heading: "Không Gian Sống Xanh Đẳng Cấp Ven Sông",
      subheading: "Pháp lý sổ hồng lâu dài — bàn giao hoàn thiện nội thất cao cấp.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.realEstateHero,
      afterImage: TEMPLATE_BASE_UNSPLASH.interiorLiving,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.realEstateHero, caption: "Kiến trúc mặt đứng hiện đại thoáng sáng" },
        { image: TEMPLATE_BASE_UNSPLASH.interiorLiving, caption: "Căn hộ mẫu 2–3 phòng ngủ ban công rộng" },
        { image: TEMPLATE_BASE_UNSPLASH.officeModern, caption: "Sảnh đón chuẩn 5 sao & không gian làm việc chung" },
      ],
    },
    config: {
      brandName: "The Horizon Residences",
      tagline: "CHUẨN MỰC SỐNG THƯỢNG LƯU VEN SÔNG",
      headline: "Sở hữu căn hộ view sông trung tâm — Thanh toán chỉ từ 15% đến khi nhận nhà",
      subheadline: "Sổ hồng sở hữu lâu dài. Hỗ trợ vay 0% lãi suất trong 24 tháng, chiết khấu lên tới 8% cho khách đặt chỗ sớm.",
      discountText: "Mở bán đợt 1: Chiết khấu ngay 8% + Tặng gói nội thất 150 triệu",
      primaryColorHex: "#0f172a",
      accentColorHex: "#334155",
      heroImage: TEMPLATE_BASE_UNSPLASH.realEstateHero,
      hotline: "0909.868.868",
      features: [
        { title: "Vị trí tâm điểm kết nối", desc: "Chỉ 10 phút tới trung tâm tài chính, liền kề trường học và bệnh viện quốc tế.", icon: "📍" },
        { title: "Pháp lý minh bạch 100%", desc: "Đã có giấy phép xây dựng và bảo lãnh ngân hàng uy tín.", icon: "📜" },
        { title: "Hệ tiện ích All-in-One", desc: "Hồ bơi vô cực, công viên ven sông 2ha, phòng gym & khu vui chơi.", icon: "🌿" },
      ],
      pricing: [
        { name: "Căn Hộ 1PN+ (52m²)", price: "2,6 Tỷ", originalPrice: "2,9 Tỷ", desc: "Thiết kế thông minh, phù hợp chuyên gia trẻ hoặc đầu tư cho thuê." },
        { name: "Căn Hộ 2PN Góc (74m²)", price: "3,8 Tỷ", originalPrice: "4,3 Tỷ", desc: "2 mặt thoáng đón gió sông tự nhiên, bàn giao thiết bị châu Âu.", badge: "CĂN ĐẸP NHẤT" },
        { name: "Duplex Penthouse (138m²)", price: "7,9 Tỷ", originalPrice: "8,8 Tỷ", desc: "Sân vườn riêng trên cao, số lượng giới hạn 12 căn toàn dự án." },
      ],
      testimonials: [
        { name: "Anh Thành Trung (Quận 2)", role: "Nhà đầu tư BĐS", comment: "Pháp lý đầy đủ và tiến độ thi công thực tế rất nhanh nên mình chốt 2 căn đợt đầu.", rating: 5 },
        { name: "Chị Thu Hà (Bình Thạnh)", role: "Khách mua ở thực", comment: "Nhà mẫu thiết kế tối ưu từng góc, môi trường sống nhiều cây xanh yên tĩnh.", rating: 5 },
      ],
    },
  },
  {
    id: "fitness-studio",
    name: "Phòng Gym & Pilates",
    category: "beauty",
    categoryLabel: "Thẩm mỹ & Y tế",
    industry: "spa",
    badge: "Before–After",
    description: "Thu học viên tập thử PT 1:1 & khoe kết quả thay đổi hình thể.",
    fontFamily: "be-vietnam",
    heroVariant: "dark-spotlight",
    galleryVariant: "before-after",
    galleryProps: {
      eyebrow: "Hành Trình Lột Xác",
      heading: "Thay Đổi Hình Thể Sau 8 Tuần Tập Luyện 1:1",
      subheading: "Kết hợp lịch tập cá nhân hóa và thực đơn dinh dưỡng dễ theo.",
      beforeLabel: "TUẦN 1",
      afterLabel: "TUẦN 8",
      beforeImage: TEMPLATE_BASE_UNSPLASH.fitnessGym,
      afterImage: TEMPLATE_BASE_UNSPLASH.fitnessPilates,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.fitnessGym, caption: "Phòng tập máy hiện đại rộng rãi" },
        { image: TEMPLATE_BASE_UNSPLASH.fitnessPilates, caption: "Lớp Pilates chỉnh dáng chuẩn cột sống" },
        { image: TEMPLATE_BASE_UNSPLASH.fitnessCoach, caption: "HLV theo sát từng nhịp thở và kỹ thuật" },
      ],
    },
    config: {
      brandName: "CoreLab Pilates & Fitness",
      tagline: "HUẤN LUYỆN CÁ NHÂN 1:1 CHUẨN QUỐC TẾ",
      headline: "Giảm mỡ an toàn, hết đau mỏi vai gáy chỉ với 3 buổi/tuần cùng HLV riêng",
      subheadline: "Đo chỉ số InBody chuyên sâu, lên thực đơn ăn uống không nhịn đói và cam kết đạt mục tiêu hình thể trong hợp đồng.",
      discountText: "Tặng 02 buổi tập thử PT 1:1 + Đo InBody miễn phí tuần này",
      primaryColorHex: "#047857",
      accentColorHex: "#059669",
      heroImage: TEMPLATE_BASE_UNSPLASH.fitnessGym,
      hotline: "0918.555.222",
      features: [
        { title: "Giáo án thiết kế theo thể trạng", desc: "Phù hợp cả người mới bắt đầu, dân văn phòng hay mẹ sau sinh.", icon: "💪" },
        { title: "Theo sát dinh dưỡng hàng ngày", desc: "Thực đơn món Việt dễ tìm, không ép ăn kiêng cực đoan.", icon: "🥗" },
        { title: "Phòng tập giới hạn lượt khách", desc: "Không gian sạch sẽ, không chen chúc chờ máy giờ cao điểm.", icon: "🏋️" },
      ],
      pricing: [
        { name: "Gói Tập Tự Do Tháng", price: "790.000đ", originalPrice: "1.200.000đ", desc: "Không giới hạn khung giờ, miễn phí xông hơi & tủ đồ." },
        { name: "Gói 12 Buổi PT 1:1", price: "4.900.000đ", originalPrice: "7.200.000đ", desc: "HLV kèm riêng 1:1 + đo InBody hàng tuần + lên thực đơn.", badge: "GIẢM 32%" },
        { name: "Gói Chuyển Đổi 36 Buổi", price: "12.900.000đ", originalPrice: "18.500.000đ", desc: "Cam kết giảm 6–10kg hoặc siết cơ săn chắc theo văn bản." },
      ],
      testimonials: [
        { name: "Anh Hải Đăng (31 tuổi, Hà Nội)", role: "Kỹ sư phần mềm", comment: "Hết hẳn đau lưng dưới sau 1 tháng tập và giảm được 5kg mỡ bụng.", rating: 5 },
        { name: "Chị Thanh Tâm (26 tuổi, Quận 3)", role: "Nhân viên ngân hàng", comment: "HLV nhắc ăn uống và sửa tư thế rất kỹ, cực kỳ đáng tiền.", rating: 5 },
      ],
    },
  },
  {
    id: "interior-design",
    name: "Thiết kế & Thi công Nội thất",
    category: "b2b-realestate",
    categoryLabel: "BĐS & Doanh nghiệp",
    industry: "general",
    badge: "Before–After",
    description: "So sánh hiện trạng thô vs hoàn thiện & nhận báo giá thiết kế miễn phí.",
    fontFamily: "plus-jakarta",
    heroVariant: "split-image",
    galleryVariant: "before-after",
    galleryProps: {
      eyebrow: "Công Trình Bàn Giao",
      heading: "Biến Căn Hộ Thô Thành Tổ Ấm Tinh Tế Trong 25 Ngày",
      subheading: "Kéo thanh trượt để xem hiện trạng ban đầu và thành quả sau thi công.",
      beforeLabel: "HIỆN TRẠNG",
      afterLabel: "HOÀN THIỆN",
      beforeImage: TEMPLATE_BASE_UNSPLASH.interiorRaw,
      afterImage: TEMPLATE_BASE_UNSPLASH.interiorLiving,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.interiorLiving, caption: "Phòng khách phong cách Japandi ấm áp" },
        { image: TEMPLATE_BASE_UNSPLASH.interiorKitchen, caption: "Hệ tủ bếp An Cường chống ẩm tối ưu công năng" },
        { image: TEMPLATE_BASE_UNSPLASH.officeModern, caption: "Không gian làm việc tại gia tràn ngập ánh sáng" },
      ],
    },
    config: {
      brandName: "Studio Kiến Trúc An Gia",
      tagline: "THIẾT KẾ & THI CÔNG NỘI THẤT TRỌN GÓI",
      headline: "Kiến tạo không gian sống chuẩn gu — Chuẩn bản vẽ 3D đến 98% khi bàn giao",
      subheadline: "Xưởng sản xuất gỗ An Cường trực tiếp không qua trung gian. Miễn phí 100% chi phí thiết kế khi ký thi công trọn gói.",
      discountText: "Ưu đãi tháng này: Miễn phí gói thiết kế 3D trị giá 25.000.000đ",
      primaryColorHex: "#78350f",
      accentColorHex: "#0f172a",
      heroImage: TEMPLATE_BASE_UNSPLASH.interiorLiving,
      hotline: "0945.111.666",
      features: [
        { title: "Xưởng sản xuất trực tiếp 1.200m²", desc: "Tiết kiệm 15–20% chi phí so với đơn vị thương mại trung gian.", icon: "🪵" },
        { title: "Cam kết không phát sinh chi phí", desc: "Báo giá bóc tách chi tiết từng hạng mục trước khi sản xuất.", icon: "📋" },
        { title: "Bảo hành kết cấu 5 năm", desc: "Bảo trì định kỳ miễn phí hàng năm tận nhà.", icon: "🛠️" },
      ],
      pricing: [
        { name: "Thiết Kế 3D Chuyên Nghiệp", price: "180.000đ/m²", originalPrice: "280.000đ/m²", desc: "Đầy đủ phối cảnh 3D + hồ sơ kỹ thuật điện nước chi tiết." },
        { name: "Thi Công Căn Hộ 2PN Trọn Gói", price: "129 Triệu", originalPrice: "165 Triệu", desc: "Gỗ MDF lõi xanh chống ẩm An Cường + tặng thiết kế 3D 100%.", badge: "GIÁ XƯỞNG" },
        { name: "Thi Công Nhà Phố / Biệt Thự", price: "Theo Dự Toán", originalPrice: "Giảm 12%", desc: "Vật liệu gỗ tự nhiên cao cấp & phụ kiện Hafele/Blum chính hãng." },
      ],
      testimonials: [
        { name: "Gia đình anh Hoàng (Vinhomes Smart City)", role: "Căn hộ 2PN+", comment: "Bàn giao đúng tiến độ 24 ngày và lên đồ đẹp y hệt phối cảnh 3D.", rating: 5 },
        { name: "Chị Kiều Anh (Thủ Đức)", role: "Chủ nhà phố", comment: "Đội thợ làm rất sạch sẽ, đường nét gỗ sắc sảo và không đội giá.", rating: 5 },
      ],
    },
  },
  {
    id: "b2b-solutions",
    name: "Dịch vụ B2B & Agency",
    category: "b2b-realestate",
    categoryLabel: "BĐS & Doanh nghiệp",
    industry: "general",
    badge: "Doanh nghiệp",
    description: "Giới thiệu giải pháp B2B/SaaS/Agency, số liệu ROI & đặt lịch demo.",
    fontFamily: "inter",
    heroVariant: "split-image",
    galleryVariant: "grid-showcase",
    galleryProps: {
      eyebrow: "Năng Lực Triển Khai",
      heading: "Đồng Hành Cùng 500+ Doanh Nghiệp Tăng Trưởng Bền Vững",
      subheading: "Quy trình bài bản từ kiểm toán phễu bán hàng đến tối ưu vận hành.",
      beforeLabel: "TRƯỚC",
      afterLabel: "SAU",
      beforeImage: TEMPLATE_BASE_UNSPLASH.b2bMain,
      afterImage: TEMPLATE_BASE_UNSPLASH.b2bMeeting,
      items: [
        { image: TEMPLATE_BASE_UNSPLASH.b2bMain, caption: "Bảng điều khiển theo dõi chỉ số kinh doanh thực" },
        { image: TEMPLATE_BASE_UNSPLASH.b2bMeeting, caption: "Đội ngũ chuyên gia họp tối ưu mỗi tuần" },
        { image: TEMPLATE_BASE_UNSPLASH.officeModern, caption: "Cam kết KPI đo lường minh bạch hàng tháng" },
      ],
    },
    config: {
      brandName: "Việt Phát Solutions",
      tagline: "GIẢI PHÁP PHÁT TRIỂN DOANH NGHIỆP BỀN VỮNG",
      headline: "Tối ưu chi phí quảng cáo 35% và nhân đôi tỷ lệ chốt đơn từ khách hàng tiềm năng",
      subheadline: "Xây dựng hệ thống Marketing – CRM tự động hóa cho doanh nghiệp SME. Cam kết KPI rõ ràng theo từng quý.",
      discountText: "Ưu đãi doanh nghiệp mới: Miễn phí Audit hệ thống trị giá 10.000.000đ",
      primaryColorHex: "#1d4ed8",
      accentColorHex: "#0284c7",
      heroImage: TEMPLATE_BASE_UNSPLASH.b2bMain,
      hotline: "0968.999.888",
      features: [
        { title: "Báo cáo minh bạch theo tuần", desc: "Theo dõi chi phí/lead và tỷ lệ chuyển đổi trực tiếp theo thời gian thực.", icon: "📊" },
        { title: "Quy trình chuẩn hóa A–Z", desc: "Từ Landing Page chuyển đổi cao đến kịch bản CSKH tự động.", icon: "⭐" },
        { title: "Hỗ trợ kỹ thuật trong 15 phút", desc: "Nhóm chuyên viên phản hồi trực tiếp qua Telegram/Zalo.", icon: "⚡" },
      ],
      pricing: [
        { name: "Gói Khởi Động SME", price: "4.900.000đ", originalPrice: "8.000.000đ", desc: "Thiết lập hạ tầng phễu khách hàng + đo lường Pixel chuẩn." },
        { name: "Gói Tăng Trưởng Chuyên Sâu", price: "12.900.000đ", originalPrice: "18.500.000đ", desc: "Vận hành tối ưu đa kênh + tự động hóa CRM & báo cáo tuần.", badge: "PHỔ BIẾN NHẤT" },
        { name: "Gói Enterprise Đồng Hành", price: "29.000.000đ", originalPrice: "42.000.000đ", desc: "Đội ngũ chuyên biệt may đo theo quy mô tập đoàn/chuỗi cửa hàng." },
      ],
      testimonials: [
        { name: "Anh Quang Huy (Hà Nội)", role: "Giám đốc công ty nội thất", comment: "Chi phí trên mỗi khách hàng giảm hẳn 38% ngay từ tháng thứ hai hợp tác.", rating: 5 },
        { name: "Chị Phương Thảo (Đà Nẵng)", role: "Founder chuỗi Spa", comment: "Số liệu báo cáo rõ ràng, đội ngũ xử lý kỹ thuật cực nhanh.", rating: 5 },
      ],
    },
  },
];

export function buildDocFromTemplatePreset(
  presetId: string,
  preserveMarketing?: MarketingConfig
): { preset: TemplatePresetItem; doc: BlockDocumentV2 } | null {
  const preset = SHOWCASE_TEMPLATES.find((p) => p.id === presetId);
  if (!preset) return null;

  const doc = migrateConfigV1ToV2(preset.config, preset.industry);
  doc.theme.fontFamily = preset.fontFamily;

  const hero = doc.blocks.find((b) => b.type === "hero");
  if (hero) hero.variant = preset.heroVariant;

  const gallery = doc.blocks.find((b) => b.type === "gallery");
  if (gallery) {
    gallery.visible = true;
    gallery.variant = preset.galleryVariant;
    gallery.props = {
      ...gallery.props,
      eyebrow: preset.galleryProps.eyebrow,
      heading: preset.galleryProps.heading,
      subheading: preset.galleryProps.subheading,
      beforeLabel: preset.galleryProps.beforeLabel,
      afterLabel: preset.galleryProps.afterLabel,
      beforeImage: preset.galleryProps.beforeImage,
      afterImage: preset.galleryProps.afterImage,
      items: preset.galleryProps.items.map((it) => ({ ...it })),
    };
  }

  if (preserveMarketing) {
    doc.marketing = { ...preserveMarketing };
  }

  return { preset, doc };
}
