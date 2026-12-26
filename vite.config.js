import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build` makes the normal site. `npm run build:preview` packs it into
// one HTML file that can be opened or shared on its own.
// The browser starts on the 3D face at once, instead of after the code has arrived.
const earlyHead = {
  name: 'early-head',
  transformIndexHtml: {
    order: 'post',
    handler: (_, { bundle }) =>
      Object.keys(bundle ?? {}).filter((file) => file.endsWith('.bin'))
        .map((file) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: true, href: `./${file}` }, injectTo: 'head' })),
  },
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), earlyHead, ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { chunkSizeWarningLimit: 1500, outDir: mode === 'single' ? 'dist-preview' : 'dist' },
}))
