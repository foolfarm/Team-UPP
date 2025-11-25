import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupLocalAuth, isAuthenticated, isAdmin } from "./localAuth";
import { insertProjectSchema, insertTaskSchema, insertInvitationSchema, insertEventSchema, insertRegistrationSchema, insertRecordingSchema, insertAnnouncementSchema, insertAbsenceSchema, insertProjectRequestSchema, insertRepositoryFileSchema, insertLeadSchema, insertGiftCardRequestSchema, insertTaskTimeEntrySchema, createTimeEntryInputSchema, updateTimeEntryInputSchema, updateUserSchema, type UpsertUser, type InsertTaskTimeEntry, type User, type TaskTimeEntry } from "@shared/schema";
import { db } from "./db";
import { users, projects, tasks, invitations, events, registrations, recordings, announcements, absences, projectMembers, taskAssignees, projectRequests, repositoryFiles, giftCardRequests, taskTimeEntries, userHourlyRates, taskCostSummaries } from "@shared/schema";
import { eq, and, gte, lte, sql, isNull, or, inArray } from "drizzle-orm";
import { randomBytes } from "crypto";
import passport from "passport";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import multer from "multer";
// NOTE: processRecording is imported dynamically in the route handler to prevent crash if OPENAI_API_KEY is not set
import fs from "fs/promises";
// Referenced from blueprint:javascript_object_storage integration
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { ObjectPermission } from "./objectAcl";
import { sendNewTaskNotification } from "./notifications";
import { getLeaderboard, getUserBadges, getUserTaskScores, awardPointsForTask, checkAndAwardBadges, getMonthlyWinner, getMonthlyLeaderboard } from "./gamification";
import { createTaskCostService, finalizeTaskCost } from "./services/taskCostService";
import ExcelJS from "exceljs";


// Rate limiting for login attempts
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: "Too many login attempts, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for AI text rewriting (per user)
const aiRewriteLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // max 10 requests per minute per user
  keyGenerator: (req: any) => {
    // Use user ID if authenticated, otherwise let the library handle IP (including IPv6)
    return req.user?.id;
  },
  skip: (req: any) => !req.user, // Skip rate limiting for unauthenticated users (endpoint requires auth anyway)
  handler: (req: any, res) => {
    console.warn(`[AI Rate Limit] User ${req.user?.id || 'unknown'} exceeded AI rewrite limit at ${new Date().toISOString()}`);
    res.status(429).json({ 
      message: "Troppe richieste. Attendere un momento prima di riprovare." 
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Configure multer for audio file uploads
const upload = multer({
  dest: "/tmp/uploads/",
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max file size (Whisper API limit)
  },
  fileFilter: (req, file, cb) => {
    // Supported audio formats for Whisper API
    const supportedFormats = [
      'audio/webm',
      'audio/mp3',
      'audio/mpeg',
      'audio/wav',
      'audio/wave',
      'audio/x-wav',
      'audio/mp4',
      'audio/m4a',
      'audio/x-m4a',
      'audio/ogg',
      'audio/opus',
      'video/webm' // WebM can contain audio
    ];
    
    // Check file extension as fallback
    const fileExtension = file.originalname.toLowerCase().split('.').pop();
    const supportedExtensions = ['webm', 'mp3', 'wav', 'wave', 'm4a', 'mp4', 'mpeg', 'mpga', 'ogg', 'opus'];
    
    if (supportedFormats.includes(file.mimetype) || supportedExtensions.includes(fileExtension || '')) {
      console.log(`[Upload] Accepted audio file: ${file.originalname}, mimetype: ${file.mimetype}`);
      cb(null, true);
    } else {
      console.error(`[Upload] Rejected file: ${file.originalname}, mimetype: ${file.mimetype}`);
      cb(new Error(`Formato file non supportato. Formati accettati: ${supportedExtensions.join(', ')}`));
    }
  },
});

/**
 * Helper function to mark a recording as failed due to timeout.
 * Reusable by both the manual timeout endpoint and the automatic cron job.
 * 
 * @param recordingId - ID of the recording to mark as timed out
 * @returns Object with success status and optional error message
 */
export async function markRecordingTimeout(recordingId: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Check if recording exists and is still processing
    const recording = await db.query.recordings.findFirst({
      where: eq(recordings.id, recordingId),
    });
    
    if (!recording) {
      console.warn(`[Timeout] Recording ${recordingId} not found`);
      return { success: false, error: "Registrazione non trovata" };
    }
    
    if (recording.status !== 'processing') {
      console.warn(`[Timeout] Recording ${recordingId} is not in processing status (current: ${recording.status})`);
      return { success: false, error: "Solo le registrazioni in elaborazione possono avere timeout" };
    }
    
    console.log(`[Timeout] Marking recording ${recordingId} as failed due to timeout`);
    
    // Update status to failed with timeout message
    await db.update(recordings)
      .set({
        status: "failed",
        errorMessage: "Timeout: elaborazione interrotta dopo 60 minuti",
        updatedAt: new Date(),
      })
      .where(eq(recordings.id, recordingId));
    
    console.log(`[Timeout] Recording ${recordingId} marked as failed due to timeout`);
    return { success: true };
    
  } catch (error) {
    console.error(`[Timeout] Error marking recording ${recordingId} as timed out:`, error);
    return { success: false, error: "Errore durante il timeout della registrazione" };
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup local authentication (passport-local)
  await setupLocalAuth(app);

  // New Local Auth Routes
  app.post('/api/auth/login', loginLimiter, (req, res, next) => {
    passport.authenticate('local', (err: any, user: Express.User | false, info: any) => {
      if (err) {
        console.error("Login error:", err);
        return res.status(500).json({ message: "Internal server error" });
      }
      
      if (!user) {
        return res.status(401).json({ message: info?.message || "Invalid credentials" });
      }
      
      req.logIn(user, (err) => {
        if (err) {
          console.error("Session creation error:", err);
          return res.status(500).json({ message: "Failed to create session" });
        }
        
        return res.json({
          id: user.id,
          username: user.username,
          isAdmin: user.isAdmin,
        });
      });
    })(req, res, next);
  });

  app.post('/api/auth/logout', isAuthenticated, (req, res) => {
    req.logout((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "Failed to logout" });
      }
      req.session.destroy((err) => {
        if (err) {
          console.error("Session destruction error:", err);
          return res.status(500).json({ message: "Failed to destroy session" });
        }
        // Clear the session cookie from the browser
        res.clearCookie('connect.sid', {
          path: '/',
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
        });
        res.json({ message: "Logged out successfully" });
      });
    });
  });

  app.get('/api/auth/session', async (req, res) => {
    if (!req.isAuthenticated() || !req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    
    // Fetch full user data from database
    try {
      const user = await db.query.users.findFirst({
        where: eq(users.id, req.user.id),
      });
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isAdmin: user.isAdmin,
      });
    } catch (error) {
      console.error("Error fetching user session:", error);
      res.status(500).json({ message: "Failed to fetch user data" });
    }
  });

  // Invitation validation endpoint (public)
  app.get('/api/auth/invite/:token', async (req, res) => {
    try {
      const { token } = req.params;
      
      const invitation = await db.query.invitations.findFirst({
        where: eq(invitations.token, token),
      });
      
      if (!invitation) {
        return res.status(404).json({ message: "Invalid invitation link" });
      }
      
      // Check if expired
      if (invitation.expiresAt && new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ message: "This invitation has expired" });
      }
      
      // Check if max uses reached
      if (invitation.uses >= (invitation.maxUses || 1)) {
        return res.status(400).json({ message: "This invitation has already been used" });
      }
      
      // Return invitation info (without sensitive data)
      res.json({
        email: invitation.email,
        isValid: true,
      });
    } catch (error) {
      console.error("Error validating invitation:", error);
      res.status(500).json({ message: "Failed to validate invitation" });
    }
  });

  // User registration endpoint (public)
  // Validate invitation token (public endpoint for registration page)
  app.get('/api/auth/invite/:token', async (req, res) => {
    try {
      const { token } = req.params;
      
      if (!token) {
        return res.status(400).json({ 
          isValid: false, 
          message: "Token is required" 
        });
      }
      
      const invitation = await db.query.invitations.findFirst({
        where: eq(invitations.token, token),
      });
      
      if (!invitation) {
        return res.status(404).json({ 
          isValid: false, 
          message: "Invitation not found" 
        });
      }
      
      // Check if expired
      if (invitation.expiresAt && new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ 
          isValid: false, 
          message: "This invitation has expired" 
        });
      }
      
      // Check if max uses reached
      if (invitation.uses >= (invitation.maxUses || 1)) {
        return res.status(400).json({ 
          isValid: false, 
          message: "This invitation has already been used" 
        });
      }
      
      // Valid invitation
      res.json({
        isValid: true,
        email: invitation.email,
      });
    } catch (error) {
      console.error("Error validating invitation:", error);
      res.status(500).json({ 
        isValid: false, 
        message: "Failed to validate invitation" 
      });
    }
  });

  // New onboarding endpoint with access code
  // Rate limiting for onboarding attempts
  const onboardLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // limit each IP to 3 requests per hour
    message: "Too many onboarding attempts, please try again later",
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.post('/api/auth/onboard', onboardLimiter, async (req, res) => {
    try {
      const { email, accessCode, inviteToken } = req.body;
      
      if (!email || !accessCode || !inviteToken) {
        return res.status(400).json({ message: "Email, codice e token sono obbligatori" });
      }
      
      // Find and validate invitation by BOTH token AND access code
      const invitation = await db.query.invitations.findFirst({
        where: and(
          eq(invitations.token, inviteToken),
          eq(invitations.accessCode, accessCode)
        ),
      });
      
      if (!invitation) {
        return res.status(404).json({ message: "Codice non valido" });
      }
      
      // Check if expired
      if (invitation.expiresAt && new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ message: "Questo codice è scaduto" });
      }
      
      // Check if max uses reached
      if (invitation.uses >= (invitation.maxUses || 1)) {
        return res.status(400).json({ message: "Questo codice è già stato utilizzato" });
      }
      
      // SECURITY: If invitation specifies an email, enforce it matches
      if (invitation.email && invitation.email.toLowerCase() !== email.toLowerCase()) {
        return res.status(403).json({ 
          message: "Questo invito è riservato per un'altra email" 
        });
      }
      
      // Check if email already exists
      const existingUser = await db.query.users.findFirst({
        where: eq(users.email, email),
      });
      
      if (existingUser) {
        return res.status(400).json({ message: "Email già registrata" });
      }
      
      // Generate username from email (part before @)
      const baseUsername = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      let username = baseUsername;
      let counter = 1;
      
      // Ensure username is unique
      while (true) {
        const existingUsername = await db.query.users.findFirst({
          where: eq(users.username, username),
        });
        if (!existingUsername) break;
        username = `${baseUsername}${counter++}`;
      }
      
      // Generate a random password (user won't need it - code-based auth)
      const randomPassword = randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomPassword, 12);
      
      // Create user with invitation data
      const [newUser] = await db.insert(users).values({
        username,
        email,
        passwordHash,
        accessCode: invitation.accessCode,
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        status: "active",
        isAdmin: false,
      }).returning();
      
      // Update invitation usage
      await db
        .update(invitations)
        .set({
          uses: (invitation.uses || 0) + 1,
          usedAt: invitation.uses === 0 ? new Date() : invitation.usedAt,
          usedById: invitation.uses === 0 ? newUser.id : invitation.usedById,
        })
        .where(eq(invitations.id, invitation.id));
      
      // Log the user in automatically
      req.logIn({
        id: newUser.id,
        username: newUser.username || "",
        isAdmin: newUser.isAdmin,
      }, (err) => {
        if (err) {
          console.error("Auto-login error after onboarding:", err);
          return res.status(201).json({
            message: "Registrazione completata. Effettua il login.",
            userId: newUser.id,
          });
        }
        
        res.status(201).json({
          message: "Benvenuto nel team!",
          user: {
            id: newUser.id,
            username: newUser.username,
            email: newUser.email,
            firstName: newUser.firstName,
            lastName: newUser.lastName,
            isAdmin: newUser.isAdmin,
          },
        });
      });
    } catch (error) {
      console.error("Error during onboarding:", error);
      res.status(500).json({ message: "Errore durante la registrazione" });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const { username, password, firstName, lastName, inviteToken } = req.body;
      
      // Validate required fields
      if (!username || !password || !inviteToken) {
        return res.status(400).json({ message: "Username, password, and invite token are required" });
      }
      
      // Validate invitation
      const invitation = await db.query.invitations.findFirst({
        where: eq(invitations.token, inviteToken),
      });
      
      if (!invitation) {
        return res.status(404).json({ message: "Invalid invitation link" });
      }
      
      // Check if expired
      if (invitation.expiresAt && new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ message: "This invitation has expired" });
      }
      
      // Check if max uses reached
      if (invitation.uses >= (invitation.maxUses || 1)) {
        return res.status(400).json({ message: "This invitation has already been used" });
      }
      
      // Check if username already exists
      const existingUser = await db.query.users.findFirst({
        where: eq(users.username, username),
      });
      
      if (existingUser) {
        return res.status(400).json({ message: "Username already taken" });
      }
      
      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);
      
      // Create user
      const [newUser] = await db.insert(users).values({
        username,
        passwordHash,
        accessCode: invitation.accessCode,
        firstName: firstName || null,
        lastName: lastName || null,
        email: invitation.email || null,
        status: "active",
        isAdmin: false,
      }).returning();
      
      // Update invitation usage
      await db
        .update(invitations)
        .set({
          uses: (invitation.uses || 0) + 1,
          usedAt: invitation.uses === 0 ? new Date() : invitation.usedAt,
          usedById: invitation.uses === 0 ? newUser.id : invitation.usedById,
        })
        .where(eq(invitations.id, invitation.id));
      
      // Log the user in automatically
      req.logIn({
        id: newUser.id,
        username: newUser.username || "",
        isAdmin: newUser.isAdmin,
      }, (err) => {
        if (err) {
          console.error("Auto-login error after registration:", err);
          return res.status(201).json({
            message: "Registration successful. Please login.",
            userId: newUser.id,
          });
        }
        
        res.status(201).json({
          message: "Registration successful",
          user: {
            id: newUser.id,
            username: newUser.username,
            isAdmin: newUser.isAdmin,
          },
        });
      });
    } catch (error) {
      console.error("Error during registration:", error);
      res.status(500).json({ message: "Failed to register user" });
    }
  });

  app.get('/api/users', isAuthenticated, async (req: any, res) => {
    try {
      // Get all registered users
      const allUsers = await storage.getAllUsers();
      
      // Check if caller wants to include invited users (for assignee selection)
      // By default, only return real users (for owner/approver selection)
      const includeInvited = req.query.includeInvited === 'true';
      
      let combinedUsers = allUsers;
      
      if (includeInvited) {
        // Get pending invitations (not used and not expired) to include as "virtual users"
        const now = new Date();
        const pendingInvitations = await db.query.invitations.findMany({
          where: and(
            isNull(invitations.usedAt),
            gte(invitations.expiresAt, now)
          ),
        });
        
        // Create virtual users from pending invitations
        const virtualUsers = pendingInvitations.map(inv => ({
          id: `invitation-${inv.id}`, // Special ID format to identify invitations
          username: `${inv.firstName} ${inv.lastName} (Invitato)`,
          email: inv.email || `${inv.firstName.toLowerCase()}.${inv.lastName.toLowerCase()}@pending.local`,
          firstName: inv.firstName,
          lastName: inv.lastName,
          isAdmin: false,
          status: 'pending' as const,
          profileImageUrl: null,
          accessCode: null,
          passwordHash: null,
          lastLoginAt: null,
          dailyRate: null,
          createdAt: inv.createdAt,
          updatedAt: inv.updatedAt,
        }));
        
        // Combine real users and virtual users (cast to match type)
        combinedUsers = [...allUsers, ...(virtualUsers as unknown as typeof allUsers)];
      }
      
      // Sanitize response based on user role
      // Admins get full user data, regular users get only assignment-necessary fields
      const currentUser = await db.query.users.findFirst({
        where: eq(users.id, req.user.id),
      });
      
      if (!currentUser?.isAdmin) {
        // For non-admins, return only fields needed for task assignment
        const sanitizedUsers = combinedUsers.map(user => ({
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          username: user.username,
          email: user.email,
          profileImageUrl: user.profileImageUrl,
        }));
        return res.json(sanitizedUsers);
      }
      
      // Admins get full user data including sensitive fields
      res.json(combinedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.patch('/api/users/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Validate request body
      const validationResult = updateUserSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid user data", 
          errors: validationResult.error.errors 
        });
      }
      
      const updateData = validationResult.data;
      
      // Prevent user from removing their own admin status
      if (id === req.user?.id && updateData.isAdmin === false) {
        return res.status(400).json({ message: "Cannot remove your own admin privileges" });
      }
      
      const user = await storage.updateUser(id, updateData);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(user);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete('/api/users/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Prevent user from deleting themselves
      if (id === req.user?.id) {
        return res.status(400).json({ message: "Cannot delete your own account" });
      }
      
      await storage.deleteUser(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  app.get('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const projectsList = await db.query.projects.findMany({
        with: {
          tasks: true,
          createdBy: true,
          members: {
            with: {
              user: true,
            },
          },
        },
      });
      res.json(projectsList);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.get('/api/projects/upcoming', isAuthenticated, async (req, res) => {
    try {
      const now = new Date();
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(now.getDate() + 30);

      const upcomingProjects = await db.query.projects.findMany({
        where: and(
          gte(projects.deadline, now),
          lte(projects.deadline, thirtyDaysFromNow)
        ),
        with: {
          tasks: true,
          createdBy: true,
          members: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (projects, { asc }) => [asc(projects.deadline)],
      });

      res.json(upcomingProjects);
    } catch (error) {
      console.error("Error fetching upcoming projects:", error);
      res.status(500).json({ message: "Failed to fetch upcoming projects" });
    }
  });

  app.get('/api/projects/completed', isAuthenticated, async (req, res) => {
    try {
      const completedProjects = await db.query.projects.findMany({
        where: and(
          eq(projects.completed, true),
          sql`${projects.completedAt} IS NOT NULL`,
          sql`${projects.confirmedCompletedAt} IS NULL`
        ),
        with: {
          tasks: true,
          createdBy: true,
          members: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (projects, { asc }) => [asc(projects.completedAt)],
      });

      res.json(completedProjects);
    } catch (error) {
      console.error("Error fetching completed projects:", error);
      res.status(500).json({ message: "Failed to fetch completed projects" });
    }
  });

  app.patch('/api/projects/:id/confirm-completion', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      const project = await db.query.projects.findFirst({
        where: eq(projects.id, id),
      });

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const updatedProject = await db.update(projects)
        .set({ confirmedCompletedAt: new Date(), updatedAt: new Date() })
        .where(eq(projects.id, id))
        .returning();

      res.json(updatedProject[0]);
    } catch (error) {
      console.error("Error confirming project completion:", error);
      res.status(500).json({ message: "Failed to confirm project completion" });
    }
  });

  app.get('/api/projects/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const project = await db.query.projects.findFirst({
        where: eq(projects.id, id),
        with: {
          tasks: {
            with: {
              owner: true,
              approver: true,
            },
          },
          createdBy: true,
          members: {
            with: {
              user: true,
            },
          },
        },
      });

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.post('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const payload = {
        ...req.body,
        deadline: req.body.deadline ? new Date(req.body.deadline) : null,
        createdById: userId,
      };
      const data = insertProjectSchema.parse(payload);
      const project = await storage.createProject(data);
      res.json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(400).json({ message: "Failed to create project" });
    }
  });

  app.patch('/api/projects/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get existing project to check completion status
      const existingProject = await db.query.projects.findFirst({
        where: eq(projects.id, id),
      });

      if (!existingProject) {
        return res.status(404).json({ message: "Project not found" });
      }

      const payload = {
        ...req.body,
        deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
      };
      // Parse the request body but exclude completed/completedAt from validation
      const { completed, ...restPayload } = payload;
      const data = insertProjectSchema.partial().parse(restPayload);

      // Build the update data with completion fields handled separately
      let updateData: any = { ...data };
      
      // Set completedAt when project is marked as completed
      if (completed === true && !existingProject.completed) {
        updateData.completed = true;
        updateData.completedAt = new Date();
      } else if (completed === false && existingProject.completed) {
        // Clear completedAt and confirmedCompletedAt if project is uncompleted
        updateData.completed = false;
        updateData.completedAt = null;
        updateData.confirmedCompletedAt = null;
      } else if (completed !== undefined) {
        updateData.completed = completed;
      }

      const project = await storage.updateProject(id, updateData);

      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(400).json({ message: "Failed to update project" });
    }
  });

  app.delete('/api/projects/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteProject(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Project Members routes
  app.post('/api/projects/:id/members', isAuthenticated, async (req: any, res) => {
    try {
      const { id: projectId } = req.params;
      const { userIds } = req.body;

      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({ message: "userIds must be a non-empty array" });
      }

      // Verify project exists
      const project = await db.query.projects.findFirst({
        where: eq(projects.id, projectId),
      });

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Use transaction for atomic insertion
      const addedMembers = await db.transaction(async (tx) => {
        const results = [];
        
        for (const userId of userIds) {
          // Verify user exists
          const user = await tx.query.users.findFirst({
            where: eq(users.id, userId),
          });

          if (!user) {
            throw new Error(`User ${userId} not found`);
          }

          // Insert with onConflictDoNothing to handle duplicates gracefully
          const inserted = await tx.insert(projectMembers)
            .values({ projectId, userId })
            .onConflictDoNothing()
            .returning();

          if (inserted.length > 0) {
            results.push(inserted[0]);
          }
        }

        return results;
      });

      res.json({ success: true, addedCount: addedMembers.length, members: addedMembers });
    } catch (error: any) {
      console.error("Error adding project members:", error);
      if (error.message?.includes("not found")) {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to add project members" });
    }
  });

  app.delete('/api/projects/:id/members/:userId', isAuthenticated, async (req, res) => {
    try {
      const { id: projectId, userId } = req.params;

      await db.delete(projectMembers)
        .where(and(
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, userId)
        ));

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing project member:", error);
      res.status(500).json({ message: "Failed to remove project member" });
    }
  });

  // Project Requests routes
  app.get('/api/project-requests', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const isAdmin = req.user.isAdmin;

      // Admins see all pending requests, users see only their own
      const requests = await db.query.projectRequests.findMany({
        where: isAdmin ? eq(projectRequests.status, 'pending') : eq(projectRequests.requestedById, userId),
        with: {
          requestedBy: true,
          approvedBy: true,
          project: true,
        },
        orderBy: (projectRequests, { desc }) => [desc(projectRequests.createdAt)],
      });

      res.json(requests);
    } catch (error) {
      console.error("Error fetching project requests:", error);
      res.status(500).json({ message: "Failed to fetch project requests" });
    }
  });

  app.post('/api/project-requests', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const parsedData = insertProjectRequestSchema.parse(req.body);

      const request = await db.insert(projectRequests).values({
        ...parsedData,
        requestedById: userId,
      }).returning();
      res.json(request[0]);
    } catch (error) {
      console.error("Error creating project request:", error);
      res.status(400).json({ message: "Failed to create project request" });
    }
  });

  app.patch('/api/project-requests/:id/approve', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { projectTitle, projectDescription, projectDeadline, memberIds } = req.body;

      // Get the request
      const request = await db.query.projectRequests.findFirst({
        where: eq(projectRequests.id, id),
      });

      if (!request) {
        return res.status(404).json({ message: "Project request not found" });
      }

      if (request.status !== 'pending') {
        return res.status(400).json({ message: "Request has already been processed" });
      }

      // Create the project in a transaction
      const result = await db.transaction(async (tx) => {
        // Create the project
        const projectData = insertProjectSchema.parse({
          title: projectTitle || request.projectName,
          description: projectDescription || request.description,
          deadline: projectDeadline ? new Date(projectDeadline) : null,
          createdById: userId,
        });

        const [project] = await tx.insert(projects).values(projectData).returning();

        // Add members if any were selected
        if (memberIds && memberIds.length > 0) {
          for (const memberId of memberIds) {
            await tx.insert(projectMembers)
              .values({ projectId: project.id, userId: memberId })
              .onConflictDoNothing();
          }
        }

        // Update the request status
        const [updatedRequest] = await tx.update(projectRequests)
          .set({
            status: 'approved',
            approvedById: userId,
            approvedAt: new Date(),
            projectId: project.id,
          })
          .where(eq(projectRequests.id, id))
          .returning();

        return { project, request: updatedRequest };
      });

      res.json(result);
    } catch (error) {
      console.error("Error approving project request:", error);
      res.status(500).json({ message: "Failed to approve project request" });
    }
  });

  app.patch('/api/project-requests/:id/reject', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { notes } = req.body;

      const request = await db.query.projectRequests.findFirst({
        where: eq(projectRequests.id, id),
      });

      if (!request) {
        return res.status(404).json({ message: "Project request not found" });
      }

      if (request.status !== 'pending') {
        return res.status(400).json({ message: "Request has already been processed" });
      }

      const [updatedRequest] = await db.update(projectRequests)
        .set({
          status: 'rejected',
          approvedById: userId,
          approvedAt: new Date(),
          notes: notes || null,
        })
        .where(eq(projectRequests.id, id))
        .returning();

      res.json(updatedRequest);
    } catch (error) {
      console.error("Error rejecting project request:", error);
      res.status(500).json({ message: "Failed to reject project request" });
    }
  });

  app.get('/api/tasks', isAuthenticated, async (req, res) => {
    try {
      const allTasks = await db.query.tasks.findMany({
        with: {
          project: true,
          owner: true,
          approver: true,
          createdBy: true,
          assignees: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (tasks, { desc }) => [desc(tasks.createdAt)],
      });
      res.json(allTasks);
    } catch (error) {
      console.error("Error fetching all tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.get('/api/tasks/my', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      
      // Get task IDs where user is an assignee
      const myTaskAssignments = await db.query.taskAssignees.findMany({
        where: eq(taskAssignees.userId, userId),
        columns: { taskId: true },
      });
      
      const assignedTaskIds = myTaskAssignments.map(a => a.taskId);
      
      // Get all tasks where user is owner, approver, or assignee
      const myTasks = await db.query.tasks.findMany({
        where: or(
          eq(tasks.ownerId, userId),
          eq(tasks.approverId, userId),
          assignedTaskIds.length > 0 ? inArray(tasks.id, assignedTaskIds) : sql`false`
        ),
        with: {
          project: true,
          owner: true,
          approver: true,
          createdBy: true,
          assignees: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (tasks, { desc }) => [desc(tasks.createdAt)],
      });
      
      res.json(myTasks);
    } catch (error) {
      console.error("Error fetching my tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  // GET upcoming tasks (tasks with deadlines in the future, not completed, ordered by deadline)
  app.get('/api/tasks/upcoming', isAuthenticated, async (req, res) => {
    try {
      const now = new Date();
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(now.getDate() + 30);

      const upcomingTasks = await db.query.tasks.findMany({
        where: and(
          eq(tasks.completed, false),
          gte(tasks.deadline, now),
          lte(tasks.deadline, thirtyDaysFromNow)
        ),
        with: {
          project: true,
          owner: true,
          approver: true,
          createdBy: true,
          assignees: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (tasks, { asc }) => [asc(tasks.deadline)],
      });

      res.json(upcomingTasks);
    } catch (error) {
      console.error("Error fetching upcoming tasks:", error);
      res.status(500).json({ message: "Failed to fetch upcoming tasks" });
    }
  });

  app.get('/api/tasks/completed', isAuthenticated, async (req, res) => {
    try {
      const completedTasks = await db.query.tasks.findMany({
        where: and(
          eq(tasks.completed, true),
          sql`${tasks.completedAt} IS NOT NULL`,
          sql`${tasks.confirmedCompletedAt} IS NULL`
        ),
        with: {
          project: true,
          owner: true,
          approver: true,
          createdBy: true,
          assignees: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (tasks, { asc }) => [asc(tasks.completedAt)],
      });

      res.json(completedTasks);
    } catch (error) {
      console.error("Error fetching completed tasks:", error);
      res.status(500).json({ message: "Failed to fetch completed tasks" });
    }
  });

  app.patch('/api/tasks/:id/confirm-completion', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      const task = await db.query.tasks.findFirst({
        where: eq(tasks.id, id),
      });

      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      const updatedTask = await db.update(tasks)
        .set({ confirmedCompletedAt: new Date(), updatedAt: new Date() })
        .where(eq(tasks.id, id))
        .returning();

      res.json(updatedTask[0]);
    } catch (error) {
      console.error("Error confirming task completion:", error);
      res.status(500).json({ message: "Failed to confirm task completion" });
    }
  });

  app.post('/api/tasks', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const payload = {
        ...req.body,
        assigneeIds: req.body.assigneeIds || [],
        createdById: userId,
        deadline: req.body.deadline ? new Date(req.body.deadline) : null,
      };
      const validatedData = insertTaskSchema.parse(payload);
      const { assigneeIds, ...taskData } = validatedData;
      
      // ownerId and approverId are already in taskData from the validated schema
      const finalTaskData: any = taskData;

      // CRITICAL: Validate that ownerId and approverId are real user IDs (not invitation IDs)
      // Owner/Approver require confirmed accounts, only assignees can be invited users
      if (finalTaskData.ownerId && finalTaskData.ownerId.startsWith('invitation-')) {
        return res.status(400).json({ 
          message: "Owner must be a confirmed user. Invited users cannot be set as task owners." 
        });
      }
      
      if (finalTaskData.approverId && finalTaskData.approverId.startsWith('invitation-')) {
        return res.status(400).json({ 
          message: "Approver must be a confirmed user. Invited users cannot be set as approvers." 
        });
      }

      // Verify owner exists in users table
      const ownerExists = await db.query.users.findFirst({
        where: eq(users.id, finalTaskData.ownerId),
      });
      
      if (!ownerExists) {
        return res.status(400).json({ 
          message: `Owner with ID ${finalTaskData.ownerId} not found in users.` 
        });
      }

      // Verify approver exists if provided
      if (finalTaskData.approverId) {
        const approverExists = await db.query.users.findFirst({
          where: eq(users.id, finalTaskData.approverId),
        });
        
        if (!approverExists) {
          return res.status(400).json({ 
            message: `Approver with ID ${finalTaskData.approverId} not found in users.` 
          });
        }
      }

      // Use transaction with retry to create task and assignees atomically
      // Retry logic to handle concurrent inserts with unique constraint on (projectId, projectTaskNumber)
      let task;
      let retries = 3;
      
      while (retries > 0) {
        try {
          task = await db.transaction(async (tx) => {
            // Lock the project's tasks to prevent race conditions when calculating next task number
            // Use SELECT FOR UPDATE to lock the max row during calculation
            const maxTaskInProject = await tx.query.tasks.findFirst({
              where: eq(tasks.projectId, finalTaskData.projectId),
              orderBy: (tasks, { desc }) => [desc(tasks.projectTaskNumber)],
              // Note: Drizzle doesn't expose FOR UPDATE directly in query builder,
              // but the unique index will catch conflicts and we retry
            });
            
            const projectTaskNumber = (maxTaskInProject?.projectTaskNumber || 0) + 1;
            
            // Create task directly in transaction (not via storage)
            const [createdTask] = await tx.insert(tasks)
              .values({
                ...finalTaskData,
                projectTaskNumber,
              })
              .returning();
        
        // Add assignees
        if (assigneeIds.length > 0) {
          for (const assigneeId of assigneeIds) {
            // Verify user exists
            const user = await tx.query.users.findFirst({
              where: eq(users.id, assigneeId),
            });
            
            if (!user) {
              throw new Error(`User ${assigneeId} not found`);
            }
            
            // Insert assignee with onConflictDoNothing to handle duplicates gracefully
            await tx.insert(taskAssignees)
              .values({ taskId: createdTask.id, userId: assigneeId })
              .onConflictDoNothing();
          }
        }
        
        // Return task with owner, approver and assignees populated
        const taskWithAssignees = await tx.query.tasks.findFirst({
          where: eq(tasks.id, createdTask.id),
          with: {
            project: true,
            owner: true,
            approver: true,
            createdBy: true,
            assignees: {
              with: {
                user: true,
              },
            },
          },
        });
        
        return taskWithAssignees;
          });
          
          // If successful, break out of retry loop
          break;
        } catch (error: any) {
          retries--;
          
          // Check if error is due to unique constraint violation (concurrent insert)
          if (error.code === '23505' && retries > 0) {
            // Retry after a small delay
            await new Promise(resolve => setTimeout(resolve, 50 * (3 - retries)));
            continue;
          }
          
          // If not a unique constraint error or out of retries, throw
          throw error;
        }
      }
      
      if (!task) {
        throw new Error("Failed to create task after retries");
      }

      // Send email notification to all users involved in the task (async, non-blocking)
      sendNewTaskNotification(task.id).catch(error => {
        console.error(`[Task Creation] Failed to send email notification: ${error}`);
      });

      res.status(201).json(task);
    } catch (error: any) {
      console.error("Error creating task:", error);
      if (error.message?.includes("not found")) {
        return res.status(404).json({ message: error.message });
      }
      res.status(400).json({ message: "Failed to create task" });
    }
  });

  app.patch('/api/tasks/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      const existingTask = await db.query.tasks.findFirst({
        where: eq(tasks.id, id),
      });
      
      if (!existingTask) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      const payload = {
        ...req.body,
        assigneeIds: req.body.assigneeIds,
        deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
      };
      // Extract completed field and confirmedHours before parsing
      const { completed, confirmedHours, ...restPayload } = payload;
      const validatedData = insertTaskSchema.partial().parse(restPayload);
      const { assigneeIds, ...taskData } = validatedData;

      // AUTHORIZATION: Only task owner or admin can mark task as completed
      if (completed === true && !existingTask.completed) {
        if (existingTask.ownerId !== req.user.id && !req.user.isAdmin) {
          return res.status(403).json({ 
            message: "Solo il proprietario del task o un admin può chiuderlo" 
          });
        }
        
        // Require confirmedHours when completing a task
        if (!confirmedHours || parseFloat(confirmedHours) <= 0) {
          return res.status(400).json({ 
            message: "Le ore confermate sono obbligatorie per chiudere il task" 
          });
        }
      }

      // AUTHORIZATION: Only admin can update confirmedHours on already completed tasks
      const isUpdatingHoursOnCompletedTask = existingTask.completed && confirmedHours !== undefined;
      if (isUpdatingHoursOnCompletedTask && !req.user.isAdmin) {
        return res.status(403).json({ 
          message: "Solo un admin può modificare le ore di un task già completato" 
        });
      }

      // Use transaction to update task and assignees atomically
      const task = await db.transaction(async (tx) => {
        // ownerId and approverId are already in taskData from the validated schema
        let finalTaskData: any = { ...taskData };

        // Set completedAt and confirmedHours when task is marked as completed
        if (completed === true && !existingTask.completed) {
          finalTaskData.completed = true;
          finalTaskData.completedAt = new Date();
          finalTaskData.confirmedHours = confirmedHours.toString();
        } else if (completed === false && existingTask.completed) {
          // Clear completedAt and confirmedHours if task is uncompleted
          finalTaskData.completed = false;
          finalTaskData.completedAt = null;
          finalTaskData.confirmedHours = null;
        } else if (completed !== undefined) {
          finalTaskData.completed = completed;
        }

        // Allow updating confirmedHours on already completed tasks (admin only)
        if (isUpdatingHoursOnCompletedTask && parseFloat(confirmedHours) > 0) {
          finalTaskData.confirmedHours = confirmedHours.toString();
        }

        // Update task directly in transaction (not via storage)
        await tx.update(tasks)
          .set(finalTaskData)
          .where(eq(tasks.id, id));
        
        // Update assignees if provided
        if (assigneeIds !== undefined) {
          // Get existing assignees
          const existingAssignees = await tx.query.taskAssignees.findMany({
            where: eq(taskAssignees.taskId, id),
          });
          
          const existingUserIds = existingAssignees.map(a => a.userId);
          const newUserIds = assigneeIds;
          
          // Remove assignees not in new list
          const toRemove = existingUserIds.filter(uid => !newUserIds.includes(uid));
          for (const userIdToRemove of toRemove) {
            await tx.delete(taskAssignees)
              .where(and(
                eq(taskAssignees.taskId, id),
                eq(taskAssignees.userId, userIdToRemove)
              ));
          }
          
          // Add new assignees
          const toAdd = newUserIds.filter(uid => !existingUserIds.includes(uid));
          for (const userIdToAdd of toAdd) {
            // Verify user exists
            const user = await tx.query.users.findFirst({
              where: eq(users.id, userIdToAdd),
            });
            
            if (!user) {
              throw new Error(`User ${userIdToAdd} not found`);
            }
            
            // Insert assignee with onConflictDoNothing to handle duplicates gracefully
            await tx.insert(taskAssignees)
              .values({ taskId: id, userId: userIdToAdd })
              .onConflictDoNothing();
          }
        }
        
        // Return task with owner, approver and assignees populated
        const taskWithAssignees = await tx.query.tasks.findFirst({
          where: eq(tasks.id, id),
          with: {
            project: true,
            owner: true,
            approver: true,
            createdBy: true,
            assignees: {
              with: {
                user: true,
              },
            },
          },
        });
        
        return taskWithAssignees;
      });

      // Gamification: Award points and check badges when task is completed for the first time
      if (completed === true && !existingTask.completed && task) {
        // Award points to task owner (fire-and-forget, don't block response)
        const ownerId = task.ownerId;
        const completedAt = task.completedAt || new Date();
        const deadline = task.deadline;

        awardPointsForTask(ownerId, id, completedAt, deadline)
          .then(({ points, daysFromDeadline }) => {
            console.log(`[Gamification] Awarded ${points} points to user ${ownerId} for task ${id} (days from deadline: ${daysFromDeadline})`);
            // Check and award badges after scoring
            return checkAndAwardBadges(ownerId);
          })
          .then(() => {
            console.log(`[Gamification] Badge check completed for user ${ownerId}`);
          })
          .catch((error) => {
            console.error(`[Gamification] Error processing gamification for task ${id}:`, error);
          });
      }

      // Finalize cost summary if task was just completed for the first time
      if (task && task.completed === true && !existingTask.completedAt) {
        try {
          const summary = await finalizeTaskCost(storage, id);
          console.log(`Cost finalized for task ${id}: ${summary.totalHours}h, ${summary.totalCost}€`);
        } catch (err: any) {
          console.error(`Failed to finalize cost for task ${id}:`, err.message);
          // Don't fail task completion if cost calculation fails
        }
      }

      // Recalculate cost summary if confirmedHours was updated on an already completed task
      if (isUpdatingHoursOnCompletedTask && parseFloat(confirmedHours) > 0) {
        try {
          const summary = await finalizeTaskCost(storage, id);
          console.log(`Cost recalculated for task ${id}: ${summary.totalHours}h, ${summary.totalCost}€`);
        } catch (err: any) {
          console.error(`Failed to recalculate cost for task ${id}:`, err.message);
          // Don't fail if cost calculation fails
        }
      }

      res.json(task);
    } catch (error: any) {
      console.error("Error updating task:", error);
      if (error.message?.includes("not found")) {
        return res.status(404).json({ message: error.message });
      }
      res.status(400).json({ message: "Failed to update task" });
    }
  });

  app.delete('/api/tasks/:id', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      const existingTask = await db.query.tasks.findFirst({
        where: eq(tasks.id, id),
      });
      
      if (!existingTask) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      await storage.deleteTask(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Authorization helper functions for time entries
  function isUserAuthorizedForTask(user: User, task: any): boolean {
    // Admin can access any task
    if (user.isAdmin) return true;
    
    // Task owner
    if (task.ownerId === user.id) return true;
    
    // Task approver
    if (task.approverId === user.id) return true;
    
    // Task assignees (check if user.id is in assignees array)
    if (task.assignees) {
      // Handle both array of user IDs and array of assignee objects
      const isAssignee = task.assignees.some((a: any) => 
        typeof a === 'string' ? a === user.id : a.userId === user.id
      );
      if (isAssignee) return true;
    }
    
    return false;
  }

  function isUserAuthorizedForEntry(user: User, entry: TaskTimeEntry): boolean {
    // Admin can modify any entry
    if (user.isAdmin) return true;
    
    // Entry creator
    if (entry.loggedById === user.id) return true;
    
    return false;
  }

  // Task Time Entries Routes
  const costService = createTaskCostService(storage);

  // GET /api/tasks/:id/suggested-hours - Get suggested hours for task completion (sum of time entries)
  app.get('/api/tasks/:id/suggested-hours', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      // Verify task exists
      const task = await db.query.tasks.findFirst({
        where: eq(tasks.id, id),
      });
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      // AUTHORIZATION: Only owner or admin can close task
      if (task.ownerId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ 
          message: "Solo il proprietario del task o un admin può chiuderlo" 
        });
      }
      
      // Calculate suggested hours (sum of time entries)
      const entries = await storage.getTaskTimeEntries(id);
      const suggestedHours = entries.reduce((sum, entry) => sum + parseFloat(entry.hours), 0);
      
      return res.status(200).json({ 
        suggestedHours,
        entryCount: entries.length 
      });
    } catch (error: any) {
      console.error("Error calculating suggested hours:", error);
      return res.status(500).json({ message: "Failed to calculate suggested hours" });
    }
  });

  // GET /api/tasks/:taskId/time-entries - List all time entries for a task
  app.get('/api/tasks/:taskId/time-entries', isAuthenticated, async (req: any, res) => {
    try {
      const { taskId } = req.params;
      
      // Fetch task with assignees relation for membership check
      const task = await db.query.tasks.findFirst({
        where: eq(tasks.id, taskId),
        with: {
          assignees: true,
        },
      });
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      // AUTHORIZATION: Verify user can view time entries for this task
      if (!isUserAuthorizedForTask(req.user, task)) {
        return res.status(403).json({ 
          message: "You are not authorized to view time entries for this task. You must be assigned to the task." 
        });
      }
      
      // Fetch and return time entries
      const entries = await storage.getTaskTimeEntries(taskId);
      return res.status(200).json(entries);
    } catch (error: any) {
      console.error("Error fetching time entries:", error);
      return res.status(500).json({ message: "Failed to fetch time entries" });
    }
  });

  // POST /api/tasks/:taskId/time-entries - Create new time entry
  app.post('/api/tasks/:taskId/time-entries', isAuthenticated, async (req: any, res) => {
    try {
      const { taskId } = req.params;
      
      // Validate task exists and fetch with assignees
      const task = await db.query.tasks.findFirst({
        where: eq(tasks.id, taskId),
        with: {
          assignees: true,
        },
      });
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // AUTHORIZATION: Verify user can log time on this task
      if (!isUserAuthorizedForTask(req.user, task)) {
        return res.status(403).json({ 
          message: "You are not authorized to log time on this task. You must be assigned to the task." 
        });
      }
      
      // Validate ONLY user-provided fields using secure input schema
      let input;
      try {
        input = createTimeEntryInputSchema.parse(req.body);
      } catch (error: any) {
        return res.status(400).json({ message: error.errors?.[0]?.message || "Invalid request data" });
      }
      
      // Validate workDate <= today
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (input.workDate > today) {
        return res.status(400).json({ message: "Work date cannot be in the future" });
      }
      
      // Fetch hourly rate (server-controlled)
      const rateRecord = await storage.getCurrentHourlyRate(req.user.id, input.workDate);
      if (!rateRecord) {
        return res.status(400).json({ 
          message: `No hourly rate defined for ${req.user.firstName} ${req.user.lastName} on ${input.workDate.toISOString().split('T')[0]}` 
        });
      }
      
      // Calculate cost (server-controlled)
      const hourlyRate = parseFloat(rateRecord.hourlyRate);
      const cost = input.hours * hourlyRate;
      
      // Build complete entry with ALL server-side fields
      const entryData: InsertTaskTimeEntry = {
        taskId,
        userId: req.user.id,
        userName: `${req.user.firstName} ${req.user.lastName}`,
        hours: input.hours,
        workDate: input.workDate,
        notes: input.notes,
        source: "manual",
        hourlyRateApplied: rateRecord.hourlyRate,
        cost: cost.toString(),
        loggedById: req.user.id,
      };
      
      // Validate absence conflict
      try {
        await costService.assertNoAbsenceConflict(entryData);
      } catch (error: any) {
        return res.status(400).json({ message: error.message });
      }
      
      // Create time entry
      const createdEntry = await storage.createTaskTimeEntry(entryData);
      res.status(201).json(createdEntry);
    } catch (error: any) {
      console.error("Error creating task time entry:", error);
      res.status(500).json({ message: "Failed to create time entry" });
    }
  });

  // PATCH /api/tasks/:taskId/time-entries/:id - Update existing time entry
  app.patch('/api/tasks/:taskId/time-entries/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { taskId, id } = req.params;
      
      // Validate task exists
      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      // Validate ONLY user-provided fields using secure input schema
      let input;
      try {
        input = updateTimeEntryInputSchema.parse(req.body);
      } catch (error: any) {
        return res.status(400).json({ message: error.errors?.[0]?.message || "Invalid request data" });
      }
      
      // Fetch existing entry
      const existing = await storage.getTaskTimeEntry(id);
      if (!existing) {
        return res.status(404).json({ message: "Time entry not found" });
      }
      
      // SECURITY: Verify entry belongs to this task
      if (existing.taskId !== taskId) {
        return res.status(403).json({ message: "Time entry does not belong to this task" });
      }

      // AUTHORIZATION: Verify user can modify this entry
      if (!isUserAuthorizedForEntry(req.user, existing)) {
        return res.status(403).json({ 
          message: "You can only edit your own time entries unless you are an admin." 
        });
      }
      
      // SECURITY: Strict whitelist - explicitly assign ONLY allowed fields (never spread)
      let updates: Partial<InsertTaskTimeEntry> = {};
      
      // Only copy validated user inputs (never spread req.body or input)
      if (input.hours !== undefined) updates.hours = input.hours;
      if (input.workDate !== undefined) updates.workDate = input.workDate;
      if (input.notes !== undefined) updates.notes = input.notes;
      
      // If workDate or hours changed, recalculate cost and revalidate
      if (input.workDate !== undefined || input.hours !== undefined) {
        const workDate = input.workDate || existing.workDate;
        const hours = input.hours ?? parseFloat(existing.hours);
        
        // Validate workDate <= today
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        if (workDate > today) {
          return res.status(400).json({ message: "Work date cannot be in the future" });
        }
        
        // Fetch rate for workDate (server-controlled)
        const rateRecord = await storage.getCurrentHourlyRate(existing.userId!, workDate);
        if (!rateRecord) {
          return res.status(400).json({ message: "No hourly rate defined for this date" });
        }
        
        // Recalculate cost (server-controlled)
        const hourlyRate = parseFloat(rateRecord.hourlyRate);
        const cost = hours * hourlyRate;
        
        // Add server-controlled fields to updates
        updates.hourlyRateApplied = rateRecord.hourlyRate;
        updates.cost = cost.toString();
        
        // Revalidate absence if workDate changed
        if (input.workDate !== undefined) {
          const entryDataForValidation = {
            userId: existing.userId!,
            userName: existing.userName!,
            workDate,
            hours,
            notes: input.notes !== undefined ? input.notes : existing.notes,
            source: existing.source,
            taskId: existing.taskId,
            hourlyRateApplied: rateRecord.hourlyRate,
            cost: cost.toString(),
            loggedById: existing.loggedById!,
          };
          
          try {
            await costService.assertNoAbsenceConflict(entryDataForValidation);
          } catch (error: any) {
            return res.status(400).json({ message: error.message });
          }
        }
      }
      
      // Update time entry
      const updated = await storage.updateTaskTimeEntry(id, updates);
      
      if (!updated) {
        return res.status(404).json({ message: "Time entry not found" });
      }
      
      res.status(200).json(updated);
    } catch (error: any) {
      console.error("Error updating task time entry:", error);
      res.status(500).json({ message: "Failed to update time entry" });
    }
  });

  // DELETE /api/tasks/:taskId/time-entries/:id - Delete time entry
  app.delete('/api/tasks/:taskId/time-entries/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { taskId, id } = req.params;
      
      // Validate task exists
      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      // SECURITY: Fetch entry and verify it belongs to this task
      const entry = await storage.getTaskTimeEntry(id);
      if (!entry) {
        return res.status(404).json({ message: "Time entry not found" });
      }
      
      if (entry.taskId !== taskId) {
        return res.status(403).json({ message: "Time entry does not belong to this task" });
      }

      // AUTHORIZATION: Verify user can delete this entry
      if (!isUserAuthorizedForEntry(req.user, entry)) {
        return res.status(403).json({ 
          message: "You can only delete your own time entries unless you are an admin." 
        });
      }
      
      // Delete time entry
      await storage.deleteTaskTimeEntry(id);
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting task time entry:", error);
      res.status(500).json({ message: "Failed to delete time entry" });
    }
  });

  // Helper function to generate unique 4-digit code
  async function generateUniqueAccessCode(): Promise<string> {
    const MAX_ATTEMPTS = 100;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const code = Math.floor(1000 + Math.random() * 9000).toString();
      const existing = await db.query.invitations.findFirst({
        where: eq(invitations.accessCode, code),
      });
      if (!existing) {
        return code;
      }
    }
    throw new Error('Failed to generate unique access code');
  }

  // New Admin Invite Management API
  app.post('/api/admin/invites', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const token = randomBytes(32).toString('hex');
      const accessCode = await generateUniqueAccessCode();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days
      
      const { email, maxUses, firstName, lastName } = req.body;
      
      if (!firstName || !lastName) {
        return res.status(400).json({ message: "Nome e cognome sono obbligatori" });
      }
      
      const [invitation] = await db.insert(invitations).values({
        token,
        accessCode,
        firstName,
        lastName,
        email: email || null,
        maxUses: maxUses || 1,
        uses: 0,
        createdById: req.user!.id,
        expiresAt,
      }).returning();
      
      // Generate full invite URL
      const inviteUrl = `${req.protocol}://${req.get('host')}/invite/${token}`;
      
      res.json({
        ...invitation,
        inviteUrl,
      });
    } catch (error) {
      console.error("Error creating invitation:", error);
      res.status(500).json({ message: "Failed to create invitation" });
    }
  });
  
  app.get('/api/admin/invites', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const allInvitations = await db.query.invitations.findMany({
        with: {
          createdBy: {
            columns: {
              id: true,
              username: true,
              email: true,
            },
          },
          usedBy: {
            columns: {
              id: true,
              username: true,
              email: true,
            },
          },
        },
        orderBy: (invitations, { desc }) => [desc(invitations.createdAt)],
      });
      
      // Add invite URLs to each invitation
      const invitationsWithUrls = allInvitations.map(inv => ({
        ...inv,
        inviteUrl: `${req.protocol}://${req.get('host')}/register?token=${inv.token}`,
        isExpired: new Date(inv.expiresAt) < new Date(),
        isFullyUsed: inv.uses >= (inv.maxUses || 1),
      }));
      
      res.json(invitationsWithUrls);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ message: "Failed to fetch invitations" });
    }
  });
  
  app.delete('/api/admin/invites/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      const invitation = await db.query.invitations.findFirst({
        where: eq(invitations.id, id),
      });
      
      if (!invitation) {
        return res.status(404).json({ message: "Invitation not found" });
      }
      
      await db.delete(invitations).where(eq(invitations.id, id));
      
      res.json({ success: true, message: "Invitation deleted" });
    } catch (error) {
      console.error("Error deleting invitation:", error);
      res.status(500).json({ message: "Failed to delete invitation" });
    }
  });

  // Legacy Invitations endpoints (to be removed)
  app.post('/api/invitations', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const token = randomBytes(32).toString('hex');
      const accessCode = await generateUniqueAccessCode();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

      const { email, firstName, lastName } = req.body;
      
      if (!firstName || !lastName) {
        return res.status(400).json({ message: "Nome e cognome sono obbligatori" });
      }

      const payload = {
        token,
        accessCode,
        firstName,
        lastName,
        email: email || null,
        createdById: userId,
        expiresAt,
        usedAt: null,
        usedById: null,
      };

      const data = insertInvitationSchema.parse(payload);
      const invitation = await db.insert(invitations).values(data).returning();
      
      res.json(invitation[0]);
    } catch (error) {
      console.error("Error creating invitation:", error);
      res.status(400).json({ message: "Failed to create invitation" });
    }
  });

  app.get('/api/invitations', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const allInvitations = await db.query.invitations.findMany({
        with: {
          createdBy: true,
          usedBy: true,
        },
        orderBy: (invitations, { desc }) => [desc(invitations.createdAt)],
      });
      res.json(allInvitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ message: "Failed to fetch invitations" });
    }
  });

  app.get('/api/invitations/validate/:token', async (req, res) => {
    try {
      const { token } = req.params;
      const invitation = await db.query.invitations.findFirst({
        where: eq(invitations.token, token),
      });

      if (!invitation) {
        return res.status(404).json({ valid: false, message: "Invitation not found" });
      }

      if (invitation.usedAt) {
        return res.status(400).json({ valid: false, message: "Invitation already used" });
      }

      if (new Date() > new Date(invitation.expiresAt)) {
        return res.status(400).json({ valid: false, message: "Invitation expired" });
      }

      // SECURITY: Do NOT expose accessCode - it must be shared separately by admin
      res.json({ 
        valid: true, 
        invitation: {
          id: invitation.id,
          token: invitation.token,
          firstName: invitation.firstName,
          lastName: invitation.lastName,
          // accessCode intentionally omitted for security
          expiresAt: invitation.expiresAt,
          createdAt: invitation.createdAt,
        }
      });
    } catch (error) {
      console.error("Error validating invitation:", error);
      res.status(500).json({ message: "Failed to validate invitation" });
    }
  });

  app.post('/api/invitations/accept/:token', isAuthenticated, async (req: any, res) => {
    try {
      const { token } = req.params;
      const userId = req.user.id;
      
      const invitation = await db.query.invitations.findFirst({
        where: eq(invitations.token, token),
      });

      if (!invitation) {
        return res.status(404).json({ message: "Invitation not found" });
      }

      if (invitation.usedAt) {
        return res.status(400).json({ message: "Invitation already used" });
      }

      if (new Date() > new Date(invitation.expiresAt)) {
        return res.status(400).json({ message: "Invitation expired" });
      }

      await db.update(invitations)
        .set({ usedAt: new Date(), usedById: userId })
        .where(eq(invitations.token, token));

      res.json({ success: true });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ message: "Failed to accept invitation" });
    }
  });

  // Events endpoints (public - no registration data)
  app.get('/api/events', async (req, res) => {
    try {
      const eventsList = await db.query.events.findMany({
        with: {
          createdBy: true,
          registrations: {
            orderBy: (registrations, { asc }) => [asc(registrations.firstName)],
          },
        },
        orderBy: (events, { asc }) => [asc(events.eventDate)],
      });
      res.json(eventsList);
    } catch (error) {
      console.error("Error fetching events:", error);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  app.post('/api/events', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const data = insertEventSchema.parse({
        ...req.body,
        createdById: userId,
      });
      
      const event = await db.insert(events).values(data).returning();
      res.json(event[0]);
    } catch (error) {
      console.error("Error creating event:", error);
      res.status(400).json({ message: "Failed to create event" });
    }
  });

  app.put('/api/events/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      // Check if event exists and get current event
      const existingEvent = await db.query.events.findFirst({
        where: eq(events.id, id),
      });
      
      if (!existingEvent) {
        return res.status(404).json({ message: "Event not found" });
      }
      
      const data = insertEventSchema.partial().parse(req.body);
      
      const event = await db.update(events)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(events.id, id))
        .returning();
      
      res.json(event[0]);
    } catch (error) {
      console.error("Error updating event:", error);
      res.status(400).json({ message: "Failed to update event" });
    }
  });

  app.delete('/api/events/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      // Check if event exists and get current event
      const existingEvent = await db.query.events.findFirst({
        where: eq(events.id, id),
      });
      
      if (!existingEvent) {
        return res.status(404).json({ message: "Event not found" });
      }
      
      await db.delete(events).where(eq(events.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting event:", error);
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  app.get('/api/events/:id/registrations', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const registrationsList = await db.query.registrations.findMany({
        where: eq(registrations.eventId, id),
        orderBy: (registrations, { desc }) => [desc(registrations.registeredAt)],
      });
      res.json(registrationsList);
    } catch (error) {
      console.error("Error fetching registrations:", error);
      res.status(500).json({ message: "Failed to fetch registrations" });
    }
  });

  // Registrations endpoints (public)
  app.post('/api/registrations', async (req, res) => {
    try {
      const data = insertRegistrationSchema.parse(req.body);
      const registration = await db.insert(registrations).values(data).returning();
      res.json(registration[0]);
    } catch (error) {
      console.error("Error creating registration:", error);
      res.status(400).json({ message: "Failed to create registration" });
    }
  });

  // GET upcoming event registrations (for sidebar)
  app.get('/api/registrations/upcoming', isAuthenticated, async (req, res) => {
    try {
      const now = new Date();
      
      // Get all upcoming events with their registrations
      const upcomingEvents = await db.query.events.findMany({
        where: gte(events.eventDate, now),
        with: {
          registrations: true,
        },
        orderBy: (events, { asc }) => [asc(events.eventDate)],
      });
      
      // Flatten registrations with event details
      const upcomingRegistrations = upcomingEvents.flatMap(event => 
        event.registrations.map(reg => ({
          ...reg,
          event: {
            id: event.id,
            title: event.title,
            eventDate: event.eventDate,
            location: event.location,
          }
        }))
      );
      
      // Sort by registration date (most recent first)
      upcomingRegistrations.sort((a, b) => {
        const dateA = a.registeredAt ? new Date(a.registeredAt).getTime() : 0;
        const dateB = b.registeredAt ? new Date(b.registeredAt).getTime() : 0;
        return dateB - dateA;
      });
      
      res.json(upcomingRegistrations);
    } catch (error) {
      console.error("Error fetching upcoming registrations:", error);
      res.status(500).json({ message: "Failed to fetch upcoming registrations" });
    }
  });

  // Recordings endpoints
  // GET all recordings (authenticated users)
  app.get('/api/recordings', isAuthenticated, async (req, res) => {
    try {
      const recordingsList = await db.query.recordings.findMany({
        with: {
          createdBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              username: true,
            },
          },
        },
        orderBy: (recordings, { desc }) => [desc(recordings.recordedAt)],
      });
      res.json(recordingsList);
    } catch (error) {
      console.error("Error fetching recordings:", error);
      res.status(500).json({ message: "Failed to fetch recordings" });
    }
  });

  // GET single recording (authenticated users)
  app.get('/api/recordings/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const recording = await db.query.recordings.findFirst({
        where: eq(recordings.id, id),
        with: {
          createdBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              username: true,
            },
          },
        },
      });
      
      if (!recording) {
        return res.status(404).json({ message: "Recording not found" });
      }
      
      res.json(recording);
    } catch (error) {
      console.error("Error fetching recording:", error);
      res.status(500).json({ message: "Failed to fetch recording" });
    }
  });

  // POST new recording (authenticated users) - upload and process audio
  app.post('/api/recordings', isAuthenticated, upload.single('audio'), async (req: any, res) => {
    const audioFile = req.file;
    
    try {
      // Check if OpenAI is configured
      if (!process.env.OPENAI_API_KEY) {
        if (audioFile) {
          await fs.unlink(audioFile.path).catch(() => {});
        }
        return res.status(503).json({ 
          message: "Recording feature is not available. OpenAI API key is not configured in deployment secrets." 
        });
      }

      if (!audioFile) {
        return res.status(400).json({ message: "Audio file is required" });
      }

      const { title, duration} = req.body;
      const userId = req.user.id;

      if (!title) {
        // Clean up uploaded file
        await fs.unlink(audioFile.path).catch(() => {});
        return res.status(400).json({ message: "Title is required" });
      }

      // Create recording with "processing" status
      const [recording] = await db.insert(recordings).values({
        title,
        duration: parseInt(duration) || 0,
        status: "processing",
        createdById: userId,
      }).returning();

      res.json(recording);

      // Process audio in background (don't await)
      (async () => {
        try {
          console.log(`Processing recording ${recording.id}: ${audioFile.path}`);
          
          // Dynamic import to prevent crash if OPENAI_API_KEY is not set
          const { processRecording } = await import("./openai.js");
          
          // Transcribe and generate summary
          const { transcription, summary, duration: calculatedDuration } = await processRecording(
            audioFile.path,
            title,
            audioFile.originalname  // Pass original filename to determine audio format
          );

          // Update recording with results
          await db.update(recordings)
            .set({
              transcription,
              summary,
              duration: calculatedDuration || parseInt(duration) || 0,
              status: "completed",
              updatedAt: new Date(),
            })
            .where(eq(recordings.id, recording.id));

          console.log(`Recording ${recording.id} processed successfully`);
        } catch (error) {
          console.error(`Error processing recording ${recording.id}:`, error);
          
          // Extract error message
          let errorMessage = "Errore sconosciuto durante l'elaborazione";
          if (error instanceof Error) {
            errorMessage = error.message;
            console.error(`[Recording ${recording.id}] Error message: ${errorMessage}`);
          }
          
          // Update status to failed with error message
          await db.update(recordings)
            .set({
              status: "failed",
              errorMessage: errorMessage,
              updatedAt: new Date(),
            })
            .where(eq(recordings.id, recording.id));
            
          console.error(`[Recording ${recording.id}] Marked as failed with error: ${errorMessage}`);
        } finally {
          // Clean up audio file
          await fs.unlink(audioFile.path).catch(() => {});
        }
      })();

    } catch (error) {
      console.error("Error creating recording:", error);
      
      // Clean up uploaded file in case of error
      if (audioFile) {
        await fs.unlink(audioFile.path).catch(() => {});
      }
      
      res.status(500).json({ message: "Failed to create recording" });
    }
  });

  // DELETE recording (admin only)
  app.delete('/api/recordings/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(recordings).where(eq(recordings.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting recording:", error);
      res.status(500).json({ message: "Failed to delete recording" });
    }
  });

  // POST retry failed recording processing (authenticated users)
  app.post('/api/recordings/:id/retry', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      // Check if recording exists and is failed
      const recording = await db.query.recordings.findFirst({
        where: eq(recordings.id, id),
      });
      
      if (!recording) {
        return res.status(404).json({ message: "Registrazione non trovata" });
      }
      
      // Check if user is admin or owner of the recording
      if (recording.createdById !== userId && !req.user?.isAdmin) {
        return res.status(403).json({ message: "Non autorizzato a riprovare questa registrazione" });
      }
      
      if (recording.status !== 'failed') {
        return res.status(400).json({ message: "Solo le registrazioni fallite possono essere riprovate" });
      }
      
      // Check if we have transcription to reprocess
      if (!recording.transcription) {
        return res.status(400).json({ 
          message: "Impossibile riprovare: trascrizione non disponibile. Caricare nuovamente il file audio." 
        });
      }
      
      console.log(`[Retry] Retrying recording ${id} processing`);
      
      // Update status to processing
      await db.update(recordings)
        .set({
          status: "processing",
          errorMessage: null,
          updatedAt: new Date(),
        })
        .where(eq(recordings.id, id));
      
      res.json({ message: "Elaborazione riavviata" });
      
      // Reprocess in background (summary generation only since we have transcription)
      (async () => {
        try {
          console.log(`[Retry] Reprocessing recording ${id}: generating summary`);
          
          // Dynamic import to prevent crash if OPENAI_API_KEY is not set
          const { generateMeetingSummary } = await import("./openai.js");
          
          // Generate summary from existing transcription
          const { summary } = await generateMeetingSummary(
            recording.transcription || "",
            recording.title
          );
          
          // Update recording with results
          await db.update(recordings)
            .set({
              summary,
              status: "completed",
              errorMessage: null,
              updatedAt: new Date(),
            })
            .where(eq(recordings.id, id));
          
          console.log(`[Retry] Recording ${id} reprocessed successfully`);
        } catch (error) {
          console.error(`[Retry] Error reprocessing recording ${id}:`, error);
          
          // Extract error message
          let errorMessage = "Errore durante la rigenerazione del riassunto";
          if (error instanceof Error) {
            errorMessage = error.message;
          }
          
          // Update status to failed with error message
          await db.update(recordings)
            .set({
              status: "failed",
              errorMessage: errorMessage,
              updatedAt: new Date(),
            })
            .where(eq(recordings.id, id));
            
          console.error(`[Retry] Recording ${id} marked as failed: ${errorMessage}`);
        }
      })();
      
    } catch (error) {
      console.error("Error retrying recording:", error);
      res.status(500).json({ message: "Errore durante il riavvio dell'elaborazione" });
    }
  });

  // POST mark recording as failed due to timeout (authenticated users)
  app.post('/api/recordings/:id/timeout', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      const result = await markRecordingTimeout(id);
      
      if (!result.success) {
        return res.status(400).json({ message: result.error || "Impossibile marcare la registrazione come fallita" });
      }
      
      res.json({ message: "Registrazione marcata come fallita per timeout" });
      
    } catch (error) {
      console.error("Error in timeout endpoint:", error);
      res.status(500).json({ message: "Errore durante il timeout della registrazione" });
    }
  });

  // AI TEXT REWRITING
  // POST rewrite text using AI (authenticated users, rate limited)
  app.post('/api/ai/rewrite-text', isAuthenticated, aiRewriteLimiter, async (req: any, res) => {
    try {
      // Check if OpenAI is configured
      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          message: "AI feature is not available. OpenAI API key is not configured in deployment secrets." 
        });
      }

      const { text } = req.body;

      // Validate input
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "Text is required" });
      }

      const trimmedText = text.trim();

      if (trimmedText.length < 3) {
        return res.status(400).json({ message: "Text is too short to rewrite" });
      }

      if (trimmedText.length > 2000) {
        return res.status(400).json({ message: "Text is too long. Maximum 2000 characters." });
      }

      // Import rewriteText dynamically to prevent crash if OPENAI_API_KEY is not set
      const { rewriteText } = await import('./openai');
      
      // Log for cost monitoring
      console.log(`[AI Rewrite] User ${req.user.id} - Text length: ${trimmedText.length} chars`);
      
      // Call OpenAI to rewrite the text
      const improvedText = await rewriteText(trimmedText);
      
      console.log(`[AI Rewrite] User ${req.user.id} - Success, response length: ${improvedText.length} chars`);
      
      res.json({ improvedText });
    } catch (error) {
      console.error("Error rewriting text:", error);
      const err = error as Error;
      res.status(500).json({ 
        message: err.message.includes('API key') 
          ? "OpenAI API configuration error" 
          : "Failed to rewrite text. Please try again." 
      });
    }
  });

  // TASK NOTIFICATIONS
  // POST send task notifications manually (admin only)
  app.post('/api/admin/send-task-notifications', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      console.log(`[Manual Notification] Admin ${req.user.id} triggered manual task notifications`);
      
      // Import the notification service
      const { sendDailyTaskNotifications } = await import('./notifications');
      
      // Send notifications
      const result = await sendDailyTaskNotifications();
      
      if (result.success) {
        console.log(`[Manual Notification] Successfully sent notifications to ${result.sentCount} users`);
        res.json({
          success: true,
          message: `Notifiche inviate con successo a ${result.sentCount} utenti`,
          sentCount: result.sentCount,
        });
      } else {
        console.log(`[Manual Notification] Sent with errors. Count: ${result.sentCount}, Errors: ${result.errors.length}`);
        res.status(207).json({
          success: false,
          message: `Notifiche inviate parzialmente. Inviate: ${result.sentCount}, Errori: ${result.errors.length}`,
          sentCount: result.sentCount,
          errors: result.errors,
        });
      }
    } catch (error) {
      console.error("[Manual Notification] Error sending task notifications:", error);
      const err = error as Error;
      res.status(500).json({
        success: false,
        message: "Errore durante l'invio delle notifiche. " + err.message,
      });
    }
  });

  // GET completed tasks with filters and sorting (admin only)
  app.get("/api/admin/tasks/completed", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const {
        projectId,
        startDate,
        endDate,
        memberId,
        minCost,
        maxCost,
        sortBy = "completionDate",
        sortOrder = "desc"
      } = req.query;
      
      // Validate dates
      let parsedStartDate: Date | undefined, parsedEndDate: Date | undefined;
      if (startDate) {
        parsedStartDate = new Date(startDate as string);
        if (isNaN(parsedStartDate.getTime())) {
          return res.status(400).json({ message: "Invalid startDate format" });
        }
      }
      if (endDate) {
        parsedEndDate = new Date(endDate as string);
        if (isNaN(parsedEndDate.getTime())) {
          return res.status(400).json({ message: "Invalid endDate format" });
        }
      }
      
      // Validate numeric filters
      let parsedMinCost: number | undefined, parsedMaxCost: number | undefined;
      if (minCost) {
        parsedMinCost = parseFloat(minCost as string);
        if (isNaN(parsedMinCost)) {
          return res.status(400).json({ message: "Invalid minCost value" });
        }
      }
      if (maxCost) {
        parsedMaxCost = parseFloat(maxCost as string);
        if (isNaN(parsedMaxCost)) {
          return res.status(400).json({ message: "Invalid maxCost value" });
        }
      }
      
      // Validate sortBy
      const validSortFields = ["completionDate", "cost", "hours", "taskNumber"];
      if (sortBy && !validSortFields.includes(sortBy as string)) {
        return res.status(400).json({ message: "Invalid sortBy field" });
      }
      
      // Validate sortOrder
      const validSortOrders = ["asc", "desc"];
      if (sortOrder && !validSortOrders.includes(sortOrder as string)) {
        return res.status(400).json({ message: "Invalid sortOrder value" });
      }
      
      const completedTasks = await storage.getCompletedTasks({
        projectId: projectId as string,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
      });
      
      const tasksWithCosts = await Promise.all(
        completedTasks.map(async (task) => {
          const costSummary = await storage.getTaskCostSummary(task.id);
          const owner = await storage.getUser(task.ownerId);
          const project = await storage.getProject(task.projectId);
          
          return {
            id: task.id,
            taskNumber: task.taskNumber.toString(),
            projectTitle: project?.title || "Unknown",
            title: task.title,
            description: task.description || "",
            completionDate: task.completedAt,
            ownerId: task.ownerId,
            ownerName: owner ? `${owner.firstName} ${owner.lastName}` : "Unknown",
            costSummary: costSummary ? {
              totalHours: parseFloat(costSummary.totalHours),
              totalCost: parseFloat(costSummary.totalCost),
              participantBreakdown: costSummary.breakdown,
            } : null,
          };
        })
      );
      
      // Apply post-filters (memberId, minCost, maxCost)
      let filtered = tasksWithCosts.filter((task) => {
        // If cost filters are present, exclude tasks without cost summary
        if ((parsedMinCost !== undefined || parsedMaxCost !== undefined) && !task.costSummary) {
          return false;
        }
        
        // If member filter is present, exclude tasks without cost summary
        if (memberId && !task.costSummary) {
          return false;
        }
        
        // Check memberId in participant breakdown
        if (memberId && task.costSummary) {
          const breakdown = task.costSummary.participantBreakdown as Record<string, any>;
          if (!breakdown[memberId as string]) {
            return false;
          }
        }
        
        // Check minCost
        if (parsedMinCost !== undefined && task.costSummary) {
          if (task.costSummary.totalCost < parsedMinCost) {
            return false;
          }
        }
        
        // Check maxCost
        if (parsedMaxCost !== undefined && task.costSummary) {
          if (task.costSummary.totalCost > parsedMaxCost) {
            return false;
          }
        }
        
        return true;
      });
      
      filtered.sort((a, b) => {
        let aValue: any, bValue: any;
        
        switch (sortBy) {
          case "cost":
            aValue = a.costSummary?.totalCost || 0;
            bValue = b.costSummary?.totalCost || 0;
            break;
          case "hours":
            aValue = a.costSummary?.totalHours || 0;
            bValue = b.costSummary?.totalHours || 0;
            break;
          case "taskNumber":
            aValue = parseInt(a.taskNumber);
            bValue = parseInt(b.taskNumber);
            break;
          case "completionDate":
          default:
            aValue = a.completionDate?.getTime() || 0;
            bValue = b.completionDate?.getTime() || 0;
        }
        
        if (sortOrder === "asc") {
          return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
        } else {
          return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
        }
      });
      
      // Build filter metadata
      const allProjects = await storage.getProjects();
      const allUsers = await storage.getAllUsers();
      
      const filterMetadata = {
        projects: allProjects.map((p: any) => ({ id: p.id, title: p.title })),
        members: allUsers
          .filter(u => u.status !== 'pending')
          .map(u => ({
            id: u.id,
            name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || 'Unknown'
          })),
      };
      
      return res.json({
        tasks: filtered,
        filterMetadata,
      });
    } catch (error: any) {
      console.error("Error fetching completed tasks:", error);
      return res.status(500).json({ message: "Failed to fetch completed tasks" });
    }
  });

  // GET export completed tasks to Excel (admin only)
  app.get("/api/admin/tasks/completed/export", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const {
        projectId,
        startDate,
        endDate,
        memberId,
        minCost,
        maxCost,
        sortBy = "completionDate",
        sortOrder = "desc"
      } = req.query;
      
      // Validate dates
      let parsedStartDate: Date | undefined, parsedEndDate: Date | undefined;
      if (startDate) {
        parsedStartDate = new Date(startDate as string);
        if (isNaN(parsedStartDate.getTime())) {
          return res.status(400).json({ message: "Invalid startDate format" });
        }
      }
      if (endDate) {
        parsedEndDate = new Date(endDate as string);
        if (isNaN(parsedEndDate.getTime())) {
          return res.status(400).json({ message: "Invalid endDate format" });
        }
      }
      
      // Validate numeric filters
      let parsedMinCost: number | undefined, parsedMaxCost: number | undefined;
      if (minCost) {
        parsedMinCost = parseFloat(minCost as string);
        if (isNaN(parsedMinCost)) {
          return res.status(400).json({ message: "Invalid minCost value" });
        }
      }
      if (maxCost) {
        parsedMaxCost = parseFloat(maxCost as string);
        if (isNaN(parsedMaxCost)) {
          return res.status(400).json({ message: "Invalid maxCost value" });
        }
      }
      
      // Validate sortBy
      const validSortFields = ["completionDate", "cost", "hours", "taskNumber"];
      if (sortBy && !validSortFields.includes(sortBy as string)) {
        return res.status(400).json({ message: "Invalid sortBy field" });
      }
      
      // Validate sortOrder
      const validSortOrders = ["asc", "desc"];
      if (sortOrder && !validSortOrders.includes(sortOrder as string)) {
        return res.status(400).json({ message: "Invalid sortOrder value" });
      }
      
      const completedTasks = await storage.getCompletedTasks({
        projectId: projectId as string,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
      });
      
      const tasksWithCosts = await Promise.all(
        completedTasks.map(async (task) => {
          const costSummary = await storage.getTaskCostSummary(task.id);
          const owner = await storage.getUser(task.ownerId);
          const project = await storage.getProject(task.projectId);
          
          return {
            id: task.id,
            taskNumber: task.taskNumber.toString(),
            projectTitle: project?.title || "Unknown",
            title: task.title,
            description: task.description || "",
            completionDate: task.completedAt,
            ownerId: task.ownerId,
            ownerName: owner ? `${owner.firstName} ${owner.lastName}` : "Unknown",
            costSummary: costSummary ? {
              totalHours: parseFloat(costSummary.totalHours),
              totalCost: parseFloat(costSummary.totalCost),
              participantBreakdown: costSummary.breakdown,
            } : null,
          };
        })
      );
      
      // Apply post-filters (memberId, minCost, maxCost)
      let filtered = tasksWithCosts.filter((task) => {
        // If cost filters are present, exclude tasks without cost summary
        if ((parsedMinCost !== undefined || parsedMaxCost !== undefined) && !task.costSummary) {
          return false;
        }
        
        // If member filter is present, exclude tasks without cost summary
        if (memberId && !task.costSummary) {
          return false;
        }
        
        // Check memberId in participant breakdown
        if (memberId && task.costSummary) {
          const breakdown = task.costSummary.participantBreakdown as Record<string, any>;
          if (!breakdown[memberId as string]) {
            return false;
          }
        }
        
        // Check minCost
        if (parsedMinCost !== undefined && task.costSummary) {
          if (task.costSummary.totalCost < parsedMinCost) {
            return false;
          }
        }
        
        // Check maxCost
        if (parsedMaxCost !== undefined && task.costSummary) {
          if (task.costSummary.totalCost > parsedMaxCost) {
            return false;
          }
        }
        
        return true;
      });
      
      filtered.sort((a, b) => {
        let aValue: any, bValue: any;
        
        switch (sortBy) {
          case "cost":
            aValue = a.costSummary?.totalCost || 0;
            bValue = b.costSummary?.totalCost || 0;
            break;
          case "hours":
            aValue = a.costSummary?.totalHours || 0;
            bValue = b.costSummary?.totalHours || 0;
            break;
          case "taskNumber":
            aValue = parseInt(a.taskNumber);
            bValue = parseInt(b.taskNumber);
            break;
          case "completionDate":
          default:
            aValue = a.completionDate?.getTime() || 0;
            bValue = b.completionDate?.getTime() || 0;
        }
        
        if (sortOrder === "asc") {
          return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
        } else {
          return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
        }
      });
      
      // Create Excel workbook
      const workbook = new ExcelJS.Workbook();
      
      // Sheet 1: Summary
      const summarySheet = workbook.addWorksheet('Summary');
      summarySheet.columns = [
        { header: 'Task Number', key: 'taskNumber', width: 15 },
        { header: 'Project', key: 'project', width: 20 },
        { header: 'Task Title', key: 'title', width: 30 },
        { header: 'Owner', key: 'owner', width: 20 },
        { header: 'Completion Date', key: 'completionDate', width: 15 },
        { header: 'Total Hours', key: 'totalHours', width: 12 },
        { header: 'Total Cost (€)', key: 'totalCost', width: 15 },
      ];
      
      // Add rows to summary sheet
      filtered.forEach(task => {
        summarySheet.addRow({
          taskNumber: task.taskNumber,
          project: task.projectTitle,
          title: task.title,
          owner: task.ownerName,
          completionDate: task.completionDate ? task.completionDate.toLocaleDateString() : '',
          totalHours: task.costSummary?.totalHours || 0,
          totalCost: task.costSummary?.totalCost || 0,
        });
      });
      
      // Sheet 2: Resource Breakdown
      const breakdownSheet = workbook.addWorksheet('Resource Breakdown');
      breakdownSheet.columns = [
        { header: 'Task Number', key: 'taskNumber', width: 15 },
        { header: 'User', key: 'user', width: 20 },
        { header: 'Rate (€/h)', key: 'rate', width: 12 },
        { header: 'Hours', key: 'hours', width: 10 },
        { header: 'Cost (€)', key: 'cost', width: 15 },
      ];
      
      // Add breakdown rows
      filtered.forEach(task => {
        if (task.costSummary?.participantBreakdown) {
          const breakdown = task.costSummary.participantBreakdown;
          Object.values(breakdown).forEach((participant: any) => {
            // For each rate in rateBreakdown
            participant.rateBreakdown.forEach((rateEntry: any) => {
              breakdownSheet.addRow({
                taskNumber: task.taskNumber,
                user: participant.userName,
                rate: rateEntry.rate,
                hours: rateEntry.hours,
                cost: rateEntry.cost,
              });
            });
          });
        }
      });
      
      // Style headers (bold)
      [summarySheet, breakdownSheet].forEach(sheet => {
        sheet.getRow(1).font = { bold: true };
      });
      
      // Set response headers for file download
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=completed-tasks-${new Date().toISOString().split('T')[0]}.xlsx`
      );
      
      // Write to response
      await workbook.xlsx.write(res);
      res.end();
    } catch (error: any) {
      console.error("Error exporting completed tasks:", error);
      return res.status(500).json({ message: "Failed to export completed tasks" });
    }
  });

  // GET project costs aggregated (admin only)
  app.get("/api/admin/projects/costs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      // Get all projects
      const allProjects = await storage.getProjects();
      
      // For each project, get completed tasks and aggregate costs
      const projectCosts = await Promise.all(
        allProjects.map(async (project) => {
          const completedTasks = await storage.getCompletedTasks({
            projectId: project.id,
          });
          
          // Get cost summaries for all completed tasks
          const tasksWithCosts = await Promise.all(
            completedTasks.map(async (task) => {
              const costSummary = await storage.getTaskCostSummary(task.id);
              const owner = await storage.getUser(task.ownerId);
              
              return {
                id: task.id,
                taskNumber: task.taskNumber.toString(),
                title: task.title,
                ownerName: owner ? `${owner.firstName} ${owner.lastName}` : "Unknown",
                completionDate: task.completedAt,
                totalHours: costSummary ? parseFloat(costSummary.totalHours) : 0,
                totalCost: costSummary ? parseFloat(costSummary.totalCost) : 0,
              };
            })
          );
          
          // Aggregate totals for the project
          const totalHours = tasksWithCosts.reduce((sum, task) => sum + task.totalHours, 0);
          const totalCost = tasksWithCosts.reduce((sum, task) => sum + task.totalCost, 0);
          const completedTasksCount = completedTasks.length;
          
          return {
            id: project.id,
            title: project.title,
            description: project.description || "",
            completedTasksCount,
            totalHours,
            totalCost,
            tasks: tasksWithCosts,
          };
        })
      );
      
      // Filter out projects with no completed tasks and sort by total cost descending
      const projectsWithTasks = projectCosts
        .filter(p => p.completedTasksCount > 0)
        .sort((a, b) => b.totalCost - a.totalCost);
      
      return res.json(projectsWithTasks);
    } catch (error: any) {
      console.error("Error fetching project costs:", error);
      return res.status(500).json({ message: "Failed to fetch project costs" });
    }
  });

  // DEBUG endpoint per investigare task cost summaries (admin only) - TEMPORANEO
  app.get("/api/admin/debug-cost-summaries", isAuthenticated, isAdmin, async (req, res) => {
    try {
      // Recupera tutti i task completati
      const completedTasks = await db
        .select({
          taskId: tasks.id,
          taskTitle: tasks.title,
          completed: tasks.completed,
          confirmedHours: tasks.confirmedHours,
          ownerId: tasks.ownerId,
        })
        .from(tasks)
        .where(eq(tasks.completed, true));

      // Recupera tutti i cost summaries
      const costSummaries = await db
        .select()
        .from(taskCostSummaries);

      // Verifica quanti task completati hanno cost summary
      const taskIdsWithSummary = new Set(costSummaries.map(cs => cs.taskId));
      const tasksWithoutSummary = completedTasks.filter(t => !taskIdsWithSummary.has(t.taskId));

      return res.json({
        totalCompletedTasks: completedTasks.length,
        totalCostSummaries: costSummaries.length,
        tasksWithoutCostSummary: tasksWithoutSummary.length,
        tasksWithoutSummaryList: tasksWithoutSummary.slice(0, 10), // First 10
        sampleCostSummaries: costSummaries.slice(0, 5), // First 5 summaries
        sampleBreakdowns: costSummaries.slice(0, 3).map(cs => ({
          taskId: cs.taskId,
          totalHours: cs.totalHours,
          totalCost: cs.totalCost,
          breakdown: cs.breakdown,
        })),
      });
    } catch (error: any) {
      console.error("Error fetching debug cost summaries:", error);
      return res.status(500).json({ message: "Failed to fetch debug data" });
    }
  });

  // GET user costs aggregated (admin only)
  app.get("/api/admin/user-costs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      // Recupera tutti gli utenti
      const allUsers = await db
        .select({
          userId: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        })
        .from(users)
        .orderBy(users.lastName, users.firstName);

      // Recupera tutti i task completati con i loro cost summaries
      const completedTasksWithCosts = await db
        .select({
          taskId: tasks.id,
          breakdown: taskCostSummaries.breakdown,
        })
        .from(tasks)
        .innerJoin(taskCostSummaries, eq(taskCostSummaries.taskId, tasks.id))
        .where(eq(tasks.completed, true));

      // Aggrega ore e costi per ogni utente dal breakdown dei task
      const userCostsMap = new Map<string, { totalHours: number; totalCost: number }>();
      
      // Inizializza tutti gli utenti con 0
      allUsers.forEach(user => {
        userCostsMap.set(user.userId, { totalHours: 0, totalCost: 0 });
      });

      // Aggrega dai breakdowns
      completedTasksWithCosts.forEach(task => {
        let breakdown = task.breakdown;
        
        // Handle double-escaped JSON strings (some entries are stored as escaped strings)
        if (typeof breakdown === 'string') {
          try {
            breakdown = JSON.parse(breakdown);
          } catch (e) {
            console.error('Failed to parse breakdown string:', breakdown);
            return;
          }
        }
        
        if (breakdown && typeof breakdown === 'object') {
          Object.entries(breakdown as Record<string, any>).forEach(([oderId, data]: [string, any]) => {
            const current = userCostsMap.get(oderId) || { totalHours: 0, totalCost: 0 };
            // Use correct field names: totalHours and subtotal (not hours and cost)
            const hours = parseFloat(data.totalHours?.toString() || data.hours?.toString() || '0');
            const cost = parseFloat(data.subtotal?.toString() || data.cost?.toString() || '0');
            userCostsMap.set(oderId, {
              totalHours: current.totalHours + hours,
              totalCost: current.totalCost + cost,
            });
          });
        }
      });

      // Per ogni utente, recupera il costo orario attuale e combina con i dati aggregati
      const usersWithRates = await Promise.all(
        allUsers.map(async (user) => {
          const currentRate = await db
            .select({ hourlyRate: userHourlyRates.hourlyRate })
            .from(userHourlyRates)
            .where(
              and(
                eq(userHourlyRates.userId, user.userId),
                isNull(userHourlyRates.effectiveTo)
              )
            )
            .limit(1);
          
          const costs = userCostsMap.get(user.userId) || { totalHours: 0, totalCost: 0 };
          
          return {
            userId: user.userId,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            totalHours: costs.totalHours,
            totalCost: costs.totalCost,
            currentHourlyRate: currentRate[0]?.hourlyRate ? parseFloat(currentRate[0].hourlyRate.toString()) : 0,
          };
        })
      );

      return res.json(usersWithRates);
    } catch (error: any) {
      console.error("Error fetching user costs:", error);
      return res.status(500).json({ message: "Failed to fetch user costs" });
    }
  });

  // POST send test email (admin only)
  app.post('/api/admin/test-email', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { to } = req.body;
      const recipient = to || req.user.email || 'ac@foolfarm.com';
      
      console.log(`[Test Email] Admin ${req.user.id} sending test email to ${recipient}`);
      
      // Import SendGrid service
      const { getUncachableSendGridClient } = await import('./sendgrid');
      const { client, fromEmail } = await getUncachableSendGridClient();
      
      // Send test email
      const result = await client.send({
        to: recipient,
        from: fromEmail,
        subject: 'TeamUpp - Email di Test',
        html: `
          <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; background: #000000; color: #ffffff; padding: 40px;">
            <div style="text-align: center; margin-bottom: 40px;">
              <h1 style="color: #3B82F6; font-size: 28px; margin: 0;">TeamUpp</h1>
              <p style="color: #9CA3AF; margin-top: 8px;">Sistema di Project Planning Foolfarm</p>
            </div>
            
            <div style="background: #111111; border: 1px solid #1F2937; border-radius: 8px; padding: 24px;">
              <h2 style="color: #ffffff; font-size: 20px; margin-top: 0;">✅ Email di Test</h2>
              <p style="color: #D1D5DB; line-height: 1.6;">
                Questa è un'email di test inviata da TeamUpp.
              </p>
              <p style="color: #D1D5DB; line-height: 1.6;">
                <strong>SendGrid funziona correttamente!</strong><br>
                I crediti sono stati ricaricati e il servizio email è attivo.
              </p>
              <p style="color: #9CA3AF; font-size: 14px; margin-top: 24px;">
                Data invio: ${new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}
              </p>
            </div>
            
            <div style="text-align: center; margin-top: 40px; padding-top: 24px; border-top: 1px solid #1F2937;">
              <p style="color: #6B7280; font-size: 12px;">
                © ${new Date().getFullYear()} Foolfarm. Tutti i diritti riservati.
              </p>
            </div>
          </div>
        `,
      });
      
      console.log(`[Test Email] Email sent successfully to ${recipient}`);
      res.json({
        success: true,
        message: `Email di test inviata con successo a ${recipient}`,
        to: recipient,
        subject: 'TeamUpp - Email di Test',
      });
      
    } catch (error) {
      console.error("[Test Email] Error sending test email:", error);
      const err = error as Error;
      res.status(500).json({
        success: false,
        message: "Errore durante l'invio dell'email di test",
        error: err.message,
      });
    }
  });

  // POST backfill task costs (admin only) - For production database migration
  app.post('/api/admin/backfill-costs', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      console.log(`[Backfill] Admin ${req.user.id} (${req.user.email}) triggered cost backfill at ${new Date().toISOString()}`);
      
      // Import backfill function (using direct version for production compatibility)
      const { productionBackfillDirect } = await import('./scripts/production-backfill-direct');
      
      // Run backfill
      const result = await productionBackfillDirect();
      
      console.log(`[Backfill] Completed: ${result.processed} successful, ${result.failed} failed out of ${result.total} total`);
      
      res.json({
        success: true,
        message: result.message,
        processed: result.processed,
        failed: result.failed,
        total: result.total,
      });
      
    } catch (error) {
      console.error("[Backfill] Error running cost backfill:", error);
      const err = error as Error;
      res.status(500).json({
        success: false,
        message: "Errore durante il backfill dei costi",
        error: err.message,
      });
    }
  });

  // POST update cost summaries (admin only) - Updates zero-cost summaries with correct costs
  app.post('/api/admin/update-costs', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      console.log(`[Update Costs] Admin ${req.user.id} (${req.user.email}) triggered cost update at ${new Date().toISOString()}`);
      
      // Import update function
      const { updateCostSummaries } = await import('./scripts/update-cost-summaries');
      
      // Run update
      const result = await updateCostSummaries();
      
      console.log(`[Update Costs] Completed: ${result.updated} cost summaries updated out of ${result.total} total`);
      
      res.json({
        success: true,
        message: result.message,
        updated: result.updated,
        total: result.total,
      });
      
    } catch (error) {
      console.error("[Update Costs] Error updating cost summaries:", error);
      const err = error as Error;
      res.status(500).json({
        success: false,
        message: "Errore durante l'aggiornamento dei costi",
        error: err.message,
      });
    }
  });

  // ANNOUNCEMENTS (POST-IT STYLE NOTES)
  
  // GET all announcements (authenticated users)
  app.get('/api/announcements', isAuthenticated, async (req, res) => {
    try {
      const allAnnouncements = await db.query.announcements.findMany({
        with: {
          createdBy: {
            columns: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: (announcements, { desc }) => [desc(announcements.createdAt)],
      });
      res.json(allAnnouncements);
    } catch (error) {
      console.error("Error fetching announcements:", error);
      res.status(500).json({ message: "Failed to fetch announcements" });
    }
  });

  // POST create announcement (admin only)
  app.post('/api/announcements', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validated = insertAnnouncementSchema.parse(req.body);
      const [announcement] = await db.insert(announcements)
        .values({
          ...validated,
          createdById: req.user!.id,
        })
        .returning();
      res.json(announcement);
    } catch (error) {
      console.error("Error creating announcement:", error);
      res.status(400).json({ message: "Failed to create announcement" });
    }
  });

  // PUT update announcement (admin only)
  app.put('/api/announcements/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const validated = insertAnnouncementSchema.partial().parse(req.body);
      const [updated] = await db.update(announcements)
        .set({ ...validated, updatedAt: new Date() })
        .where(eq(announcements.id, id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating announcement:", error);
      res.status(500).json({ message: "Failed to update announcement" });
    }
  });

  // DELETE announcement (admin only)
  app.delete('/api/announcements/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(announcements).where(eq(announcements.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting announcement:", error);
      res.status(500).json({ message: "Failed to delete announcement" });
    }
  });

  // ==========================
  // ABSENCES ENDPOINTS
  // ==========================

  // GET all absences (users see only their own, admins see all)
  app.get('/api/absences', isAuthenticated, async (req, res) => {
    try {
      const user = req.user as Express.User;
      
      // Admins can see all absences, regular users only their own
      const allAbsences = await db.query.absences.findMany({
        where: user.isAdmin ? undefined : eq(absences.userId, user.id),
        with: {
          user: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: (absences, { desc }) => [desc(absences.startDate)],
      });
      
      res.json(allAbsences);
    } catch (error) {
      console.error("Error fetching absences:", error);
      res.status(500).json({ message: "Failed to fetch absences" });
    }
  });

  // POST create absence
  app.post('/api/absences', isAuthenticated, async (req, res) => {
    try {
      const user = req.user as Express.User;
      const validated = insertAbsenceSchema.parse(req.body);
      
      // Users can only create absences for themselves, admins can create for anyone
      if (!user.isAdmin && validated.userId !== user.id) {
        return res.status(403).json({ message: "You can only create absences for yourself" });
      }
      
      const [absence] = await db.insert(absences)
        .values(validated)
        .returning();
      
      res.json(absence);
    } catch (error) {
      console.error("Error creating absence:", error);
      res.status(400).json({ message: "Failed to create absence" });
    }
  });

  // PUT update absence
  app.put('/api/absences/:id', isAuthenticated, async (req, res) => {
    try {
      const user = req.user as Express.User;
      const { id } = req.params;
      const validated = insertAbsenceSchema.partial().parse(req.body);
      
      // Check if absence exists and belongs to user (unless admin)
      const [existing] = await db.select().from(absences).where(eq(absences.id, id));
      if (!existing) {
        return res.status(404).json({ message: "Absence not found" });
      }
      
      if (!user.isAdmin && existing.userId !== user.id) {
        return res.status(403).json({ message: "You can only edit your own absences" });
      }
      
      const [updated] = await db.update(absences)
        .set({ ...validated, updatedAt: new Date() })
        .where(eq(absences.id, id))
        .returning();
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating absence:", error);
      res.status(500).json({ message: "Failed to update absence" });
    }
  });

  // DELETE absence
  app.delete('/api/absences/:id', isAuthenticated, async (req, res) => {
    try {
      const user = req.user as Express.User;
      const { id } = req.params;
      
      // Check if absence exists and belongs to user (unless admin)
      const [existing] = await db.select().from(absences).where(eq(absences.id, id));
      if (!existing) {
        return res.status(404).json({ message: "Absence not found" });
      }
      
      if (!user.isAdmin && existing.userId !== user.id) {
        return res.status(403).json({ message: "You can only delete your own absences" });
      }
      
      await db.delete(absences).where(eq(absences.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting absence:", error);
      res.status(500).json({ message: "Failed to delete absence" });
    }
  });

  // ==========================
  // ANALYTICS ENDPOINTS (Admin only)
  // ==========================

  // GET analytics projects by year
  app.get('/api/analytics/projects', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      
      // Calculate year boundaries
      const yearStart = new Date(year, 0, 1); // January 1st
      const yearEnd = new Date(year, 11, 31, 23, 59, 59); // December 31st
      
      // Fetch all projects created in the specified year with their tasks and assignees
      const projectsData = await db.query.projects.findMany({
        where: and(
          gte(projects.createdAt, yearStart),
          lte(projects.createdAt, yearEnd)
        ),
        with: {
          createdBy: true,
          tasks: {
            with: {
              owner: true,
              approver: true,
              assignees: {
                with: {
                  user: true,
                },
              },
            },
          },
          members: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (projects, { desc }) => [desc(projects.createdAt)],
      });

      // Import calculation utilities
      const { calculateProportionalTaskCosts } = await import('./utils/costAllocation.js');

      // Fetch all absences for the year to exclude from cost calculation
      const allAbsences = await db.select().from(absences).where(
        and(
          gte(absences.startDate, yearStart),
          lte(absences.endDate, yearEnd)
        )
      );

      // Calculate analytics for each project
      const analytics = projectsData.map(project => {
        // Calculate project start and end dates from tasks
        const taskDates = project.tasks.map(t => ({
          createdAt: t.createdAt,
          deadline: t.deadline,
        })).filter(t => t.createdAt && t.deadline);

        const projectStartDate = project.createdAt || 
          (taskDates.length > 0 ? new Date(Math.min(...taskDates.map(t => t.createdAt!.getTime()))) : null);
        
        const projectEndDate = project.deadline || 
          (taskDates.length > 0 ? new Date(Math.max(...taskDates.filter(t => t.deadline).map(t => t.deadline!.getTime()))) : null);

        // Use new proportional cost calculation with absences
        // Map tasks with nullable firstName/lastName to required format
        const tasksForCost = project.tasks.map(task => ({
          ...task,
          assignees: task.assignees.map(a => ({
            ...a,
            user: {
              ...a.user,
              firstName: a.user.firstName || '',
              lastName: a.user.lastName || '',
              email: a.user.email || '',
            }
          }))
        }));

        const {
          userBreakdown,
          totalProjectWorkingDays,
          totalProjectCost,
        } = calculateProportionalTaskCosts(tasksForCost, allAbsences);

        return {
          id: project.id,
          title: project.title,
          description: project.description,
          startDate: projectStartDate,
          endDate: projectEndDate,
          totalWorkingDays: Math.round(totalProjectWorkingDays * 10) / 10, // Round to 1 decimal
          totalCost: Math.round(totalProjectCost * 100) / 100, // Round to 2 decimals (cents)
          createdBy: {
            id: project.createdBy.id,
            firstName: project.createdBy.firstName,
            lastName: project.createdBy.lastName,
            email: project.createdBy.email,
          },
          members: project.members.map(m => ({
            id: m.user.id,
            firstName: m.user.firstName,
            lastName: m.user.lastName,
            email: m.user.email,
          })),
          userBreakdown: Object.values(userBreakdown).map(uwd => ({
            user: uwd.user,
            totalDays: Math.round(uwd.totalDays * 10) / 10,
            totalCost: Math.round(uwd.totalCost * 100) / 100,
            dailyRate: uwd.dailyRate,
            tasks: uwd.tasks.map(t => ({
              ...t,
              cost: Math.round(t.cost * 100) / 100,
            })),
          })),
          tasksCount: project.tasks.length,
          completedTasksCount: project.tasks.filter(t => t.completed).length,
        };
      });

      res.json(analytics);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ message: "Failed to fetch analytics data" });
    }
  });

  // GET analytics export to Excel
  app.get('/api/analytics/projects/export', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      
      // Reuse analytics logic (fetch data same way as above)
      const yearStart = new Date(year, 0, 1);
      const yearEnd = new Date(year, 11, 31, 23, 59, 59);
      
      const projectsData = await db.query.projects.findMany({
        where: and(
          gte(projects.createdAt, yearStart),
          lte(projects.createdAt, yearEnd)
        ),
        with: {
          createdBy: true,
          tasks: {
            with: {
              owner: true,
              approver: true,
              assignees: {
                with: {
                  user: true,
                },
              },
            },
          },
          members: {
            with: {
              user: true,
            },
          },
        },
        orderBy: (projects, { desc }) => [desc(projects.createdAt)],
      });

      const { calculateProportionalTaskCosts } = await import('./utils/costAllocation.js');
      const { default: ExcelJS } = await import('exceljs');

      // Fetch all absences for the year to exclude from cost calculation
      const allAbsences = await db.select().from(absences).where(
        and(
          gte(absences.startDate, yearStart),
          lte(absences.endDate, yearEnd)
        )
      );

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet(`Progetti ${year}`);

      // Define columns
      worksheet.columns = [
        { header: 'Progetto', key: 'title', width: 30 },
        { header: 'Data Inizio', key: 'startDate', width: 15 },
        { header: 'Data Fine', key: 'endDate', width: 15 },
        { header: 'Giorni Lavorativi Totali', key: 'totalDays', width: 20 },
        { header: 'Costo Totale (€)', key: 'totalCost', width: 18 },
        { header: 'Creato Da', key: 'creator', width: 25 },
        { header: 'N. Task', key: 'tasksCount', width: 10 },
        { header: 'Task Completati', key: 'completedTasks', width: 15 },
        { header: 'Utenti Coinvolti', key: 'users', width: 40 },
      ];

      // Style header row
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' },
      };

      // Add data rows
      for (const project of projectsData) {
        const taskDates = project.tasks.map(t => ({
          createdAt: t.createdAt,
          deadline: t.deadline,
        })).filter(t => t.createdAt && t.deadline);

        const projectStartDate = project.createdAt || 
          (taskDates.length > 0 ? new Date(Math.min(...taskDates.map(t => t.createdAt!.getTime()))) : null);
        
        const projectEndDate = project.deadline || 
          (taskDates.length > 0 ? new Date(Math.max(...taskDates.filter(t => t.deadline).map(t => t.deadline!.getTime()))) : null);

        // Use new proportional cost calculation with absences
        // Map tasks with nullable firstName/lastName to required format
        const tasksForCost = project.tasks.map(task => ({
          ...task,
          assignees: task.assignees.map(a => ({
            ...a,
            user: {
              ...a.user,
              firstName: a.user.firstName || '',
              lastName: a.user.lastName || '',
              email: a.user.email || '',
            }
          }))
        }));

        const {
          userBreakdown,
          totalProjectWorkingDays,
          totalProjectCost,
        } = calculateProportionalTaskCosts(tasksForCost, allAbsences);

        // Build user days map for Excel display
        const userDaysMap: Record<string, { name: string; days: number }> = {};
        Object.values(userBreakdown).forEach(ub => {
          userDaysMap[ub.user.id] = {
            name: `${ub.user.firstName} ${ub.user.lastName}`,
            days: ub.totalDays,
          };
        });

        const usersText = Object.values(userDaysMap)
          .map(u => `${u.name} (${Math.round(u.days * 10) / 10}gg)`)
          .join(', ');

        worksheet.addRow({
          title: project.title,
          startDate: projectStartDate ? projectStartDate.toLocaleDateString('it-IT') : 'N/A',
          endDate: projectEndDate ? projectEndDate.toLocaleDateString('it-IT') : 'N/A',
          totalDays: Math.round(totalProjectWorkingDays * 10) / 10,
          totalCost: `€ ${totalProjectCost.toFixed(2)}`,
          creator: `${project.createdBy.firstName} ${project.createdBy.lastName}`,
          tasksCount: project.tasks.length,
          completedTasks: project.tasks.filter(t => t.completed).length,
          users: usersText || 'Nessun utente assegnato',
        });
      }

      // Auto-fit columns (approximate)
      worksheet.columns.forEach(column => {
        if (column.eachCell) {
          let maxLength = 10;
          column.eachCell!({ includeEmpty: false }, (cell) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) {
              maxLength = columnLength;
            }
          });
          column.width = Math.min(maxLength + 2, 50);
        }
      });

      // Set response headers for file download
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=progetti_${year}.xlsx`
      );

      // Write to response
      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      console.error("Error exporting analytics:", error);
      res.status(500).json({ message: "Failed to export analytics data" });
    }
  });

  // ===== Object Storage Routes (PDF Upload for Tasks) =====
  // Referenced from blueprint:javascript_object_storage integration
  
  // Get presigned URL for PDF upload (authenticated users only)
  app.post('/api/objects/upload', isAuthenticated, async (req: any, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      
      // Extract the object ID from the upload URL to construct the permanent object URL
      // The upload URL contains the path like: /private-dir/uploads/{objectId}
      // We need to extract the objectId to create the permanent URL: /objects/uploads/{objectId}
      const urlParts = uploadURL.split('/uploads/');
      if (urlParts.length > 1) {
        const objectIdWithParams = urlParts[1];
        // Remove query parameters to get just the object ID
        const objectId = objectIdWithParams.split('?')[0];
        const objectUrl = `/objects/uploads/${objectId}`;
        
        res.json({ 
          uploadURL,  // Temporary presigned PUT URL for uploading
          url: uploadURL,  // Keep for backward compatibility
          objectUrl   // Permanent URL for accessing the object
        });
      } else {
        // Fallback if we can't parse the URL
        res.json({ uploadURL });
      }
    } catch (error: any) {
      console.error("Error getting upload URL:", error);
      if (error.message.includes("PRIVATE_OBJECT_DIR not set")) {
        return res.status(503).json({ 
          error: "Object storage not configured. Please contact an administrator." 
        });
      }
      res.status(500).json({ error: "Failed to get upload URL" });
    }
  });
  
  // Get presigned URL for repository file upload (admin only)
  app.post('/api/object-storage/upload-url', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      
      // Extract the object ID from the upload URL to construct the permanent object URL
      // The upload URL contains the path like: /private-dir/uploads/{objectId}
      // We need to extract the objectId to create the permanent URL: /objects/uploads/{objectId}
      const urlParts = uploadURL.split('/uploads/');
      if (urlParts.length > 1) {
        const objectIdWithParams = urlParts[1];
        // Remove query parameters to get just the object ID
        const objectId = objectIdWithParams.split('?')[0];
        const objectUrl = `/objects/uploads/${objectId}`;
        
        res.json({ 
          uploadUrl: uploadURL,  // Temporary presigned PUT URL for uploading
          objectUrl   // Permanent URL for accessing the object
        });
      } else {
        // Fallback if we can't parse the URL
        res.json({ uploadUrl: uploadURL });
      }
    } catch (error: any) {
      console.error("Error getting repository upload URL:", error);
      if (error.message.includes("PRIVATE_OBJECT_DIR not set")) {
        return res.status(503).json({ 
          error: "Object storage not configured. Please contact an administrator." 
        });
      }
      res.status(500).json({ error: "Failed to get upload URL" });
    }
  });

  // Serve PDFs with ACL check (authenticated users with project membership)
  app.get('/objects/:objectPath(*)', isAuthenticated, async (req: any, res) => {
    const userId = req.user.id;
    const objectStorageService = new ObjectStorageService();
    
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      
      // Check if user can access this object
      const canAccess = await objectStorageService.canAccessObjectEntity({
        objectFile,
        userId,
        requestedPermission: ObjectPermission.READ,
      });
      
      if (!canAccess) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error accessing PDF:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: "File not found" });
      }
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ===== Repository Files Management Routes =====
  
  // GET /api/repository-files - Get all repository files (available to all authenticated users)
  app.get('/api/repository-files', isAuthenticated, async (req, res) => {
    try {
      const files = await storage.getRepositoryFiles();
      res.json(files);
    } catch (error) {
      console.error("Error fetching repository files:", error);
      res.status(500).json({ message: "Failed to fetch repository files" });
    }
  });

  // POST /api/repository-files - Upload a new repository file (admin only, max 4 files total)
  app.post('/api/repository-files', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      // Check if there are already 4 files
      const fileCount = await storage.getRepositoryFilesCount();
      if (fileCount >= 4) {
        return res.status(400).json({ 
          message: "Maximum number of repository files (4) has been reached. Please delete an existing file before uploading a new one." 
        });
      }

      // Validate request body
      const validationResult = insertRepositoryFileSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid file data", 
          errors: validationResult.error.errors 
        });
      }

      // Add the uploadedById from the authenticated user
      const fileData = {
        ...validationResult.data,
        uploadedById: req.user.id,
      };

      // Create the repository file record
      const file = await storage.createRepositoryFile(fileData);
      res.json(file);
    } catch (error) {
      console.error("Error creating repository file:", error);
      res.status(500).json({ message: "Failed to create repository file" });
    }
  });

  // DELETE /api/repository-files/:id - Delete a repository file (admin only)
  app.delete('/api/repository-files/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteRepositoryFile(id);
      res.json({ success: true, message: "Repository file deleted successfully" });
    } catch (error) {
      console.error("Error deleting repository file:", error);
      res.status(500).json({ message: "Failed to delete repository file" });
    }
  });

  // ===== Lead Acquisition Routes =====
  
  // POST /api/leads - Create a new lead (public, no authentication required)
  app.post('/api/leads', async (req, res) => {
    try {
      const validationResult = insertLeadSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Dati non validi", 
          errors: validationResult.error.errors 
        });
      }

      const lead = await storage.createLead(validationResult.data);
      res.json({ 
        success: true, 
        message: "Richiesta inviata con successo! Ti contatteremo presto.",
        lead 
      });
    } catch (error) {
      console.error("Error creating lead:", error);
      res.status(500).json({ message: "Errore durante l'invio della richiesta" });
    }
  });

  // GET /api/leads - Get all leads (admin only)
  app.get('/api/leads', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const allLeads = await storage.getLeads();
      res.json(allLeads);
    } catch (error) {
      console.error("Error fetching leads:", error);
      res.status(500).json({ message: "Failed to fetch leads" });
    }
  });

  // PATCH /api/leads/:id - Update lead status (admin only)
  app.patch('/api/leads/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status || !["new", "contacted", "converted"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const updatedLead = await storage.updateLeadStatus(id, status);
      if (!updatedLead) {
        return res.status(404).json({ message: "Lead not found" });
      }

      res.json(updatedLead);
    } catch (error) {
      console.error("Error updating lead:", error);
      res.status(500).json({ message: "Failed to update lead" });
    }
  });

  // ==================== GAMIFICATION ENDPOINTS ====================

  // GET /api/gamification/leaderboard - Get Top N users leaderboard
  app.get('/api/gamification/leaderboard', isAuthenticated, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 3;
      const weekStart = req.query.weekStart ? new Date(req.query.weekStart as string) : undefined;
      const weekEnd = req.query.weekEnd ? new Date(req.query.weekEnd as string) : undefined;

      const leaderboard = await getLeaderboard(limit, weekStart, weekEnd);
      res.json(leaderboard);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  // GET /api/gamification/user-badges/:userId - Get user badges with progress
  app.get('/api/gamification/user-badges/:userId', isAuthenticated, async (req, res) => {
    try {
      const { userId } = req.params;
      const badges = await getUserBadges(userId);
      res.json(badges);
    } catch (error) {
      console.error("Error fetching user badges:", error);
      res.status(500).json({ message: "Failed to fetch user badges" });
    }
  });

  // GET /api/gamification/user-scores/:userId - Get detailed task scores for user
  app.get('/api/gamification/user-scores/:userId', isAuthenticated, async (req, res) => {
    try {
      const { userId } = req.params;
      const limit = parseInt(req.query.limit as string) || 20;
      const scores = await getUserTaskScores(userId, limit);
      res.json(scores);
    } catch (error) {
      console.error("Error fetching user scores:", error);
      res.status(500).json({ message: "Failed to fetch user scores" });
    }
  });

  // GET /api/gamification/monthly-leaderboard - Get monthly leaderboard
  app.get('/api/gamification/monthly-leaderboard', isAuthenticated, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 3;
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const month = req.query.month ? parseInt(req.query.month as string) : undefined;

      const leaderboard = await getMonthlyLeaderboard(limit, year, month);
      res.json(leaderboard);
    } catch (error) {
      console.error("Error fetching monthly leaderboard:", error);
      res.status(500).json({ message: "Failed to fetch monthly leaderboard" });
    }
  });

  // POST /api/gamification/request-gift-card - Request monthly gift card (rank #1 only)
  app.post('/api/gamification/request-gift-card', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1; // JavaScript months are 0-indexed

      // Validate request body
      const validation = insertGiftCardRequestSchema.safeParse({
        ...req.body,
        userId,
        periodYear: currentYear,
        periodMonth: currentMonth,
        status: "pending",
      });

      if (!validation.success) {
        return res.status(400).json({
          message: "Dati non validi",
          errors: validation.error.errors,
        });
      }

      // Check if user is the monthly winner (rank #1)
      const winner = await getMonthlyWinner(currentYear, currentMonth);

      if (!winner || winner.userId !== userId) {
        return res.status(403).json({
          message: "Solo il vincitore del mese può richiedere la gift card",
        });
      }

      // Check for existing request this month
      const existingRequest = await db
        .select()
        .from(giftCardRequests)
        .where(
          and(
            eq(giftCardRequests.userId, userId),
            eq(giftCardRequests.periodYear, currentYear),
            eq(giftCardRequests.periodMonth, currentMonth)
          )
        )
        .limit(1);

      if (existingRequest.length > 0) {
        return res.status(409).json({
          message: "Hai già richiesto la gift card per questo mese",
          existingRequest: existingRequest[0],
        });
      }

      // Create gift card request
      const [newRequest] = await db
        .insert(giftCardRequests)
        .values(validation.data)
        .returning();

      console.log(`[Gift Card] Request created by user ${userId} for ${currentYear}-${currentMonth}`);

      // Send notification email to admin (fire-and-forget pattern)
      (async () => {
        try {
          const { getUncachableSendGridClient } = await import('./sendgrid');
          const { client, fromEmail } = await getUncachableSendGridClient();

          const displayName = winner.username || `${winner.firstName || ""} ${winner.lastName || ""}`.trim() || "Vincitore";
          const monthName = new Date(currentYear, currentMonth - 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

          await client.send({
            to: "ac@foolfarm.com",
            from: fromEmail,
            subject: `TeamUpp - Richiesta Gift Card da ${displayName}`,
            html: `
              <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; background: #000000; color: #ffffff; padding: 40px;">
                <div style="text-align: center; margin-bottom: 40px;">
                  <h1 style="color: #ffd60a; font-size: 28px; margin: 0;">Top Tasker</h1>
                  <p style="color: #9CA3AF; margin-top: 8px;">Richiesta Gift Card Amazon 30€</p>
                </div>
                
                <div style="background: #111111; border: 1px solid #1F2937; border-radius: 8px; padding: 24px;">
                  <h2 style="color: #ffffff; font-size: 20px; margin-top: 0;">Vincitore di ${monthName}</h2>
                  <p style="color: #D1D5DB; line-height: 1.6;">
                    <strong>${displayName}</strong> ha richiesto la gift card mensile.
                  </p>
                  <div style="background: #1a1a1a; border-radius: 4px; padding: 16px; margin: 16px 0;">
                    <p style="color: #9CA3AF; margin: 0 0 8px 0; font-size: 14px;">Punteggio Mensile:</p>
                    <p style="color: #ffd60a; font-size: 24px; font-weight: bold; margin: 0;">${winner.totalPoints} punti</p>
                    <p style="color: #9CA3AF; margin: 8px 0 0 0; font-size: 14px;">${winner.taskCount} task completati</p>
                  </div>
                  ${validation.data.requestMessage ? `
                  <div style="margin-top: 16px;">
                    <p style="color: #9CA3AF; font-size: 14px; margin: 0 0 8px 0;">Messaggio:</p>
                    <p style="color: #D1D5DB; line-height: 1.6; margin: 0;">
                      ${validation.data.requestMessage}
                    </p>
                  </div>
                  ` : ''}
                </div>
                
                <div style="text-align: center; margin-top: 40px; padding-top: 24px; border-top: 1px solid #1F2937;">
                  <p style="color: #6B7280; font-size: 12px;">
                    © ${new Date().getFullYear()} Foolfarm. Tutti i diritti riservati.
                  </p>
                </div>
              </div>
            `,
          });

          console.log(`[Gift Card] Admin notification email sent for request ${newRequest.id}`);
        } catch (emailError) {
          console.error("[Gift Card] Error sending admin notification email:", emailError);
          // Don't block request creation if email fails
        }
      })();

      res.status(201).json({
        message: "Richiesta gift card inviata con successo",
        request: newRequest,
      });

    } catch (error) {
      console.error("[Gift Card] Error creating request:", error);
      const err = error as Error;
      res.status(500).json({
        message: "Errore durante la richiesta della gift card",
        error: err.message,
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
