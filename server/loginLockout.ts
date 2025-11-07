// In-memory login attempt tracking and lockout system
// Protects 4-digit access code authentication from brute-force attacks

interface LoginAttempt {
  accessCode: string;
  attempts: number;
  lockedUntil: Date | null;
  lastAttempt: Date;
}

class LoginLockoutManager {
  private attempts: Map<string, LoginAttempt> = new Map();
  private readonly MAX_ATTEMPTS = 3;
  private readonly LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
  private readonly CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

  constructor() {
    // Periodic cleanup of old entries
    setInterval(() => this.cleanup(), this.CLEANUP_INTERVAL_MS);
  }

  /**
   * Check if an access code is currently locked out
   */
  isLockedOut(accessCode: string): boolean {
    const attempt = this.attempts.get(accessCode);
    
    if (!attempt || !attempt.lockedUntil) {
      return false;
    }

    // Check if lockout period has expired
    if (new Date() > attempt.lockedUntil) {
      // Lockout expired, reset attempts
      this.attempts.delete(accessCode);
      return false;
    }

    return true;
  }

  /**
   * Get remaining lockout time in seconds
   */
  getLockoutTimeRemaining(accessCode: string): number {
    const attempt = this.attempts.get(accessCode);
    
    if (!attempt || !attempt.lockedUntil) {
      return 0;
    }

    const now = new Date().getTime();
    const lockoutEnd = attempt.lockedUntil.getTime();
    const remainingMs = Math.max(0, lockoutEnd - now);
    
    return Math.ceil(remainingMs / 1000); // Return seconds
  }

  /**
   * Record a failed login attempt
   * Returns true if the account is now locked out
   */
  recordFailedAttempt(accessCode: string): boolean {
    const now = new Date();
    const existing = this.attempts.get(accessCode);

    if (!existing) {
      // First failed attempt
      this.attempts.set(accessCode, {
        accessCode,
        attempts: 1,
        lockedUntil: null,
        lastAttempt: now,
      });
      return false;
    }

    // Increment attempts
    existing.attempts += 1;
    existing.lastAttempt = now;

    // Check if we've hit the max attempts threshold
    if (existing.attempts >= this.MAX_ATTEMPTS) {
      existing.lockedUntil = new Date(now.getTime() + this.LOCKOUT_DURATION_MS);
      
      // Log the lockout event
      console.warn(`🔒 SECURITY ALERT: Access code locked out after ${this.MAX_ATTEMPTS} failed attempts. Lockout until: ${existing.lockedUntil.toISOString()}`);
      
      return true; // Account is now locked
    }

    return false;
  }

  /**
   * Reset attempts after successful login
   */
  resetAttempts(accessCode: string): void {
    this.attempts.delete(accessCode);
  }

  /**
   * Get current attempt count for monitoring
   */
  getAttemptCount(accessCode: string): number {
    return this.attempts.get(accessCode)?.attempts || 0;
  }

  /**
   * Clean up old entries (expired lockouts and old attempts)
   */
  private cleanup(): void {
    const now = new Date();
    const toDelete: string[] = [];

    const entries = Array.from(this.attempts.entries());
    for (const [accessCode, attempt] of entries) {
      // Remove if lockout expired or last attempt was more than 1 hour ago
      if (
        (attempt.lockedUntil && now > attempt.lockedUntil) ||
        (now.getTime() - attempt.lastAttempt.getTime() > this.CLEANUP_INTERVAL_MS)
      ) {
        toDelete.push(accessCode);
      }
    }

    toDelete.forEach(accessCode => this.attempts.delete(accessCode));
    
    if (toDelete.length > 0) {
      console.log(`🧹 Cleaned up ${toDelete.length} expired login attempt records`);
    }
  }

  /**
   * Get stats for monitoring (admin only)
   */
  getStats() {
    const allAttempts = Array.from(this.attempts.values());
    const locked = allAttempts.filter(a => a.lockedUntil && new Date() < a.lockedUntil);
    const attempts = allAttempts.filter(a => !a.lockedUntil);
    
    return {
      totalTracked: this.attempts.size,
      currentlyLocked: locked.length,
      activeAttempts: attempts.length,
    };
  }
}

// Singleton instance
export const loginLockout = new LoginLockoutManager();
