// Videos on docs pages: an MP4 and its captions at /media/video/<slug>.{mp4,vtt}
// (docs/public, served by the docs Worker from the same origin) and a poster at
// src/assets/video/<slug>.webp. Video.astro shows them; mdx.mjs links them.

/** The words of a WebVTT file, in order, without timings or cue numbers. */
export function transcript(vtt) {
  return vtt
    .replace(/^﻿?WEBVTT[^\n]*\n/, "")
    .split(/\n\s*\n/)
    .map((cue) => cue.split("\n").filter((l) => l.trim() && !l.includes("-->") && !/^\d+$/.test(l.trim())).join(" "))
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export const videoUrl = (slug) => `/media/video/${slug}.mp4`;
export const captionsUrl = (slug) => `/media/video/${slug}.vtt`;
