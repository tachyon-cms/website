// Byte ranges for the docs videos. Workers static assets answer a Range request with
// the whole file and a 200 (checked on docs.tachyoncms.com, December 2026), and Safari
// won't play an MP4 from a server that does that. The Worker passes /media/video/*
// responses through here, which answers the range itself.
//
// shortcut: reads the whole file to slice it, fine for clips well under the 25 MiB
// asset limit; stream it instead if a video ever gets near that.

const RANGE = /^bytes=(\d*)-(\d*)$/i;

/** The response for request: a 206 with the range it asked for, a 416, or res unchanged. */
export async function withRange(request, res) {
  const m = RANGE.exec(request.headers.get("Range")?.trim() ?? "");
  if (!m || res.status !== 200 || (m[1] === "" && m[2] === "")) return res;
  // A range written backwards (bytes=5-2) is invalid, so the header is ignored (RFC 9110 14.1.1).
  if (m[1] !== "" && m[2] !== "" && Number(m[2]) < Number(m[1])) return res;
  // If-Range: the range only applies to the version the client already holds.
  const ifRange = request.headers.get("If-Range");
  if (ifRange !== null && ifRange !== res.headers.get("ETag")) return res;
  const head = request.method === "HEAD";
  // A HEAD response has no body to measure, so its size comes from Content-Length. The
  // asset store's HEAD sends none, and without a size there's no range to answer.
  const length = res.headers.get("Content-Length") ?? "";
  if (head && !/^\d+$/.test(length)) return res;
  const body = head ? null : await res.arrayBuffer();
  const size = head ? Number(length) : body.byteLength;
  if (!Number.isSafeInteger(size)) return res;
  const [start, end] = m[1] === "" ? [Math.max(0, size - Number(m[2])), size - 1] : [Number(m[1]), Math.min(m[2] === "" ? size - 1 : Number(m[2]), size - 1)];
  const headers = new Headers(res.headers);
  headers.set("Accept-Ranges", "bytes");
  if (start >= size) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(head ? null : body.slice(start, end + 1), { status: 206, headers });
}
