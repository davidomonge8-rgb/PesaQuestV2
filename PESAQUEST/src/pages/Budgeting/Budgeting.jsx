import { useState } from 'react'
import Filters from '../../components/Filters'
import Progress from '../../components/Progress'
import { buckets, tones } from '../../budget'
import { cloudEnabled } from '../../data'
import { compact, money } from '../../formatters'

export default function Budgeting({ categories, totals, plan, open }) {
  const [filter, setFilter] = useState('All')
  const visible = categories.filter(category => filter === 'All' || category.bucket === filter)
  return <>
    <section className="card plan">
      <div className="section-head"><div><h2>{plan.map(item => item.share).join('/')} spending plan</h2><p>Planned against {compact(totals.incoming)} net monthly income · {money(totals.outgoing)} spent so far</p></div>
        <div className="plan-actions">
          <button className="outline" onClick={() => open({ type: 'plan', plan })}>Edit plan</button>
          <button className="outline" onClick={() => open({ type: 'category' })}>New category</button>
        </div></div>
      <div className="plan-grid">{plan.map(({ bucket, share, spent, limit, tone }) => <div className="plan-tile" key={bucket}>
        <div className="split"><b>{bucket} · {share}%</b><span>{compact(spent)} / {compact(limit)}</span></div>
        <Progress value={spent} limit={limit} tone={tone} label={bucket} />
        <p>{compact(Math.abs(limit - spent))} {spent > limit ? 'over this month' : 'remaining this month'}</p>
      </div>)}</div>
    </section>
    <div className="toolbar"><Filters options={[[ 'All', 'All categories (' + categories.length + ')' ], ...buckets.map(bucket => [bucket, bucket])]} selected={filter} onChange={setFilter} />
      <span>Total caps: {compact(categories.reduce((total, item) => total + item.limit, 0))}</span></div>
    <div className="category-grid">{visible.map(category => {
      const { id, name, bucket, note, spent, limit } = category
      const over = spent > limit
      const near = limit > 0 && spent < limit && spent / limit >= 0.85
      const savings = bucket === 'Savings'
      const scheduled = !cloudEnabled && name === 'Index Investing' && limit > 0 && spent === 0
      const status = over ? 'Over' : near ? 'Near limit' : scheduled ? 'Scheduled' : 'On track'
      const tone = over ? 'red' : near ? 'amber' : tones[buckets.indexOf(bucket)]
      return <article className="card category" key={id}>
        <div className="section-head"><div><h3>{name}</h3><p>{bucket}{note && ' · ' + note}</p></div>
          <span className={'badge ' + (over ? 'danger' : near ? 'warning' : 'success')}>{status}</span></div>
        <div className="split"><b className={over ? 'negative' : ''}>{compact(spent)} {savings ? 'saved' : 'spent'}</b><span>{compact(limit)} {savings ? 'target' : 'limit'}</span></div>
        <Progress value={spent} limit={limit} tone={tone} label={name} />
        <div className="card-foot"><span className={over ? 'negative' : ''}>{compact(Math.abs(limit - spent))} {over ? 'over' : savings ? 'remaining' : 'left'}</span>
          <button className="text-button" onClick={() => open({ type: 'limit', category })}>Adjust {savings ? 'target' : 'limit'}</button></div>
      </article>
    })}</div>
  </>
}
