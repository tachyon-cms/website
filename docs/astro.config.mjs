// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightSidebarTopics from 'starlight-sidebar-topics';
import starlightLinksValidator from 'starlight-links-validator';
import { docsFonts } from '../brand/fonts.mjs';
import { socialCard } from '../brand/social.mjs';
import { codeTheme } from './code-theme.mjs';
import { social } from '../src/lib/social.mjs';

// Starlight fetches the Pagefind UI (about 95 KB of script) as soon as the page is idle,
// which Lighthouse counts against mobile first paint. This loads it when a reader reaches
// for search instead: hovering or focusing the button, clicking it, or pressing Ctrl/Cmd+K.
const idleSearch =
  /const onIdle = window\.requestIdleCallback \|\| \(\(cb\) => setTimeout\(cb, 1\)\);\s*onIdle\(async \(\) => \{/;
let searchPatched = false;
const searchOnDemand = {
  name: 'search-on-demand',
  apply: 'build',
  transform(code, id) {
    if (!/@astrojs\/starlight\/.*Search\.astro\?astro&type=script/.test(id)) return;
    if (!idleSearch.test(code)) throw new Error('search-on-demand: Starlight Search changed; update the patch');
    searchPatched = true;
    return code.replace(
      idleSearch,
      `let started;
      const onDemand = (load) => {
        const go = () => {
          started ??= load()
            .then(() => dialog.open && this.querySelector('input')?.focus())
            .catch((err) => {
              // Let the next attempt try again, say after a dropped connection.
              started = undefined;
              console.error('Search failed to load', err);
            });
        };
        for (const type of ['pointerenter', 'focus', 'click']) openBtn.addEventListener(type, go);
        window.addEventListener('keydown', (e) => (e.metaKey || e.ctrlKey) && e.key === 'k' && go());
      };
      onDemand(async () => {`,
    );
  },
  // Astro builds the client in its own Vite pass; only that pass sees the Search script.
  generateBundle() {
    if (this.environment?.name === 'client' && !searchPatched) {
      throw new Error('search-on-demand: Starlight Search script not found; update the patch');
    }
  },
};

export default defineConfig({
  site: 'https://docs.tachyoncms.com',
  output: 'static',
  // Matches the Worker's html_handling: drop-trailing-slash (wrangler.jsonc).
  trailingSlash: 'never',
  // Directory output: Starlight writes .html into every link under format 'file'.
  // drop-trailing-slash serves reference/index.html at /reference all the same.
  build: { format: 'directory' },
  fonts: docsFonts,
  vite: { plugins: [searchOnDemand] },
  integrations: [
    starlight({
      title: 'TachyonCMS',
      // The site footer's links (src/lib/social.mjs), as header icons with a label each.
      social: social.map(({ starlight, title, href }) => ({ icon: starlight, label: title, href })),
      customCss: ['./src/styles/brand.css'],
      // Every docs page unfurls with the brand's social card, the one the site uses.
      // Starlight already says twitter:card summary_large_image.
      head: [
        ['og:image', socialCard.url],
        ['og:image:width', String(socialCard.width)],
        ['og:image:height', String(socialCard.height)],
        ['og:image:alt', socialCard.alt],
      ].map(([property, content]) => ({ tag: 'meta', attrs: { property, content } })),
      // One dark theme in the brand code colours (code-theme.mjs): with no light theme
      // there is nothing for the OS or a stored choice to switch the code blocks to.
      expressiveCode: {
        themes: [codeTheme],
        useStarlightDarkModeSwitch: false,
        useStarlightUiThemeColors: true,
        styleOverrides: {
          codeBackground: 'var(--c-panel)',
          borderColor: 'var(--c-line)',
          borderRadius: '10px',
          frames: {
            editorTabBarBackground: 'var(--c-bg)',
            terminalTitlebarBackground: 'var(--c-bg)',
            editorBackground: 'var(--c-panel)',
            terminalBackground: 'var(--c-panel)',
            frameBoxShadowCssValue: 'none',
          },
        },
      },
      components: {
        // Adds the <Font> tags; Starlight has no other hook into the head for them.
        Head: './src/components/Head.astro',
        // The topics render as tabs in the header, so the sidebar drops the plugin's topic list.
        Header: './src/components/TopicTabs.astro',
        // A line under every page asking for a docs issue, with the page filled in.
        Footer: './src/components/Footer.astro',
        // The site header's lockup, with the mark inline so it can draw itself in.
        SiteTitle: './src/components/SiteTitle.astro',
        // Topic roots open on a slim, still streak band, like the site's page header.
        PageTitle: './src/components/PageTitle.astro',
        // Marks where the article ends, so the first frame can wait for it (Head.astro).
        MarkdownContent: './src/components/MarkdownContent.astro',
        // GitHub and tachyoncms.com at the foot of the phone menu.
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
        Sidebar: '@astrojs/starlight/components/Sidebar.astro',
        // Dark only: an empty provider, so nothing switches to light, and no picker.
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeProvider.astro',
      },
      editLink: { baseUrl: 'https://github.com/tachyon-cms/website/edit/main/docs/' },
      // Each page's footer dates its last commit. The build deepens a shallow clone first
      // (package.json), or every page would carry the date of the one commit it has.
      lastUpdated: true,
      plugins: [
        // Every page lives under one of these four roots. Each topic gets its own sidebar.
        starlightSidebarTopics([
          {
            label: 'Docs',
            link: '/',
            items: [
              {
                label: 'Start here',
                items: [{ label: 'Overview', slug: 'index' }, 'get-started', 'install', 'concepts', 'troubleshooting', 'status'],
              },
              {
                label: 'The admin',
                items: [
                  { label: 'Overview', slug: 'admin' },
                  'admin/setup-wizard',
                  'admin/templates',
                  'admin/writing-and-publishing',
                  'admin/media-library',
                  'admin/roles-in-the-admin',
                  'admin/content-types',
                  'admin/field-settings',
                  'admin/tools-jobs',
                ],
              },
              {
                label: 'Content',
                items: [
                  'content-types',
                  'globals',
                  'fields',
                  'blocks',
                  'rich-text',
                  'markdown-input',
                  'content-files',
                  'querying',
                  'relationships',
                  'joins-and-virtual-fields',
                  'schema-files',
                ],
              },
              { label: 'Publishing', items: ['drafts', 'live-preview', 'versions', 'scheduling', 'trash'] },
              { label: 'Media', items: ['uploads', 'storage'] },
              { label: 'Users and access', items: ['sign-in', 'roles', 'api-keys', 'access-rules'] },
              {
                label: 'Guides',
                items: [
                  { label: 'Overview', slug: 'guides' },
                  'guides/fetch-content',
                  'guides/call-from-the-browser',
                  'guides/render-rich-text',
                  'guides/responsive-images',
                  'guides/preview-drafts',
                  'guides/globals-for-navigation',
                  'guides/seo-and-sitemap',
                  'guides/static-site-updates',
                  'guides/content-from-ci',
                  'guides/local-development',
                  'guides/seed-content',
                ],
              },
              {
                label: 'Running it',
                items: [
                  'configuration',
                  'deploy/docker',
                  'deploy/binary',
                  'deploy/production-checklist',
                  'backup-and-restore',
                  'recovery',
                  'upgrading',
                  'security-model',
                ],
              },
              { label: 'Project', items: ['get-involved', 'project/style', 'project/write-docs'] },
            ],
          },
          {
            label: 'Tutorials',
            link: '/tutorials',
            items: [
              { label: 'Overview', slug: 'tutorials' },
              { label: 'Websites', items: ['tutorials/info-website', 'tutorials/info-website-with-blog', 'tutorials/build-a-blog'] },
            ],
          },
          {
            label: 'Reference',
            link: '/reference',
            items: [
              { label: 'Overview', slug: 'reference' },
              {
                label: 'HTTP API',
                items: [
                  { label: 'Overview', slug: 'reference/http-api' },
                  'reference/http-api/auth',
                  'reference/http-api/users-and-roles',
                  'reference/http-api/jobs',
                  'reference/http-api/collections',
                  'reference/http-api/documents',
                  'reference/http-api/drafts-and-history',
                  'reference/http-api/uploads',
                ],
              },
              'reference/field-types',
              'reference/query-parameters',
              'reference/filters',
              'reference/config',
              'reference/errors',
              'reference/limits',
              'reference/glossary',
              {
                label: 'Packages',
                items: ['reference/packages/live-preview', 'reference/packages/live-preview-react', 'reference/packages/live-preview-vue'],
              },
            ],
          },
          {
            label: 'CLI',
            link: '/cli',
            // The command pages are generated (docs/scripts/gen-cli.mjs), so a new command shows up on its own.
            items: [
              { label: 'Overview', slug: 'cli' },
              { autogenerate: { directory: 'cli' } },
            ],
          },
        ]),
        // Fails the build on a broken internal link or #anchor.
        starlightLinksValidator(),
      ],
    }),
  ],
});
