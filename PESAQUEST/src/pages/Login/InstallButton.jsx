import { useRef, useState, useSyncExternalStore } from 'react'
import Icon from '../../components/Icon'

const standalone = window.matchMedia('(display-mode: standalone)')
const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const showAppleInstallGuide = isAppleMobile && window.isSecureContext && import.meta.env.PROD
let installPrompt
let installed = false

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event
})

window.addEventListener('appinstalled', () => {
  installed = true
  installPrompt = undefined
})

function subscribe(onChange) {
  standalone.addEventListener('change', onChange)
  window.addEventListener('appinstalled', onChange)
  return () => {
    standalone.removeEventListener('change', onChange)
    window.removeEventListener('appinstalled', onChange)
  }
}

function isInstalled() {
  return installed || standalone.matches || navigator.standalone === true
}

function installationInstructions() {
  if (!window.isSecureContext || !import.meta.env.PROD) {
    return 'Open the published HTTPS version of PesaQuest to install it.'
  }
  return 'Open your browser menu and look for Install app or Add to Home screen. If you don’t see either option, try opening PesaQuest in Chrome.'
}

export default function InstallButton() {
  const appInstalled = useSyncExternalStore(subscribe, isInstalled)
  const [instructions, setInstructions] = useState('')
  const [prompting, setPrompting] = useState(false)
  const appleGuide = useRef(null)

  async function install() {
    if (showAppleInstallGuide) {
      appleGuide.current.showModal()
      return
    }

    const prompt = installPrompt
    if (!prompt) {
      setInstructions(installationInstructions())
      return
    }

    installPrompt = undefined
    setInstructions('')
    setPrompting(true)
    try {
      await prompt.prompt()
    } catch {
      setInstructions(installationInstructions())
    } finally {
      setPrompting(false)
    }
  }

  if (appInstalled) return null

  return <div className="login-install">
    <button type="button" className="login-install-button" onClick={install} disabled={prompting}
      aria-haspopup={showAppleInstallGuide ? 'dialog' : undefined}>
      Download Mobile App
    </button>
    <div role="status">{instructions && <p>{instructions}</p>}</div>
    {showAppleInstallGuide && <dialog ref={appleGuide} className="login-install-guide"
      aria-labelledby="apple-install-title">
      <h2 id="apple-install-title">Add PesaQuest to your Home Screen</h2>
      <ol className="install-steps">
        <li>
          <strong>Tap Share in Safari</strong>
          <div className="install-preview install-toolbar" aria-hidden="true">
            <span className="install-address">PesaQuest</span>
            <span className="install-highlight"><Icon name="share" size={20} /> Share</span>
          </div>
          <p>If Share is hidden, open Safari’s <strong>More (…)</strong> menu.</p>
        </li>
        <li>
          <strong>Choose Add to Home Screen</strong>
          <div className="install-preview install-share-sheet" aria-hidden="true">
            <span className="install-sheet-handle" />
            <span className="install-highlight"><Icon name="addSquare" size={20} /> Add to Home Screen</span>
          </div>
        </li>
        <li>
          <strong>Tap Add to confirm</strong>
          <div className="install-preview install-confirmation" aria-hidden="true">
            <div><img src={`${import.meta.env.BASE_URL}icon-180.png`} alt="" width="36" height="36" /> PesaQuest</div>
            <span className="install-highlight">Add</span>
          </div>
          <p>Turn on <strong>Open as Web App</strong> if shown. Then look for the PesaQuest icon on your Home Screen.</p>
        </li>
      </ol>
      <button type="button" className="primary" onClick={() => appleGuide.current.close()}>Got it</button>
    </dialog>}
  </div>
}
