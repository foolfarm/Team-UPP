import twilio from 'twilio';
import type { MessageInstance } from 'twilio/lib/rest/api/v2010/account/message';

// Twilio configuration - These environment variables will be set by the user
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

// Only initialize the client if credentials are available
let twilioClient: twilio.Twilio | null = null;

if (accountSid && authToken) {
  twilioClient = twilio(accountSid, authToken);
  console.log('[Twilio] Service initialized successfully');
} else {
  console.log('[Twilio] Service not initialized - missing credentials');
  console.log('[Twilio] Required environment variables: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER');
}

export interface SMSOptions {
  to: string;
  body: string;
}

export interface SMSResult {
  success: boolean;
  messageId?: string;
  error?: string;
  to?: string;
  status?: string;
}

/**
 * Validate phone number in E.164 format
 * @param phoneNumber - The phone number to validate
 * @returns boolean - true if valid E.164 format
 */
export function validatePhoneNumber(phoneNumber: string): boolean {
  // E.164 format: + followed by country code (1-3 digits) and number (up to 14 digits total)
  const e164Regex = /^\+[1-9]\d{1,14}$/;
  return e164Regex.test(phoneNumber);
}

/**
 * Send an SMS message using Twilio
 * @param options - SMS options including recipient and message body
 * @returns Promise<SMSResult> - Result of the SMS send attempt
 */
export async function sendSMS(options: SMSOptions): Promise<SMSResult> {
  const { to, body } = options;
  
  // Check if Twilio is configured
  if (!twilioClient) {
    const error = 'Twilio service not configured. Missing required environment variables.';
    console.error(`[Twilio] ${error}`);
    return {
      success: false,
      error,
      to,
    };
  }
  
  if (!twilioPhoneNumber) {
    const error = 'Twilio phone number not configured (TWILIO_PHONE_NUMBER).';
    console.error(`[Twilio] ${error}`);
    return {
      success: false,
      error,
      to,
    };
  }
  
  // Validate phone number format
  if (!validatePhoneNumber(to)) {
    const error = `Invalid phone number format. Must be E.164 format (e.g., +1234567890): ${to}`;
    console.error(`[Twilio] ${error}`);
    return {
      success: false,
      error,
      to,
    };
  }
  
  try {
    console.log(`[Twilio] Sending SMS to ${to}`);
    console.log(`[Twilio] Message preview: ${body.substring(0, 50)}...`);
    
    const message: MessageInstance = await twilioClient.messages.create({
      body,
      from: twilioPhoneNumber,
      to,
    });
    
    console.log(`[Twilio] SMS sent successfully to ${to}. Message ID: ${message.sid}`);
    
    return {
      success: true,
      messageId: message.sid,
      to,
      status: message.status,
    };
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error occurred while sending SMS';
    console.error(`[Twilio] Failed to send SMS to ${to}: ${errorMessage}`);
    
    // Log additional error details if available
    if (error.code) {
      console.error(`[Twilio] Error code: ${error.code}`);
    }
    if (error.moreInfo) {
      console.error(`[Twilio] More info: ${error.moreInfo}`);
    }
    
    return {
      success: false,
      error: errorMessage,
      to,
    };
  }
}

/**
 * Send SMS to multiple recipients
 * @param recipients - Array of phone numbers
 * @param body - Message body to send
 * @returns Promise<SMSResult[]> - Array of results for each recipient
 */
export async function sendBulkSMS(
  recipients: string[],
  body: string
): Promise<SMSResult[]> {
  console.log(`[Twilio] Starting bulk SMS send to ${recipients.length} recipients`);
  
  // Send messages in parallel with reasonable concurrency limit
  const results = await Promise.all(
    recipients.map(to => sendSMS({ to, body }))
  );
  
  // Log summary
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  console.log(`[Twilio] Bulk SMS complete: ${successful} sent, ${failed} failed`);
  
  return results;
}

/**
 * Format tasks for SMS message
 * @param tasks - Array of tasks with priority, title, and deadline
 * @returns string - Formatted message body
 */
export function formatTasksSMS(tasks: Array<{
  title: string;
  priority?: string | null;
  deadline?: Date | null;
}>): string {
  if (tasks.length === 0) {
    return "Buongiorno! Non hai task in sospeso oggi.\n\nVisita teamupp.ai per maggiori dettagli";
  }
  
  // Sort tasks by priority (High > Medium > Low > undefined/null)
  const priorityOrder: { [key: string]: number } = {
    'high': 1,
    'medium': 2, 
    'low': 3,
  };
  
  const sortedTasks = tasks.sort((a, b) => {
    const aPriority = a.priority ? priorityOrder[a.priority.toLowerCase()] || 4 : 4;
    const bPriority = b.priority ? priorityOrder[b.priority.toLowerCase()] || 4 : 4;
    return aPriority - bPriority;
  });
  
  // Build message
  let message = `Buongiorno! I tuoi task di oggi (${tasks.length}):\n\n`;
  
  for (let index = 0; index < sortedTasks.length; index++) {
    const task = sortedTasks[index];
    const priorityEmoji = task.priority?.toLowerCase() === 'high' ? '🔴' : 
                         task.priority?.toLowerCase() === 'medium' ? '🟡' : 
                         task.priority?.toLowerCase() === 'low' ? '🟢' : '⚪';
    
    const deadlineStr = task.deadline ? 
      ` (scad: ${new Date(task.deadline).toLocaleDateString('it-IT', { 
        day: '2-digit', 
        month: '2-digit' 
      })})` : '';
    
    // Truncate title if too long for SMS
    const title = task.title.length > 30 ? 
      task.title.substring(0, 27) + '...' : 
      task.title;
    
    message += `${priorityEmoji} ${title}${deadlineStr}\n`;
    
    // Limit to first 5 tasks to keep SMS concise
    if (index === 4 && tasks.length > 5) {
      message += `... e altri ${tasks.length - 5} task\n`;
      break;
    }
  }
  
  message += '\nVisita teamupp.ai per maggiori dettagli';
  
  return message;
}

/**
 * Check if Twilio service is configured and ready
 * @returns boolean - true if service is ready
 */
export function isTwilioConfigured(): boolean {
  return !!(twilioClient && twilioPhoneNumber);
}

export default {
  sendSMS,
  sendBulkSMS,
  formatTasksSMS,
  validatePhoneNumber,
  isTwilioConfigured,
};