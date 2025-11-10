import { eachDayOfInterval, format, parseISO, startOfDay, endOfDay } from 'date-fns';
import { calculateWorkingDays, isWorkingDay } from './workingDays.js';

/**
 * Task data structure for cost calculation
 */
export interface TaskForCost {
  id: string;
  title: string;
  taskNumber: number;
  projectTaskNumber: number;
  createdAt: Date | null;
  deadline: Date | null;
  assignees: Array<{
    userId: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      dailyRate: string | number;
    };
  }>;
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    dailyRate: string | number;
  } | null;
}

/**
 * User cost breakdown result
 */
export interface UserCostBreakdown {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  totalDays: number;
  totalCost: number;
  dailyRate: number;
  tasks: Array<{
    id: string;
    title: string;
    taskNumber: number;
    projectTaskNumber: number;
    days: number;
    cost: number;
    createdAt: Date;
    deadline: Date;
  }>;
}

/**
 * User absence data structure
 */
export interface UserAbsence {
  id: string;
  userId: string;
  startDate: Date;
  endDate: Date;
  type: string;
}

/**
 * Calculate proportional task costs based on concurrent task allocation
 * 
 * For each task, distributes the user's daily rate proportionally across
 * all tasks the user is working on concurrently on each day.
 * Excludes days when the user is absent (vacations, sick leave, etc.)
 * 
 * Algorithm:
 * 1. Build a map of {userId → {date → concurrentTaskCount}}
 * 2. Build a map of {userId → Set<absenceDates>}
 * 3. For each task, iterate through working days
 * 4. For each day, check if user is absent - if so, skip the day
 * 5. For non-absent days, divide user's dailyRate by concurrent task count
 * 6. Sum up daily costs to get total task cost per user
 */
export function calculateProportionalTaskCosts(
  tasks: TaskForCost[],
  absences: UserAbsence[] = []
): {
  userBreakdown: Record<string, UserCostBreakdown>;
  totalProjectWorkingDays: number;
  totalProjectCost: number;
} {
  // Step 0: Build user absence calendar - which days is each user absent?
  const userAbsenceCalendar: Map<string, Set<string>> = new Map();
  
  for (const absence of absences) {
    if (!userAbsenceCalendar.has(absence.userId)) {
      userAbsenceCalendar.set(absence.userId, new Set());
    }
    const absenceDays = userAbsenceCalendar.get(absence.userId)!;
    
    // Get all days in the absence period (including weekends/holidays)
    const days = eachDayOfInterval({
      start: startOfDay(absence.startDate),
      end: endOfDay(absence.endDate),
    });
    
    for (const day of days) {
      const dayKey = format(day, 'yyyy-MM-dd');
      absenceDays.add(dayKey);
    }
  }
  
  // Step 1: Build user task calendar - which tasks is each user working on each day?
  const userTaskCalendar: Map<string, Map<string, Set<string>>> = new Map();
  
  for (const task of tasks) {
    if (!task.createdAt || !task.deadline) continue;
    
    // Get all assignees for this task
    const assigneeIds = new Set<string>();
    task.assignees.forEach(ta => assigneeIds.add(ta.userId));
    if (task.assignedToId && task.assignedTo) {
      assigneeIds.add(task.assignedToId);
    }
    
    // Get all working days in the task period
    const days = eachDayOfInterval({
      start: startOfDay(task.createdAt),
      end: endOfDay(task.deadline),
    }).filter(isWorkingDay);
    
    // Mark each day for each assignee
    for (const userId of Array.from(assigneeIds)) {
      if (!userTaskCalendar.has(userId)) {
        userTaskCalendar.set(userId, new Map());
      }
      const userDays = userTaskCalendar.get(userId)!;
      
      for (const day of days) {
        const dayKey = format(day, 'yyyy-MM-dd');
        if (!userDays.has(dayKey)) {
          userDays.set(dayKey, new Set());
        }
        userDays.get(dayKey)!.add(task.id);
      }
    }
  }
  
  // Step 2: Calculate costs for each task-user combination
  const userBreakdown: Record<string, UserCostBreakdown> = {};
  let totalProjectWorkingDays = 0;
  let totalProjectCost = 0;
  
  for (const task of tasks) {
    if (!task.createdAt || !task.deadline) continue;
    
    // Calculate total working days for this task (for project totals)
    const taskWorkingDays = calculateWorkingDays(task.createdAt, task.deadline);
    totalProjectWorkingDays += taskWorkingDays;
    
    // Get all assignees with their user objects (deduplicated by userId)
    const assigneeMap = new Map<string, any>();
    
    // Add from taskAssignees junction table
    task.assignees.forEach(ta => {
      assigneeMap.set(ta.userId, ta.user);
    });
    
    // Add legacy assignedTo if present (won't duplicate if already in map)
    if (task.assignedToId && task.assignedTo) {
      assigneeMap.set(task.assignedToId, task.assignedTo);
    }
    
    // Convert to array for iteration
    const assignees: Array<{ userId: string; user: any }> = Array.from(assigneeMap.entries()).map(
      ([userId, user]) => ({ userId, user })
    );
    
    // Get all working days for this task
    const taskDays = eachDayOfInterval({
      start: startOfDay(task.createdAt),
      end: endOfDay(task.deadline),
    }).filter(isWorkingDay);
    
    // Calculate cost for each assignee
    for (const { userId, user } of assignees) {
      const dailyRate = parseFloat(user.dailyRate?.toString() || "0");
      if (dailyRate === 0) continue; // Skip users with no daily rate
      
      const userDayMap = userTaskCalendar.get(userId);
      if (!userDayMap) continue;
      
      let userTaskDays = 0;
      let userTaskCost = 0;
      
      // For each day the task is active, calculate proportional cost
      for (const day of taskDays) {
        const dayKey = format(day, 'yyyy-MM-dd');
        
        // Skip if user is absent on this day
        const userAbsenceDays = userAbsenceCalendar.get(userId);
        if (userAbsenceDays && userAbsenceDays.has(dayKey)) {
          continue; // User is absent, don't count this day
        }
        
        const concurrentTasks = userDayMap.get(dayKey);
        
        if (!concurrentTasks || concurrentTasks.size === 0) continue;
        
        // Divide daily rate by number of concurrent tasks
        const dailyCost = dailyRate / concurrentTasks.size;
        userTaskCost += dailyCost;
        userTaskDays += 1 / concurrentTasks.size; // Proportional day count
      }
      
      // Initialize user breakdown if needed
      if (!userBreakdown[userId]) {
        userBreakdown[userId] = {
          user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
          },
          totalDays: 0,
          totalCost: 0,
          dailyRate: dailyRate,
          tasks: [],
        };
      }
      
      // Add this task to the user's breakdown
      userBreakdown[userId].totalDays += userTaskDays;
      userBreakdown[userId].totalCost += userTaskCost;
      userBreakdown[userId].tasks.push({
        id: task.id,
        title: task.title,
        taskNumber: task.taskNumber,
        projectTaskNumber: task.projectTaskNumber,
        days: userTaskDays,
        cost: userTaskCost,
        createdAt: task.createdAt,
        deadline: task.deadline,
      });
      
      totalProjectCost += userTaskCost;
    }
  }
  
  return {
    userBreakdown,
    totalProjectWorkingDays,
    totalProjectCost,
  };
}
