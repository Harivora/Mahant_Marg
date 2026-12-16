const GUJARATI_DIGITS = ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"];

export function toGujaratiDigits(value: number | string): string {
  return String(value)
    .split("")
    .map((ch) => (ch >= "0" && ch <= "9" ? GUJARATI_DIGITS[Number(ch)] : ch))
    .join("");
}
