import { client } from './auth'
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

async function fetchTransactions() {
  const transactions = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const page = check(await client.from('transactions').select('*').order('id')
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

async function fetchBudgetPlans() {
  const result = await client.from('budget_plans').select('*')
  return missingPlanTable(result.error) ? [] : check(result)
}

export async function loadData() {
  if (!client) return JSON.parse(localStorage.getItem(demoKey)) ?? demo
  check(await client.rpc('initialize_pesaquest'))
  const [accounts, categories, transactions, budget_limits, budget_plans] = await Promise.all([
    client.from('accounts').select('*').order('name').then(check),
    client.from('categories').select('*').order('created_at').order('name').then(check),
    fetchTransactions(),
    client.from('budget_limits').select('*').then(check),
    fetchBudgetPlans(),
  ])
  return { accounts, categories, transactions, budget_limits, budget_plans }
}

export async function saveRow(data, table, row, transactionId) {
  const existingRows = data[table] ?? []
  const conflictKeys = monthlyKeys[table]
  let saved
  if (client) {
    const { session } = check(await client.auth.getSession())
    if (!session) throw new Error('Your session has expired. Refresh the page to reconnect.')
    const ownedRow = { ...row, user_id: session.user.id }
    const query = transactionId
      ? client.from(table).update(row).eq('id', transactionId).eq('user_id', session.user.id)
      : conflictKeys
      ? client.from(table).upsert(ownedRow, { onConflict: conflictKeys.join(',') })
      : client.from(table).insert(ownedRow)
    const result = await query.select().single()
    if (table === 'budget_plans' && missingPlanTable(result.error)) {
      throw new Error('Apply the monthly budget plans SQL migration in Supabase to save a custom split.')
    }
    saved = check(result)
  } else {
    if (table === 'categories' && data.categories.some(item => item.name === row.name)) {
      throw new Error('A category with this name already exists.')
    }
    const existing = conflictKeys && existingRows.find(item =>
      conflictKeys.every(key => item[key] === row[key]))
    if (transactionId) {
      const transaction = existingRows.find(item => item.id === transactionId)
      if (!transaction) throw new Error('This transaction is no longer available.')
      saved = { ...transaction, ...row }
    } else {
      saved = { ...row, id: existing?.id ?? crypto.randomUUID() }
    }
  }
  const rows = transactionId
    ? existingRows.map(item => item.id === transactionId ? saved : item)
    : [...existingRows.filter(item => item.id !== saved.id), saved]
  const next = { ...data, [table]: rows }
  if (!client) localStorage.setItem(demoKey, JSON.stringify(next))
  return next
}
