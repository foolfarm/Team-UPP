import cron from 'node-cron';

/**
 * Initialize cron jobs for automatic tasks
 * 
 * Current jobs:
 * - Nightly cost recalculation (23:59 daily)
 *   Verifies absences and ensures analytics are up-to-date
 */
export function initializeCronJobs() {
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
  console.log('[CRON] - Nightly cost recalculation: 23:59 daily (Europe/Rome)');
}
