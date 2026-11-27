"use client";

import React, { useState } from "react";
import { Check, Copy, FileText, Share2 } from "lucide-react";

interface Props {
  mdPath: string;
  canonicalUrl: string;
  title: string;
  markdownText: string;
}

export function PageActionsBar({ mdPath, canonicalUrl, title, markdownText }: Props) {
  const [status, setStatus] = useState<string>("");

  const copyMarkdown = () => {
    try {
      void navigator.clipboard.writeText(markdownText);
      setStatus("Đã chép Markdown");
      setTimeout(() => setStatus(""), 2200);
    } catch {
      setStatus("Không thể truy cập clipboard");
      setTimeout(() => setStatus(""), 2200);
    }
  };

  const sharePage = async () => {
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url: canonicalUrl });
        return;
      }
      await navigator.clipboard.writeText(canonicalUrl);
      setStatus("Đã chép liên kết");
      setTimeout(() => setStatus(""), 2200);
    } catch {
      /* người dùng hủy share */
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs">
      <button
        type="button"
        onClick={copyMarkdown}
        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 hover:border-slate-300 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        {status === "Đã chép Markdown" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
        <span>Sao chép Markdown</span>
      </button>
      <a
        href={mdPath}
        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 hover:border-slate-300 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <FileText className="w-3.5 h-3.5 text-slate-600" />
        <span>Bản .md cho AI</span>
      </a>
      <button
        type="button"
        onClick={sharePage}
        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 hover:border-slate-300 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <Share2 className="w-3.5 h-3.5 text-slate-600" />
        <span>Chia sẻ</span>
      </button>
      <span role="status" aria-live="polite" className="text-[11px] font-semibold text-emerald-600 min-w-[2px]">
        {status}
      </span>
    </div>
  );
}
