import Holidays from 'date-holidays';
import { eachDayOfInterval, isWeekend, parseISO, startOfDay, endOfDay, format } from 'date-fns';

// Initialize Italian holidays calendar
const hd = new Holidays('IT');

// Cache for holidays by year to avoid recomputation
const holidayCache: Map<number, Set<string>> = new Map();

/**
 * Get Italian holidays for a specific year
 * Returns a Set of date strings in YYYY-MM-DD format
 */
function getItalianHolidays(year: number): Set<string> {
  if (holidayCache.has(year)) {
    return holidayCache.get(year)!;
  }

  const holidays = hd.getHolidays(year);
  const holidayDates = new Set<string>();

  for (const holiday of holidays) {
    if (holiday.type === 'public') {
      const date = holiday.start;
      // Use local date format to match Italian timezone (avoid UTC conversion)
      const dateStr = format(date, 'yyyy-MM-dd');
      holidayDates.add(dateStr);
    }
  }

  holidayCache.set(year, holidayDates);
  return holidayDates;
}

/**
 * Check if a date is a working day (not weekend, not Italian holiday)
 */
export function isWorkingDay(date: Date): boolean {
  // Check if weekend
  if (isWeekend(date)) {
    return false;
  }

  // Check if Italian holiday
  const year = date.getFullYear();
  const holidays = getItalianHolidays(year);
  // Use local date format to match Italian timezone (avoid UTC conversion)
  const dateStr = format(date, 'yyyy-MM-dd');

  return !holidays.has(dateStr);
}

/**
 * Calculate number of working days between two dates (inclusive)
 * Excludes weekends and Italian public holidays
 * @param startDate - Start date (inclusive)
 * @param endDate - End date (inclusive)
 * @returns Number of working days
 */
export function calculateWorkingDays(startDate: Date | string, endDate: Date | string): number {
  const start = typeof startDate === 'string' ? parseISO(startDate) : startDate;
  const end = typeof endDate === 'string' ? parseISO(endDate) : endDate;

  // If end is before start, return 0
  if (end < start) {
    return 0;
  }

  const days = eachDayOfInterval({ start: startOfDay(start), end: endOfDay(end) });
  return days.filter(isWorkingDay).length;
}

/**
 * Calculate working days for a single task
 * From task creation to deadline (or completion date if available)
 */
export function calculateTaskWorkingDays(task: {
  createdAt: Date | null;
  deadline: Date | null;
  completedAt?: Date | null;
}): number {
  const startDate = task.createdAt;
  const endDate = task.completedAt || task.deadline;

  if (!startDate || !endDate) {
    return 0;
  }

  return calculateWorkingDays(startDate, endDate);
}

/**
 * Clear holiday cache (useful for testing)
 */
export function clearHolidayCache(): void {
  holidayCache.clear();
}
