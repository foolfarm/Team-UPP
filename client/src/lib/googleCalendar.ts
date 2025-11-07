import { format } from "date-fns";

interface GoogleCalendarEvent {
  title: string;
  description?: string;
  startDate: Date | string;
  endDate?: Date | string;
  location?: string;
}

export function formatDateForGoogleCalendar(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return format(dateObj, "yyyyMMdd'T'HHmmss'Z'");
}

export function generateGoogleCalendarUrl(event: GoogleCalendarEvent): string {
  const startDate = formatDateForGoogleCalendar(event.startDate);
  
  let endDate: string;
  if (event.endDate) {
    endDate = formatDateForGoogleCalendar(event.endDate);
  } else {
    const start = typeof event.startDate === 'string' ? new Date(event.startDate) : event.startDate;
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    endDate = formatDateForGoogleCalendar(end);
  }

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${startDate}/${endDate}`,
  });

  if (event.description) {
    params.append('details', event.description);
  }

  if (event.location) {
    params.append('location', event.location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function generateTaskGoogleCalendarUrl(task: {
  title: string;
  description?: string;
  deadline?: Date | string | null;
  project?: string;
}): string {
  const startDate = task.deadline ? new Date(task.deadline) : new Date();
  
  let description = task.description || '';
  if (task.project) {
    description = `Progetto: ${task.project}\n\n${description}`;
  }

  return generateGoogleCalendarUrl({
    title: task.title,
    description: description.trim(),
    startDate,
    location: task.project,
  });
}

export function generateEventGoogleCalendarUrl(event: {
  title: string;
  description?: string;
  eventDate: Date | string;
  location?: string;
}): string {
  return generateGoogleCalendarUrl({
    title: event.title,
    description: event.description,
    startDate: event.eventDate,
    location: event.location,
  });
}
