import { createRequire } from 'node:module';
import { anchorTestConfig } from './vitest.config.ts';

// Exercise adapters against their exact published dependency, not the workspace alias.
const require = createRequire(import.meta.url);
export default anchorTestConfig(
  require.resolve('@nextera.one/anchor-routing-core-compat'),
  ['test/adapters.test.ts'],
);
