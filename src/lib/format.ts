import type { BookingStatus } from './types';

export const bdt = (n: number | string) => `৳${Number(n).toLocaleString('en-BD', { maximumFractionDigits: 0 })}`;
export const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const fmtTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const slotLabel = (s: { start_time: string; end_time: string }) => `${fmtTime(s.start_time)} – ${fmtTime(s.end_time)}`;
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Pending', confirmed: 'Confirmed', assigned: 'Assigned', on_the_way: 'On the way',
  in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled',
};
export const STATUS_STYLE: Record<BookingStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 ring-amber-200', confirmed: 'bg-sky-50 text-sky-800 ring-sky-200',
  assigned: 'bg-indigo-50 text-indigo-800 ring-indigo-200', on_the_way: 'bg-violet-50 text-violet-800 ring-violet-200',
  in_progress: 'bg-teal-50 text-teal-800 ring-teal-200', completed: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
};
export const STATUS_ORDER: BookingStatus[] = ['pending', 'confirmed', 'assigned', 'on_the_way', 'in_progress', 'completed'];
export const todayDhaka = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
