import { client, cloudProject } from './auth'
import { deviceWorkspace } from './deviceData'
export { cloudEnabled } from './auth'
const demoKey = 'pesaquest-demo-v1'

export const starterCategories = [
  ['Housing & Rent', 'Housing', 'Needs', 'Fixed monthly', 1650],
  ['Groceries', 'Groceries', 'Needs', 'Weekly essentials', 650],
  ['Utilities & Internet', 'Utilities', 'Needs', 'Power, water & internet', 220],
  ['Transport', 'Transport', 'Needs', 'Transit & fuel', 380],
  ['Dining & Coffee', 'Dining', 'Wants', 'Restaurants & cafés', 400],
  ['Shopping & Personal', 'Shopping', 'Wants', 'Clothing, books, gifts', 1340],
  ['Emergency Fund', 'Savings', 'Savings', 'High-yield savings', 660],
  ['Index Investing', 'Investing', 'Savings', 'Monthly contribution', 500],
].map(([name, label, bucket, note, limit], index) => ({
  id: String(index + 1), name, label, bucket, note, default_limit: limit,
}))

const demoRows = [
  [26, "Trader Joe's", '2', -84.2], [25, 'Blue Bottle Coffee', '5', -6.75],
  [24, 'Acme Corp Payroll', null, 2900], [22, 'Con Edison', '3', -118.4],
  [20, 'Metro Transit', '4', -33], [18, 'Spotify', '6', -11.99],
  [15, 'Greenleaf Apartments', '1', -1650], [12, 'Emergency Savings Transfer', '7', -400, 'savings'],
  [10, 'Acme Corp Payroll', null, 2900], [7, 'Osteria Mozza', '5', -112.4],
  [6, 'Weekly groceries', '2', -397.8], [5, 'Internet & utilities', '3', -76.6],
  [4, 'Fuel and transit', '4', -52], [3, 'Restaurants and cafés', '5', -325.85],
  [2, 'Shopping & personal', '6', -373.81],
].map(([day, merchant, category_id, amount, account_id = 'checking'], index) => ({
  id: String(index), entry_date: '2026-11-' + String(day).padStart(2, '0'),
  merchant, category_id, amount, account_id,
}))

const history = [4200, 3850, 4450, 4010, 4260].flatMap((expense, index) =>
  [['Payroll', index < 2 ? 5400 : 5800, null], ['Monthly expenses', -expense, '6']]
    .map(([merchant, amount, category_id], row) => ({
      id: 'history-' + index + '-' + row, merchant, amount, category_id, account_id: 'checking',
      entry_date: '2026-' + String(index + 6).padStart(2, '0') + '-15',
    })),
)

const totalChecking = [...demoRows, ...history]
  .filter(row => row.account_id === 'checking').reduce((sum, row) => sum + row.amount, 0)

const demo = {
  accounts: [
    { id: 'checking', name: 'Checking', last_four: '4821', opening_balance: 4120.45 - totalChecking },
    { id: 'savings', name: 'High-Yield Savings', last_four: '9014', opening_balance: 11100 },
  ],
  categories: starterCategories,
  transactions: [...demoRows, ...history],
  budget_limits: [],
  budget_plans: [],
}

function check({ data, error }) {
  if (error) throw error
  return data
}

async function fetchTransactions(userId) {
  const transactions = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const page = check(await client.from('transactions').select('*').eq('user_id', userId).order('id')
      .range(offset, offset + pageSize - 1))
    transactions.push(...page)
    if (page.length < pageSize) return transactions
  }
}

const monthlyKeys = {
  budget_limits: ['user_id', 'category_id', 'month'],
  budget_plans: ['user_id', 'month'],
}

const missingPlanTable = error => ['PGRST205', '42P01'].includes(error?.code)

async function fetchBudgetPlans(userId) {
  const result = await client.from('budget_plans').select('*').eq('user_id', userId)
  return missingPlanTable(result.error) ? [] : check(result)
}

async function fetchData(userId) {
  check(await client.rpc('initialize_pesaquest'))
  const [accounts, categories, transactions, budget_limits, budget_plans] = await Promise.all([
    client.from('accounts').select('*').eq('user_id', userId).order('name').then(check),
    client.from('categories').select('*').eq('user_id', userId).order('created_at').order('name').then(check),
    fetchTransactions(userId),
    client.from('budget_limits').select('*').eq('user_id', userId).then(check),
    fetchBudgetPlans(userId),
  ])
  return { accounts, categories, transactions, budget_limits, budget_plans }
}

export function loadDemo() {
  return JSON.parse(localStorage.getItem(demoKey)) ?? demo
}

function editRow(data, table, row, transactionId, userId) {
  const rows = data[table] ?? []
  const keys = monthlyKeys[table]
  const previous = transactionId
    ? rows.find(item => item.id === transactionId)
    : keys && rows.find(item => keys.every(key => item[key] === (key === 'user_id' ? userId : row[key])))

  if (transactionId && !previous) throw new Error('This transaction is no longer available.')
  if (table === 'categories' && rows.some(item => item.name === row.name)) {
    throw new Error('A category with this name already exists.')
  }

  const saved = { ...previous, ...row, id: previous?.id ?? crypto.randomUUID() }
  if (userId) saved.user_id = userId
  const next = previous
    ? rows.map(item => item.id === previous.id ? saved : item)
    : [...rows, saved]
  return { data: { ...data, [table]: next }, saved, previous }
}

const workspaceKey = userId => cloudProject + ':' + userId
export const loadDevice = userId => deviceWorkspace(workspaceKey(userId))

export async function saveRow(data, table, row, transactionId, userId, original) {
  if (!userId) {
    const edit = editRow(data, table, row, transactionId)
    localStorage.setItem(demoKey, JSON.stringify(edit.data))
    return { ...edit, queue: [] }
  }

  let saved
  const workspace = await deviceWorkspace(workspaceKey(userId), current => {
    const edit = editRow(current.data, table, row, transactionId, userId)
    saved = edit.saved
    const previous = original ?? edit.previous
    const fields = Object.keys(row)
    const change = {
      id: crypto.randomUUID(), table, row: saved, fields,
      before: previous ? Object.fromEntries(fields.map(field => [field, previous[field]])) : null,
    }
    return { data: edit.data, queue: [...current.queue, change] }
  })
  return { ...workspace, saved }
}

function filterBy(query, fields) {
  for (const [key, value] of Object.entries(fields)) {
    query = value === null ? query.is(key, null) : query.eq(key, value)
  }
  return query
}

function rowKey({ table, row }) {
  const keys = monthlyKeys[table] ?? ['user_id', 'id']
  return Object.fromEntries(keys.map(key => [key, row[key]]))
}

function sameRow(left, right) {
  return left.table === right.table && JSON.stringify(rowKey(left)) === JSON.stringify(rowKey(right))
}

async function pushChange(change) {
  const { table, row, fields, before } = change
  const key = rowKey(change)
  const values = Object.fromEntries(fields.map(field => [field, row[field]]))
  const relation = client.from(table)
  const result = before
    ? await filterBy(relation.update(values), { ...key, ...before }).select().maybeSingle()
    : await relation.upsert(row, { onConflict: monthlyKeys[table]?.join(',') ?? 'id', ignoreDuplicates: true })
      .select().maybeSingle()

  if (table === 'budget_plans' && missingPlanTable(result.error)) {
    throw new Error('Apply the monthly budget plans SQL migration in Supabase to sync the spending plan.')
  }
  if (check(result)) return null

  const remote = check(await filterBy(relation.select('*'), key).maybeSingle())
  if (remote && fields.every(field => remote[field] === row[field])) return null
  return { change, remote }
}

export async function resolveConflict(userId, { change, remote }, keepDevice) {
  const key = workspaceKey(userId)
  return withSyncLock(key, () => deviceWorkspace(key, current => {
    if (current.queue[0]?.id !== change.id ||
        JSON.stringify(current.queue[0].before) !== JSON.stringify(change.before)) return current
    if (keepDevice) {
      const before = remote ? Object.fromEntries(change.fields.map(field => [field, remote[field]])) : null
      return { ...current, queue: [{ ...change, before }, ...current.queue.slice(1)] }
    }
    const rows = current.data[change.table].filter(row => !sameRow(change, { table: change.table, row }))
    if (remote) rows.push(remote)
    return {
      data: { ...current.data, [change.table]: rows },
      queue: current.queue.filter(item => !sameRow(change, item)),
    }
  }))
}

const activeSyncs = new Map()
const withSyncLock = (key, run) => navigator.locks
  ? navigator.locks.request('pesaquest-sync:' + key, run) : run()

export function syncData(userId) {
  if (activeSyncs.has(userId)) return activeSyncs.get(userId)
  const key = workspaceKey(userId)
  const run = async () => {
    const { session } = check(await client.auth.getSession())
    if (session?.user.id !== userId) throw new Error('Sign in again to sync your saved changes.')
    let workspace = await deviceWorkspace(key)
    while (workspace.queue.length) {
      const change = workspace.queue[0]
      const conflict = await pushChange(change)
      if (conflict) return { ...workspace, conflict }
      workspace = await deviceWorkspace(key, current => ({
        ...current, queue: current.queue.filter(item => item.id !== change.id),
      }))
    }
    const data = await fetchData(userId)
    return deviceWorkspace(key, current => current.queue.length ? current : { ...current, data })
  }
  const sync = withSyncLock(key, run).finally(() => activeSyncs.delete(userId))
  activeSyncs.set(userId, sync)
  return sync
}
