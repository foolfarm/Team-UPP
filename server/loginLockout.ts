// In-memory login attempt tracking and lockout system
// Protects 4-digit access code authentication from brute-force attacks
// Tracks attempts per IP address to prevent trying multiple codes

interface LoginAttempt {
  identifier: string; // IP address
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
   * Check if an IP address is currently locked out
   */
  isLockedOut(ipAddress: string): boolean {
    const attempt = this.attempts.get(ipAddress);
    
    if (!attempt || !attempt.lockedUntil) {
      return false;
    }

    // Check if lockout period has expired
    if (new Date() > attempt.lockedUntil) {
      // Lockout expired, reset attempts
      this.attempts.delete(ipAddress);
      return false;
    }

    return true;
  }

  /**
   * Get remaining lockout time in seconds
   */
  getLockoutTimeRemaining(ipAddress: string): number {
    const attempt = this.attempts.get(ipAddress);
    
    if (!attempt || !attempt.lockedUntil) {
      return 0;
    }

    const now = new Date().getTime();
    const lockoutEnd = attempt.lockedUntil.getTime();
    const remainingMs = Math.max(0, lockoutEnd - now);
    
    return Math.ceil(remainingMs / 1000); // Return seconds
  }

  /**
   * Record a failed login attempt from an IP address
   * Returns true if the IP is now locked out
   */
  recordFailedAttempt(ipAddress: string): boolean {
    const now = new Date();
    const existing = this.attempts.get(ipAddress);

    if (!existing) {
      // First failed attempt from this IP
      this.attempts.set(ipAddress, {
        identifier: ipAddress,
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
      console.warn(`🔒 SECURITY ALERT: IP ${ipAddress} locked out after ${this.MAX_ATTEMPTS} failed login attempts. Lockout until: ${existing.lockedUntil.toISOString()}`);
      
      return true; // IP is now locked
    }

    return false;
  }

  /**
   * Reset attempts after successful login from an IP
   */
  resetAttempts(ipAddress: string): void {
    this.attempts.delete(ipAddress);
  }

  /**
   * Get current attempt count for an IP
   */
  getAttemptCount(ipAddress: string): number {
    return this.attempts.get(ipAddress)?.attempts || 0;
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
