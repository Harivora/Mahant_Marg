"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Share2, X } from "lucide-react";

interface ShareQrModalProps {
  open: boolean;
  onClose: () => void;
  domain: string;
  language: "en" | "gu";
}

export function ShareQrModal({ open, onClose, domain, language }: ShareQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [shareUrl, setShareUrl] = useState<string>(`https://${domain}`);
  const [copied, setCopied] = useState(false);

  const isGu = language === "gu";

  useEffect(() => {
    if (!open) return;
    const liveUrl =
      typeof window !== "undefined" && window.location.hostname !== "localhost"
        ? window.location.origin
        : `https://${domain}`;

    QRCode.toDataURL(liveUrl, {
      width: 420,
      margin: 2,
      color: { dark: "#1e1b38", light: "#fffbeb" },
    })
      .then((url) => {
        setShareUrl(liveUrl);
        setQrDataUrl(url);
      })
      .catch(() => {});
  }, [open, domain]);

  if (!open) return null;

  const whatsappText = isGu
    ? `જય સ્વામિનારાયણ! પરમ પૂજ્ય મહંત સ્વામી મહારાજના રાજકોટ વિચરણ (૩૧ ડિસે. – ૧૮ જાન્યુ.)ની અનોખી 2D ઉત્સવ ટ્રેન યાત્રા અહીં નિહાળો: ${shareUrl}`
    : `Jay Swaminarayan! Experience Param Pujya Mahant Swami Maharaj's Rajkot Vicharan (31 Dec – 18 Jan) on our interactive 2D BAPS Rajkot Utsav Train Map: ${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-slate-950 text-amber-50 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-amber-400" />
            <h3 className="text-lg font-bold">
              {isGu ? "QR કોડ અને WhatsApp શેર" : "Share QR Code & WhatsApp Link"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-amber-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center bg-amber-50 rounded-2xl p-4 text-stone-900">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="BAPS Rajkot Utsav QR Code" className="w-56 h-56 rounded-xl" />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-sm">Generating QR...</div>
          )}
          <div className="mt-2 text-xs font-bold text-amber-900">{shareUrl}</div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-slate-900 px-3 py-2.5 text-xs font-semibold hover:bg-slate-800"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copied ? (isGu ? "કૉપિ થયું" : "Copied") : isGu ? "લિંક કૉપિ" : "Copy Link"}
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <Share2 className="w-4 h-4" />
            WhatsApp
          </a>

          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download="baps-rajkot-utsav-qr.png"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              <Download className="w-4 h-4" />
              {isGu ? "QR ડાઉનલોડ" : "Save QR"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
