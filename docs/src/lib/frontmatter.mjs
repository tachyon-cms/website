// Front matter the docs add to Starlight's: the tutorial header (PageTitle.astro).
//
//   time: 30 minutes
//   cost: about 10 cents        # leave out when it's free
//   tested: { version: 0.4.0, date: 2026-12-05, by: ci }
//
// by is ci when the docs-examples job re-runs the page on every release, so its
// version must be the current one (version.test.mjs), or hand when someone ran it,
// as for the cloud tutorials, which keep the version they were last run on.

/** The extra fields, given Astro's zod. */
export const extraFields = (z) => ({
  time: z.string().min(1).optional(),
  cost: z.string().min(1).optional(),
  tested: z
    .object({
      version: z.string().regex(/^\d+\.\d+\.\d+$/, "a version such as 0.4.0, without the v"),
      date: z.coerce.date(),
      by: z.enum(["ci", "hand"]),
    })
    .strict()
    .optional(),
});

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The header line for a page's data, or undefined when it has none of the fields. */
export function metaLine({ time, cost, tested }) {
  const parts = [];
  if (time) parts.push(time);
  if (cost) parts.push(`costs ${cost}`);
  if (tested) parts.push(`tested with v${tested.version} on ${day.format(new Date(tested.date))}`);
  if (!parts.length) return undefined;
  const line = parts.join(" · ");
  return line[0].toUpperCase() + line.slice(1);
}
