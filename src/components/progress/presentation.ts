export const card = 'min-w-0 rounded-3xl bg-card p-4 text-card-foreground shadow-card sm:p-5';
export const sectionTitle = 'text-lg font-semibold leading-tight tracking-tight';
export const numberFormat = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1 });
export const shortDate = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short' });
export const monthYear = new Intl.DateTimeFormat('sv-SE', { month: 'long', year: 'numeric' });
export const longDate = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' });
export const calendarDate = (date: string) => new Date(`${date}T12:00:00`);
