import Metric from '../../components/Metric'
import Progress from '../../components/Progress'
import TransactionTable from '../../components/TransactionTable'
import { totalFor } from '../../budget'
import { cloudEnabled } from '../../data'
import { compact, localDate, money, monthName, signed, today } from '../../formatters'

function CashFlow({ transactions, month }) {
  const year = Number(month.slice(0, 4))
  const index = Number(month.slice(5)) - 1
  const bars = Array.from({ length: 6 }, (_, offset) => {
    const date = new Date(Date.UTC(year, index - 5 + offset, 1)).toISOString().slice(0, 7)
    return { date, ...totalFor(transactions.filter(row => row.entry_date.startsWith(date))) }
  })
  const max = Math.max(1, ...bars.flatMap(bar => [bar.incoming, bar.outgoing])) * 1.25
  const average = bars.reduce((total, bar) => total + bar.incoming - bar.outgoing, 0) / bars.length
  return <section className="card cash-flow">
    <div className="section-head"><div><h2>Incoming vs. going out</h2><p>6-month cash flow comparison</p></div>
      <div className="legend"><span>Income</span><span>Expenses</span></div></div>
    <div className="chart">{bars.map(bar => <div className="chart-month" key={bar.date}>
      <div className="bar-pair" role="img" aria-label={monthName(bar.date) + ' income ' + money(bar.incoming) + ', expenses ' + money(bar.outgoing)}>
        <span title={'Income ' + money(bar.incoming)} style={{ height: bar.incoming / max * 100 + '%' }} />
        <span title={'Expenses ' + money(bar.outgoing)} style={{ height: bar.outgoing / max * 100 + '%' }} />
      </div><small>{monthName(bar.date, true)}</small>
    </div>)}</div>
    <div className="card-foot"><span>Monthly savings average: <b>{compact(average)}</b></span><a href="#budgeting">Open monthly plan →</a></div>
  </section>
}

export default function Dashboard({ data, rows, month, totals, plan, balances }) {
  const { incoming, outgoing } = totals
  const balance = balances.reduce((total, account) => total + account.balance, 0)
  const net = incoming - outgoing
  const date = cloudEnabled ? today() : '2026-11-26'
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate() - Number(date.slice(-2))
  return <>
    <div className="dashboard-metrics">
      <Metric label="Total balance" value={money(balance)} hint="Checking & High-Yield Savings" icon="wallet" />
      <Metric label="Money incoming" value={signed(incoming)} hint={rows.filter(row => row.amount > 0).length + ' income deposits in ' + monthName(month, true)} icon="down" tone="positive" />
      <Metric label="Money going out" value={money(-outgoing)} hint={incoming ? (outgoing / incoming * 100).toFixed(1) + '% of monthly income' : 'Monthly expenses'} icon="up" />
      <Metric label="Safe to spend" value={money(net)} hint={date.startsWith(month) ? days + ' days left in ' + localDate(month + '-01').toLocaleDateString('en-US', { month: 'long' }) : 'Income less expenses'} icon="check" tone={net < 0 ? 'negative' : 'dark-green'} />
    </div>
    <div className="dashboard-panels">
      <CashFlow transactions={data.transactions} month={month} />
      <section className="card pacing">
        <div className="section-head"><div><h2>{plan.map(item => item.share).join('/')} pacing</h2><p>Based on {compact(incoming)} monthly income</p></div>
          <span className={'badge ' + (outgoing > incoming ? 'danger' : 'success')}>{outgoing > incoming ? 'Over plan' : 'On track'}</span></div>
        {plan.map(({ bucket, share, spent, limit, tone }) => <div className="pacing-row" key={bucket}>
          <div className="split"><b>{bucket === 'Savings' ? 'Savings & Debt' : bucket} ({share}%)</b><span>{compact(spent)} / {compact(limit)}</span></div>
          <Progress value={spent} limit={limit} tone={tone} label={bucket} />
        </div>)}
        <div className="account-grid">{balances.map(account => <div key={account.id}>
          <small>{account.name === 'High-Yield Savings' ? 'Savings' : account.name}{account.last_four ? ' ••' + account.last_four : ''}</small>
          <b>{money(account.balance)}</b>
        </div>)}</div>
      </section>
    </div>
    <section><div className="section-head activity-head"><h2>Recent activity</h2><a href="#transactions">View all transactions →</a></div>
      <TransactionTable rows={rows.slice(0, 4)} categories={data.categories} accounts={data.accounts} /></section>
  </>
}
