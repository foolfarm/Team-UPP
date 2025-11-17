import { sql, relations } from "drizzle-orm";
import {
  index,
  uniqueIndex,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  boolean,
  integer,
  serial,
  numeric,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (mandatory for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Users table (custom authentication)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username", { length: 100 }).unique(),
  email: varchar("email").unique(),
  passwordHash: varchar("password_hash", { length: 255 }),
  accessCode: varchar("access_code", { length: 4 }).unique(), // 4-digit personal login code
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  isAdmin: boolean("is_admin").default(false).notNull(),
  status: varchar("status", { length: 20 }).default("active").notNull(), // active, pending, suspended
  dailyRate: numeric("daily_rate", { precision: 10, scale: 2 }).default("0").notNull(), // Daily rate in euros (€/day)
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Projects table
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  deadline: timestamp("deadline"),
  completed: boolean("completed").default(false).notNull(),
  completedAt: timestamp("completed_at"), // When project was marked as completed
  confirmedCompletedAt: timestamp("confirmed_completed_at"), // When admin confirmed completion
  createdById: varchar("created_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Tasks table
export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskNumber: serial("task_number").notNull().unique(), // Global progressive task number
  projectTaskNumber: integer("project_task_number").notNull().default(1), // Task number within the project (e.g., 1, 2, 3...)
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  projectId: varchar("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  ownerId: varchar("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }), // Task owner (required)
  approverId: varchar("approver_id").references(() => users.id, { onDelete: "set null" }), // Task approver (optional)
  createdById: varchar("created_by_id").references(() => users.id, { onDelete: "cascade" }),
  completed: boolean("completed").default(false).notNull(),
  completedAt: timestamp("completed_at"), // When task was marked as completed
  confirmedCompletedAt: timestamp("confirmed_completed_at"), // When admin confirmed completion
  confirmedHours: numeric("confirmed_hours", { precision: 10, scale: 2 }), // Hours confirmed by owner at task completion
  startDate: timestamp("start_date"), // When task started (can be retroactive)
  deadline: timestamp("deadline"),
  priority: varchar("priority", { length: 50 }),
  status: varchar("status", { length: 50 }).default("pending"),
  pdfUrl: text("pdf_url"), // URL to uploaded PDF file in object storage (optional)
  pdfFilename: varchar("pdf_filename", { length: 255 }), // Original filename of uploaded PDF
  pdfFileSize: integer("pdf_file_size"), // File size in bytes
  pdfUploadedById: varchar("pdf_uploaded_by_id").references(() => users.id, { onDelete: "set null" }), // Who uploaded the PDF
  pdfUploadedAt: timestamp("pdf_uploaded_at"), // When the PDF was uploaded
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("tasks_project_idx").on(table.projectId),
  uniqueIndex("tasks_project_task_number_unique_idx").on(table.projectId, table.projectTaskNumber),
]);

// Invitations table
export const invitations = pgTable("invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  token: varchar("token", { length: 255 }).unique().notNull(),
  accessCode: varchar("access_code", { length: 4 }).unique().notNull(), // 4-digit code for quick onboarding
  firstName: varchar("first_name", { length: 255 }).notNull(), // First name of invited person
  lastName: varchar("last_name", { length: 255 }).notNull(), // Last name of invited person
  email: varchar("email"),
  maxUses: integer("max_uses").default(1), // Number of times the invite can be used (1 for single-use)
  uses: integer("uses").default(0).notNull(), // Number of times used so far
  usedAt: timestamp("used_at"),
  usedById: varchar("used_by_id").references(() => users.id, { onDelete: "set null" }),
  createdById: varchar("created_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Events table
export const events = pgTable("events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  eventDate: timestamp("event_date").notNull(),
  location: varchar("location", { length: 255 }),
  isRecurring: boolean("is_recurring").default(false).notNull(),
  recurrencePattern: varchar("recurrence_pattern", { length: 50 }),
  recurrenceEndDate: timestamp("recurrence_end_date"),
  createdById: varchar("created_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Registrations table (autonomous registration, not linked to users)
export const registrations = pgTable("registrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: varchar("first_name", { length: 255 }).notNull(),
  lastName: varchar("last_name", { length: 255 }).notNull(),
  role: varchar("role", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  eventId: varchar("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  registeredAt: timestamp("registered_at").defaultNow(),
});

// Recordings table (AI-powered meeting recordings)
export const recordings = pgTable("recordings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 255 }).notNull(),
  duration: integer("duration").notNull(), // Duration in seconds
  transcription: text("transcription"), // Full transcription from OpenAI
  summary: text("summary"), // AI-generated summary (max 5000 chars)
  status: varchar("status", { length: 50 }).default("pending").notNull(), // pending, processing, completed, failed
  errorMessage: text("error_message"), // Detailed error message if processing fails
  createdById: varchar("created_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recordedAt: timestamp("recorded_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Announcements table (admin post-it style notes)
export const announcements = pgTable("announcements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  isPinned: boolean("is_pinned").default(false).notNull(),
  color: varchar("color", { length: 50 }).default("yellow"), // yellow, blue, green, red, purple
  createdById: varchar("created_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project Members table (multiple users assigned to a project)
export const projectMembers = pgTable("project_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  addedAt: timestamp("added_at").defaultNow(),
}, (table) => [
  index("project_members_project_idx").on(table.projectId),
  uniqueIndex("project_members_unique_idx").on(table.projectId, table.userId),
]);

// Task Assignees table (multiple users assigned to a task)
export const taskAssignees = pgTable("task_assignees", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  addedAt: timestamp("added_at").defaultNow(),
}, (table) => [
  index("task_assignees_task_idx").on(table.taskId),
  uniqueIndex("task_assignees_unique_idx").on(table.taskId, table.userId),
]);

// Absences table (user absences for cost calculation)
export const absences = pgTable("absences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  type: varchar("type", { length: 50 }).notNull(), // permesso, malattia, ferie
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("absences_user_idx").on(table.userId),
  index("absences_dates_idx").on(table.startDate, table.endDate),
]);

// Project Requests table (users request project opening, admins approve)
export const projectRequests = pgTable("project_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectName: varchar("project_name", { length: 255 }).notNull(),
  description: text("description"),
  requestedById: varchar("requested_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 50 }).default("pending").notNull(), // pending, approved, rejected
  approvedById: varchar("approved_by_id").references(() => users.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  projectId: varchar("project_id").references(() => projects.id, { onDelete: "set null" }), // Set when approved
  notes: text("notes"), // Admin notes
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("project_requests_requester_idx").on(table.requestedById),
  index("project_requests_status_idx").on(table.status),
]);

// Repository Files table (shared files for team access - up to 4 files)
export const repositoryFiles = pgTable("repository_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  filename: varchar("filename", { length: 255 }).notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size").notNull(),
  contentType: varchar("content_type", { length: 100 }),
  uploadedById: varchar("uploaded_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("repository_files_uploader_idx").on(table.uploadedById),
]);

// Leads table (lead acquisition from info page)
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: varchar("first_name", { length: 255 }).notNull(),
  lastName: varchar("last_name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  company: varchar("company", { length: 255 }),
  plan: varchar("plan", { length: 50 }).notNull(), // Team Piccolo, Team Medio, Team Grande
  message: text("message"),
  status: varchar("status", { length: 50 }).default("new").notNull(), // new, contacted, converted
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("leads_email_idx").on(table.email),
  index("leads_status_idx").on(table.status),
  index("leads_created_at_idx").on(table.createdAt),
]);

// Gamification Scores table (tracks points earned per completed task)
export const gamificationScores = pgTable("gamification_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  taskId: varchar("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  points: integer("points").notNull().default(0), // Points earned for this task
  daysFromDeadline: integer("days_from_deadline"), // Positive = early, Negative = late, 0 = on time
  completedAt: timestamp("completed_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("gamification_scores_user_idx").on(table.userId),
  index("gamification_scores_task_idx").on(table.taskId),
  index("gamification_scores_completed_at_idx").on(table.completedAt),
  uniqueIndex("gamification_scores_user_task_unique_idx").on(table.userId, table.taskId),
]);

// User Badges table (tracks earned badges per user)
export const userBadges = pgTable("user_badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  badgeType: varchar("badge_type", { length: 50 }).notNull(), // "puntuale", "fulmineo", "team_hero"
  earnedAt: timestamp("earned_at").defaultNow(),
  progress: integer("progress").default(0).notNull(), // Current progress towards badge (e.g., 7/10 tasks)
  isUnlocked: boolean("is_unlocked").default(false).notNull(), // Whether badge is fully unlocked
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("user_badges_user_idx").on(table.userId),
  index("user_badges_type_idx").on(table.badgeType),
  uniqueIndex("user_badges_user_type_unique_idx").on(table.userId, table.badgeType),
]);

// Gift Card Requests table (tracks monthly gift card requests from winners)
export const giftCardRequests = pgTable("gift_card_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  periodYear: integer("period_year").notNull(), // Year of the winning period (e.g., 2025)
  periodMonth: integer("period_month").notNull(), // Month of the winning period (1-12)
  status: varchar("status", { length: 20 }).default("pending").notNull(), // "pending", "approved", "fulfilled", "rejected"
  requestMessage: text("request_message"), // Optional message from the winner
  adminNotes: text("admin_notes"), // Optional admin notes
  processedById: varchar("processed_by_id").references(() => users.id, { onDelete: "set null" }), // Admin who processed the request
  processedAt: timestamp("processed_at"), // When the request was processed
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("gift_card_requests_user_idx").on(table.userId),
  index("gift_card_requests_status_idx").on(table.status),
  index("gift_card_requests_period_idx").on(table.periodYear, table.periodMonth),
  uniqueIndex("gift_card_requests_user_period_unique_idx").on(table.userId, table.periodYear, table.periodMonth),
]);

// Task Time Entries table (tracks hours worked on tasks)
export const taskTimeEntries = pgTable("task_time_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }), // Nullable to preserve audit trail
  workDate: timestamp("work_date").notNull(), // Date when work was performed
  hours: numeric("hours", { precision: 5, scale: 2 }).notNull(), // Hours worked (e.g., 2.5) - must be > 0
  source: varchar("source", { length: 50 }).default("manual").notNull(), // manual, automatic, import
  notes: text("notes"), // Optional notes about the work
  loggedById: varchar("logged_by_id").references(() => users.id, { onDelete: "set null" }), // Nullable to preserve audit trail
  loggedAt: timestamp("logged_at").defaultNow(),
  hourlyRateApplied: numeric("hourly_rate_applied", { precision: 10, scale: 2 }).notNull(), // Hourly rate at time of entry
  cost: numeric("cost", { precision: 10, scale: 2 }).notNull(), // Calculated cost (hours × hourly rate)
  userName: varchar("user_name", { length: 255 }), // Snapshot of user name for historical display
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("task_time_entries_task_idx").on(table.taskId),
  index("task_time_entries_user_idx").on(table.userId),
  index("task_time_entries_work_date_idx").on(table.workDate),
  index("task_time_entries_user_date_idx").on(table.userId, table.workDate),
]);

// User Hourly Rates table (historical hourly rates for users)
export const userHourlyRates = pgTable("user_hourly_rates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  hourlyRate: numeric("hourly_rate", { precision: 10, scale: 2 }).notNull(), // Hourly rate in euros (€/hour)
  effectiveFrom: timestamp("effective_from").notNull(), // When this rate starts being effective
  effectiveTo: timestamp("effective_to"), // When this rate stops being effective (null = current rate)
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("user_hourly_rates_user_idx").on(table.userId),
  index("user_hourly_rates_user_from_idx").on(table.userId, table.effectiveFrom), // Composite index for rate lookups
  index("user_hourly_rates_effective_dates_idx").on(table.effectiveFrom, table.effectiveTo),
]);

// Task Cost Summaries table (frozen snapshot of task costs)
export const taskCostSummaries = pgTable("task_cost_summaries", {
  taskId: varchar("task_id").primaryKey().references(() => tasks.id, { onDelete: "cascade" }),
  totalHours: numeric("total_hours", { precision: 10, scale: 2 }).notNull().default("0"), // Sum of all hours
  totalCost: numeric("total_cost", { precision: 10, scale: 2 }).notNull().default("0"), // Sum of all costs
  breakdown: jsonb("breakdown").notNull().default(sql`'{}'::jsonb`), // JSON with per-resource totals: { userId: { name, hours, rate, cost, role } }
  lastUpdatedAt: timestamp("last_updated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  createdProjects: many(projects),
  createdTasks: many(tasks, { relationName: "createdTasks" }),
  ownedTasks: many(tasks, { relationName: "ownedTasks" }),
  approvedTasks: many(tasks, { relationName: "approvedTasks" }),
  createdInvitations: many(invitations, { relationName: "createdInvitations" }),
  usedInvitations: many(invitations, { relationName: "usedInvitations" }),
  createdEvents: many(events),
  createdRecordings: many(recordings),
  createdAnnouncements: many(announcements),
  projectMemberships: many(projectMembers),
  taskAssignments: many(taskAssignees),
  absences: many(absences),
  requestedProjects: many(projectRequests, { relationName: "requestedProjects" }),
  approvedProjectRequests: many(projectRequests, { relationName: "approvedProjectRequests" }),
  uploadedRepositoryFiles: many(repositoryFiles),
  gamificationScores: many(gamificationScores),
  badges: many(userBadges),
  giftCardRequests: many(giftCardRequests, { relationName: "userGiftCardRequests" }),
  processedGiftCardRequests: many(giftCardRequests, { relationName: "processedGiftCardRequests" }),
  timeEntries: many(taskTimeEntries),
  hourlyRates: many(userHourlyRates),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [projects.createdById],
    references: [users.id],
  }),
  tasks: many(tasks),
  members: many(projectMembers),
}));

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, {
    fields: [projectMembers.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [projectMembers.userId],
    references: [users.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
  owner: one(users, {
    fields: [tasks.ownerId],
    references: [users.id],
    relationName: "ownedTasks",
  }),
  approver: one(users, {
    fields: [tasks.approverId],
    references: [users.id],
    relationName: "approvedTasks",
  }),
  createdBy: one(users, {
    fields: [tasks.createdById],
    references: [users.id],
  }),
  assignees: many(taskAssignees),
  gamificationScores: many(gamificationScores),
  timeEntries: many(taskTimeEntries),
  costSummary: one(taskCostSummaries),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  createdBy: one(users, {
    fields: [invitations.createdById],
    references: [users.id],
    relationName: "createdInvitations",
  }),
  usedBy: one(users, {
    fields: [invitations.usedById],
    references: [users.id],
    relationName: "usedInvitations",
  }),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [events.createdById],
    references: [users.id],
  }),
  registrations: many(registrations),
}));

export const registrationsRelations = relations(registrations, ({ one }) => ({
  event: one(events, {
    fields: [registrations.eventId],
    references: [events.id],
  }),
}));

export const recordingsRelations = relations(recordings, ({ one }) => ({
  createdBy: one(users, {
    fields: [recordings.createdById],
    references: [users.id],
  }),
}));

export const announcementsRelations = relations(announcements, ({ one }) => ({
  createdBy: one(users, {
    fields: [announcements.createdById],
    references: [users.id],
  }),
}));

export const taskAssigneesRelations = relations(taskAssignees, ({ one }) => ({
  task: one(tasks, {
    fields: [taskAssignees.taskId],
    references: [tasks.id],
  }),
  user: one(users, {
    fields: [taskAssignees.userId],
    references: [users.id],
  }),
}));

export const absencesRelations = relations(absences, ({ one }) => ({
  user: one(users, {
    fields: [absences.userId],
    references: [users.id],
  }),
}));

export const projectRequestsRelations = relations(projectRequests, ({ one }) => ({
  requestedBy: one(users, {
    fields: [projectRequests.requestedById],
    references: [users.id],
    relationName: "requestedProjects",
  }),
  approvedBy: one(users, {
    fields: [projectRequests.approvedById],
    references: [users.id],
    relationName: "approvedProjectRequests",
  }),
  project: one(projects, {
    fields: [projectRequests.projectId],
    references: [projects.id],
  }),
}));

export const repositoryFilesRelations = relations(repositoryFiles, ({ one }) => ({
  uploadedBy: one(users, {
    fields: [repositoryFiles.uploadedById],
    references: [users.id],
  }),
}));

export const gamificationScoresRelations = relations(gamificationScores, ({ one }) => ({
  user: one(users, {
    fields: [gamificationScores.userId],
    references: [users.id],
  }),
  task: one(tasks, {
    fields: [gamificationScores.taskId],
    references: [tasks.id],
  }),
}));

export const userBadgesRelations = relations(userBadges, ({ one }) => ({
  user: one(users, {
    fields: [userBadges.userId],
    references: [users.id],
  }),
}));

export const giftCardRequestsRelations = relations(giftCardRequests, ({ one }) => ({
  user: one(users, {
    fields: [giftCardRequests.userId],
    references: [users.id],
    relationName: "userGiftCardRequests",
  }),
  processedBy: one(users, {
    fields: [giftCardRequests.processedById],
    references: [users.id],
    relationName: "processedGiftCardRequests",
  }),
}));

export const taskTimeEntriesRelations = relations(taskTimeEntries, ({ one }) => ({
  task: one(tasks, {
    fields: [taskTimeEntries.taskId],
    references: [tasks.id],
  }),
  user: one(users, {
    fields: [taskTimeEntries.userId],
    references: [users.id],
  }),
  loggedBy: one(users, {
    fields: [taskTimeEntries.loggedById],
    references: [users.id],
  }),
}));

export const userHourlyRatesRelations = relations(userHourlyRates, ({ one }) => ({
  user: one(users, {
    fields: [userHourlyRates.userId],
    references: [users.id],
  }),
}));

export const taskCostSummariesRelations = relations(taskCostSummaries, ({ one }) => ({
  task: one(tasks, {
    fields: [taskCostSummaries.taskId],
    references: [tasks.id],
  }),
}));

// Zod schemas for validation
export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  completed: true,
  completedAt: true,
  confirmedCompletedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  taskNumber: true, // Auto-generated by database (global progressive number)
  projectTaskNumber: true, // Auto-generated by backend (per-project task number)
  completed: true,
  completedAt: true,
  confirmedCompletedAt: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  assigneeIds: z.array(z.string()).default([]), // Array of user IDs to assign to task
  startDate: z.coerce.date().optional().nullable(),
  deadline: z.coerce.date().optional().nullable(),
});

export const insertInvitationSchema = createInsertSchema(invitations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEventSchema = createInsertSchema(events)
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
  })
  .extend({
    eventDate: z.coerce.date(),
    recurrenceEndDate: z.coerce.date().optional().nullable(),
  });

export const insertRegistrationSchema = createInsertSchema(registrations).omit({
  id: true,
  registeredAt: true,
});

export const insertRecordingSchema = createInsertSchema(recordings).omit({
  id: true,
  recordedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdById: true,
});

export const insertProjectMemberSchema = createInsertSchema(projectMembers).omit({
  id: true,
  addedAt: true,
});

export const insertTaskAssigneeSchema = createInsertSchema(taskAssignees).omit({
  id: true,
  addedAt: true,
});

export const insertAbsenceSchema = createInsertSchema(absences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  type: z.enum(["permesso", "malattia", "ferie"]),
});

export const insertProjectRequestSchema = createInsertSchema(projectRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  requestedById: true,
  status: true,
  approvedById: true,
  approvedAt: true,
  projectId: true,
});

export const insertRepositoryFileSchema = createInsertSchema(repositoryFiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  uploadedById: true,
});

export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
}).extend({
  firstName: z.string().min(2, "Il nome deve contenere almeno 2 caratteri"),
  lastName: z.string().min(2, "Il cognome deve contenere almeno 2 caratteri"),
  email: z.string().email("Email non valida"),
  phone: z.string().optional(),
  company: z.string().optional(),
  plan: z.enum(["Team Piccolo", "Team Medio", "Team Grande"], {
    required_error: "Seleziona un piano",
  }),
  message: z.string().optional(),
});

export const insertGamificationScoreSchema = createInsertSchema(gamificationScores).omit({
  id: true,
  createdAt: true,
});

export const insertUserBadgeSchema = createInsertSchema(userBadges).omit({
  id: true,
  createdAt: true,
  earnedAt: true,
});

export const insertGiftCardRequestSchema = createInsertSchema(giftCardRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  processedById: true,
  processedAt: true,
}).extend({
  requestMessage: z.string().max(1000).optional(),
});

// Time Entry Source Whitelist (SECURITY: validates source field)
export const TIME_ENTRY_SOURCES = ["manual", "imported", "system"] as const;
export type TimeEntrySource = typeof TIME_ENTRY_SOURCES[number];

export const insertTaskTimeEntrySchema = createInsertSchema(taskTimeEntries).omit({
  id: true,
  loggedAt: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  hours: z.coerce.number().positive("Le ore devono essere maggiori di zero"),
  workDate: z.coerce.date(),
});

export const createTimeEntryInputSchema = z.object({
  hours: z.number().positive("Hours must be positive"),
  workDate: z.coerce.date(),
  notes: z.string().optional(),
});

export const updateTimeEntryInputSchema = z.object({
  hours: z.number().positive("Hours must be positive").optional(),
  workDate: z.coerce.date().optional(),
  notes: z.string().optional(),
});

export const insertUserHourlyRateSchema = createInsertSchema(userHourlyRates).omit({
  id: true,
  createdAt: true,
}).extend({
  hourlyRate: z.coerce.number().positive("La tariffa oraria deve essere maggiore di zero"),
  effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().optional().nullable(),
});

export const insertTaskCostSummarySchema = createInsertSchema(taskCostSummaries).omit({
  lastUpdatedAt: true,
  createdAt: true,
});

export const updateUserSchema = z.object({
  username: z.string().min(3).optional(),
  email: z.string().email().optional().nullable(),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  status: z.enum(["active", "suspended", "pending"]).optional(),
  isAdmin: z.boolean().optional(),
  dailyRate: z.string().optional(), // Daily rate as string from database numeric type
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertInvitation = z.infer<typeof insertInvitationSchema>;
export type Invitation = typeof invitations.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof events.$inferSelect;
export type InsertRegistration = z.infer<typeof insertRegistrationSchema>;
export type Registration = typeof registrations.$inferSelect;
export type InsertRecording = z.infer<typeof insertRecordingSchema>;
export type Recording = typeof recordings.$inferSelect;
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type Announcement = typeof announcements.$inferSelect;
export type InsertProjectMember = z.infer<typeof insertProjectMemberSchema>;
export type ProjectMember = typeof projectMembers.$inferSelect;
export type InsertTaskAssignee = z.infer<typeof insertTaskAssigneeSchema>;
export type TaskAssignee = typeof taskAssignees.$inferSelect;
export type InsertAbsence = z.infer<typeof insertAbsenceSchema>;
export type Absence = typeof absences.$inferSelect;
export type InsertProjectRequest = z.infer<typeof insertProjectRequestSchema>;
export type ProjectRequest = typeof projectRequests.$inferSelect;
export type InsertRepositoryFile = z.infer<typeof insertRepositoryFileSchema>;
export type RepositoryFile = typeof repositoryFiles.$inferSelect;
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;
export type InsertGamificationScore = z.infer<typeof insertGamificationScoreSchema>;
export type GamificationScore = typeof gamificationScores.$inferSelect;
export type InsertUserBadge = z.infer<typeof insertUserBadgeSchema>;
export type UserBadge = typeof userBadges.$inferSelect;
export type InsertGiftCardRequest = z.infer<typeof insertGiftCardRequestSchema>;
export type GiftCardRequest = typeof giftCardRequests.$inferSelect;
export type InsertTaskTimeEntry = z.infer<typeof insertTaskTimeEntrySchema>;
export type TaskTimeEntry = typeof taskTimeEntries.$inferSelect;
export type InsertUserHourlyRate = z.infer<typeof insertUserHourlyRateSchema>;
export type UserHourlyRate = typeof userHourlyRates.$inferSelect;
export type InsertTaskCostSummary = z.infer<typeof insertTaskCostSummarySchema>;
export type TaskCostSummary = typeof taskCostSummaries.$inferSelect;
