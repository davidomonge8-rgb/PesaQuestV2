import { useEffect, useState } from 'react'
import { client, storedWorkspaceUser } from './auth'
import Login from './pages/Login/Login'
import { getMonthlyBudget } from './budget'
import EditDialog from './components/EditDialog'
import Icon from './components/Icon'
import { cloudEnabled, loadDemo, loadDevice, resolveConflict, saveRow, syncData } from './data'
import { money, monthName, today } from './formatters'
import Dashboard from './pages/Dashboard/Dashboard'
import Budgeting from './pages/Budgeting/Budgeting'
import Transactions from './pages/Transactions/Transactions'
import './App.css'

const pages = ['Dashboard', 'Budgeting', 'Transactions']
const pageFromUrl = () => pages.find(page => '#' + page.toLowerCase() === location.hash) ?? pages[0]

const recoveryKey = 'pesaquest-password-recovery'
function isResetCallback() {
  return new URLSearchParams(location.search).has('reset-password') ||
    new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery'
}

export default function App() {
  const [auth, setAuth] = useState(null)
  const [recovery, setRecovery] = useState(false)
  const [resetCallback, setResetCallback] = useState(() => Boolean(client && isResetCallback()))
  const [resetComplete, setResetComplete] = useState(false)
  const [guest, setGuest] = useState(false)
  const [demo, setDemo] = useState(false)

  useEffect(() => {
    if (!client) return
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id
      if (event === 'PASSWORD_RECOVERY' && userId && resetCallback) {
        sessionStorage.setItem(recoveryKey, userId)
        setRecovery(true)
      } else if (event === 'INITIAL_SESSION') {
        setRecovery(Boolean(resetCallback && userId && sessionStorage.getItem(recoveryKey) === userId))
      } else if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem(recoveryKey)
        setRecovery(false)
        setGuest(false)
      }
      setAuth({ user: session?.user ?? (event === 'INITIAL_SESSION' && !resetCallback ? storedWorkspaceUser() : null) })
    })
    return () => subscription.unsubscribe()
  }, [resetCallback])

  if (client && !auth) return <main className="login-page"><p role="status">Loading PesaQuest…</p></main>
  const user = auth?.user
  const expired = resetCallback && !recovery
  const finishRecovery = (completed = false) => {
    sessionStorage.removeItem(recoveryKey)
    const url = new URL(location.href)
    for (const key of ['reset-password', 'error', 'error_code', 'error_description']) {
      url.searchParams.delete(key)
    }
    if (expired) url.hash = ''
    history.replaceState(null, '', url)
    setResetCallback(false)
    setRecovery(false)
    setResetComplete(completed)
  }

  if (recovery || expired || !(demo || (user && (!user.is_anonymous || guest)))) {
    return <Login key={recovery ? 'recovery' : expired ? 'expired' : 'login'}
      recovery={recovery} expired={expired} onRecoveryDone={finishRecovery}
      onDemo={!client ? () => setDemo(true) : undefined}
      onGuest={user?.is_anonymous && !expired ? () => setGuest(true) : undefined} />
  }

  return <Workspace key={user?.id ?? 'demo'} user={user} resetComplete={resetComplete} onExit={async () => {
    setResetComplete(false)
    if (user && !user.is_anonymous) {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    } else if (user) {
      setGuest(false)
    } else {
      setDemo(false)
    }
  }} />
}

function Workspace({ user, onExit, resetComplete }) {
  const [page, setPage] = useState(pageFromUrl)
  const [month, setMonth] = useState(() => cloudEnabled ? today().slice(0, 7) : '2026-11')
  const [workspace, setWorkspace] = useState({ data: null, queue: [], revision: -1 })
  const { data, queue } = workspace
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [syncing, setSyncing] = useState(false)
  const [conflict, setConflict] = useState(null)
  const [resolving, setResolving] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [exitError, setExitError] = useState('')

  useEffect(() => {
    const change = () => setPage(pageFromUrl())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    function connectionChanged() {
      setOnline(navigator.onLine)
      if (navigator.onLine) retry(value => value + 1)
    }
    function resumed() {
      if (document.visibilityState === 'visible') connectionChanged()
    }
    window.addEventListener('online', connectionChanged)
    window.addEventListener('offline', connectionChanged)
    document.addEventListener('visibilitychange', resumed)
    return () => {
      window.removeEventListener('online', connectionChanged)
      window.removeEventListener('offline', connectionChanged)
      document.removeEventListener('visibilitychange', resumed)
    }
  }, [userId])

  useEffect(() => {
    let active = true
    async function refresh() {
      setError('')
      try {
        if (!userId) {
          setWorkspace({ data: loadDemo(), queue: [] })
          return
        }
        const cached = await loadDevice(userId)
        if (!active) return
        applyWorkspace(cached)
        if (!online) {
          setSyncing(false)
          if (!cached.data) setError('Open PesaQuest online once to save this workspace on your device.')
          return
        }
        setSyncing(true)
        const result = await syncData(userId)
        if (!active) return
        applyWorkspace(result)
        setConflict(result.conflict ?? null)
        if (!result.conflict && result.queue.length) retry(value => value + 1)
      } catch (failure) {
        if (active) {
          setError(failure.message || 'Couldn’t reach Supabase.')
          if (userId) {
            const latest = await loadDevice(userId).catch(() => null)
            if (active && latest) applyWorkspace(latest)
          }
        }
      } finally {
        if (active) setSyncing(false)
      }
    }
    refresh()
    return () => { active = false }
  }, [userId, online, attempt])

  function applyWorkspace(next) {
    setWorkspace(current => next.revision < current.revision ? current : next)
  }

  async function chooseConflict(keepDevice) {
    setResolving(true)
    try {
      applyWorkspace(await resolveConflict(userId, conflict, keepDevice))
      setConflict(null)
      retry(value => value + 1)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setResolving(false)
    }
  }

  const { rows, totals, categories, plan, balances } = getMonthlyBudget(data, month)

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#dashboard"><span><Icon name="logo" size={19} /></span>PesaQuest</a>
      <nav aria-label="Main navigation">{pages.map(item => <a href={'#' + item.toLowerCase()} key={item}
        aria-current={item === page ? 'page' : undefined}><Icon name={item} />{item}</a>)}</nav>
      <div className="profile"><span className="avatar">{cloudEnabled ? 'PQ' : 'AO'}</span>
        <div className="profile-details"><b title={user?.email}>{user?.email ?? (cloudEnabled ? 'PesaQuest Guest' : 'Amara Okafor')}</b>
          <small><i />{data ? data.accounts.length + ' accounts' : 'Workspace'}{!cloudEnabled && ' · Demo'}</small></div></div>
      <button type="button" className="text-button workspace-exit" onClick={() => onExit().catch(failure => setExitError(failure.message))}>
        {user && !user.is_anonymous ? 'Sign out' : 'Back to sign in'}
      </button>
      {exitError && <p className="negative" role="alert">{exitError}</p>}
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="topbar-title"><h1>{page}</h1>
        <label className="month-control"><Icon name="calendar" size={14} /><span>{monthName(month)}</span>
          <input type="month" aria-label="Select month" value={month} min="0001-01" max="9999-12"
            onChange={event => { if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value) }} /></label></div>
        <button className="primary" disabled={!data} onClick={() => setDialog({ type: 'transaction' })}><span aria-hidden="true">＋</span> Add transaction</button></header>
      <main>
        {resetComplete && <p className="positive" role="status">Your password was updated successfully.</p>}
        {error && !data && <div className="card load-state" role="alert"><h2>Couldn’t load PesaQuest</h2><p>{error}</p>
          <button type="button" className="outline" onClick={() => retry(value => value + 1)}>Try again</button></div>}
        {userId && data && <div className="card sync-status">
          <p role="status">{!online ? 'Offline · ' : ''}{queue.length
            ? `Saved on this device · ${queue.length} pending ${queue.length === 1 ? 'change' : 'changes'}`
            : syncing ? 'Checking for updates…' : online && !error ? 'Synced' : 'Showing saved data'}</p>
          {error && <p role="alert">{error}</p>}
          {conflict && <div>
            <p role="alert">This {conflict.change.table === 'transactions' ? 'transaction' : 'budget item'} changed on the server. Choose which version to keep.</p>
            {conflict.change.table === 'transactions' && <ul className="sync-versions">
              <li><strong>On this device</strong> · {conflict.change.row.merchant} · {money(conflict.change.row.amount)} · {conflict.change.row.entry_date}</li>
              <li><strong>On the server</strong> · {conflict.remote
                ? `${conflict.remote.merchant} · ${money(conflict.remote.amount)} · ${conflict.remote.entry_date}`
                : 'Transaction removed'}</li>
            </ul>}
            <div className="sync-actions">
              <button type="button" className="outline" disabled={resolving || syncing} onClick={() => chooseConflict(false)}>Use server version</button>
              <button type="button" className="primary" disabled={resolving || syncing} onClick={() => chooseConflict(true)}>Keep my changes</button>
            </div>
          </div>}
          {!conflict && online && (queue.length > 0 || error) && <button type="button" className="outline"
            disabled={syncing} onClick={() => retry(value => value + 1)}>{syncing ? 'Syncing…' : 'Sync now'}</button>}
        </div>}
        {!error && !data && <p className="load-state" role="status">Loading PesaQuest…</p>}
        {data && page === 'Dashboard' && <Dashboard {...{ data, rows, month, totals, plan, balances }} />}
        {data && page === 'Budgeting' && <Budgeting {...{ categories, totals, plan }} open={setDialog} />}
        {data && page === 'Transactions' && <Transactions key={month} {...{ rows, data, month, totals }}
          onEdit={transaction => setDialog({ type: 'transaction', transaction })} />}
      </main>
    </div>
    {dialog && <EditDialog view={dialog} month={month} data={data} close={() => setDialog(null)}
      save={async (table, row, id) => {
        const updated = await saveRow(data, table, row, id, userId, dialog.transaction)
        applyWorkspace(updated)
        if (userId && navigator.onLine) retry(value => value + 1)
        if (table === 'transactions') setMonth(row.entry_date.slice(0, 7))
        return updated.saved
      }} />}
  </div>
}
