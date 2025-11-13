import { db } from "./db";
import { gamificationScores, userBadges, users, tasks } from "@shared/schema";
import { eq, and, desc, sql, gte } from "drizzle-orm";
import { differenceInDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns";

/**
 * Calculate points for a completed task based on deadline
 * 
 * Rules:
 * - Completed before deadline: P = 10 + (Days early × 2)
 * - Completed exactly on deadline: P = 10
 * - Completed late ≤ 2 days: P = 5
 * - Completed late > 2 days: P = 0
 * - Not completed (optional penalty): P = -5
 */
export function calculateTaskScore(completedAt: Date, deadline: Date | null): {
  points: number;
  daysFromDeadline: number;
} {
  // If no deadline, give base points
  if (!deadline) {
    return { points: 10, daysFromDeadline: 0 };
  }

  // Calculate days difference (positive = early, negative = late)
  const daysFromDeadline = differenceInDays(deadline, completedAt);

  let points = 0;

  if (daysFromDeadline > 0) {
    // Completed before deadline
    points = 10 + (daysFromDeadline * 2);
  } else if (daysFromDeadline === 0) {
    // Completed exactly on deadline
    points = 10;
  } else if (daysFromDeadline >= -2) {
    // Late ≤ 2 days (light penalty)
    points = 5;
  } else {
    // Late > 2 days (no points)
    points = 0;
  }

  return { points, daysFromDeadline };
}

/**
 * Award points for a completed task
 * Uses UPSERT to handle duplicate completion events (idempotent)
 */
export async function awardPointsForTask(
  userId: string,
  taskId: string,
  completedAt: Date,
  deadline: Date | null
): Promise<{ points: number; daysFromDeadline: number }> {
  const { points, daysFromDeadline } = calculateTaskScore(completedAt, deadline);

  // UPSERT: insert if not exists, otherwise do nothing (idempotent)
  // This prevents duplicate scores due to unique constraint on (userId, taskId)
  try {
    await db.insert(gamificationScores).values({
      userId,
      taskId,
      points,
      daysFromDeadline,
      completedAt,
    }).onConflictDoNothing({
      target: [gamificationScores.userId, gamificationScores.taskId],
    });
  } catch (error) {
    console.error(`[Gamification] Error awarding points for task ${taskId}:`, error);
    // Gracefully handle constraint violations - task already scored
  }

  return { points, daysFromDeadline };
}

/**
 * Badge types and their unlock criteria
 */
const BADGE_CRITERIA = {
  puntuale: {
    name: "Puntuale",
    icon: "Clock",
    description: "10 task chiusi in tempo",
    threshold: 10,
    check: async (userId: string) => {
      // Count tasks completed on time or early (daysFromDeadline >= 0)
      const result = await db
        .select({ count: sql<number>`count(*)` })
        .from(gamificationScores)
        .where(
          and(
            eq(gamificationScores.userId, userId),
            gte(gamificationScores.daysFromDeadline, 0)
          )
        );
      
      return Number(result[0]?.count || 0);
    },
  },
  fulmineo: {
    name: "Fulmineo",
    icon: "Zap",
    description: "5 task chiusi con >3 giorni di anticipo",
    threshold: 5,
    check: async (userId: string) => {
      // Count tasks completed >3 days early
      const result = await db
        .select({ count: sql<number>`count(*)` })
        .from(gamificationScores)
        .where(
          and(
            eq(gamificationScores.userId, userId),
            gte(gamificationScores.daysFromDeadline, 4) // >3 days = >= 4
          )
        );
      
      return Number(result[0]?.count || 0);
    },
  },
  team_hero: {
    name: "Team Hero",
    icon: "Award",
    description: "20 task chiusi consecutivamente senza ritardi",
    threshold: 20,
    check: async (userId: string) => {
      // Get all user scores ordered by completion date (oldest first)
      const scores = await db
        .select({
          daysFromDeadline: gamificationScores.daysFromDeadline,
        })
        .from(gamificationScores)
        .where(eq(gamificationScores.userId, userId))
        .orderBy(gamificationScores.completedAt); // ASC order (oldest first)
      
      // Find longest streak of consecutive on-time tasks
      let maxStreak = 0;
      let currentStreak = 0;
      
      for (const score of scores) {
        if (score.daysFromDeadline !== null && score.daysFromDeadline >= 0) {
          currentStreak++;
          maxStreak = Math.max(maxStreak, currentStreak);
        } else {
          currentStreak = 0; // Reset streak on late task
        }
      }
      
      return maxStreak;
    },
  },
};

/**
 * Check and award badges for a user after task completion
 * Once a badge is unlocked, it stays unlocked forever (persistent)
 */
export async function checkAndAwardBadges(userId: string): Promise<void> {
  for (const [badgeType, criteria] of Object.entries(BADGE_CRITERIA)) {
    // Check if badge already unlocked
    const existingBadge = await db
      .select()
      .from(userBadges)
      .where(
        and(
          eq(userBadges.userId, userId),
          eq(userBadges.badgeType, badgeType)
        )
      )
      .limit(1);

    // If badge already unlocked, preserve it and skip recomputation
    if (existingBadge[0]?.isUnlocked) {
      // Badge earned, update progress but keep unlocked
      const progress = await criteria.check(userId);
      try {
        await db
          .update(userBadges)
          .set({ progress })
          .where(
            and(
              eq(userBadges.userId, userId),
              eq(userBadges.badgeType, badgeType)
            )
          );
      } catch (error) {
        console.error(`[Gamification] Error updating progress for unlocked badge ${badgeType}:`, error);
      }
      continue; // Badge stays unlocked
    }

    // Badge not yet unlocked, check if it should be awarded
    const progress = await criteria.check(userId);
    const isUnlocked = progress >= criteria.threshold;

    // UPSERT badge progress
    try {
      await db
        .insert(userBadges)
        .values({
          userId,
          badgeType,
          progress,
          isUnlocked,
          earnedAt: isUnlocked ? new Date() : null,
        })
        .onConflictDoUpdate({
          target: [userBadges.userId, userBadges.badgeType],
          set: {
            progress,
            isUnlocked,
            earnedAt: isUnlocked ? sql`COALESCE(${userBadges.earnedAt}, NOW())` : sql`${userBadges.earnedAt}`,
          },
        });
    } catch (error) {
      console.error(`[Gamification] Error updating badge ${badgeType} for user ${userId}:`, error);
    }
  }
}

/**
 * Get leaderboard - Top users by average weekly points
 * Returns top N users with their total points and task count
 */
export async function getLeaderboard(
  limit: number = 3,
  weekStart?: Date,
  weekEnd?: Date
): Promise<Array<{
  userId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  totalPoints: number;
  taskCount: number;
  averagePoints: number;
}>> {
  // Default to current week if not specified
  const start = weekStart || startOfWeek(new Date(), { weekStartsOn: 1 }); // Monday
  const end = weekEnd || endOfWeek(new Date(), { weekStartsOn: 1 }); // Sunday

  const leaderboard = await db
    .select({
      userId: users.id,
      username: users.username,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
      totalPoints: sql<number>`SUM(${gamificationScores.points})`.mapWith(Number),
      taskCount: sql<number>`COUNT(${gamificationScores.id})`.mapWith(Number),
      averagePoints: sql<number>`ROUND(AVG(${gamificationScores.points}), 2)`.mapWith(Number),
    })
    .from(gamificationScores)
    .innerJoin(users, eq(gamificationScores.userId, users.id))
    .where(
      and(
        gte(gamificationScores.completedAt, start),
        sql`${gamificationScores.completedAt} <= ${end}`
      )
    )
    .groupBy(users.id, users.username, users.firstName, users.lastName, users.profileImageUrl)
    .orderBy(desc(sql`SUM(${gamificationScores.points})`))
    .limit(limit);

  return leaderboard;
}

/**
 * Get user badges with progress
 */
export async function getUserBadges(userId: string): Promise<Array<{
  badgeType: string;
  name: string;
  icon: string;
  description: string;
  progress: number;
  threshold: number;
  isUnlocked: boolean;
  earnedAt: Date | null;
}>> {
  const userBadgeRecords = await db
    .select()
    .from(userBadges)
    .where(eq(userBadges.userId, userId));

  // Merge with badge criteria to include metadata
  const badges = Object.entries(BADGE_CRITERIA).map(([badgeType, criteria]) => {
    const userBadge = userBadgeRecords.find((b) => b.badgeType === badgeType);
    
    return {
      badgeType,
      name: criteria.name,
      icon: criteria.icon,
      description: criteria.description,
      progress: userBadge?.progress || 0,
      threshold: criteria.threshold,
      isUnlocked: userBadge?.isUnlocked || false,
      earnedAt: userBadge?.earnedAt || null,
    };
  });

  return badges;
}

/**
 * Get detailed task scores for a user (for leaderboard expansion)
 */
export async function getUserTaskScores(
  userId: string,
  limit: number = 20
): Promise<Array<{
  taskId: string;
  taskTitle: string;
  taskNumber: number;
  points: number;
  daysFromDeadline: number | null;
  completedAt: Date;
}>> {
  const scores = await db
    .select({
      taskId: gamificationScores.taskId,
      taskTitle: tasks.title,
      taskNumber: tasks.taskNumber,
      points: gamificationScores.points,
      daysFromDeadline: gamificationScores.daysFromDeadline,
      completedAt: gamificationScores.completedAt,
    })
    .from(gamificationScores)
    .innerJoin(tasks, eq(gamificationScores.taskId, tasks.id))
    .where(eq(gamificationScores.userId, userId))
    .orderBy(desc(gamificationScores.completedAt))
    .limit(limit);

  return scores;
}

/**
 * Get monthly leaderboard - Top users by total points in a month
 * Returns top N users with their total points and task count for the specified month
 */
export async function getMonthlyLeaderboard(
  limit: number = 3,
  year?: number,
  month?: number
): Promise<Array<{
  userId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  totalPoints: number;
  taskCount: number;
  averagePoints: number;
}>> {
  // Default to current month if not specified
  const now = new Date();
  const targetYear = year || now.getFullYear();
  const targetMonth = month || now.getMonth() + 1; // JavaScript months are 0-indexed
  
  // Create date for first day of target month
  const targetDate = new Date(targetYear, targetMonth - 1, 1);
  const start = startOfMonth(targetDate);
  const end = endOfMonth(targetDate);

  const leaderboard = await db
    .select({
      userId: users.id,
      username: users.username,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
      totalPoints: sql<number>`SUM(${gamificationScores.points})`.mapWith(Number),
      taskCount: sql<number>`COUNT(${gamificationScores.id})`.mapWith(Number),
      averagePoints: sql<number>`ROUND(AVG(${gamificationScores.points}), 2)`.mapWith(Number),
    })
    .from(gamificationScores)
    .innerJoin(users, eq(gamificationScores.userId, users.id))
    .where(
      and(
        gte(gamificationScores.completedAt, start),
        sql`${gamificationScores.completedAt} <= ${end}`
      )
    )
    .groupBy(users.id, users.username, users.firstName, users.lastName, users.profileImageUrl)
    .orderBy(desc(sql`SUM(${gamificationScores.points})`))
    .limit(limit);

  return leaderboard;
}

/**
 * Get the winner of a specific month
 * Returns the user with most points in the given month, or null if no data
 */
export async function getMonthlyWinner(
  year: number,
  month: number
): Promise<{
  userId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  totalPoints: number;
  taskCount: number;
} | null> {
  const leaderboard = await getMonthlyLeaderboard(1, year, month);
  return leaderboard.length > 0 ? leaderboard[0] : null;
}
