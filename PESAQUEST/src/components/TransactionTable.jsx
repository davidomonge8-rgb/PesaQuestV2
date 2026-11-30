import { dateName, signed } from '../formatters'

export default function TransactionTable({ rows, categories, accounts, detailed = false, onEdit }) {
  return <div className="table-wrap"><table>
    <thead><tr><th scope="col">Date</th><th scope="col">Merchant</th><th scope="col">Category</th>{detailed && <th scope="col">Account</th>}<th scope="col" className="transaction-amount">Amount</th>{onEdit && <th scope="col">Actions</th>}</tr></thead>
    <tbody>{rows.map(row => {
      const category = categories.find(item => item.id === row.category_id)
      const account = accounts.find(item => item.id === row.account_id)
      const label = category?.label ?? 'Salary'
      const tone = row.amount > 0 ? 'success' : category?.bucket === 'Savings' ? 'savings-pill' : ''
      return <tr key={row.id}><td>{dateName(row.entry_date)}</td><td>{row.merchant}</td>
        <td>{detailed ? <span className={'badge ' + tone}>{label}</span> : label}</td>
        {detailed && <td>{account?.last_four ? '••' + account.last_four : account?.name}</td>}
        <td className={'transaction-amount' + (row.amount > 0 ? ' positive' : '')}>{signed(Number(row.amount))}</td>
        {onEdit && <td><button type="button" className="text-button" aria-label={'Edit transaction for ' + row.merchant} onClick={() => onEdit(row)}>Edit</button></td>}
      </tr>
    })}{rows.length === 0 && <tr><td colSpan={4 + Number(detailed) + Number(Boolean(onEdit))} className="empty">No transactions to show.</td></tr>}</tbody>
  </table></div>
}
