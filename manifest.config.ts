import { defineManifest } from '@crxjs/vite-plugin'
import pkg from './package.json'

export default defineManifest({
  manifest_version: 3,
  name: pkg.name,
  version: pkg.version,
  description: '나이스(NEIS) 체험학습·결석계·봉사활동 출결 점검, 세션 자동 연장 및 나의 할일 알림 도우미',
  icons: {
    48: 'public/logo.png',
    128: 'public/logo-128.png',
  },
  action: {
    default_icon: {
      48: 'public/logo.png',
      128: 'public/logo-128.png',
    },
  },
  content_scripts: [{
    js: ['src/content/main.ts'],
    matches: ['https://*.neis.go.kr/*'],
    run_at: 'document_idle'
  }],
  background: {
    service_worker: 'src/background/index.ts',
    type: "module"
  },
  permissions: [
    'sidePanel',
    'notifications',
  ],
  host_permissions: [
    "https://*.neis.go.kr/*"
  ],
  web_accessible_resources: [
    {
      "resources": ["neis-bridge.js"],
      "matches": ["https://*.neis.go.kr/*"]
    },
    {
      "resources": ["transformers/*.wasm", "transformers/*.mjs"],
      "matches": ["<all_urls>"]
    }
  ],
  side_panel: {
    default_path: 'src/sidepanel/index.html',
  },
  content_security_policy: {
    extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
  },
})
