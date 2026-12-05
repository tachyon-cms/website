/** A new docs issue on the website repo, its title and page field filled in for a page. */
export function feedbackUrl(id, title) {
  const url = new URL("https://github.com/tachyon-cms/website/issues/new");
  url.searchParams.set("template", "docs.yml");
  url.searchParams.set("title", `docs: ${title}`);
  // The form's "page" field (docs.yml) takes the address.
  url.searchParams.set("page", `https://docs.tachyoncms.com/${id}`);
  return url.href;
}
