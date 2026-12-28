import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative paths, so the built app works from any address or folder.
  base: './',
  plugins: [
    react(),
    // Some viewers open the app without an address of its own, where this attribute blocks the styles.
    { name: 'no-crossorigin', transformIndexHtml: { order: 'post', handler: (html) => html.replaceAll(' crossorigin', '') } },
  ],
  // Steady file names, so a new version replaces the old files.
  build: {
    rollupOptions: {
      output: { entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
})
