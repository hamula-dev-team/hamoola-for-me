/**
 * Checks whether a chosen pickup/dropoff local datetime falls outside a saved facility's
 * standard operating hours (e.g. "07:00 - 17:00"). Pure client-side soft warning helper.
 */
export function isOutsideOperatingHours(
  isoDateTimeLocal: string | null | undefined,
  operatingHoursSummary: string | null | undefined,
  is24Hours: boolean,
): boolean {
  if (is24Hours || !isoDateTimeLocal || !operatingHoursSummary) return false;

  const match = operatingHoursSummary.match(
    /(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/,
  );
  if (!match) return false;

  const openMinutes = Number(match[1]) * 60 + Number(match[2]);
  const closeMinutes = Number(match[3]) * 60 + Number(match[4]);
  if (
    !Number.isFinite(openMinutes) ||
    !Number.isFinite(closeMinutes) ||
    openMinutes >= closeMinutes
  ) {
    return false;
  }

  const timePart = isoDateTimeLocal.includes('T')
    ? isoDateTimeLocal.split('T')[1]
    : '';
  const timeMatch = timePart.match(/^(\d{1,2}):(\d{2})/);
  if (!timeMatch) return false;

  const chosenMinutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  return chosenMinutes < openMinutes || chosenMinutes > closeMinutes;
}
