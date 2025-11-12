import {
  users,
  projects,
  tasks,
  recordings,
  repositoryFiles,
  leads,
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
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, count } from "drizzle-orm";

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
}

export const storage = new DatabaseStorage();
