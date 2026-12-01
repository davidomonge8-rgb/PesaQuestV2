import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const publicFiles = ['favicon.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']
const worker = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8')

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'pesaquest-service-worker',
      apply: 'build',
      enforce: 'post',
      generateBundle(_options, bundle) {
        const files = Object.keys(bundle).filter((file) => !file.endsWith('.map')).sort()
        const version = createHash('sha256').update(worker)

        for (const file of files) {
          const output = bundle[file]
          version.update(file).update(output.type === 'chunk' ? output.code : output.source)
        }
        for (const file of publicFiles) {
          version.update(file).update(readFileSync(new URL(`./public/${file}`, import.meta.url)))
        }

        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `const buildVersion = '${version.digest('hex').slice(0, 16)}'\nconst buildFiles = ${JSON.stringify([...files, ...publicFiles])}\n${worker}`,
        })
      },
    },
  ],
})
