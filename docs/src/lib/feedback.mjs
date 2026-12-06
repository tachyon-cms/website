/** A new docs issue on the website repo, its title and page field filled in for a page. */
export function feedbackUrl(id, title) {
  const url = new URL("https://github.com/tachyon-cms/website/issues/new");
  // No template=docs.yml until website #57 adds that form: naming a missing template
  // sends people to the template chooser, which drops the title and page. Restore it then.
  url.searchParams.set("title", `docs: ${title}`);
  // The docs.yml form's "page" field will take the address.
  url.searchParams.set("page", `https://docs.tachyoncms.com/${id}`);
  return url.href;
}
