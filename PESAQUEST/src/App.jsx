import { useEffect, useState } from 'react'
import { client } from './auth'
import Login from './pages/Login/Login'
import { getMonthlyBudget } from './budget'
import EditDialog from './components/EditDialog'
import Icon from './components/Icon'
import { cloudEnabled, loadData, saveRow } from './data'
import { monthName, today } from './formatters'
import Dashboard from './pages/Dashboard/Dashboard'
import Budgeting from './pages/Budgeting/Budgeting'
import Transactions from './pages/Transactions/Transactions'
import './App.css'

const pages = ['Dashboard', 'Budgeting', 'Transactions']
const pageFromUrl = () => pages.find(page => '#' + page.toLowerCase() === location.hash) ?? pages[0]

const recoveryKey = 'pesaquest-password-recovery'
const resetRequested = () => new URLSearchParams(location.search).has('reset-password')

export default function App() {
  const [auth, setAuth] = useState(null)
  const [recovery, setRecovery] = useState(false)
  const [guest, setGuest] = useState(false)
  const [demo, setDemo] = useState(false)

  useEffect(() => {
    if (!client) return
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id
      if (event === 'PASSWORD_RECOVERY' && userId) {
        sessionStorage.setItem(recoveryKey, userId)
        setRecovery(true)
      } else if (event === 'INITIAL_SESSION') {
        setRecovery(Boolean(userId && sessionStorage.getItem(recoveryKey) === userId))
      } else if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem(recoveryKey)
        setRecovery(false)
        setGuest(false)
      }
      setAuth({ session })
    })
    return () => subscription.unsubscribe()
  }, [])

  if (client && !auth) return <main className="login-page"><p role="status">Loading PesaQuest…</p></main>
  const user = auth?.session?.user
  const expired = Boolean(client && resetRequested() && !recovery)
  const finishRecovery = () => {
    sessionStorage.removeItem(recoveryKey)
    const url = new URL(location.href)
    url.searchParams.delete('reset-password')
    history.replaceState(null, '', url)
    setRecovery(false)
  }

  if (recovery || expired || !(demo || (user && (!user.is_anonymous || guest)))) {
    return <Login key={recovery ? 'recovery' : expired ? 'expired' : 'login'}
      recovery={recovery} expired={expired} onRecoveryDone={finishRecovery}
      onDemo={!client ? () => setDemo(true) : undefined}
      onGuest={user?.is_anonymous && !expired ? () => setGuest(true) : undefined} />
  }

  return <Workspace key={user?.id ?? 'demo'} user={user} onExit={async () => {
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

function Workspace({ user, onExit }) {
  const [page, setPage] = useState(pageFromUrl)
  const [month, setMonth] = useState(() => cloudEnabled ? today().slice(0, 7) : '2026-11')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [dialog, setDialog] = useState(null)
  const [exitError, setExitError] = useState('')

  useEffect(() => {
    const change = () => setPage(pageFromUrl())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  useEffect(() => {
    let active = true
    loadData().then(result => { if (active) setData(result) })
      .catch(failure => { if (active) setError(failure.message) })
    return () => { active = false }
  }, [attempt])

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
        {error && <div className="card load-state" role="alert"><h2>Couldn’t load PesaQuest</h2><p>{error}</p>
          <button type="button" className="outline" onClick={() => { setError(''); retry(attempt + 1) }}>Try again</button></div>}
        {!error && !data && <p className="load-state" role="status">Loading PesaQuest…</p>}
        {data && page === 'Dashboard' && <Dashboard {...{ data, rows, month, totals, plan, balances }} />}
        {data && page === 'Budgeting' && <Budgeting {...{ categories, totals, plan }} open={setDialog} />}
        {data && page === 'Transactions' && <Transactions key={month} {...{ rows, data, month, totals }}
          onEdit={transaction => setDialog({ type: 'transaction', transaction })} />}
      </main>
    </div>
    {dialog && <EditDialog view={dialog} month={month} data={data} close={() => setDialog(null)}
      save={async (table, row, id) => {
        const updated = await saveRow(data, table, row, id)
        setData(updated)
        if (table === 'transactions') setMonth(row.entry_date.slice(0, 7))
        return id ? updated[table].find(item => item.id === id) : updated[table].at(-1)
      }} />}
  </div>
}
