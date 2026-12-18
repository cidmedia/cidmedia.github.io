// Recruitment campaign status and countdown. All dates are stored as ISO instants (UTC) and shown in Asia/Kolkata.
// The browser clock is only an approximation: a production system must enforce the closing time on the server.

export const TZ = 'Asia/Kolkata';
export const STATUS_LABEL = {
  upcoming: 'Opening Soon', open: 'Applications Open', paused: 'Applications Paused', closed: 'Applications Closed',
  shortlisting: 'Shortlisting in Progress', completed: 'Recruitment Completed', archived: 'Archived',
};

/** Effective status. mode 'auto' follows the dates; any other mode is a manual override set by an admin. */
export function campaignStatus(c, now = Date.now()) {
  if (!c) return 'closed';
  if (c.mode && c.mode !== 'auto') return c.mode;
  const start = Date.parse(c.startAt);
  const close = Date.parse(c.closeAt);
  if (now < start) return 'upcoming';
  if (now >= close) return 'closed';
  return 'open';
}

export const acceptingApplications = (c, now) => campaignStatus(c, now) === 'open';

/** { days, hours, minutes, seconds, total } until `target` (ms remaining, never negative). */
export function remaining(target, now = Date.now()) {
  const total = Math.max(0, Date.parse(target) - now);
  return { total, days: Math.floor(total / 864e5), hours: Math.floor((total / 36e5) % 24), minutes: Math.floor((total / 6e4) % 60), seconds: Math.floor((total / 1e3) % 60) };
}

const fmtDT = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const fmtD = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const fmtT = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
export const fmtIST = (iso) => (iso ? `${fmtDT.format(new Date(iso))} IST` : '—');
export const fmtDay = (iso) => (iso ? fmtD.format(new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso)) : '—');
export const fmtTime = (iso) => (iso ? fmtT.format(new Date(iso)) : '—');

/** 'YYYY-MM-DDTHH:mm' in IST, for <input type="datetime-local"> values. */
export function toLocalInput(iso) {
  const d = new Date(Date.parse(iso) + 5.5 * 36e5);
  return d.toISOString().slice(0, 16);
}
/** Reverse of toLocalInput: an IST wall-clock string → ISO instant. */
export const fromLocalInput = (v) => new Date(`${v}:00+05:30`).toISOString();

/** Close date 30 days after `startIso`, at 23:59 IST on the 30th day. */
export function thirtyDaysFrom(startIso) {
  const startDay = new Date(Date.parse(startIso) + 5.5 * 36e5).toISOString().slice(0, 10);
  const end = new Date(`${startDay}T23:59:00+05:30`);
  end.setUTCDate(end.getUTCDate() + 29);
  return end.toISOString();
}

export const durationDays = (c) => Math.round((Date.parse(c.closeAt) - Date.parse(c.startAt)) / 864e5);
