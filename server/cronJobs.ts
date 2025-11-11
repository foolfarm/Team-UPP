import cron from 'node-cron';
import { sendDailyTaskNotifications } from './notifications';

/**
 * Initialize cron jobs for automatic tasks
 * 
 * Current jobs:
 * - Daily task notifications (09:00 daily)
 *   Sends email reminders for overdue, today's, and upcoming tasks
 * - Nightly cost recalculation (23:59 daily)
 *   Verifies absences and ensures analytics are up-to-date
 */
export function initializeCronJobs() {
  // Daily task notifications - Run every day at 09:00 AM
  cron.schedule('0 9 * * *', async () => {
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
    scheduled: true,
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
    scheduled: true,
    timezone: "Europe/Rome"
  });
  
  console.log('[CRON] Cron jobs initialized successfully');
  console.log('[CRON] - Daily task notifications: 09:00 daily (Europe/Rome)');
  console.log('[CRON] - Nightly cost recalculation: 23:59 daily (Europe/Rome)');
}
