import cron from 'node-cron';
import { sendDailyTaskNotifications } from './notifications';
import { markRecordingTimeout } from './routes';
import { db } from './db';
import { recordings } from '@shared/schema';
import { eq, and, lt, sql } from 'drizzle-orm';

/**
 * Initialize cron jobs for automatic tasks
 * 
 * Current jobs:
 * - Daily task notifications (08:00 daily)
 *   Sends email reminders for tasks, events, and projects for the day
 * - Nightly cost recalculation (23:59 daily)
 *   Verifies absences and ensures analytics are up-to-date
 * - Recording timeout sweep (every 10 minutes)
 *   Marks stale recordings (>60 minutes in processing) as failed
 */
export function initializeCronJobs() {
  // Daily task notifications - Run every day at 08:00 AM
  cron.schedule('0 8 * * *', async () => {
    try {
      console.log('[CRON] Starting daily task notifications at', new Date().toISOString());
      
      const result = await sendDailyTaskNotifications();
      
      if (result.success) {
        console.log(`[CRON] Task notifications sent successfully to ${result.sentCount} users`);
      } else {
        console.log(`[CRON] Task notifications completed with errors. Sent: ${result.sentCount}, Errors: ${result.errors.length}`);
        if (result.errors.length > 0) {
          console.error('[CRON] Notification errors:', result.errors);
        }
      }
    } catch (error) {
      console.error('[CRON] Fatal error in daily task notifications:', error);
    }
  }, {
    timezone: "Europe/Rome"
  });

  // Run every day at 23:59
  cron.schedule('59 23 * * *', async () => {
    try {
      console.log('[CRON] Starting nightly cost recalculation task at', new Date().toISOString());
      
      // Note: In the current implementation, costs are calculated dynamically
      // on-demand when analytics endpoints are called. This cron job serves as
      // a placeholder for future enhancements such as:
      // - Pre-calculating and caching analytics for better performance
      // - Sending daily reports to admins
      // - Archiving old data
      // - Cleaning up expired records
      
      // For now, we just log that the system is active and ready
      // Absences are automatically considered when analytics are requested
      // because calculateProportionalTaskCosts() accepts absences as a parameter
      
      console.log('[CRON] Nightly task completed. Cost calculation system is active.');
      console.log('[CRON] Note: Costs are calculated dynamically with absences excluded on-demand.');
    } catch (error) {
      console.error('[CRON] Error in nightly cost recalculation:', error);
    }
  }, {
    timezone: "Europe/Rome"
  });

  // Recording timeout sweep - Run every 10 minutes
  cron.schedule('*/10 * * * *', async () => {
    try {
      console.log('[CRON] Starting recording timeout sweep at', new Date().toISOString());
      
      // Find all recordings stuck in processing for more than 60 minutes
      // Use raw SQL for the time comparison to ensure correct behavior
      const staleRecordings = await db
        .select({ id: recordings.id, title: recordings.title, updatedAt: recordings.updatedAt })
        .from(recordings)
        .where(
          and(
            eq(recordings.status, 'processing'),
            sql`${recordings.updatedAt} < NOW() - INTERVAL '60 minutes'`
          )
        );
      
      if (staleRecordings.length === 0) {
        console.log('[CRON] No stale recordings found');
        return;
      }
      
      console.log(`[CRON] Found ${staleRecordings.length} stale recording(s) to timeout`);
      
      let successCount = 0;
      let errorCount = 0;
      const errors: Array<{ id: string; error: string }> = [];
      
      // Process each stale recording
      for (const recording of staleRecordings) {
        // Safety check: skip if updatedAt is null (shouldn't happen but defensive coding)
        if (!recording.updatedAt) {
          console.warn(`[CRON] Skipping recording ${recording.id} - no updatedAt timestamp`);
          continue;
        }
        
        const timeElapsed = Math.round((Date.now() - new Date(recording.updatedAt).getTime()) / 1000 / 60);
        console.log(`[CRON] Processing timeout for recording ${recording.id} ("${recording.title}") - stuck for ${timeElapsed} minutes`);
        
        const result = await markRecordingTimeout(recording.id);
        
        if (result.success) {
          successCount++;
          console.log(`[CRON] Successfully timed out recording ${recording.id}`);
        } else {
          errorCount++;
          errors.push({ id: recording.id, error: result.error || 'Unknown error' });
          console.error(`[CRON] Failed to timeout recording ${recording.id}: ${result.error}`);
        }
      }
      
      console.log(`[CRON] Recording timeout sweep completed: ${successCount} successful, ${errorCount} errors`);
      
      if (errors.length > 0) {
        console.error('[CRON] Timeout sweep errors:', errors);
      }
    } catch (error) {
      console.error('[CRON] Fatal error in recording timeout sweep:', error);
    }
  }, {
    timezone: "Europe/Rome"
  });
  
  console.log('[CRON] Cron jobs initialized successfully');
  console.log('[CRON] - Daily task notifications: 08:00 daily (Europe/Rome)');
  console.log('[CRON] - Nightly cost recalculation: 23:59 daily (Europe/Rome)');
  console.log('[CRON] - Recording timeout sweep: every 10 minutes (Europe/Rome)');
}
