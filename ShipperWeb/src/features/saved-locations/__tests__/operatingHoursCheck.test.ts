import { describe, expect, it } from 'vitest';
import { isOutsideOperatingHours } from '../utils/operatingHoursCheck.ts';

describe('isOutsideOperatingHours', () => {
  it('returns false for 24/7 facilities or missing hours', () => {
    expect(isOutsideOperatingHours('2027-01-10T02:30', '07:00 - 17:00', true)).toBe(false);
    expect(isOutsideOperatingHours('2027-01-10T02:30', null, false)).toBe(false);
  });

  it('detects times before opening or after closing', () => {
    expect(isOutsideOperatingHours('2027-01-10T06:30', '07:00 - 17:00', false)).toBe(true);
    expect(isOutsideOperatingHours('2027-01-10T18:15', '07:00 - 17:00', false)).toBe(true);
  });

  it('returns false when pickup time is within operating window', () => {
    expect(isOutsideOperatingHours('2027-01-10T07:00', '07:00 - 17:00', false)).toBe(false);
    expect(isOutsideOperatingHours('2027-01-10T12:45', '07:00 - 17:00', false)).toBe(false);
    expect(isOutsideOperatingHours('2027-01-10T17:00', '07:00 - 17:00', false)).toBe(false);
  });
});
