/**
 * Direct production backfill - creates cost summaries for completed tasks
 * This script bypasses the complex SQL and does it programmatically
 */

import { db } from '../db';
import { tasks, taskCostSummaries, users, userHourlyRates } from '@shared/schema';
import { eq, and, isNull, lte, or, gte, sql } from 'drizzle-orm';

export async function productionBackfillDirect() {
  console.log('🔄 Starting direct production backfill...\n');

  try {
    // Find ALL completed tasks (we'll filter by cost_summary later)
    const completedTasks = await db.query.tasks.findMany({
      where: eq(tasks.completed, true),
      with: {
        owner: true,
      },
    });

    console.log(`📊 Found ${completedTasks.length} completed tasks total\n`);

    // Check which ones already have cost_summary
    const existingSummaries = await db.select({ taskId: taskCostSummaries.taskId })
      .from(taskCostSummaries);
    
    const existingTaskIds = new Set(existingSummaries.map(s => s.taskId));
    
    const tasksNeedingCostSummary = completedTasks.filter(t => !existingTaskIds.has(t.id));

    console.log(`📋 ${tasksNeedingCostSummary.length} tasks need cost summaries\n`);

    if (tasksNeedingCostSummary.length === 0) {
      return {
        success: true,
        message: 'No tasks need cost summaries',
        processed: 0,
        failed: 0,
        total: 0
      };
    }

    let successCount = 0;
    let failCount = 0;

    for (const task of tasksNeedingCostSummary) {
      try {
        const confirmedHours = parseFloat(task.confirmedHours || '0');
        const completedAt = task.completedAt || new Date();

        // Get owner's hourly rate at task completion time
        const ownerRates = await db.select()
          .from(userHourlyRates)
          .where(
            and(
              eq(userHourlyRates.userId, task.ownerId),
              lte(userHourlyRates.effectiveFrom, completedAt)
            )
          )
          .orderBy(sql`${userHourlyRates.effectiveFrom} DESC`)
          .limit(1);

        const ownerRate = ownerRates.length > 0 ? parseFloat(ownerRates[0].hourlyRate) : 0;
        const totalCost = confirmedHours * ownerRate;

        // Create breakdown
        const breakdown = {
          [task.ownerId]: {
            name: `${task.owner?.firstName} ${task.owner?.lastName}`,
            hours: confirmedHours,
            rate: ownerRate,
            cost: totalCost,
            role: 'Owner'
          }
        };

        // Insert cost summary
        await db.insert(taskCostSummaries).values({
          taskId: task.id,
          totalHours: confirmedHours.toString(),
          totalCost: totalCost.toString(),
          breakdown: breakdown,
          lastUpdatedAt: new Date(),
          createdAt: new Date()
        });

        console.log(`✅ #${task.taskNumber}: ${confirmedHours}h × €${ownerRate}/h = €${totalCost.toFixed(2)}`);
        successCount++;

      } catch (error: any) {
        console.error(`❌ Failed to process task ${task.id}:`, error.message);
        failCount++;
      }
    }

    console.log(`\n✅ Success! Processed ${successCount}/${tasksNeedingCostSummary.length} tasks`);

    return {
      success: true,
      message: `Backfill completato: ${successCount} task processati con successo`,
      processed: successCount,
      failed: failCount,
      total: tasksNeedingCostSummary.length
    };

  } catch (error: any) {
    console.error('❌ Backfill failed:', error);
    return {
      success: false,
      message: 'Errore durante il backfill dei costi',
      error: error.message
    };
  }
}
