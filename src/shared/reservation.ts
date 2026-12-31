export const RESERVATION_MINUTES = 10;

export function reservationExpiresAt(start: Date) {
  return new Date(start.getTime() + RESERVATION_MINUTES * 60_000);
}
