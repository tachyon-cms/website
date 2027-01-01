/** The Product menu: the product pages, then Security and Why. */
export const product = [
  { href: '/product/content-modelling', label: 'Content modeling', note: 'Define a content type and its API exists.' },
  { href: '/product/querying', label: 'Querying', note: 'Filter, sort and populate from the query string.' },
  { href: '/product/access-control', label: 'Access control', note: 'Rules compiled into the SQL, down to a field.' },
  { href: '/product/sign-in', label: 'Sign-in', note: 'Sessions, scoped API keys and Argon2id.' },
  { href: '/product/schema-as-code', label: 'Schema as code', note: 'Export, diff and apply it from version control.' },
  { href: '/product/content-as-files', label: 'Content as files', note: 'Posts in Git, pushed from CI, pulled back.' },
  { href: '/product/admin', label: 'The admin', note: 'Write, publish and manage media from a screen.' },
  { href: '/product/media', label: 'Media', note: 'Alt text, focal point, AVIF and WebP, your bucket.' },
  { href: '/product/content-types-builder', label: 'Content types builder', note: 'See what a change costs before you save.' },
  { href: '/product/publishing', label: 'Publishing', note: 'Drafts, scheduling, and nobody overwritten.' },
  { href: '/product/rich-text', label: 'Rich text', note: 'Typed in the editor or sent as Markdown.' },
  { href: '/product/live-preview', label: 'Live preview', note: 'The draft on your own site, and a link to share it.' },
  { href: '/security', label: 'Security', note: 'Releases you can verify before you run them.' },
  { href: '/why', label: 'Why TachyonCMS', note: "Why you shouldn't have to pick a side." },
];

/** The rest of the main nav, after Product. `section` is the path prefix that marks the link as the current page. */
export const nav = [
  { href: 'https://docs.tachyoncms.com', section: null, label: 'Docs' },
  { href: '/compare', section: '/compare', label: 'Compare' },
  { href: '/blog', section: '/blog', label: 'Blog' },
  { href: '/roadmap', section: '/roadmap', label: 'Roadmap' },
];

export const isCurrent = (path: string, section: string | null) =>
  section !== null && (path === section || path.startsWith(`${section}/`));
