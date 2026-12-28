import { build } from 'esbuild';

// Both bundles are committed, so the skill and `npx github:` work without an install or build step.
const shared = { bundle: true, platform: 'node', format: 'esm', target: 'node20', legalComments: 'inline', logLevel: 'info' } as const;
await Promise.all([
  build({ ...shared, entryPoints: ['src/cli/main.ts'], outfile: 'skills/newfound/scripts/newfound.mjs', banner: { js: '// Generated from src/cli/main.ts by `npm run bundle`. Do not edit.' } }),
  build({
    ...shared, entryPoints: ['src/mcp/server.ts'], outfile: 'dist/newfound-mcp.mjs',
    banner: { js: "#!/usr/bin/env node\n// Generated from src/mcp/server.ts by `npm run bundle`. Do not edit.\nimport { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);" },
  }),
]);
