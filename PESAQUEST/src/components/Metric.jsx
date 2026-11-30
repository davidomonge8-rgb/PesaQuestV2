import Icon from './Icon'

export default function Metric({ label, value, hint, icon, tone = '', compactCard = false }) {
  return <article className={'card metric ' + (compactCard ? 'compact-metric' : '')}>
    <div>{label}</div><span className={'metric-icon ' + (icon === 'up' ? 'negative' : tone)}><Icon name={icon} /></span>
    <strong className={tone}>{value}</strong>{hint && <small>{hint}</small>}
  </article>
}
