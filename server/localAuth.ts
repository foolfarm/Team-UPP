import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import type { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import bcrypt from "bcrypt";
import { loginLockout } from "./loginLockout";

const PgSession = connectPgSimple(session);

// Bootstrap function to create first admin user if none exists
async function bootstrapAdminUser() {
  try {
    // Check if there's at least one admin user
    const adminCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.isAdmin, true));
    
    const count = adminCount[0]?.count || 0;

    if (count === 0) {
      console.log("⚠️  No admin users found in database. Creating bootstrap admin...");
      
      const passwordHash = await bcrypt.hash("Admin@2025", 12);
      
      // Check if acfoolfarm user already exists
      const existingUser = await db.query.users.findFirst({
        where: eq(users.username, "acfoolfarm"),
      });

      if (existingUser) {
        // User exists but is not admin - promote to admin
        await db
          .update(users)
          .set({ 
            isAdmin: true, 
            status: "active",
            passwordHash, // Also reset password
            accessCode: "0000", // Set admin access code
          })
          .where(eq(users.id, existingUser.id));
        
        console.log("✅ Existing user 'acfoolfarm' promoted to admin!");
        console.log("   Access Code: 0000");
        console.log("   IMPORTANT: This is your 4-digit login code!");
      } else {
        // Create new admin user
        await db.insert(users).values({
          username: "acfoolfarm",
          email: "ac@foolfarm.com",
          passwordHash,
          accessCode: "0000",
          isAdmin: true,
          status: "active",
          firstName: "Admin",
          lastName: "User",
        });
        
        console.log("✅ Bootstrap admin created successfully!");
        console.log("   Access Code: 0000");
        console.log("   IMPORTANT: This is your 4-digit login code!");
      }
    } else {
      console.log(`✓ Found ${count} admin user(s) in database.`);
    }
  } catch (error) {
    console.error("❌ Error during admin bootstrap:", error);
  }
}

declare global {
  namespace Express {
    interface User {
      id: string;
      username: string;
      isAdmin: boolean;
    }
  }
}

export async function setupLocalAuth(app: Express) {
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET environment variable must be set");
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable must be set");
  }

  // Bootstrap admin user if database is empty
  await bootstrapAdminUser();

  // Session configuration
  app.use(
    session({
      store: new PgSession({
        conString: process.env.DATABASE_URL,
        tableName: "sessions",
        createTableIfMissing: false,
      }),
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  // Passport Local Strategy (simplified with 4-digit access code + IP-based lockout protection)
  passport.use(
    new LocalStrategy(
      {
        usernameField: 'accessCode',
        passwordField: 'password', // Still required by LocalStrategy but we'll ignore it
        passReqToCallback: true, // Need access to req to get IP address
      },
      async (req, accessCode, password, done) => {
        try {
          // Get IP address (handles proxy/load balancer scenarios)
          const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 
                           req.ip || 
                           req.socket.remoteAddress || 
                           'unknown';

          // Check if this IP is currently locked out
          if (loginLockout.isLockedOut(ipAddress)) {
            const remainingSeconds = loginLockout.getLockoutTimeRemaining(ipAddress);
            const minutes = Math.ceil(remainingSeconds / 60);
            
            return done(null, false, { 
              message: `Troppi tentativi falliti. Riprova tra ${minutes} minuti.` 
            });
          }

          const user = await db.query.users.findFirst({
            where: and(
              eq(users.accessCode, accessCode),
              eq(users.status, "active")
            ),
          });

          if (!user) {
            // Record failed attempt for this IP
            const isNowLocked = loginLockout.recordFailedAttempt(ipAddress);
            
            if (isNowLocked) {
              return done(null, false, { 
                message: "Troppi tentativi falliti. Account bloccato per 15 minuti." 
              });
            }
            
            const attempts = loginLockout.getAttemptCount(ipAddress);
            const remaining = 3 - attempts;
            
            if (remaining > 0) {
              return done(null, false, { 
                message: `Codice non valido. Tentativi rimasti: ${remaining}` 
              });
            }
            
            return done(null, false, { message: "Codice non valido" });
          }

          // Successful login - reset attempts for this IP
          loginLockout.resetAttempts(ipAddress);

          // Update last login
          await db
            .update(users)
            .set({ lastLoginAt: new Date() })
            .where(eq(users.id, user.id));

          return done(null, {
            id: user.id,
            username: user.username || "",
            isAdmin: user.isAdmin || false,
          });
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  // Serialize user to session
  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  // Deserialize user from session
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await db.query.users.findFirst({
        where: eq(users.id, id),
      });

      if (!user) {
        return done(null, false);
      }

      done(null, {
        id: user.id,
        username: user.username || "",
        isAdmin: user.isAdmin || false,
      });
    } catch (error) {
      done(error);
    }
  });
}

// Middleware to check if user is authenticated
export function isAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
}

// Middleware to check if user is admin
export function isAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated() && req.user?.isAdmin) {
    return next();
  }
  res.status(403).json({ message: "Forbidden - Admin access required" });
}
