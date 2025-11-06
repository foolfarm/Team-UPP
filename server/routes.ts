import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertProjectSchema, insertTaskSchema, insertInvitationSchema, insertEventSchema, insertRegistrationSchema } from "@shared/schema";
import { db } from "./db";
import { users, projects, tasks, invitations, events, registrations } from "@shared/schema";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";

// Middleware to check if user is admin
const isAdmin = async (req: any, res: any, next: any) => {
  try {
    if (!req.user || !req.user.claims || !req.user.claims.sub) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    
    const userId = req.user.claims.sub;
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });
    
    if (!user || !user.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    next();
  } catch (error) {
    console.error("Error checking admin status:", error);
    res.status(500).json({ message: "Failed to verify admin status" });
  }
};

export async function registerRoutes(app: Express): Promise<Server> {
  await setupAuth(app);

  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      console.log('[/api/auth/user] Fetching user with ID:', userId);
      const user = await storage.getUser(userId);
      
      if (!user) {
        console.log('[/api/auth/user] User not found in database for ID:', userId);
        return res.status(404).json({ message: "User not found" });
      }
      
      console.log('[/api/auth/user] User found:', user.email, 'isAdmin:', user.isAdmin);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.get('/api/users', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const allUsers = await storage.getAllUsers();
      res.json(allUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const projectsList = await db.query.projects.findMany({
        with: {
          tasks: true,
          createdBy: true,
        },
      });
      res.json(projectsList);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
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
              assignedTo: true,
            },
          },
          createdBy: true,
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
      const userId = req.user.claims.sub;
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
      const payload = {
        ...req.body,
        deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
      };
      const data = insertProjectSchema.partial().parse(payload);
      const project = await storage.updateProject(id, data);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(400).json({ message: "Failed to update project" });
    }
  });

  app.delete('/api/projects/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteProject(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  app.get('/api/tasks', async (req, res) => {
    try {
      const allTasks = await db.query.tasks.findMany({
        with: {
          project: true,
          assignedTo: true,
          createdBy: true,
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
      const userId = req.user.claims.sub;
      const myTasks = await db.query.tasks.findMany({
        where: eq(tasks.assignedToId, userId),
        with: {
          project: true,
          assignedTo: true,
        },
      });
      res.json(myTasks);
    } catch (error) {
      console.error("Error fetching my tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post('/api/tasks', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const payload = {
        ...req.body,
        createdById: userId,
        deadline: req.body.deadline ? new Date(req.body.deadline) : null,
      };
      const data = insertTaskSchema.parse(payload);
      const task = await storage.createTask(data);
      res.json(task);
    } catch (error) {
      console.error("Error creating task:", error);
      res.status(400).json({ message: "Failed to create task" });
    }
  });

  app.patch('/api/tasks/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      
      const existingTask = await db.query.tasks.findFirst({
        where: eq(tasks.id, id),
      });
      
      if (!existingTask) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      const currentUser = await db.query.users.findFirst({
        where: eq(users.id, userId),
      });
      
      if (!currentUser?.isAdmin && existingTask.createdById !== userId) {
        return res.status(403).json({ message: "You can only edit your own tasks" });
      }
      
      const payload = {
        ...req.body,
        deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
      };
      const data = insertTaskSchema.partial().parse(payload);
      const task = await storage.updateTask(id, data);

      res.json(task);
    } catch (error) {
      console.error("Error updating task:", error);
      res.status(400).json({ message: "Failed to update task" });
    }
  });

  app.delete('/api/tasks/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      
      const existingTask = await db.query.tasks.findFirst({
        where: eq(tasks.id, id),
      });
      
      if (!existingTask) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      const currentUser = await db.query.users.findFirst({
        where: eq(users.id, userId),
      });
      
      if (!currentUser?.isAdmin && existingTask.createdById !== userId) {
        return res.status(403).json({ message: "You can only delete your own tasks" });
      }
      
      await storage.deleteTask(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Invitations endpoints
  app.post('/api/invitations', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

      const payload = {
        token,
        email: req.body.email || null,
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

      res.json({ valid: true, invitation });
    } catch (error) {
      console.error("Error validating invitation:", error);
      res.status(500).json({ message: "Failed to validate invitation" });
    }
  });

  app.post('/api/invitations/accept/:token', isAuthenticated, async (req: any, res) => {
    try {
      const { token } = req.params;
      const userId = req.user.claims.sub;
      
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
        },
        orderBy: (events, { asc }) => [asc(events.eventDate)],
      });
      res.json(eventsList);
    } catch (error) {
      console.error("Error fetching events:", error);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  app.post('/api/events', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.put('/api/events/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const data = insertEventSchema.partial().parse(req.body);
      
      const event = await db.update(events)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(events.id, id))
        .returning();
      
      if (!event.length) {
        return res.status(404).json({ message: "Event not found" });
      }
      
      res.json(event[0]);
    } catch (error) {
      console.error("Error updating event:", error);
      res.status(400).json({ message: "Failed to update event" });
    }
  });

  app.delete('/api/events/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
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

  const httpServer = createServer(app);
  return httpServer;
}
