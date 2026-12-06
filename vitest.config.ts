import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export function anchorTestConfig(coreEntry = `${root}core/src/index.ts`, include = ['test/**/*.test.ts']) {
  return defineConfig({
    resolve: {
      alias: {
        '@nextera.one/anchor-routing-core': coreEntry,
        '@nextera.one/anchor-routing-vue': `${root}vue/src/index.ts`,
        '@nextera.one/anchor-routing-react': `${root}react/src/index.ts`,
        '@nextera.one/anchor-routing-framework7': `${root}framework7/src/index.ts`,
        '@nextera.one/anchor-routing-svelte': `${root}svelte/src/index.ts`,
      },
    },
    test: {
      include,
    },
  });
}

export default anchorTestConfig();
