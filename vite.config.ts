import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import { chromiumManifest, firefoxManifest } from './manifest.config.ts'

export default defineConfig(({ mode }) =>
  mode === 'firefox'
    ? { plugins: [crx({ manifest: firefoxManifest, browser: 'firefox' })], build: { outDir: 'dist-firefox' } }
    : { plugins: [crx({ manifest: chromiumManifest })] },
)
