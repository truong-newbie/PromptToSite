"use client";

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, Wand2, X } from "lucide-react";

interface Props {
  disabled?: boolean;
  onComplete: (prompt: string) => void;
  onSkip: () => void;
}

const INDUSTRIES = [
  { id: "Spa & Thẩm mỹ", label: "Spa / Làm đẹp" },
  { id: "Nha khoa & Y tế", label: "Nha khoa / Y tế" },
  { id: "Khóa học & Giáo dục", label: "Khóa học / EdTech" },
  { id: "Bất động sản", label: "Bất động sản" },
  { id: "Quán cà phê & F&B", label: "Cà phê / F&B" },
  { id: "Dịch vụ B2B & Agency", label: "Dịch vụ / B2B" },
];

const GOALS = [
  "Thu khách đăng ký tư vấn",
  "Đặt lịch hẹn trực tiếp",
  "Bán gói combo ưu đãi",
];

const STYLES = [
  { label: "Chuyên nghiệp (Xanh Royal)", hint: "tông màu xanh dương chuyên nghiệp, tin cậy" },
  { label: "Sang trọng (Hồng / Ruby)", hint: "tông màu hồng ruby sang trọng, tinh tế" },
  { label: "Ấm áp (Nâu / Vàng hổ phách)", hint: "tông màu nâu vàng ấm áp, gần gũi" },
  { label: "Hiện đại (Tím Indigo)", hint: "tông màu tím indigo công nghệ, nổi bật" },
];

export function OnboardingWizard({ disabled, onComplete, onSkip }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [industry, setIndustry] = useState(INDUSTRIES[0].id);
  const [goal, setGoal] = useState(GOALS[0]);
  const [brandName, setBrandName] = useState("");
  const [offer, setOffer] = useState("");
  const [hotline, setHotline] = useState("");
  const [styleIdx, setStyleIdx] = useState(0);

  const handleFinish = () => {
    const brand = brandName.trim() || `Thương hiệu ${industry}`;
    const parts = [
      `Tạo Landing Page cho "${brand}" thuộc ngành ${industry}`,
      `mục tiêu chính: ${goal}`,
      offer.trim() ? `ưu đãi nổi bật: ${offer.trim()}` : "có ưu đãi hấp dẫn cho khách đăng ký hôm nay",
      hotline.trim() ? `hotline ${hotline.trim()}` : "",
      `phong cách ${STYLES[styleIdx].hint}`,
      "có bảng giá 3 gói, đánh giá khách hàng và form đăng ký",
    ].filter(Boolean);
    onComplete(parts.join(", "));
  };

  return (
    <div className="rounded-2xl bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/60 border border-blue-200/80 p-3.5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-6 h-6 rounded-lg bg-blue-600 text-white inline-flex items-center justify-center">
            <Wand2 className="w-3.5 h-3.5" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-slate-900">Tạo trang 3 bước ({step}/3)</p>
            <p className="text-[10px] text-slate-500">Không cần biết viết prompt</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100"
        >
          <span>Bỏ qua</span>
          <X className="w-3 h-3" />
        </button>
      </div>

      {step === 1 && (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700">1. Chọn ngành hàng của bạn</p>
            <div className="grid grid-cols-2 gap-1.5">
              {INDUSTRIES.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setIndustry(it.id)}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold border text-left transition ${
                    industry === it.id
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
                  }`}
                >
                  {it.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700">Mục tiêu chuyển đổi chính</p>
            <div className="flex flex-wrap gap-1.5">
              {GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                    goal === g
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="btn-primary w-full min-h-[38px] text-xs justify-center"
          >
            <span>Tiếp theo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold text-slate-700">2. Thông tin thương hiệu &amp; ưu đãi</p>
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Tên thương hiệu (VD: Viện Thẩm Mỹ Ban Mai)"
            className="field text-xs py-2 bg-white"
          />
          <input
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
            placeholder="Ưu đãi nổi bật (VD: Giảm 40% + Tặng soi da)"
            className="field text-xs py-2 bg-white"
          />
          <input
            value={hotline}
            onChange={(e) => setHotline(e.target.value)}
            placeholder="Hotline liên hệ (VD: 0988 123 456)"
            className="field text-xs py-2 bg-white"
          />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="btn-ghost px-3 min-h-[38px] text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="btn-primary flex-1 min-h-[38px] text-xs justify-center"
            >
              <span>Chọn phong cách</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold text-slate-700">3. Chọn tông màu &amp; phong cách</p>
          <div className="space-y-1.5">
            {STYLES.map((st, idx) => (
              <button
                key={st.label}
                type="button"
                onClick={() => setStyleIdx(idx)}
                className={`w-full min-h-[38px] px-3 py-2 rounded-xl text-left text-xs font-bold border transition ${
                  styleIdx === idx
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="btn-ghost px-3 min-h-[40px] text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleFinish}
              className="btn-primary flex-1 min-h-[40px] text-xs font-extrabold justify-center disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Dựng trang ngay</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
