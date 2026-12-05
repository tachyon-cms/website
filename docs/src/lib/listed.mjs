// Which docs entries get a Markdown copy and a place in llms-full.txt: the pages
// Starlight builds. It leaves out drafts in its own routing only, so this must too.
/** @param {{ id: string, data: { draft?: boolean } }} e */
export const listed = (e) => e.id !== "404" && !e.data.draft;
