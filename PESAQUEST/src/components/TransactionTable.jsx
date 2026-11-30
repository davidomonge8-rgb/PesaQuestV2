import { dateName, signed } from '../formatters'

export default function TransactionTable({ rows, categories, accounts, detailed = false, onEdit }) {
  return <div className="table-wrap"><table role="table">
    <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Date</th><th role="columnheader" scope="col">Merchant</th><th role="columnheader" scope="col">Category</th>{detailed && <th role="columnheader" scope="col">Account</th>}<th role="columnheader" scope="col" className="transaction-amount">Amount</th>{onEdit && <th role="columnheader" scope="col">Actions</th>}</tr></thead>
    <tbody role="rowgroup">{rows.map(row => {
      const category = categories.find(item => item.id === row.category_id)
      const account = accounts.find(item => item.id === row.account_id)
      const label = category?.label ?? 'Salary'
      const tone = row.amount > 0 ? 'success' : category?.bucket === 'Savings' ? 'savings-pill' : ''
      return <tr role="row" key={row.id}><td role="cell" className="transaction-date">{dateName(row.entry_date)}</td><td role="cell" className="transaction-merchant">{row.merchant}</td>
        <td role="cell" className="transaction-category-cell">{detailed ? <span className={'badge ' + tone}>{label}</span> : label}</td>
        {detailed && <td role="cell" className="transaction-account"><span className="mobile-account-label" aria-hidden="true">Account </span>{account?.last_four ? '••' + account.last_four : account?.name}</td>}
        <td role="cell" className={'transaction-amount' + (row.amount > 0 ? ' positive' : '')}>{signed(Number(row.amount))}</td>
        {onEdit && <td role="cell" className="transaction-actions"><button type="button" className="text-button" aria-label={'Edit transaction for ' + row.merchant} onClick={() => onEdit(row)}>Edit</button></td>}
      </tr>
    })}{rows.length === 0 && <tr role="row" className="empty-row"><td role="cell" colSpan={4 + Number(detailed) + Number(Boolean(onEdit))} className="empty">No transactions to show.</td></tr>}</tbody>
  </table></div>
}
