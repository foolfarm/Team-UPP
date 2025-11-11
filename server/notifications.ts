import { db } from "./db";
import { users, tasks, projects, taskAssignees, events, projectMembers } from "@shared/schema";
import { eq, and, lte, gte, lt, or, isNull, inArray } from "drizzle-orm";
import { getUncachableSendGridClient } from "./sendgrid";
import { format, startOfDay, endOfDay, addDays, isWithinInterval } from "date-fns";
import { it } from "date-fns/locale";

interface TaskWithDetails {
  id: string;
  taskNumber: number;
  projectTaskNumber: number;
  title: string;
  description: string | null;
  deadline: Date | null;
  status: string | null;
  projectId: string;
  projectTitle: string;
  ownerId: string;
  ownerName: string;
  approverId: string | null;
  approverName: string | null;
  coOwners: { id: string; name: string }[];
}

interface EventWithDetails {
  id: string;
  title: string;
  description: string | null;
  eventDate: Date;
  location: string | null;
  createdBy: string;
}

interface ProjectWithDetails {
  id: string;
  title: string;
  description: string | null;
  deadline: Date | null;
  completed: boolean;
}

interface UserTaskSummary {
  user: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
  };
  overdueTasks: TaskWithDetails[];
  todayTasks: TaskWithDetails[];
  upcomingTasks: TaskWithDetails[];
  todayEvents: EventWithDetails[];
  userProjects: ProjectWithDetails[];
}

/**
 * Get all tasks for a user (as owner, approver, or co-owner)
 */
async function getUserTasks(userId: string): Promise<TaskWithDetails[]> {
  const today = new Date();
  const todayStart = startOfDay(today);
  const todayEnd = endOfDay(today);
  const threeDaysLater = endOfDay(addDays(today, 3));

  // Get tasks where user is owner, approver, or co-owner
  const userTasks = await db
    .select({
      task: tasks,
      project: {
        id: projects.id,
        title: projects.title,
      },
      owner: {
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
      },
    })
    .from(tasks)
    .innerJoin(projects, eq(tasks.projectId, projects.id))
    .innerJoin(users, eq(tasks.ownerId, users.id))
    .where(
      and(
        eq(tasks.completed, false),
        or(
          eq(tasks.ownerId, userId),
          eq(tasks.approverId, userId)
        )
      )
    );

  // Get tasks where user is co-owner
  const coOwnerTasks = await db
    .select({
      task: tasks,
      project: {
        id: projects.id,
        title: projects.title,
      },
      owner: {
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
      },
    })
    .from(tasks)
    .innerJoin(taskAssignees, eq(tasks.id, taskAssignees.taskId))
    .innerJoin(projects, eq(tasks.projectId, projects.id))
    .innerJoin(users, eq(tasks.ownerId, users.id))
    .where(
      and(
        eq(tasks.completed, false),
        eq(taskAssignees.userId, userId)
      )
    );

  // Combine all tasks
  const allUserTasks = [...userTasks, ...coOwnerTasks];
  
  // Remove duplicates based on task ID
  const uniqueTasks = Array.from(
    new Map(allUserTasks.map(item => [item.task.id, item])).values()
  );

  // Get approver details and co-owners for each task
  const tasksWithDetails: TaskWithDetails[] = await Promise.all(
    uniqueTasks.map(async ({ task, project, owner }) => {
      // Get approver details if exists
      let approverName: string | null = null;
      if (task.approverId) {
        const approver = await db
          .select({
            firstName: users.firstName,
            lastName: users.lastName,
          })
          .from(users)
          .where(eq(users.id, task.approverId))
          .limit(1);
        
        if (approver[0]) {
          approverName = `${approver[0].firstName || ''} ${approver[0].lastName || ''}`.trim();
        }
      }

      // Get co-owners
      const coOwnersList = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(taskAssignees)
        .innerJoin(users, eq(taskAssignees.userId, users.id))
        .where(eq(taskAssignees.taskId, task.id));

      const coOwners = coOwnersList.map(co => ({
        id: co.id,
        name: `${co.firstName || ''} ${co.lastName || ''}`.trim(),
      }));

      return {
        id: task.id,
        taskNumber: task.taskNumber,
        projectTaskNumber: task.projectTaskNumber,
        title: task.title,
        description: task.description,
        deadline: task.deadline,
        status: task.status,
        projectId: project.id,
        projectTitle: project.title,
        ownerId: owner.id,
        ownerName: `${owner.firstName || ''} ${owner.lastName || ''}`.trim(),
        approverId: task.approverId,
        approverName,
        coOwners,
      };
    })
  );

  return tasksWithDetails;
}

/**
 * Get today's events (public events, available to all)
 */
async function getTodayEvents(): Promise<EventWithDetails[]> {
  const todayStart = startOfDay(new Date());
  const todayEnd = endOfDay(new Date());
  
  const todayEventsList = await db
    .select({
      id: events.id,
      title: events.title,
      description: events.description,
      eventDate: events.eventDate,
      location: events.location,
      createdBy: users.firstName,
    })
    .from(events)
    .innerJoin(users, eq(events.createdById, users.id))
    .where(
      and(
        gte(events.eventDate, todayStart),
        lte(events.eventDate, todayEnd)
      )
    )
    .orderBy(events.eventDate);
  
  return todayEventsList.map(event => ({
    ...event,
    createdBy: event.createdBy || 'Unknown',
  }));
}

/**
 * Get user's active projects (as member or creator)
 */
async function getUserProjects(userId: string): Promise<ProjectWithDetails[]> {
  // Get projects where user is a member
  const memberProjects = await db
    .select({
      id: projects.id,
      title: projects.title,
      description: projects.description,
      deadline: projects.deadline,
      completed: projects.completed,
    })
    .from(projects)
    .innerJoin(projectMembers, eq(projects.id, projectMembers.projectId))
    .where(
      and(
        eq(projectMembers.userId, userId),
        eq(projects.completed, false)
      )
    );
  
  // Get projects where user is creator (might not be in projectMembers)
  const createdProjects = await db
    .select({
      id: projects.id,
      title: projects.title,
      description: projects.description,
      deadline: projects.deadline,
      completed: projects.completed,
    })
    .from(projects)
    .where(
      and(
        eq(projects.createdById, userId),
        eq(projects.completed, false)
      )
    );
  
  // Combine and remove duplicates
  const allProjects = [...memberProjects, ...createdProjects];
  const uniqueProjects = Array.from(
    new Map(allProjects.map(project => [project.id, project])).values()
  );
  
  // Sort by deadline (soonest first, null deadlines last)
  return uniqueProjects.sort((a, b) => {
    if (!a.deadline && !b.deadline) return 0;
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline.getTime() - b.deadline.getTime();
  });
}

/**
 * Categorize tasks by deadline
 */
function categorizeTasks(tasks: TaskWithDetails[]): {
  overdue: TaskWithDetails[];
  today: TaskWithDetails[];
  upcoming: TaskWithDetails[];
} {
  const today = new Date();
  const todayStart = startOfDay(today);
  const todayEnd = endOfDay(today);
  const threeDaysLater = endOfDay(addDays(today, 3));

  const overdue: TaskWithDetails[] = [];
  const todayTasks: TaskWithDetails[] = [];
  const upcoming: TaskWithDetails[] = [];

  tasks.forEach(task => {
    if (!task.deadline) {
      // Tasks without deadline are not included in notifications
      return;
    }

    const taskDeadline = new Date(task.deadline);
    
    if (taskDeadline < todayStart) {
      overdue.push(task);
    } else if (taskDeadline >= todayStart && taskDeadline <= todayEnd) {
      todayTasks.push(task);
    } else if (taskDeadline > todayEnd && taskDeadline <= threeDaysLater) {
      upcoming.push(task);
    }
  });

  // Sort tasks by deadline
  overdue.sort((a, b) => (a.deadline?.getTime() || 0) - (b.deadline?.getTime() || 0));
  todayTasks.sort((a, b) => (a.deadline?.getTime() || 0) - (b.deadline?.getTime() || 0));
  upcoming.sort((a, b) => (a.deadline?.getTime() || 0) - (b.deadline?.getTime() || 0));

  return { overdue, today: todayTasks, upcoming };
}

/**
 * Generate HTML email template with TeamUpp branding
 */
function generateEmailTemplate(summary: UserTaskSummary): string {
  const userName = `${summary.user.firstName || ''} ${summary.user.lastName || ''}`.trim() || 'Team Member';
  const hasOverdue = summary.overdueTasks.length > 0;
  const hasToday = summary.todayTasks.length > 0;
  const hasUpcoming = summary.upcomingTasks.length > 0;
  const hasEvents = summary.todayEvents.length > 0;
  const hasProjects = summary.userProjects.length > 0;
  
  if (!hasOverdue && !hasToday && !hasUpcoming && !hasEvents && !hasProjects) {
    // Nothing to report
    return '';
  }

  const formatTaskRow = (task: TaskWithDetails, bgColor: string): string => {
    const formattedDate = task.deadline 
      ? format(task.deadline, 'dd MMM yyyy', { locale: it })
      : 'Nessuna scadenza';
    
    const coOwnersText = task.coOwners.length > 0
      ? `<br><small style="color: #666;">Co-owner: ${task.coOwners.map(co => co.name).join(', ')}</small>`
      : '';
    
    const approverText = task.approverName
      ? `<br><small style="color: #666;">Approvatore: ${task.approverName}</small>`
      : '';

    return `
      <tr>
        <td style="padding: 12px 15px; background-color: ${bgColor}; border-bottom: 1px solid #e0e0e0;">
          <div style="margin-bottom: 5px;">
            <strong style="color: #000; font-size: 14px;">${task.title}</strong>
            <span style="color: #666; font-size: 12px; margin-left: 10px;">#${task.taskNumber}</span>
          </div>
          <div style="color: #555; font-size: 13px;">
            ${task.projectTitle} • Owner: ${task.ownerName}
            ${coOwnersText}
            ${approverText}
          </div>
        </td>
        <td style="padding: 12px 15px; background-color: ${bgColor}; border-bottom: 1px solid #e0e0e0; text-align: right; white-space: nowrap;">
          <span style="color: #333; font-size: 13px;">${formattedDate}</span>
        </td>
      </tr>
    `;
  };

  let contentHtml = '';

  // Events section - at the top as they are time-sensitive
  if (hasEvents) {
    const formatEventRow = (event: EventWithDetails): string => {
      const formattedTime = format(event.eventDate, 'HH:mm', { locale: it });
      const location = event.location ? `📍 ${event.location}` : '';
      
      return `
        <tr>
          <td style="padding: 12px 15px; background-color: #fef3c7; border-bottom: 1px solid #e0e0e0;">
            <div style="margin-bottom: 5px;">
              <strong style="color: #000; font-size: 14px;">${event.title}</strong>
            </div>
            ${event.description ? `<div style="color: #555; font-size: 13px; margin-bottom: 3px;">${event.description}</div>` : ''}
            <div style="color: #666; font-size: 12px;">
              ${location}
            </div>
          </td>
          <td style="padding: 12px 15px; background-color: #fef3c7; border-bottom: 1px solid #e0e0e0; text-align: right; white-space: nowrap;">
            <span style="color: #333; font-size: 13px; font-weight: 600;">🕐 ${formattedTime}</span>
          </td>
        </tr>
      `;
    };
    
    contentHtml += `
      <div style="margin-bottom: 30px;">
        <h3 style="color: #f59e0b; font-size: 18px; margin-bottom: 15px; padding-left: 10px; border-left: 4px solid #f59e0b;">
          🎯 Eventi di Oggi (${summary.todayEvents.length})
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          ${summary.todayEvents.map(event => formatEventRow(event)).join('')}
        </table>
      </div>
    `;
  }

  // Overdue tasks section
  if (hasOverdue) {
    contentHtml += `
      <div style="margin-bottom: 30px;">
        <h3 style="color: #dc2626; font-size: 18px; margin-bottom: 15px; padding-left: 10px; border-left: 4px solid #dc2626;">
          ⚠️ Attività Scadute (${summary.overdueTasks.length})
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          ${summary.overdueTasks.map(task => formatTaskRow(task, '#fff5f5')).join('')}
        </table>
      </div>
    `;
  }

  // Today's tasks section
  if (hasToday) {
    contentHtml += `
      <div style="margin-bottom: 30px;">
        <h3 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; padding-left: 10px; border-left: 4px solid #2563eb;">
          📅 Attività di Oggi (${summary.todayTasks.length})
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          ${summary.todayTasks.map(task => formatTaskRow(task, '#f0f9ff')).join('')}
        </table>
      </div>
    `;
  }

  // Upcoming tasks section
  if (hasUpcoming) {
    contentHtml += `
      <div style="margin-bottom: 30px;">
        <h3 style="color: #6b7280; font-size: 18px; margin-bottom: 15px; padding-left: 10px; border-left: 4px solid #6b7280;">
          📆 Prossimi 3 Giorni (${summary.upcomingTasks.length})
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          ${summary.upcomingTasks.map(task => formatTaskRow(task, '#f9fafb')).join('')}
        </table>
      </div>
    `;
  }

  // Projects section
  if (hasProjects) {
    const formatProjectRow = (project: ProjectWithDetails): string => {
      const deadlineText = project.deadline 
        ? `Scadenza: ${format(project.deadline, 'dd MMM yyyy', { locale: it })}`
        : 'Nessuna scadenza';
      
      return `
        <tr>
          <td style="padding: 12px 15px; background-color: #f0fdf4; border-bottom: 1px solid #e0e0e0;">
            <div style="margin-bottom: 5px;">
              <strong style="color: #000; font-size: 14px;">${project.title}</strong>
            </div>
            ${project.description ? `<div style="color: #555; font-size: 13px; margin-bottom: 3px;">${project.description}</div>` : ''}
            <div style="color: #666; font-size: 12px;">
              ${deadlineText}
            </div>
          </td>
        </tr>
      `;
    };
    
    contentHtml += `
      <div style="margin-bottom: 30px;">
        <h3 style="color: #10b981; font-size: 18px; margin-bottom: 15px; padding-left: 10px; border-left: 4px solid #10b981;">
          📂 I Tuoi Progetti Attivi (${summary.userProjects.length})
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          ${summary.userProjects.map(project => formatProjectRow(project)).join('')}
        </table>
      </div>
    `;
  }

  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>TeamUpp - Riepilogo Attività</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f3f4f6;">
      <div style="max-width: 700px; margin: 0 auto; background-color: #ffffff;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 100%); padding: 30px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 300; letter-spacing: 2px;">
            TEAM<span style="color: #3b82f6; font-weight: 600;">UPP</span>
          </h1>
          <p style="color: #a0a0a0; margin: 10px 0 0 0; font-size: 14px; letter-spacing: 1px;">
            RIEPILOGO ATTIVITÀ GIORNALIERO
          </p>
        </div>

        <!-- Content -->
        <div style="padding: 30px;">
          <h2 style="color: #1a1a1a; font-size: 20px; margin-bottom: 25px;">
            Buongiorno ${userName}!
          </h2>
          
          <p style="color: #555; font-size: 14px; line-height: 1.6; margin-bottom: 30px;">
            Ecco il riepilogo completo per oggi, ${format(new Date(), 'EEEE d MMMM yyyy', { locale: it })}.
          </p>

          ${contentHtml}

          <!-- Call to Action -->
          <div style="text-align: center; margin-top: 40px; padding-top: 30px; border-top: 1px solid #e0e0e0;">
            <p style="color: #666; font-size: 14px; margin-bottom: 20px;">
              Accedi a TeamUpp per gestire le tue attività
            </p>
            <a href="${process.env.REPLIT_URL || 'https://teamupp.replit.app'}/dashboard" 
               style="display: inline-block; background-color: #3b82f6; color: #ffffff; text-decoration: none; padding: 12px 30px; border-radius: 6px; font-size: 14px; font-weight: 600;">
              Vai alla Dashboard
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e0e0e0;">
          <p style="color: #888; font-size: 12px; margin: 0;">
            © ${new Date().getFullYear()} TeamUpp. Tutti i diritti riservati.
          </p>
          <p style="color: #999; font-size: 11px; margin-top: 10px;">
            Questa email è stata inviata automaticamente. Per modificare le preferenze di notifica, accedi alle impostazioni del tuo account.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return emailHtml;
}

/**
 * Send task notifications to all users
 */
export async function sendDailyTaskNotifications(): Promise<{
  success: boolean;
  sentCount: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let sentCount = 0;

  try {
    console.log('[Notifications] Starting daily task notification process...');
    
    // Get SendGrid client
    let sendGridClient;
    let fromEmail;
    
    try {
      const sgConfig = await getUncachableSendGridClient();
      sendGridClient = sgConfig.client;
      fromEmail = sgConfig.fromEmail;
    } catch (error) {
      console.error('[Notifications] Failed to initialize SendGrid:', error);
      return {
        success: false,
        sentCount: 0,
        errors: ['SendGrid non configurato. Verificare la connessione SendGrid.'],
      };
    }

    // Get all active users
    const activeUsers = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(users)
      .where(eq(users.status, 'active'));

    console.log(`[Notifications] Found ${activeUsers.length} active users`);

    // Process each user
    for (const user of activeUsers) {
      try {
        if (!user.email) {
          console.log(`[Notifications] Skipping user ${user.id} - no email address`);
          continue;
        }

        // Get user's tasks
        const userTasks = await getUserTasks(user.id);
        const categorizedTasks = categorizeTasks(userTasks);
        
        // Get today's events (same for all users)
        const todayEvents = await getTodayEvents();
        
        // Get user's projects
        const userProjects = await getUserProjects(user.id);
        
        const summary: UserTaskSummary = {
          user,
          overdueTasks: categorizedTasks.overdue,
          todayTasks: categorizedTasks.today,
          upcomingTasks: categorizedTasks.upcoming,
          todayEvents,
          userProjects,
        };

        // Skip if user has no tasks
        if (summary.overdueTasks.length === 0 && 
            summary.todayTasks.length === 0 && 
            summary.upcomingTasks.length === 0) {
          console.log(`[Notifications] User ${user.email} has no tasks to notify`);
          continue;
        }

        // Generate email content
        const emailHtml = generateEmailTemplate(summary);
        
        if (!emailHtml) {
          continue;
        }

        // Prepare email
        const msg = {
          to: user.email,
          from: fromEmail,
          subject: `TeamUpp - Riepilogo Attività ${format(new Date(), 'd MMMM', { locale: it })}`,
          html: emailHtml,
        };

        // Send email
        await sendGridClient.send(msg);
        sentCount++;
        console.log(`[Notifications] Email sent to ${user.email}`);
        
      } catch (error) {
        const errorMsg = `Failed to send email to ${user.email}: ${error}`;
        console.error(`[Notifications] ${errorMsg}`);
        errors.push(errorMsg);
      }
    }

    console.log(`[Notifications] Process completed. Sent ${sentCount} emails with ${errors.length} errors`);
    
    return {
      success: errors.length === 0,
      sentCount,
      errors,
    };
    
  } catch (error) {
    const errorMsg = `Critical error in notification process: ${error}`;
    console.error(`[Notifications] ${errorMsg}`);
    return {
      success: false,
      sentCount,
      errors: [errorMsg],
    };
  }
}