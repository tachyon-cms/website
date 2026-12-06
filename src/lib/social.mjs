// Where TachyonCMS is on the web, for the site footer, the docs header and the
// Organization structured data. icon is a react-icons name (src/components/Icon.astro),
// starlight a Starlight icon, and title the name an icon-only link goes by.
export const social = [
  { href: 'https://github.com/tachyon-cms', label: 'GitHub', title: 'TachyonCMS on GitHub', icon: 'SiGithub', starlight: 'github' },
  { href: 'https://github.com/orgs/tachyon-cms/discussions', label: 'Discussions', title: 'TachyonCMS Discussions', icon: 'FiMessageSquare', starlight: 'comment' },
  { href: 'https://x.com/gotachyoncms', label: 'X', title: 'TachyonCMS on X', icon: 'SiX', starlight: 'x.com' },
  { href: 'https://www.youtube.com/@TachyonCMS', label: 'YouTube', title: 'TachyonCMS on YouTube', icon: 'SiYoutube', starlight: 'youtube' },
  { href: 'https://tachyoncms.com/rss.xml', label: 'RSS', title: 'TachyonCMS blog feed', icon: 'FiRss', starlight: 'rss' },
];

// The accounts, not the feed or the forum: what schema.org's sameAs means.
export const profiles = ['https://github.com/tachyon-cms', 'https://x.com/gotachyoncms', 'https://www.youtube.com/@TachyonCMS'];
