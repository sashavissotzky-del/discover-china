// @ts-check
import { defineConfig } from 'astro/config';

// Languages are handled in src/i18n/ui.ts (pages live under /en/ and /he/).
// `site` makes absolute links (language alternates, share previews) point at the live address, not the build machine.
export default defineConfig({ site: 'https://discover-china.sashavissotzky.workers.dev' });
