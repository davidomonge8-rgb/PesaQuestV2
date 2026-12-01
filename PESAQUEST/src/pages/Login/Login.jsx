import { useState } from 'react'
import { authRedirect, client, signIn } from '../../auth'
import Icon from '../../components/Icon'
import InstallButton from './InstallButton'
import './Login.css'

const copy = {
  login: ['Welcome back', 'Sign in to review your budget and transactions.', 'Sign in to PesaQuest'],
  signup: ['Create an account', 'Set up your PesaQuest workspace.', 'Create an account'],
  forgot: ['Reset your password', 'We’ll email you a link to choose a new password.', 'Send reset link'],
  recovery: ['Choose a new password', 'Enter a new password for your PesaQuest account.', 'Save password'],
}

export default function Login({ recovery, expired, onRecoveryDone, onDemo, onGuest }) {
  const [screen, setScreen] = useState(expired ? 'forgot' : 'login')
  const mode = recovery ? 'recovery' : screen
  const [title, description, action] = copy[mode]
  const [email, setEmail] = useState('')
  const [visible, setVisible] = useState(false)
  const [remember, setRemember] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(expired ? 'This reset link is invalid or has expired. Request a new link below.' : '')
  const [notice, setNotice] = useState('')
  const showPassword = mode !== 'forgot'

  function navigate(next) {
    setScreen(next)
    setVisible(false)
    setNotice('')
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (pending || !client) return
    const fields = new FormData(event.currentTarget)
    const password = fields.get('password')
    if (mode === 'recovery' && password !== fields.get('confirm-password')) {
      setError('The passwords do not match.')
      return
    }
    const address = email.trim()
    setPending(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'login') {
        await signIn(address, password, remember)
      } else if (mode === 'signup') {
        const { data, error: failure } = await client.auth.signUp({
          email: address, password, options: { emailRedirectTo: authRedirect() },
        })
        if (failure) throw failure
        if (!data.session) setNotice('Check your email for a link to confirm your account.')
      } else if (mode === 'forgot') {
        const { error: failure } = await client.auth.resetPasswordForEmail(address, { redirectTo: authRedirect(true) })
        if (failure) throw failure
        setNotice('If an account exists for this email, you’ll receive a reset link.')
      } else {
        const { error: failure } = await client.auth.updateUser({ password })
        if (failure) throw failure
        onRecoveryDone(true)
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return <main className="login-page">
    <div className="login-brand brand"><span><Icon name="logo" size={23} /></span>PesaQuest</div>
    <section className="card login-card" aria-labelledby="login-title">
      <h1 id="login-title">{title}</h1>
      <p className="login-description">{description}</p>
      <form key={mode} onSubmit={submit}>
        {mode !== 'recovery' && <label htmlFor="login-email">Email address
          <input id="login-email" type="email" autoComplete="email" placeholder="amara@pesaquest.app"
            value={email} required onChange={event => setEmail(event.target.value)} />
        </label>}
        {showPassword && <div className="login-password">
          <div className="split"><label htmlFor="login-password">Password</label>
            {mode === 'login' && <button type="button" className="text-button" onClick={() => navigate('forgot')} disabled={pending}>Forgot password?</button>}
          </div>
          <div className="login-password-input">
            <input id="login-password" name="password" type={visible ? 'text' : 'password'} required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? 'Enter your password' : 'Choose a password'} />
            <button type="button" className="password-toggle" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
              <Icon name={visible ? 'eyeOff' : 'eye'} size={19} />
            </button>
          </div>
        </div>}
        {mode === 'recovery' && <label htmlFor="confirm-password">Confirm new password
          <input id="confirm-password" name="confirm-password" type={visible ? 'text' : 'password'}
            autoComplete="new-password" required />
        </label>}
        {mode === 'login' && <label className="login-remember">
          <input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />
          Keep me signed in on this browser
        </label>}
        {error && <p className="negative" role="alert">{error}</p>}
        {notice && <p className="positive" role="status">{notice}</p>}
        {!client && <p className="login-description">Connect Supabase to sign in or create an account.</p>}
        <button className="primary login-submit" disabled={!client || pending}>{pending ? 'Please wait…' : action}</button>
      </form>
      {mode !== 'recovery' && <div className="login-footer">
        {mode === 'login' ? <p>New to PesaQuest? <button type="button" className="text-button" disabled={pending} onClick={() => navigate('signup')}>Create an account</button></p>
          : <button type="button" className="text-button" disabled={pending} onClick={() => { if (expired) onRecoveryDone(); navigate('login') }}>Back to sign in</button>}
        {onDemo && <button type="button" className="text-button" onClick={onDemo}>Open demo</button>}
        {onGuest && <>
          <button type="button" className="text-button" disabled={pending} onClick={onGuest}>Continue to existing guest workspace</button>
          <p>Guest data belongs to this browser session. Signing in or confirming a new account can replace that session.</p>
        </>}
        {mode === 'login' && <InstallButton />}
      </div>}
    </section>
  </main>
}
