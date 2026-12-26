import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build` makes the normal site. `npm run build:preview` packs it into
// one HTML file that can be opened or shared on its own.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { chunkSizeWarningLimit: 1500, outDir: mode === 'single' ? 'dist-preview' : 'dist' },
}))
