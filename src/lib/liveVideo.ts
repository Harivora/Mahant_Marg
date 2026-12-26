export type LiveVideo = { kind: "youtube"; src: string } | { kind: "file"; src: string };

/** Reads the link an admin pasted. Anything that is not a YouTube video or a direct https video gives null. */
export function parseLiveVideo(link: string | undefined): LiveVideo | null {
  let url: URL;
  try {
    url = new URL((link ?? "").trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be" ? parts[0] : url.searchParams.get("v") ?? (/^(live|embed|shorts)$/.test(parts[0] ?? "") ? parts[1] : undefined);
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return { kind: "youtube", src: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0` };
  }
  return /\.(m3u8|mp4|webm)$/i.test(url.pathname) ? { kind: "file", src: url.href } : null;
}
