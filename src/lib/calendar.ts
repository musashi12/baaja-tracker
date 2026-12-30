import type { RolloutMilestone } from '../../shared/baajaCatalog';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns true if `iso` is a valid exact calendar date in `YYYY-MM-DD` format.
 */
export function isExactCalendarDate(iso: string): boolean {
  if (!ISO_DATE_RE.test(iso)) return false;
  const [year, month, day] = iso.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function addOneCalendarDayYmd(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const y = String(next.getUTCFullYear()).padStart(4, '0');
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatUtcStamp(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function utf8ByteLength(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code <= 0x7f) return 1;
  if (code <= 0x7ff) return 2;
  if (code <= 0xffff) return 3;
  return 4;
}

/**
 * RFC-5545 §3.1 line folding at 75 UTF-8 octets max per line.
 */
function foldIcsLine(line: string): string {
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;

  for (const ch of line) {
    const chBytes = utf8ByteLength(ch);
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
      limit = 74; // Continuation lines are prefixed by a single space (1 octet)
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0 || chunks.length === 0) {
    chunks.push(current);
  }

  return chunks.join('\r\n ');
}

/**
 * Builds an RFC-5545 compliant all-day VCALENDAR string for a BAAJA milestone.
 */
export function buildMilestoneIcs(milestone: RolloutMilestone): string {
  if (!isExactCalendarDate(milestone.date)) {
    throw new Error(`Milestone "${milestone.id}" does not have an exact YYYY-MM-DD date.`);
  }

  const startYmd = milestone.date.replace(/-/g, '');
  const endYmd = addOneCalendarDayYmd(milestone.date);
  const dtstamp = formatUtcStamp(new Date());

  const summary = escapeIcsText(`BAAJA Deadline: ${milestone.title}`);
  const description = escapeIcsText(
    `${milestone.agency} — ${milestone.section}\n\n${milestone.description}`
  );

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BAAJA Tracker//Public Law 119-155//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${milestone.id}@baaja-tracker`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;VALUE=DATE:${startYmd}`,
    `DTEND;VALUE=DATE:${endYmd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/**
 * Triggers a browser download of `baaja-<id>.ics` for the given milestone.
 */
export function downloadMilestoneIcs(milestone: RolloutMilestone): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const icsContent = buildMilestoneIcs(milestone);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `baaja-${milestone.id}.ics`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
