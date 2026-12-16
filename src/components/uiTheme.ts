export type ThemeName = "evening" | "sandstone";

/** Shared class names for the app shell, so both themes stay consistent. */
export function getUi(theme: ThemeName) {
  const evening = theme === "evening";
  return {
    evening,
    panel: evening
      ? "bg-[#17111e]/93 text-[#fdf6ea] border-amber-400/25"
      : "bg-[#fffaf0]/95 text-[#3b1814] border-amber-800/20",
    chip: evening
      ? "bg-[#251a2e] text-amber-100 border-amber-400/30 hover:bg-[#31223d]"
      : "bg-white text-stone-800 border-amber-800/25 hover:bg-amber-100",
    chipActive: "bg-amber-500 text-stone-950 border-amber-300",
    muted: evening ? "text-amber-100/70" : "text-stone-600",
    soft: evening ? "text-amber-50/85" : "text-stone-700",
    divider: evening ? "border-amber-400/15" : "border-amber-800/15",
    accent: evening ? "text-amber-300" : "text-amber-800",
  };
}
