export const businessZone = 'Asia/Tehran';
const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: businessZone, calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit',
});

export const businessDate = (instant = new Date()) => calendar.format(instant);
