import {
  users,
  projects,
  tasks,
  recordings,
  repositoryFiles,
  leads,
  taskTimeEntries,
  userHourlyRates,
  taskCostSummaries,
  absences,
  type User,
  type UpsertUser,
  type Project,
  type InsertProject,
  type Task,
  type InsertTask,
  type Recording,
  type InsertRecording,
  type RepositoryFile,
  type InsertRepositoryFile,
  type Lead,
  type InsertLead,
  type TaskTimeEntry,
  type InsertTaskTimeEntry,
  type UserHourlyRate,
  type InsertUserHourlyRate,
  type TaskCostSummary,
  type InsertTaskCostSummary,
  type Absence,
  type InsertAbsence,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, count, gte, lte, isNull } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, user: Partial<UpsertUser>): Promise<User | undefined>;
  deleteUser(id: string): Promise<void>;
  
  getProject(id: string): Promise<Project | undefined>;
  getProjects(): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<void>;
  
  getTask(id: string): Promise<Task | undefined>;
  getTasks(projectId: string): Promise<Task[]>;
  getTasksByAssignee(assignedToId: string): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, task: Partial<InsertTask>): Promise<Task | undefined>;
  deleteTask(id: string): Promise<void>;

  getRecording(id: string): Promise<Recording | undefined>;
  getAllRecordings(): Promise<Recording[]>;
  createRecording(recording: InsertRecording): Promise<Recording>;
  updateRecording(id: string, recording: Partial<InsertRecording>): Promise<Recording | undefined>;
  deleteRecording(id: string): Promise<void>;

  getRepositoryFiles(): Promise<RepositoryFile[]>;
  createRepositoryFile(file: InsertRepositoryFile): Promise<RepositoryFile>;
  deleteRepositoryFile(id: string): Promise<void>;
  getRepositoryFilesCount(): Promise<number>;

  getLeads(): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLeadStatus(id: string, status: string): Promise<Lead | undefined>;

  getTaskTimeEntry(id: string): Promise<TaskTimeEntry | undefined>;
  getTaskTimeEntries(taskId: string): Promise<TaskTimeEntry[]>;
  getUserTimeEntries(userId: string, startDate?: Date, endDate?: Date): Promise<TaskTimeEntry[]>;
  createTaskTimeEntry(entry: InsertTaskTimeEntry): Promise<TaskTimeEntry>;
  updateTaskTimeEntry(id: string, entry: Partial<InsertTaskTimeEntry>): Promise<TaskTimeEntry | undefined>;
  deleteTaskTimeEntry(id: string): Promise<void>;

  getCurrentHourlyRate(userId: string, asOfDate?: Date): Promise<UserHourlyRate | undefined>;
  getUserHourlyRates(userId: string): Promise<UserHourlyRate[]>;
  createUserHourlyRate(rate: InsertUserHourlyRate): Promise<UserHourlyRate>;

  getTaskCostSummary(taskId: string): Promise<TaskCostSummary | undefined>;
  upsertTaskCostSummary(summary: InsertTaskCostSummary): Promise<TaskCostSummary>;

  getAbsencesForUser(userId: string, startDate?: Date, endDate?: Date): Promise<Absence[]>;

  getCompletedTasks(filters?: {
    projectId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<Task[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.email,
        set: {
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUser(id: string, userData: Partial<UpsertUser>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects);
  }

  async createProject(projectData: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(projects)
      .values(projectData)
      .returning();
    return project;
  }

  async updateProject(id: string, projectData: Partial<InsertProject>): Promise<Project | undefined> {
    const [project] = await db
      .update(projects)
      .set({ ...projectData, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getTask(id: string): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async getTasks(projectId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.projectId, projectId));
  }

  async getTasksByAssignee(assignedToId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.ownerId, assignedToId));
  }

  async createTask(taskData: InsertTask): Promise<Task> {
    const [task] = await db
      .insert(tasks)
      .values(taskData)
      .returning();
    return task;
  }

  async updateTask(id: string, taskData: Partial<InsertTask>): Promise<Task | undefined> {
    const [task] = await db
      .update(tasks)
      .set({ ...taskData, updatedAt: new Date() })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async deleteTask(id: string): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  async getRecording(id: string): Promise<Recording | undefined> {
    const [recording] = await db.select().from(recordings).where(eq(recordings.id, id));
    return recording;
  }

  async getAllRecordings(): Promise<Recording[]> {
    return await db.select().from(recordings).orderBy(desc(recordings.recordedAt));
  }

  async createRecording(recordingData: InsertRecording): Promise<Recording> {
    const [recording] = await db
      .insert(recordings)
      .values(recordingData)
      .returning();
    return recording;
  }

  async updateRecording(id: string, recordingData: Partial<InsertRecording>): Promise<Recording | undefined> {
    const [recording] = await db
      .update(recordings)
      .set({ ...recordingData, updatedAt: new Date() })
      .where(eq(recordings.id, id))
      .returning();
    return recording;
  }

  async deleteRecording(id: string): Promise<void> {
    await db.delete(recordings).where(eq(recordings.id, id));
  }

  async getRepositoryFiles(): Promise<RepositoryFile[]> {
    const files = await db
      .select({
        id: repositoryFiles.id,
        filename: repositoryFiles.filename,
        fileUrl: repositoryFiles.fileUrl,
        fileSize: repositoryFiles.fileSize,
        contentType: repositoryFiles.contentType,
        description: repositoryFiles.description,
        createdAt: repositoryFiles.createdAt,
        updatedAt: repositoryFiles.updatedAt,
        uploadedById: repositoryFiles.uploadedById,
        uploadedBy: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        },
      })
      .from(repositoryFiles)
      .leftJoin(users, eq(repositoryFiles.uploadedById, users.id))
      .orderBy(desc(repositoryFiles.createdAt));
    
    return files.map(file => ({
      id: file.id,
      filename: file.filename,
      fileUrl: file.fileUrl,
      fileSize: file.fileSize,
      contentType: file.contentType,
      description: file.description,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt,
      uploadedById: file.uploadedById,
      uploadedBy: file.uploadedBy?.id ? file.uploadedBy : undefined,
    })) as RepositoryFile[];
  }

  async createRepositoryFile(fileData: InsertRepositoryFile): Promise<RepositoryFile> {
    const [file] = await db
      .insert(repositoryFiles)
      .values(fileData)
      .returning();
    return file;
  }

  async deleteRepositoryFile(id: string): Promise<void> {
    await db.delete(repositoryFiles).where(eq(repositoryFiles.id, id));
  }

  async getRepositoryFilesCount(): Promise<number> {
    const [result] = await db
      .select({ count: count() })
      .from(repositoryFiles);
    return result?.count || 0;
  }

  async getLeads(): Promise<Lead[]> {
    return await db.select().from(leads).orderBy(desc(leads.createdAt));
  }

  async createLead(leadData: InsertLead): Promise<Lead> {
    const [lead] = await db
      .insert(leads)
      .values(leadData)
      .returning();
    return lead;
  }

  async updateLeadStatus(id: string, status: string): Promise<Lead | undefined> {
    const [lead] = await db
      .update(leads)
      .set({ status, updatedAt: new Date() })
      .where(eq(leads.id, id))
      .returning();
    return lead;
  }

  async getTaskTimeEntry(id: string): Promise<TaskTimeEntry | undefined> {
    const [entry] = await db.select().from(taskTimeEntries).where(eq(taskTimeEntries.id, id));
    return entry;
  }

  async getTaskTimeEntries(taskId: string): Promise<TaskTimeEntry[]> {
    return await db
      .select()
      .from(taskTimeEntries)
      .where(eq(taskTimeEntries.taskId, taskId))
      .orderBy(desc(taskTimeEntries.workDate));
  }

  async getUserTimeEntries(userId: string, startDate?: Date, endDate?: Date): Promise<TaskTimeEntry[]> {
    let predicate = eq(taskTimeEntries.userId, userId);

    const conditions = [];
    if (startDate) conditions.push(gte(taskTimeEntries.workDate, startDate));
    if (endDate) conditions.push(lte(taskTimeEntries.workDate, endDate));

    if (conditions.length > 0) {
      predicate = and(predicate, ...conditions)!;
    }

    return await db
      .select()
      .from(taskTimeEntries)
      .where(predicate)
      .orderBy(desc(taskTimeEntries.workDate));
  }

  async createTaskTimeEntry(entryData: InsertTaskTimeEntry): Promise<TaskTimeEntry> {
    const dataToInsert = {
      ...entryData,
      hours: entryData.hours.toString(),
      hourlyRateApplied: entryData.hourlyRateApplied.toString(),
      cost: entryData.cost.toString(),
    };
    
    const [entry] = await db
      .insert(taskTimeEntries)
      .values(dataToInsert)
      .returning();
    return entry;
  }

  async updateTaskTimeEntry(id: string, entryData: Partial<InsertTaskTimeEntry>): Promise<TaskTimeEntry | undefined> {
    const dataToUpdate: any = { ...entryData, updatedAt: new Date() };
    
    if (entryData.hours !== undefined) {
      dataToUpdate.hours = entryData.hours.toString();
    }
    if (entryData.hourlyRateApplied !== undefined) {
      dataToUpdate.hourlyRateApplied = entryData.hourlyRateApplied.toString();
    }
    if (entryData.cost !== undefined) {
      dataToUpdate.cost = entryData.cost.toString();
    }
    
    const [entry] = await db
      .update(taskTimeEntries)
      .set(dataToUpdate)
      .where(eq(taskTimeEntries.id, id))
      .returning();
    return entry;
  }

  async deleteTaskTimeEntry(id: string): Promise<void> {
    await db.delete(taskTimeEntries).where(eq(taskTimeEntries.id, id));
  }

  async getCurrentHourlyRate(userId: string, asOfDate?: Date): Promise<UserHourlyRate | undefined> {
    const targetDate = asOfDate || new Date();
    
    const [rate] = await db
      .select()
      .from(userHourlyRates)
      .where(
        and(
          eq(userHourlyRates.userId, userId),
          lte(userHourlyRates.effectiveFrom, targetDate),
          or(
            isNull(userHourlyRates.effectiveTo),
            gte(userHourlyRates.effectiveTo, targetDate)
          )
        )
      )
      .orderBy(desc(userHourlyRates.effectiveFrom))
      .limit(1);
    
    return rate;
  }

  async getUserHourlyRates(userId: string): Promise<UserHourlyRate[]> {
    return await db
      .select()
      .from(userHourlyRates)
      .where(eq(userHourlyRates.userId, userId))
      .orderBy(desc(userHourlyRates.effectiveFrom));
  }

  async createUserHourlyRate(rateData: InsertUserHourlyRate): Promise<UserHourlyRate> {
    const dataToInsert = {
      ...rateData,
      hourlyRate: rateData.hourlyRate.toString(),
    };
    
    const [rate] = await db
      .insert(userHourlyRates)
      .values(dataToInsert)
      .returning();
    return rate;
  }

  async getTaskCostSummary(taskId: string): Promise<TaskCostSummary | undefined> {
    const [summary] = await db
      .select()
      .from(taskCostSummaries)
      .where(eq(taskCostSummaries.taskId, taskId));
    return summary;
  }

  async upsertTaskCostSummary(summaryData: InsertTaskCostSummary): Promise<TaskCostSummary> {
    const totalHours = summaryData.totalHours ?? 0;
    const totalCost = summaryData.totalCost ?? 0;
    
    const dataToUpsert = {
      ...summaryData,
      totalHours: totalHours.toString(),
      totalCost: totalCost.toString(),
    };
    
    const [summary] = await db
      .insert(taskCostSummaries)
      .values(dataToUpsert)
      .onConflictDoUpdate({
        target: taskCostSummaries.taskId,
        set: {
          totalHours: totalHours.toString(),
          totalCost: totalCost.toString(),
          breakdown: summaryData.breakdown,
          lastUpdatedAt: new Date(),
        },
      })
      .returning();
    return summary;
  }

  async getAbsencesForUser(userId: string, startDate?: Date, endDate?: Date): Promise<Absence[]> {
    let predicate = eq(absences.userId, userId);
    
    const conditions = [];
    if (startDate) {
      conditions.push(
        or(
          gte(absences.endDate, startDate),
          isNull(absences.endDate)
        )!
      );
    }
    if (endDate) conditions.push(lte(absences.startDate, endDate));
    
    if (conditions.length > 0) {
      predicate = and(predicate, ...conditions)!;
    }
    
    return await db.select().from(absences).where(predicate).orderBy(absences.startDate);
  }

  async getCompletedTasks(filters: {
    projectId?: string;
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<Task[]> {
    const conditions = [eq(tasks.status, 'completed')];
    
    if (filters.projectId) {
      conditions.push(eq(tasks.projectId, filters.projectId));
    }
    
    if (filters.startDate) {
      conditions.push(gte(tasks.completedAt, filters.startDate));
    }
    
    if (filters.endDate) {
      conditions.push(lte(tasks.completedAt, filters.endDate));
    }
    
    return await db
      .select()
      .from(tasks)
      .where(and(...conditions)!);
  }
}

export const storage = new DatabaseStorage();
