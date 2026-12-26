// A friendly "nothing here yet" panel with an optional next step.
const ICONS = {
  sessions: <><rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="8" y1="14" x2="16" y2="14" /></>,
  entries: <><path d="M4 19V5" /><path d="M4 19h16" /><polyline points="7 14 11 10 14 13 19 7" /></>,
  search: <><circle cx="11" cy="11" r="6" /><line x1="20" y1="20" x2="15.5" y2="15.5" /></>,
};
export default function EmptyState({ icon = 'sessions', title, children, action, onAction, disabled, hint }) {
  return (
    <div className="empty-state">
      <span className="empty-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[icon] || ICONS.sessions}</svg></span>
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action && <button type="button" className="btn btn-primary" onClick={onAction} disabled={disabled} title={disabled ? hint : undefined}>{action}</button>}
    </div>
  );
}
