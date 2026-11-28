export function nextDeparture(dates, now = Date.now()) {
  if (!Array.isArray(dates)) return null;
  let next = Infinity;
  for (const value of dates) {
    if (typeof value !== 'string' && !(value instanceof Date)) continue;
    const time = new Date(value).getTime();
    if (Number.isFinite(time) && time >= now && time < next) next = time;
  }
  return Number.isFinite(next) ? new Date(next) : null;
}

export function upcomingDepartureLabel(dates, now = Date.now()) {
  return nextDeparture(dates, now)?.toLocaleString('en-US', { month: 'long', year: 'numeric' })
    || 'No upcoming departures';
}
