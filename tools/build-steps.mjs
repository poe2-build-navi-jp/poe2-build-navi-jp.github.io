// The ordered steps of `npm run build`. Tests that regenerate pages reuse BUILD_STEPS so they
// stay in step with the real build when a step is added.
export const BUILD_STEPS=[
 'generate-pages',           // base pages, then content/discovery/SEO/strategy pages and their own enhancers
 'generate-simulator-examples', // real engine checks for optional examples and sourced equipment
 'enhance-simulator-comparisons', // calculated article tables and reproducible comparison links
 'generate-simulator',       // selectable build workbench and per-build entry links
 'generate-simulator-index', // exact game IDs for update review and official planner exports
 'generate-community',       // public build search and explicit opt-in publishing
 'generate-issues',
 'enhance-image-seo','enhance-ratings','enhance-build-ux','enhance-version-notice',
 'generate-html-sitemap',    // reads page titles, so after the generators and the title changes
 'enhance-one-hub',
 'enhance-term-links','enhance-site-chrome','enhance-practical-help','generate-build-data',
 'localize-japanese-names',   // the final visible copy, before recording page dates
 'enhance-article-reading',  // paragraph breaks, contents and responsive tables
 'generate-simulator-data-english', // English descriptions; immutable calculation requests
 'generate-simulator-runtime-en', // shared logic with reviewed English UI/data
 'generate-simulator-english', // finish English UI after Japanese-only enhancers
 'generate-build-pages-english', // English build guide pages and their per-build data, after Japanese-only enhancers
 'enhance-simulator-library', // bilingual saved-build notices, comparison journal and encrypted sync
 'prepare-equipment-ocr',    // pinned, self-hosted on-device recognition assets
 'enhance-simulator-photo',  // camera / screenshot review before equipment import
 'enhance-skill-icons',       // real game icons beside names in JA/EN and dynamic skill selectors
 'audit-skill-icons',         // fail the build if any engine skill lacks an identified image
 'enhance-equipment-icons',  // sourced local equipment artwork; inventory and simulator previews
 'enhance-site-usability',   // shared search/reading shortcuts and simulator interaction helpers
 'enhance-note-links',       // note article boxes from data/note-paid.json, after localization
 'enhance-revenue-cta',      // sticky CTA on build pages, EN purchase guide, revisit box
 'generate-sitemap',         // after everything that changes <main>: it records each page's content date
 'enhance-page-schema',      // reads those dates
 'enhance-editorial-trust',  // visible editor, matching identity and source citations
 'generate-og-images','inject-analytics',
 'sync-asset-versions',      // always last for page assets
 'generate-smartformat'      // SmartNews SmartFormat feed from the final HTML; keeps updating with the site
];
// Everything after generate-pages: the enhancers and late generators that finish each page.
export const FINISHING_STEPS=BUILD_STEPS.slice(BUILD_STEPS.indexOf('generate-pages')+1);
