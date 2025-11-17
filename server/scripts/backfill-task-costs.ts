import { db } from '../db';
import { tasks, taskTimeEntries, taskCostSummaries } from '@shared/schema';
import { eq, and, isNull, sql, inArray } from 'drizzle-orm';
import { storage } from '../storage';
import { finalizeTaskCost } from '../services/taskCostService';

/**
 * Backfill script to recalculate cost summaries for completed tasks
 * 
 * This script:
 * 1. Finds completed tasks without confirmed_hours
 * 2. Calculates confirmed hours from time entries (or uses default of 1h)
 * 3. Updates the confirmed_hours field
 * 4. Calls finalizeTaskCost to create the cost summary
 */

export async function backfillTaskCosts() {
  console.log('🔄 Starting task cost backfill...\n');

  try {
    // Find all completed tasks without confirmed hours OR without cost summary
    // Use raw SQL to check for missing cost_summary via LEFT JOIN
    const completedTasksRaw = await db.execute(sql`
      SELECT t.id 
      FROM tasks t
      LEFT JOIN task_cost_summaries tcs ON t.id = tcs.task_id
      WHERE t.completed = true 
        AND (t.confirmed_hours IS NULL OR tcs.task_id IS NULL)
    `);
    
    // Get full task objects with owner for the found task IDs
    const taskIds = completedTasksRaw.rows.map((row: any) => row.id);
    
    // If no tasks found, exit early
    if (taskIds.length === 0) {
      console.log('✅ No tasks need backfilling. All completed tasks have confirmed hours and cost summaries.\n');
      return {
        success: true,
        total: 0,
        processed: 0,
        failed: 0,
        errors: []
      };
    }
    
    // Fetch full task objects with owner
    const completedTasks = await db.query.tasks.findMany({
      where: inArray(tasks.id, taskIds),
      with: {
        owner: true,
      },
    });

    console.log(`📊 Found ${completedTasks.length} completed tasks without confirmed hours or cost summary\n`);

    let successCount = 0;
    let failCount = 0;
    const errors: Array<{ taskId: string; taskNumber: string; error: string }> = [];

    for (const task of completedTasks) {
      const taskNum = `#${task.taskNumber?.toString().padStart(3, '0')}`;
      const ownerName = task.owner ? `${task.owner.firstName} ${task.owner.lastName}` : 'Unknown';
      
      try {
        console.log(`\n📝 Processing ${taskNum}: "${task.title}" (Owner: ${ownerName})`);

        // Check if confirmed_hours already exists
        if (!task.confirmedHours) {
          // Calculate suggested hours from time entries
          const entries = await db.query.taskTimeEntries.findMany({
            where: eq(taskTimeEntries.taskId, task.id),
          });

          let suggestedHours = 0;
          if (entries.length > 0) {
            suggestedHours = entries.reduce((sum, entry) => sum + parseFloat(entry.hours), 0);
            console.log(`   ⏱️  Calculated from ${entries.length} time entries: ${suggestedHours.toFixed(2)}h`);
          } else {
            // No time entries, use default of 1 hour
            suggestedHours = 1;
            console.log(`   ⚠️  No time entries found, using default: ${suggestedHours}h`);
          }

          // Update confirmed_hours
          await db.update(tasks)
            .set({ 
              confirmedHours: suggestedHours.toString(),
              updatedAt: new Date()
            })
            .where(eq(tasks.id, task.id));

          console.log(`   ✅ Updated confirmed_hours to ${suggestedHours}h`);
        } else {
          console.log(`   ℹ️  Confirmed hours already set: ${task.confirmedHours}h`);
        }

        // Finalize cost summary (creates if missing, updates if exists)
        const summary = await finalizeTaskCost(storage, task.id);
        console.log(`   💰 Created cost summary: ${summary.totalHours}h × rate = €${summary.totalCost}`);

        successCount++;
      } catch (error: any) {
        failCount++;
        const errorMsg = error.message || String(error);
        console.error(`   ❌ Failed: ${errorMsg}`);
        errors.push({
          taskId: task.id,
          taskNumber: taskNum,
          error: errorMsg,
        });
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 BACKFILL SUMMARY');
    console.log('='.repeat(60));
    console.log(`✅ Successfully processed: ${successCount} tasks`);
    console.log(`❌ Failed: ${failCount} tasks`);
    console.log('='.repeat(60));

    if (errors.length > 0) {
      console.log('\n❌ ERRORS:');
      errors.forEach(({ taskNumber, error }) => {
        console.log(`   ${taskNumber}: ${error}`);
      });
    }

    console.log('\n✨ Backfill completed!\n');

    return {
      success: true,
      processed: successCount,
      failed: failCount,
      total: completedTasks.length,
      errors,
    };

  } catch (error) {
    console.error('💥 Fatal error during backfill:', error);
    throw error;
  }
}

// Only run if executed as a standalone script (not imported as module)
// ESM-safe guard for TypeScript with tsx
async function runAsScript() {
  const { fileURLToPath } = await import('url');
  const path = await import('path');
  
  const __filename = fileURLToPath(import.meta.url);
  const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === __filename;

  if (isMainModule) {
    backfillTaskCosts()
      .then(() => {
        console.log('🎉 Script finished successfully');
        process.exit(0);
      })
      .catch((error) => {
        console.error('💥 Script failed:', error);
        process.exit(1);
      });
  }
}

runAsScript().catch(console.error);
