import { useEffect, useRef, useState } from 'react'
import { buckets } from '../budget'
import { monthName, today } from '../formatters'

const maxAmount = 999999999999.99

export default function EditDialog({ view, month, data, close, save }) {
  const dialog = useRef(null)
  const submitting = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { type, category, plan, transaction } = view
  const [direction, setDirection] = useState(transaction?.amount > 0 ? 'income' : 'expense')
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? '')
  const [addingCategory, setAddingCategory] = useState(false)
  const creatingCategory = direction === 'expense' && addingCategory
  const [shares, setShares] = useState(() => plan?.map(item => item.share) ?? [])
  const [showTotalError, setShowTotalError] = useState(false)
  const total = shares.reduce((sum, percent) => sum + percent, 0)

  function changeShare(index, value) {
    setShares(previous => previous.map((share, position) => position === index ? value : share))
    setShowTotalError(false)
  }

  const title = type === 'transaction' ? (transaction ? 'Edit transaction' : 'Add transaction') : type === 'category' ? 'New category' :
    type === 'plan' ? 'Edit spending plan' : 'Adjust ' + (category.bucket === 'Savings' ? 'target' : 'limit')

  useEffect(() => { dialog.current.showModal() }, [])

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    const fields = new FormData(event.currentTarget)
    const field = name => String(fields.get(name) ?? '').trim()
    const amount = Number(field('amount'))
    const savingCategory = type === 'category' || creatingCategory
    if (savingCategory && !field('name')) {
      setError('Enter a category name.')
      return
    }
    if (type === 'transaction' && !creatingCategory && !field('merchant')) {
      setError('Enter a merchant or source.')
      return
    }
    setError('')
    if (type === 'plan' && total !== 100) {
      setShowTotalError(true)
      return
    }
    submitting.current = true
    setPending(true)
    try {
      if (savingCategory) {
        const name = field('name')
        const saved = await save('categories', { name, label: name, bucket: field('bucket'), note: field('note'), default_limit: creatingCategory ? 0 : amount })
        if (creatingCategory) {
          setCategoryId(saved.id)
          setAddingCategory(false)
          return
        }
      } else if (type === 'transaction') {
        const income = direction === 'income'
        await save('transactions', { merchant: field('merchant'), entry_date: field('date'), account_id: field('account'),
          category_id: income ? null : field('category'), amount: income ? amount : -amount }, transaction?.id)
      } else if (type === 'plan') {
        const [needs, wants, savings] = shares
        await save('budget_plans', { month: month + '-01', needs, wants, savings })
      } else {
        await save('budget_limits', { category_id: category.id, month: month + '-01', amount })
      }
      close()
    } catch (failure) {
      setError(failure.code === '23505' ? 'A category with this name already exists.' : failure.message)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const defaultDate = today().startsWith(month) ? today() : month + '-01'
  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); if (!pending) close() }}>
    <div className="section-head"><h2 id="dialog-title">{title}</h2><button type="button" className="close" aria-label="Close" disabled={pending} onClick={close}>×</button></div>
    <form onSubmit={submit}>
      {type === 'transaction' && <>
        <label>Type<select value={direction} disabled={pending} onChange={event => {
          setDirection(event.target.value)
          setAddingCategory(false)
          setError('')
        }}><option value="expense">Expense</option><option value="income">Income</option></select></label>
        <label>Merchant or source<input name="merchant" defaultValue={transaction?.merchant} maxLength="120" required autoFocus /></label>
        <label>Date<input type="date" name="date" defaultValue={transaction?.entry_date ?? defaultDate} min="0001-01-01" max="9999-12-31" required /></label>
        <label>Account<select name="account" defaultValue={transaction?.account_id} required>{data.accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
        {direction === 'expense' && <>
          <div className="transaction-category">
            <label>Category<select name="category" required
              value={categoryId || data.categories[0]?.id || ''} onChange={event => setCategoryId(event.target.value)}>
              {data.categories.length === 0 && <option value="">Choose a category</option>}
              {data.categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
            {!creatingCategory && <button type="button" className="outline" disabled={pending}
              onClick={() => { setAddingCategory(true); setError('') }}>New category</button>}
          </div>
          {creatingCategory && <fieldset className="new-transaction-category">
            <legend>New category</legend>
            <label>Category name<input name="name" maxLength="80" autoFocus /></label>
            <label>Budget group<select name="bucket">{buckets.map(bucket => <option key={bucket}>{bucket}</option>)}</select></label>
            {error && <p role="alert" className="negative">{error}</p>}
            <div className="form-actions">
              <button type="button" className="outline" disabled={pending}
                onClick={() => { setAddingCategory(false); setError('') }}>Cancel category</button>
              <button type="submit" className="primary" formNoValidate disabled={pending}>
                {pending ? 'Creating…' : 'Create category'}
              </button>
            </div>
          </fieldset>}
        </>}
      </>}
      {type === 'category' && <>
        <label>Name<input name="name" maxLength="80" required autoFocus /></label>
        <label>Group<select name="bucket">{buckets.map(bucket => <option key={bucket}>{bucket}</option>)}</select></label>
        <label>Description<input name="note" maxLength="160" /></label>
      </>}
      {type === 'limit' && <p className="dialog-note">{category.name} · {monthName(month)}</p>}
      {type === 'plan' && <>
        <p className="dialog-note">{monthName(month)} · Set each share independently. The total must be 100% to save.</p>
        <div className="allocation-preview" aria-hidden="true">
          {plan.map(({ bucket, tone }, index) => <span key={bucket} className={tone} style={{ width: shares[index] / Math.max(100, total) * 100 + '%' }} />)}
        </div>
        {plan.map(({ bucket, tone }, index) => <label className="allocation-control" key={bucket}>
          <span className="split"><b>{bucket}</b><span aria-hidden="true">{shares[index]}%</span></span>
          <input className={'allocation-slider ' + tone} name={bucket} type="range" min="0" max="100" step="1"
            value={shares[index]} aria-valuetext={shares[index] + '%'}
            disabled={pending} autoFocus={index === 0}
            onChange={event => changeShare(index, Number(event.target.value))} />
        </label>)}
        <div className="split"><b>Total allocation</b>
          <strong className={total === 100 ? 'positive' : 'negative'}>{total}% of 100%</strong>
        </div>
        {showTotalError && <p className="negative" role="alert">
          {total < 100 ? 'Allocate ' + (100 - total) + '% more to save your plan.' :
            'Reduce the allocation by ' + (total - 100) + '% to save your plan.'}
        </p>}
      </>}
      {type !== 'plan' && <label>{type === 'transaction' ? 'Amount (KSh)' : 'Amount per month (KSh)'}<input name="amount" type="number" min={type === 'transaction' ? '0.01' : '0'} max={maxAmount} step="0.01" defaultValue={type === 'limit' ? category.limit : transaction && Math.abs(transaction.amount)} required autoFocus={type === 'limit'} /></label>}
      {error && !creatingCategory && <p role="alert" className="negative">{error}</p>}
      <div className="form-actions"><button type="button" className="outline" disabled={pending} onClick={close}>Cancel</button><button className="primary" disabled={pending || creatingCategory}>{pending && !creatingCategory ? 'Saving…' : type === 'plan' ? 'Save plan' : transaction ? 'Save changes' : title}</button></div>
    </form>
  </dialog>
}
