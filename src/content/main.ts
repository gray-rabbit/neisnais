import { mount } from 'svelte'
import App from './views/App.svelte'

function injectBridgeScript() {
  if (document.getElementById('neisnais-bridge-script')) return
  const script = document.createElement('script')
  script.id = 'neisnais-bridge-script'
  script.src = chrome.runtime.getURL('neis-bridge.js')
  script.onload = () => script.remove()
  ;(document.head || document.documentElement).appendChild(script)
}

/**
 * Mount the Svelte app to the DOM (top frame only).
 */
function mountApp() {
  if (window.top !== window.self) return
  if (document.getElementById('neisnais-helper-root')) return

  injectBridgeScript()

  const container = document.createElement('div')
  container.id = 'neisnais-helper-root'
  document.body.appendChild(container)
  mount(App, {
    target: container,
  })
}

mountApp()
