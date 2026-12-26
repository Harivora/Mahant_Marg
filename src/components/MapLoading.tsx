import React from "react";

/** Shown until the 3D map has drawn its first picture. The ring keeps turning while the page is busy building. */
export function MapLoading({ language = "en" }: { language?: "en" | "gu" }) {
  return (
    <div role="status" className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#fbf3e4] pb-40 text-xs font-bold text-amber-800 landscape:pb-0">
      <span className="h-9 w-9 animate-spin rounded-full border-4 border-amber-500/25 border-t-amber-500 will-change-transform" />
      {language === "gu" ? "3D પરિસર લોડ થાય છે…" : "Loading 3D campus…"}
    </div>
  );
}
