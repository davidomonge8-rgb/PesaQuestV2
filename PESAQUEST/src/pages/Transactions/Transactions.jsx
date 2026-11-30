import { useState } from 'react'
import Filters from '../../components/Filters'
import Icon from '../../components/Icon'
import Metric from '../../components/Metric'
import TransactionTable from '../../components/TransactionTable'
import { money, monthName, signed } from '../../formatters'

export default function Transactions({ rows, data, month, totals, onEdit }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [limit, setLimit] = useState(10)
  const filtered = rows.filter(row => {
    const category = data.categories.find(item => item.id === row.category_id)
    const matches = [row.merchant, category?.label ?? 'Salary', category?.name]
      .some(value => value?.toLowerCase().includes(query.trim().toLowerCase()))
    return matches && (filter === 'All' || (filter === 'Income' ? row.amount > 0 : row.amount < 0))
  })
  return <>
    <div className="transaction-metrics">
      <Metric label={'Incoming (' + monthName(month, true) + ')'} value={signed(totals.incoming)} icon="down" tone="positive" compactCard />
      <Metric label={'Going out (' + monthName(month, true) + ')'} value={money(-totals.outgoing)} icon="up" compactCard />
      <Metric label="Net cash flow" value={signed(totals.incoming - totals.outgoing)} icon="trend" tone="dark-green" compactCard />
    </div>
    <div className="toolbar">
      <label className="search"><Icon name="search" size={14} /><input type="search" aria-label="Search merchant or category" placeholder="Search merchant or category…" value={query} onChange={event => { setQuery(event.target.value); setLimit(10) }} /></label>
      <Filters options={[['All', 'All (' + rows.length + ')'], ['Income', 'Income'], ['Expenses', 'Expenses']]} selected={filter} onChange={value => { setFilter(value); setLimit(10) }} />
    </div>
    <TransactionTable rows={filtered.slice(0, limit)} categories={data.categories} accounts={data.accounts} detailed onEdit={onEdit} />
    <div className="table-foot"><span>Showing {Math.min(limit, filtered.length)} of {filtered.length} transactions for {monthName(month)}</span>
      {filtered.length > limit && <button className="text-button" onClick={() => setLimit(limit + 10)}>Show more</button>}</div>
  </>
}
