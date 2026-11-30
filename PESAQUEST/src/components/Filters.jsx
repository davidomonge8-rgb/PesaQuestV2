export default function Filters({ options, selected, onChange }) {
  return <div className="filters">{options.map(([value, label]) => <button key={value}
    className={'pill ' + (selected === value ? 'selected' : '')} type="button"
    aria-pressed={selected === value} onClick={() => onChange(value)}>{label}</button>)}</div>
}
