/**
 * Update cost summaries with correct costs based on owner's hourly rate
 */

import { db } from '../db';
import { tasks, taskCostSummaries, userHourlyRates } from '@shared/schema';
import { eq, lte, or, isNull, gte, and } from 'drizzle-orm';

export async function updateCostSummaries() {
  console.log('🔄 Starting cost summary updates...\n');

  try {
    // Get all cost summaries with zero cost
    const summariesWithZeroCost = await db.select()
      .from(taskCostSummaries)
      .where(eq(taskCostSummaries.totalCost, '0'));

    console.log(`📊 Found ${summariesWithZeroCost.length} cost summaries with zero cost\n`);

    if (summariesWithZeroCost.length === 0) {
      return {
        success: true,
        message: 'No cost summaries need updating',
        updated: 0,
        total: 0
      };
    }

    let updatedCount = 0;

    for (const summary of summariesWithZeroCost) {
      try {
        // Get the task
        const task = await db.query.tasks.findFirst({
          where: eq(tasks.id, summary.taskId),
          with: {
            owner: true,
          },
        });

        if (!task) {
          console.log(`⚠️  Task ${summary.taskId} not found, skipping...`);
          continue;
        }

        const completedAt = task.completedAt || new Date();

        // Get owner's hourly rate at task completion time
        const ownerRates = await db.select()
          .from(userHourlyRates)
          .where(
            and(
              eq(userHourlyRates.userId, task.ownerId),
              lte(userHourlyRates.effectiveFrom, completedAt),
              or(
                isNull(userHourlyRates.effectiveTo),
                gte(userHourlyRates.effectiveTo, completedAt)
              )
            )
          )
          .orderBy(userHourlyRates.effectiveFrom)
          .limit(1);

        const ownerRate = ownerRates.length > 0 ? parseFloat(ownerRates[0].hourlyRate) : 0;
        const totalHours = parseFloat(summary.totalHours);
        const totalCost = totalHours * ownerRate;

        // Create breakdown
        const breakdown = {
          [task.ownerId]: {
            name: `${task.owner?.firstName} ${task.owner?.lastName}`,
            hours: totalHours,
            rate: ownerRate,
            cost: totalCost,
            role: 'Owner'
          }
        };

        // Update the cost summary
        await db.update(taskCostSummaries)
          .set({
            totalCost: totalCost.toString(),
            breakdown: breakdown,
            lastUpdatedAt: new Date()
          })
          .where(eq(taskCostSummaries.taskId, summary.taskId));

        console.log(`✅ Task #${task.taskNumber}: ${totalHours}h × €${ownerRate}/h = €${totalCost.toFixed(2)}`);
        updatedCount++;

      } catch (error: any) {
        console.error(`❌ Failed to update cost summary for task ${summary.taskId}:`, error.message);
      }
    }

    console.log(`\n✅ Success! Updated ${updatedCount}/${summariesWithZeroCost.length} cost summaries`);

    return {
      success: true,
      message: `Aggiornati ${updatedCount} cost summaries con successo`,
      updated: updatedCount,
      total: summariesWithZeroCost.length
    };

  } catch (error: any) {
    console.error('❌ Update failed:', error);
    return {
      success: false,
      message: 'Errore durante l\'aggiornamento dei costi',
      error: error.message
    };
  }
}
