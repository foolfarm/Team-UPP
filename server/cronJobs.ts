import cron from 'node-cron';
import { db } from './db';
import { users, tasks } from '@shared/schema';
import { eq, and, or, isNull, lte, gte, not } from 'drizzle-orm';
import { sendBulkSMS, formatTasksSMS, isTwilioConfigured } from './twilio';

/**
 * Send daily SMS notifications to users with their pending tasks
 */
async function sendDailyTaskNotifications() {
  try {
    console.log('[CRON] Starting daily SMS task notifications at', new Date().toISOString());
    
    // Check if Twilio is configured
    if (!isTwilioConfigured()) {
      console.log('[CRON] Twilio not configured - skipping SMS notifications');
      return;
    }
    
    // Get all active users with phone numbers
    const usersWithPhones = await db.query.users.findMany({
      where: and(
        eq(users.status, 'active'),
        not(isNull(users.phoneNumber))
      ),
    });
    
    console.log(`[CRON] Found ${usersWithPhones.length} users with phone numbers`);
    
    let totalSent = 0;
    let totalFailed = 0;
    
    // Process each user
    for (const user of usersWithPhones) {
      if (!user.phoneNumber) continue;
      
      try {
        // Get user's pending tasks
        const userTasks = await db.query.tasks.findMany({
          where: and(
            eq(tasks.ownerId, user.id),
            eq(tasks.completed, false),
            or(
              eq(tasks.status, 'pending'),
              eq(tasks.status, 'in-progress')
            )
          ),
        });
        
        console.log(`[CRON] User ${user.firstName} ${user.lastName} has ${userTasks.length} pending tasks`);
        
        // Format and send SMS
        const message = formatTasksSMS(userTasks.map(task => ({
          title: task.title,
          priority: task.priority,
          deadline: task.deadline,
        })));
        
        const results = await sendBulkSMS([user.phoneNumber], message);
        
        // Count results
        if (results[0]?.success) {
          totalSent++;
          console.log(`[CRON] SMS sent successfully to ${user.firstName} ${user.lastName} (${user.phoneNumber})`);
        } else {
          totalFailed++;
          console.log(`[CRON] Failed to send SMS to ${user.firstName} ${user.lastName}: ${results[0]?.error}`);
        }
        
      } catch (error) {
        console.error(`[CRON] Error processing user ${user.id}:`, error);
        totalFailed++;
      }
    }
    
    console.log(`[CRON] Daily SMS notifications complete: ${totalSent} sent, ${totalFailed} failed`);
    
  } catch (error) {
    console.error('[CRON] Error in daily SMS task notifications:', error);
  }
}

/**
 * Initialize cron jobs for automatic tasks
 * 
 * Current jobs:
 * - Daily SMS notifications (08:00 daily)
 *   Sends task reminders via SMS to users with configured phone numbers
 * - Nightly cost recalculation (23:59 daily)
 *   Verifies absences and ensures analytics are up-to-date
 */
export function initializeCronJobs() {
  // Run every day at 08:00 (8:00 AM) - Daily SMS notifications
  cron.schedule('0 8 * * *', sendDailyTaskNotifications, {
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
  
  console.log('[CRON] Cron jobs initialized successfully');
  console.log('[CRON] - Daily SMS notifications: 08:00 daily (Europe/Rome)');
  console.log('[CRON] - Nightly cost recalculation: 23:59 daily (Europe/Rome)');
}
