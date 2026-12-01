const icons = {
  Dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  Budgeting: 'M12 3a9 9 0 1 0 9 9h-9z M15 2v7h7a8 8 0 0 0-7-7z',
  Transactions: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 7h6 M9 11h6 M9 15h4',
  logo: 'M4 10c0-3 3-5 7-5h2l4-2v4l2 2h2v5h-2l-2 3v3h-3l-1-2H9l-1 2H5v-4l-2-2v-3H1 M15 10h.01 M8 8h4',
  calendar: 'M4 5h16v16H4z M4 9h16 M8 3v4 M16 3v4',
  wallet: 'M20 8V4H4v16h16v-4 M14 8h8v8h-8z M17 12h.01',
  down: 'M19 5 5 19 M5 9v10h10', up: 'M5 19 19 5 M9 5h10v10',
  trend: 'm3 17 6-6 4 4 8-8 M15 7h6v6',
  check: 'm8 12 3 3 5-6 M12 2l3 2 4 1 1 4 2 3-2 3-1 4-4 1-3 2-3-2-4-1-1-4-2-3 2-3 1-4 4-1z',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  eyeOff: 'M3 3l18 18 M10 6.2A11 11 0 0 1 12 6c6.5 0 10 6 10 6a18 18 0 0 1-2.5 3.1 M6.2 7.1A17 17 0 0 0 2 12s3.5 6 10 6a11 11 0 0 0 4-.7',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z m-1 5 5 5',
  share: 'M12 15V3 M8 7l4-4 4 4 M7 10H5v11h14V10h-2',
  addSquare: 'M4 4h16v16H4z M8 12h8 M12 8v8',
}

export default function Icon({ name, size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}
