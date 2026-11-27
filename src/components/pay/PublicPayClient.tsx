"use client";

import React, { useState } from "react";
import { Check, CheckCircle2, Copy, Download, ShieldCheck } from "lucide-react";
import { buildVietQrImageUrl, formatVnd, getVietQrBankName } from "@/lib/vietqr";

interface Props {
  brandName: string;
  customerDisplayName: string;
  amount: number;
  memo: string;
  status: "pending" | "paid";
  paidAt?: string;
  bankId: string;
  accountNo: string;
  accountName: string;
}

export function PublicPayClient({
  brandName,
  customerDisplayName,
  amount,
  memo,
  status,
  paidAt,
  bankId,
  accountNo,
  accountName,
}: Props) {
  const [copied, setCopied] = useState<string | null>(null);
  const bankName = getVietQrBankName(bankId);
  const qrUrl = buildVietQrImageUrl({ bankId, accountNo, accountName, amount, memo });

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-8 px-4 flex items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 text-white text-center space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-100">Thanh toán / Đặt cọc VietQR</p>
          <h1 className="text-lg font-extrabold tracking-tight">{brandName}</h1>
          <p className="text-xs text-blue-100">Kính gửi: {customerDisplayName}</p>
        </div>

        <div className="p-6 space-y-5">
          {status === "paid" ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-1.5">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <p className="text-sm font-extrabold text-emerald-800">Đã xác nhận thanh toán thành công</p>
              <p className="text-xs text-emerald-700">
                Số tiền {formatVnd(amount)}{paidAt ? ` • Xác nhận lúc ${new Date(paidAt).toLocaleString("vi-VN")}` : ""}
              </p>
            </div>
          ) : (
            <div className="text-center space-y-1">
              <p className="text-xs font-semibold text-slate-500">Số tiền cần chuyển</p>
              <p className="text-3xl font-black text-blue-600 tracking-tight">{formatVnd(amount)}</p>
            </div>
          )}

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col items-center gap-3">
            <img
              src={qrUrl}
              alt={`Mã VietQR chuyển khoản ${brandName}`}
              className="w-56 h-auto rounded-xl bg-white p-2 border border-slate-200 shadow-sm"
            />
            <a
              href={qrUrl}
              download={`VietQR_${brandName.replace(/\s+/g, "_")}.png`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Mở / Tải ảnh QR
            </a>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500">Ngân hàng</span>
              <span className="font-bold text-slate-900">{bankName}</span>
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500">Số tài khoản</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-900">{accountNo}</span>
                <button
                  type="button"
                  onClick={() => void copyText("acc", accountNo)}
                  className="text-blue-600 font-bold inline-flex items-center gap-1 hover:underline"
                >
                  {copied === "acc" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === "acc" ? "Đã chép" : "Copy"}
                </button>
              </div>
            </div>
            {accountName && (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-500">Chủ tài khoản</span>
                <span className="font-bold text-slate-900 uppercase">{accountName}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-blue-50/70 border border-blue-200/80">
              <span className="text-blue-800 font-semibold">Nội dung CK</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-blue-900">{memo}</span>
                <button
                  type="button"
                  onClick={() => void copyText("memo", memo)}
                  className="text-blue-700 font-bold inline-flex items-center gap-1 hover:underline"
                >
                  {copied === "memo" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === "memo" ? "Đã chép" : "Copy"}
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>Mở app ngân hàng bất kỳ, quét mã QR để tự điền số tiền &amp; nội dung</span>
          </p>
        </div>
      </div>
    </main>
  );
}
