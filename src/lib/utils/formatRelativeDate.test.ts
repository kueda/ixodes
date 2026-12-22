import { describe, it, expect, beforeEach, vi } from 'vitest';
import { formatRelativeDate } from './formatRelativeDate';

describe('formatRelativeDate', () => {
  const now = new Date('2025-10-01T12:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  it('should return "No date" when given null', () => {
    expect(formatRelativeDate(null)).toBe('No date');
  });

  it('should return "No date" when given undefined', () => {
    expect(formatRelativeDate(undefined)).toBe('No date');
  });

  it('should return "No date" when given an invalid date string', () => {
    expect(formatRelativeDate('invalid-date')).toBe('No date');
  });

  it('should format seconds ago', () => {
    const date = new Date('2025-10-01T11:59:30Z');
    expect(formatRelativeDate(date)).toBe('30s');
  });

  it('should not go below zero for dates in the future', () => {
    const date = new Date('2025-10-01T12:40:00Z');
    expect(formatRelativeDate(date)).toBe('0s');
  });

  it('should format minutes ago', () => {
    const date = new Date('2025-10-01T11:55:00Z');
    expect(formatRelativeDate(date)).toBe('5m');
  });

  it('should format hours ago', () => {
    const date = new Date('2025-10-01T09:00:00Z');
    expect(formatRelativeDate(date)).toBe('3h');
  });

  it('should format days ago', () => {
    const date = new Date('2025-09-28T12:00:00Z');
    expect(formatRelativeDate(date)).toBe('3d');
  });

  it('should format weeks ago', () => {
    const date = new Date('2025-09-17T12:00:00Z');
    expect(formatRelativeDate(date)).toBe('2w');
  });

  it('should format months ago', () => {
    const date = new Date('2025-07-01T12:00:00Z');
    expect(formatRelativeDate(date)).toBe('3mo');
  });

  it('should format years ago', () => {
    const date = new Date('2024-10-01T12:00:00Z');
    expect(formatRelativeDate(date)).toBe('1y');
  });

  it('should format old dates as "MMM \'YY"', () => {
    const date = new Date('2020-05-15T12:00:00Z');
    expect(formatRelativeDate(date)).toBe("May '20");
  });
});
