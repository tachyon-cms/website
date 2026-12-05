// Byte ranges for the docs videos. Workers static assets answer a Range request with
// the whole file and a 200 (checked on docs.tachyoncms.com, December 2026), and Safari
// won't play an MP4 from a server that does that. The Worker passes /media/video/*
// responses through here, which answers the range itself.
//
// shortcut: reads the whole file to slice it, fine for clips well under the 25 MiB
// asset limit; stream it instead if a video ever gets near that.

const RANGE = /^bytes=(\d*)-(\d*)$/;

/** The response for request: a 206 with the range it asked for, a 416, or res unchanged. */
export async function withRange(request, res) {
  const m = RANGE.exec(request.headers.get("Range")?.trim() ?? "");
  if (!m || res.status !== 200 || (m[1] === "" && m[2] === "")) return res;
  const body = await res.arrayBuffer();
  const size = body.byteLength;
  const [start, end] = m[1] === "" ? [Math.max(0, size - Number(m[2])), size - 1] : [Number(m[1]), Math.min(m[2] === "" ? size - 1 : Number(m[2]), size - 1)];
  const headers = new Headers(res.headers);
  headers.set("Accept-Ranges", "bytes");
  if (start >= size || start > end) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(request.method === "HEAD" ? null : body.slice(start, end + 1), { status: 206, headers });
}
