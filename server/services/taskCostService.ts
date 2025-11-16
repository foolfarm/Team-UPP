import type { TaskTimeEntry, InsertTaskTimeEntry, TaskCostSummary } from "@shared/schema";
import type { IStorage } from "../storage";

async function resolveHourlyRate(storage: IStorage, userId: string, userName: string, workDate: Date): Promise<number> {
  const rateRecord = await storage.getCurrentHourlyRate(userId, workDate);
  
  if (!rateRecord) {
    throw new Error(`User ${userName} has no hourly rate defined for date ${workDate.toISOString().split('T')[0]}`);
  }
  
  return parseFloat(rateRecord.hourlyRate);
}

async function assertNoAbsenceConflict(storage: IStorage, entry: InsertTaskTimeEntry): Promise<void> {
  if (!entry.userId) {
    throw new Error('User ID is required for absence conflict check');
  }
  
  const absences = await storage.getAbsencesForUser(entry.userId, entry.workDate, entry.workDate);
  
  if (absences.length > 0) {
    const userName = entry.userName || 'Unknown User';
    const workDate = entry.workDate.toISOString().split('T')[0];
    throw new Error(`Cannot add time entry: user ${userName} was absent on ${workDate}`);
  }
}

function buildParticipantBreakdown(
  entries: TaskTimeEntry[],
  rateCache: Map<string, number>
): Record<string, any> {
  const breakdown: Record<string, any> = {};
  
  entries.forEach(entry => {
    const userId = entry.userId;
    if (!userId) return;
    
    const userName = entry.userName || 'Unknown User';
    const hours = parseFloat(entry.hours);
    const rateKey = `${userId}-${entry.workDate.toISOString()}`;
    const rate = rateCache.get(rateKey) || 0;
    const cost = hours * rate;
    
    if (!breakdown[userId]) {
      breakdown[userId] = {
        userName,
        totalHours: 0,
        subtotal: 0,
        rateBreakdown: {}
      };
    }
    
    const user = breakdown[userId];
    user.totalHours += hours;
    user.subtotal += cost;
    
    const rateStr = rate.toString();
    if (!user.rateBreakdown[rateStr]) {
      user.rateBreakdown[rateStr] = {
        rate,
        hours: 0,
        cost: 0
      };
    }
    
    user.rateBreakdown[rateStr].hours += hours;
    user.rateBreakdown[rateStr].cost += cost;
  });
  
  Object.values(breakdown).forEach((user: any) => {
    user.rateBreakdown = Object.values(user.rateBreakdown).sort((a: any, b: any) => a.rate - b.rate);
  });
  
  return breakdown;
}

async function calculateTaskCost(
  storage: IStorage,
  taskId: string
): Promise<{ totalHours: number; totalCost: number; breakdown: any }> {
  const task = await storage.getTask(taskId);
  if (!task) {
    throw new Error(`Task with ID ${taskId} not found`);
  }
  
  const entries = await storage.getTaskTimeEntries(taskId);
  
  const rates = new Map<string, number>();
  const absenceCache = new Map<string, boolean>();
  
  for (const entry of entries) {
    if (!entry.userId) continue;
    
    const absenceCacheKey = `${entry.userId}-${entry.workDate.toISOString()}`;
    if (!absenceCache.has(absenceCacheKey)) {
      const absences = await storage.getAbsencesForUser(entry.userId, entry.workDate, entry.workDate);
      absenceCache.set(absenceCacheKey, absences.length > 0);
    }
    
    if (absenceCache.get(absenceCacheKey)) {
      const userName = entry.userName || 'Unknown User';
      const workDate = entry.workDate.toISOString().split('T')[0];
      throw new Error(`Cannot add time entry: user ${userName} was absent on ${workDate}`);
    }
    
    const rateKey = `${entry.userId}-${entry.workDate.toISOString()}`;
    if (!rates.has(rateKey)) {
      const userName = entry.userName || 'Unknown User';
      const rate = await resolveHourlyRate(storage, entry.userId, userName, entry.workDate);
      rates.set(rateKey, rate);
    }
  }
  
  const breakdown = buildParticipantBreakdown(entries, rates);
  
  let totalHours = 0;
  let totalCost = 0;
  
  for (const entry of entries) {
    const hours = parseFloat(entry.hours);
    const userId = entry.userId;
    const rateKey = `${userId}-${entry.workDate.toISOString()}`;
    const rate = userId ? rates.get(rateKey) || 0 : 0;
    
    totalHours += hours;
    totalCost += hours * rate;
  }
  
  return { totalHours, totalCost, breakdown };
}

async function calculateOwnerBasedCost(
  storage: IStorage,
  taskId: string,
  confirmedHours: number
): Promise<{ totalHours: number; totalCost: number; ownerRate: number; ownerName: string }> {
  const task = await storage.getTask(taskId);
  if (!task) {
    throw new Error(`Task with ID ${taskId} not found`);
  }
  
  if (!task.ownerId) {
    throw new Error(`Task ${taskId} has no owner assigned`);
  }
  
  const owner = await storage.getUser(task.ownerId);
  const ownerName = owner ? `${owner.firstName || ''} ${owner.lastName || ''}`.trim() || 'Unknown Owner' : 'Unknown Owner';
  
  const completionDate = task.completedAt || new Date();
  const ownerRate = await resolveHourlyRate(storage, task.ownerId, ownerName, completionDate);
  const totalCost = confirmedHours * ownerRate;
  
  return {
    totalHours: confirmedHours,
    totalCost,
    ownerRate,
    ownerName
  };
}

async function finalizeTaskCost(storage: IStorage, taskId: string): Promise<TaskCostSummary> {
  const task = await storage.getTask(taskId);
  if (!task) {
    throw new Error(`Task with ID ${taskId} not found`);
  }
  
  if (!task.completed) {
    throw new Error(`Cannot finalize cost for task ${taskId}: task is not completed`);
  }
  
  if (!task.confirmedHours) {
    throw new Error(`Cannot finalize cost for task ${taskId}: no confirmed hours`);
  }
  
  const confirmedHours = parseFloat(task.confirmedHours);
  const { totalCost, ownerRate, ownerName } = await calculateOwnerBasedCost(storage, taskId, confirmedHours);
  
  const breakdown = {
    [task.ownerId]: {
      userName: ownerName,
      totalHours: confirmedHours,
      subtotal: totalCost,
      rateBreakdown: [{
        rate: ownerRate,
        hours: confirmedHours,
        cost: totalCost
      }]
    }
  };
  
  const summary = await storage.upsertTaskCostSummary({
    taskId,
    totalHours: confirmedHours.toString(),
    totalCost: totalCost.toString(),
    breakdown: JSON.stringify(breakdown),
  });
  
  return summary;
}

export function createTaskCostService(storage: IStorage) {
  return {
    calculateTaskCost: (taskId: string) => calculateTaskCost(storage, taskId),
    finalizeTaskCost: (taskId: string) => finalizeTaskCost(storage, taskId),
    assertNoAbsenceConflict: (entry: InsertTaskTimeEntry) => assertNoAbsenceConflict(storage, entry),
    calculateOwnerBasedCost: (taskId: string, confirmedHours: number) => calculateOwnerBasedCost(storage, taskId, confirmedHours),
  };
}

export { calculateTaskCost, finalizeTaskCost, assertNoAbsenceConflict, calculateOwnerBasedCost };
