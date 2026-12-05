// Structured data (schema.org JSON-LD) shared by the site and the docs. Every page
// carries the organization and the website; pages add their own on top.

const site = 'https://tachyoncms.com';
const id = (name) => `${site}/#${name}`;

export const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': id('organization'),
  name: 'TachyonCMS',
  url: site,
  logo: `${site}/brand/avatar-512.png`,
  email: 'hello@tachyoncms.com',
  sameAs: ['https://github.com/tachyon-cms', 'https://x.com/gotachyoncms'],
};

export const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': id('website'),
  name: 'TachyonCMS',
  url: site,
  inLanguage: 'en-GB',
  publisher: { '@id': id('organization') },
};

/** The product itself, at the release the site describes (such as "v0.4.0"). */
export const softwareApplication = (version) => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': id('software'),
  name: 'TachyonCMS',
  description: 'An open-source headless CMS: one Rust binary and one Postgres database.',
  url: site,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Linux, macOS',
  softwareVersion: version.replace(/^v/, ''),
  downloadUrl: `https://github.com/tachyon-cms/tachyoncms/releases/tag/${version}`,
  license: 'https://opensource.org/licenses/MIT',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  publisher: { '@id': id('organization') },
});

/** A trail of [name, absolute URL] pairs, from the home page down to the page itself. */
export const breadcrumbs = (trail) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});
