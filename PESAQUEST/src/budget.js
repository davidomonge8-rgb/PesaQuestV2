export const buckets = ['Needs', 'Wants', 'Savings']
const defaultShares = [50, 30, 20]
export const tones = ['forest', 'blue', 'teal']

const sum = rows => rows.reduce((cents, row) => cents + Math.round(Number(row.amount) * 100), 0) / 100
export const totalFor = rows => ({ incoming: sum(rows.filter(row => row.amount > 0)), outgoing: -sum(rows.filter(row => row.amount < 0)) })

export function getMonthlyBudget(data, month) {
  const rows = data?.transactions.filter(row => row.entry_date.startsWith(month))
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || (b.created_at ?? '').localeCompare(a.created_at ?? '')) ?? []
  const totals = totalFor(rows)
  const categories = data?.categories.map(category => ({
    ...category,
    limit: Number(data.budget_limits.find(item => item.month === month + '-01' && item.category_id === category.id)?.amount ?? category.default_limit),
    spent: -sum(rows.filter(row => row.category_id === category.id && row.amount < 0)),
  })) ?? []
  const savedPlan = data?.budget_plans?.find(item => item.month === month + '-01')
  const shares = savedPlan ? [savedPlan.needs, savedPlan.wants, savedPlan.savings] : defaultShares
  const plan = buckets.map((bucket, index) => ({
    bucket, share: shares[index], tone: tones[index], limit: totals.incoming * shares[index] / 100,
    spent: Math.round(categories.filter(item => item.bucket === bucket).reduce((total, item) => total + item.spent, 0) * 100) / 100,
  }))
  const balances = data?.accounts.map(account => ({
    ...account,
    balance: Number(account.opening_balance) + sum(data.transactions.filter(row => row.account_id === account.id && row.entry_date.slice(0, 7) <= month)),
  })) ?? []

  return { rows, totals, categories, plan, balances }
}
