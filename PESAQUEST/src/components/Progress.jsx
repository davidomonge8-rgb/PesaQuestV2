export default function Progress({ value, limit, tone, label }) {
  const percent = limit > 0 ? Math.max(0, Math.min(100, value / limit * 100)) : value > 0 ? 100 : 0
  return <div className="progress" role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)}><span className={tone} style={{ width: percent + '%' }} /></div>
}
