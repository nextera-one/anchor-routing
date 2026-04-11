import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/core/index.ts',
    'src/vue.ts',
    'src/react.ts',
    'src/framework7.ts',
  ],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  external: ['framework7', 'react', 'react-router-dom', 'vue', 'vue-router'],
});