import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/client.tsx'],
  format: ['esm', 'cjs'],
  target: 'es2020',
  dts: true,
  clean: true,
  splitting: false,
  esbuildPlugins: [
    {
      // Keeps client.tsx a separate file, so its 'use client' does not spread to the whole package.
      name: 'client-boundary',
      setup(build) {
        const extension = build.initialOptions.format === 'esm' ? 'mjs' : 'js';
        build.onResolve({ filter: /^\.\/client$/ }, () => ({ path: `./client.${extension}`, external: true }));
      },
    },
  ],
});
