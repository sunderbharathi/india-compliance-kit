// A plain request log. It has no default deadline on purpose: you choose it.
const DAY = 86_400_000;
const parseDate = (s) => {
  const d = new Date(`${s}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== s) throw new Error(`Bad date: ${s} (use YYYY-MM-DD)`);
  return d;
};

export function addRequest(log, { type, ref, received, days }) {
  if (!type || !ref) throw new Error('type and ref are required');
  if (!Number.isInteger(days) || days < 1) throw new Error('days must be a positive whole number');
  const due = new Date(+parseDate(received) + days * DAY).toISOString().slice(0, 10);
  const entry = { id: Math.max(0, ...log.map((r) => r.id)) + 1, type, ref, received, days, due, closed: null };
  log.push(entry);
  return entry;
}

export function closeRequest(log, id, date) {
  const entry = log.find((r) => r.id === id);
  if (!entry) throw new Error(`No request with id ${id}`);
  parseDate(date);
  entry.closed = date;
  return entry;
}

export function listRequests(log, today) {
  return log.map((r) => {
    const daysLeft = (parseDate(r.due) - parseDate(r.closed ?? today)) / DAY;
    const status = r.closed ? (daysLeft < 0 ? 'closed late' : 'closed') : daysLeft < 0 ? 'OVERDUE' : 'open';
    return { ...r, daysLeft, status };
  });
}
