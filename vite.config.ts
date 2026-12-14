import path from 'node:path'
import { crx } from '@crxjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import zip from 'vite-plugin-zip-pack'
import manifest from './manifest.config'
import { name, version } from './package.json'

export default defineConfig({
  resolve: {
    alias: {
      '@': `${path.resolve(__dirname, 'src')}`,
    },
  },
  plugins: [
    {
      name: 'fix-hunspell-asm-esm-interop',
      transform(code, id) {
        if (!id.includes('hunspell-asm') && !id.includes('emscripten-wasm-loader')) {
          return
        }
        let next = code
        if (next.includes("import * as nanoid from 'nanoid'")) {
          next = next.replace(
            "import * as nanoid from 'nanoid'",
            "const nanoid = (size = 21) => Array.from(crypto.getRandomValues(new Uint8Array(size)), (b) => (b % 36).toString(36)).join('')"
          )
        }
        if (next.includes("import * as runtime from './lib/node/hunspell'")) {
          next = next.replace(
            "import * as runtime from './lib/node/hunspell'",
            "import runtime from './lib/node/hunspell'"
          )
        }
        if (next !== code) {
          return next
        }
      },
    },
    {
      name: 'fix-transformers-large-response',
      transform(code, id) {
        if (!id.includes('@huggingface/transformers')) {
          return
        }
        const target = `      new Response(\n        /** @type {any} */\n        result,\n        {\n          headers\n        }\n      )`
        if (!code.includes(target)) {
          return
        }
        const replacement = `      new Response(\n        new ReadableStream({\n          start(controller) {\n            const CHUNK = 16 * 1024 * 1024;\n            for (let i = 0; i < result.byteLength; i += CHUNK) {\n              controller.enqueue(result.subarray(i, Math.min(i + CHUNK, result.byteLength)));\n            }\n            controller.close();\n          }\n        }),\n        { headers }\n      )`
        return code.replace(target, replacement)
      },
    },
    svelte(),
    crx({ manifest }),
    zip({
      outDir: 'release',
      outFileName: `crx-${name}-${version}.zip`,
      filter: (fileName) => fileName !== '.vite',
    }),
  ],
  esbuild: {
    drop: ['console', 'debugger'],
  },
  build: {
    sourcemap: false,
    minify: 'esbuild',
  },
  server: {
    cors: {
      origin: [
        /chrome-extension:\/\//,
      ],
    },
  },
})
