/* ------------------------------------------------------------------ *
 *  Excel (.xlsx) export for the admin panel: one sheet of participants and
 *  one sheet per pass, then the gate-entry scans and one sheet per event.
 * ------------------------------------------------------------------ */
import type { Registration } from './adminData';
import type { Profile } from './identity';
import type { AttendanceRow, PaymentRow } from './backend';
import { passLabel } from './schedule';
import { HEROES } from './App';

type Cell = string | number | { value: string | number; fontWeight?: 'bold' };
export type SheetSpec = { sheet: string; data: Cell[][]; columns: { width: number }[]; stickyRowsCount: number };

const PASS_TABS: { pass: string; tab: string }[] = [
  { pass: 'hackathon', tab: 'Hackathon Teams' },
  { pass: 'oneday', tab: 'One-Day Pass' },
  { pass: 'twoday', tab: 'Two-Day Pass' },
  { pass: 'exclusive', tab: 'Exclusive Pass' }
];
const FEST_DAYS = ['FEB 11', 'FEB 12'];

const head = (labels: string[]): Cell[] => labels.map((value) => ({ value, fontWeight: 'bold' as const }));
const dayLabel = (r: Registration) =>
  r.pass === 'oneday' ? (r.day == null ? '' : FEST_DAYS[r.day] ?? '') : r.pass === 'hackathon' ? 'FEB 11-12 (24 HOURS)' : 'FEB 11 & 12';
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

// Excel allows 31 characters, none of \ / ? * [ ] :, no quote at either end and no two sheets with the same name.
// Event titles can be edited in the admin panel, so they are made to fit.
const sheetName = (wanted: string, used: string[]) => {
  const base = wanted.replace(/[\\/?*[\]:]+/g, ' ').replace(/\s+/g, ' ').replace(/^[' ]+|[' ]+$/g, '') || 'Event';
  const taken = new Set(used.map((u) => u.toLowerCase()));
  let name = base.slice(0, 31).trim();
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base.slice(0, 31 - ` (${n})`.length).trim()} (${n})`;
  return name;
};

export const buildSheets = (registrations: Registration[], profiles: Profile[], attendance: AttendanceRow[], payments: PaymentRow[] = []): SheetSpec[] => {
  const sheets: SheetSpec[] = [{
    sheet: 'Participants',
    data: [
      head(['Cosmos ID', 'Name', 'Email', 'Phone', 'College', 'Joined']),
      ...profiles.map((p): Cell[] => [p.id, p.name, p.email, p.phone, p.college, when(p.created_at)])
    ],
    columns: [{ width: 14 }, { width: 26 }, { width: 30 }, { width: 16 }, { width: 34 }, { width: 20 }],
    stickyRowsCount: 1
  }];

  for (const { pass, tab } of PASS_TABS) {
    const rows = registrations.filter((r) => r.pass === pass);
    sheets.push({
      sheet: tab,
      data: [
        head(['Registered', 'Team name', 'Leader', 'Member 2', 'Member 3', 'Member 4', 'Email', 'Phone', 'College', 'Day', 'Team size', 'Amount (INR)']),
        ...rows.map((r): Cell[] => [
          when(r.created_at), r.team_name ?? '', r.leader_name,
          r.members[0] ?? '', r.members[1] ?? '', r.members[2] ?? '',
          r.email, r.phone, r.college, dayLabel(r), r.members.length + 1, r.amount
        ])
      ],
      columns: [{ width: 20 }, { width: 22 }, { width: 30 }, { width: 30 }, { width: 30 }, { width: 30 }, { width: 30 }, { width: 16 }, { width: 30 }, { width: 18 }, { width: 10 }, { width: 14 }],
      stickyRowsCount: 1
    });
  }

  // For the accounts office: each payment to look up in the bank's record. IDs stay text, so Excel does not round them.
  if (payments.length) {
    const state: Record<PaymentRow['status'], string> = { pending: 'To check', verified: 'Approved', rejected: 'Rejected', none: 'No payment details' };
    sheets.push({
      sheet: 'Payments',
      data: [
        head(['Registered', 'Cosmos ID', 'Name', 'Phone', 'Pass', 'Team name', 'Amount (INR)', 'UPI reference number (UTR)', 'Paid from (account name)', 'Status', 'Reason']),
        ...payments.map((p): Cell[] => [when(p.registered_at), p.optimus_id, p.name, p.phone, passLabel([{ pass: p.pass, day: p.day }]), p.team_name ?? '', p.amount, p.utr ?? '', p.payer ?? '', state[p.status], p.note ?? ''])
      ],
      columns: [{ width: 20 }, { width: 14 }, { width: 26 }, { width: 16 }, { width: 24 }, { width: 22 }, { width: 14 }, { width: 22 }, { width: 28 }, { width: 18 }, { width: 34 }],
      stickyRowsCount: 1
    });
  }

  // What the QR scanners recorded: who came through the gate each day, and who attended which event.
  const title = (id: string | null) => HEROES.flatMap((h) => h.events).find((e) => e.id === id)?.title ?? id ?? '';
  const scanCols = [{ width: 14 }, { width: 26 }, { width: 34 }, { width: 18 }, { width: 22 }, { width: 28 }, { width: 10 }];
  const scanRow = (a: AttendanceRow): Cell[] => [a.optimusId, a.name, a.college, FEST_DAYS[a.day] ?? '', when(a.at), a.by, a.manual ? 'YES' : ''];
  sheets.push({
    sheet: 'Gate Entry',
    data: [head(['Cosmos ID', 'Name', 'College', 'Day', 'Scanned at', 'Scanned by', 'Manual']), ...attendance.filter((a) => a.kind === 'entry').map(scanRow)],
    columns: scanCols, stickyRowsCount: 1
  });
  // One sheet per event, also when nobody has been scanned there yet.
  const scans = attendance.filter((a) => a.kind === 'event');
  const eventIds = [...new Set([...HEROES.flatMap((h) => h.events).map((e) => e.id), ...scans.map((a) => a.eventId ?? '')])];
  for (const id of eventIds) {
    sheets.push({
      sheet: sheetName(title(id), sheets.map((s) => s.sheet)),
      data: [head(['Cosmos ID', 'Name', 'College', 'Day', 'Scanned at', 'Scanned by', 'Manual']), ...scans.filter((a) => (a.eventId ?? '') === id).map(scanRow)],
      columns: scanCols, stickyRowsCount: 1
    });
  }
  return sheets;
};

/** Builds the workbook and downloads it in the browser. */
export const downloadWorkbook = async (registrations: Registration[], profiles: Profile[], attendance: AttendanceRow[], payments: PaymentRow[] = []) => {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const stamp = new Date().toISOString().slice(0, 10);
  await writeXlsxFile(buildSheets(registrations, profiles, attendance, payments) as Parameters<typeof writeXlsxFile>[0]).toFile(`cosmos27-registrations-${stamp}.xlsx`);
};
