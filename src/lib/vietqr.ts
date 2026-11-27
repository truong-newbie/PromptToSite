export interface VietQrBank {
  id: string;
  shortName: string;
  name: string;
}

export const VIETQR_BANKS: VietQrBank[] = [
  { id: "MB", shortName: "MB Bank", name: "Ngân hàng TMCP Quân Đội (MB)" },
  { id: "VCB", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại Thương (VCB)" },
  { id: "TCB", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ Thương (TCB)" },
  { id: "ACB", shortName: "ACB", name: "Ngân hàng TMCP Á Châu (ACB)" },
  { id: "BIDV", shortName: "BIDV", name: "Ngân hàng TMCP Đầu Tư & Phát Triển (BIDV)" },
  { id: "VPB", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng (VPB)" },
  { id: "TPB", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong (TPB)" },
  { id: "VIB", shortName: "VIB", name: "Ngân hàng TMCP Quốc Tế (VIB)" },
  { id: "ICB", shortName: "VietinBank", name: "Ngân hàng TMCP Công Thương (VietinBank)" },
  { id: "SHB", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)" },
  { id: "MSB", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải (MSB)" },
  { id: "OCB", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông (OCB)" },
  { id: "STB", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín (STB)" },
  { id: "HDB", shortName: "HDBank", name: "Ngân hàng TMCP Phát Triển TP.HCM (HDB)" },
  { id: "LPB", shortName: "LPBank", name: "Ngân hàng TMCP Lộc Phát (LPBank)" },
  { id: "EIB", shortName: "Eximbank", name: "Ngân hàng TMCP Xuất Nhập Khẩu (EIB)" },
];

export function getVietQrBankName(bankId: string): string {
  const found = VIETQR_BANKS.find((b) => b.id.toUpperCase() === bankId.trim().toUpperCase());
  return found ? found.shortName : bankId.toUpperCase();
}

export function sanitizePaymentMemo(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9\s\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50);
}

export function formatVnd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "0đ";
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

export function buildVietQrImageUrl(params: {
  bankId: string;
  accountNo: string;
  accountName?: string;
  amount?: number;
  memo?: string;
}): string {
  const bank = encodeURIComponent(params.bankId.trim().toUpperCase());
  const acc = encodeURIComponent(params.accountNo.replace(/\s+/g, ""));
  const qs = new URLSearchParams();
  if (params.amount && params.amount > 0) qs.set("amount", String(Math.round(params.amount)));
  if (params.memo) {
    const clean = sanitizePaymentMemo(params.memo);
    if (clean) qs.set("addInfo", clean);
  }
  if (params.accountName?.trim()) qs.set("accountName", params.accountName.trim().slice(0, 60));
  const query = qs.toString();
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png${query ? `?${query}` : ""}`;
}
