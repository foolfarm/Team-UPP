# TeamUpp - Billboard-Style Task Tracker with Events Management

## Overview
TeamUpp is an internal billboard-style task tracking application for the Foolfarm team, visualizing activities as cards with assignments and deadlines. It also includes a democratic events management system allowing all authenticated users to create, edit, and delete events, with public viewing and registration.

Key capabilities include:
- **Hierarchical Task Numbering**: Project-based and global progressive numbering for tasks.
- **Task Ownership Model**: Tasks have an Owner, an optional Approver, and support multiple Co-owners.
- **Project & Task Management**: Admins manage projects, regular users request project openings. All authenticated users can edit project tasks.
- **Democratic Events Management**: Authenticated users manage events with registration, Google Calendar integration, and participant tracking.
- **Completion Confirmation System**: Democratic task/project completion workflow with admin-only confirmation.
- **Gamification System (Top Tasker)**: Automated scoring system rewarding task owners for on-time completion with weekly leaderboard, medal display, and achievement badges.
- **AI-Powered Meeting Recordings**: All authenticated users can record meetings with automatic transcription and AI-generated summaries.
- **AI-Powered Text Rewriting**: All authenticated users can improve task and project titles/descriptions using GPT-4o-mini, with rate limiting and bilingual support.
- **Admin Announcements Panel**: Post-it style announcements for admins.
- **PDF Attachments & Team Repository**: Secure PDF file attachments for tasks and an admin-managed team file repository.
- **Task Deadline Alerts**: Automated pop-up alerts and a banner for upcoming deadlines.
- **Admin User Management & Analytics**: Admins manage users, access codes, and view project metrics, cost tracking, and Excel exports.
- **Absence Management System**: Users manage absences, excluded from cost calculations.
- **Access Control**: Invitation-only registration.
- **Public Landing Page & Interactive Demo**: `/info` showcases TeamUpp with real screenshots, and `/demo` provides a fully functional sandbox simulation for prospective customers, including an AI Assistant and recording upload showcase.
- **Lead Acquisition System**: Public form for lead generation with admin management.

## User Preferences
Preferred communication style: Simple, everyday language.

## Recent Changes

### November 12, 2025 - Quick Task Completion Button
- **Feature Implemented**: One-click task completion functionality for improved UX
  - Added "Completa" button directly on task cards for instant task completion
  - Replaced 3-step process (Edit → Change Status → Save) with 1-click completion
  - Green visual theme with CheckCircle2 icon for completion semantics
- **Frontend Implementation** (client/src/pages/billboard.tsx):
  - **completeTaskMutation**: PATCH `/api/tasks/:id` with `{ completed: true }`
    - Invalidates queries: `/api/tasks`, `/api/projects`, `/api/gamification/leaderboard`
    - Toast notifications: "Task completato" (success) / "Errore" (failure)
    - Loading state: "Completamento..." during mutation
  - **"Completa" Button** (linee 937-951):
    - Visible only if: `canEdit && !task.completed`
    - Permission: admin OR task owner OR task creator (canEdit = user.isAdmin || user.id === task.owner.id || user.id === task.createdById)
    - Style: green bg/border (`bg-green-500/10 border-green-500/30 text-green-500`)
    - Positioned BEFORE edit/duplicate/delete buttons (prominent placement)
    - Data-testid: `button-complete-task-{taskId}`
  - **"Completato" Badge** (linee 857-865):
    - Green badge visible only when `task.completed === true`
    - Positioned after task number badges in card header
    - Data-testid: `task-completed-badge-{taskId}`
  - **CheckCircle2 Icon**: Already present in card header, turns green when completed (existing behavior)
- **Integration with Gamification**:
  - Mutation invalidates `/api/gamification/leaderboard` → triggers leaderboard refresh
  - Backend awards points to task OWNER in fire-and-forget pattern (existing behavior)
  - Points immediately reflected in weekly leaderboard after completion
- **User Flow**:
  - **Before**: Click "Modifica" → Change status dropdown → Save (3 interactions + form)
  - **After**: Click "Completa" → Task instantly completed (1 click)
- **Testing**: E2E playwright test verified complete flow - button visible for non-completed tasks, completion triggers backend PATCH, badge appears, button disappears, leaderboard updates, gamification points awarded
- **Architect Review**: PASS - mutation logic correct, visual indicators appropriate, permission model matches requirements, integration with gamification working

### November 12, 2025 - Gamification System "Top Tasker" (Leaderboard & Badges)
- **Feature Implemented**: Complete gamification system to reward task completion performance
  - Automated scoring based on deadline adherence (early completion earns bonus points)
  - Weekly leaderboard displaying Top 3 users with medal icons (gold/silver/bronze)
  - Achievement badge system with 3 badge types unlocked by meeting thresholds
  - Integrated in dashboard right column below Registrazioni Riunioni section
- **Database Schema** (shared/schema.ts):
  - `gamificationScores` table: userId, taskId, points, daysFromDeadline, scoredAt
    - Unique constraint (userId, taskId) prevents duplicate scoring for same task
  - `userBadges` table: userId, badgeType, isUnlocked, progress, lastUpdated
    - Badge types: "puntuale", "fulmineo", "team_hero"
    - Once unlocked, badges stay unlocked forever (isUnlocked never reset to false)
- **Scoring Logic** (server/gamification.ts):
  - **calculateTaskScore**: Points based on deadline performance
    - Completed BEFORE deadline: 10 + (days early × 2) points
    - Completed EXACTLY on deadline: 10 points
    - Completed late ≤2 days: 5 points
    - Completed late >2 days: 0 points
  - **awardPointsForTask**: UPSERT idempotent (onConflictDoNothing prevents duplicates)
  - **checkAndAwardBadges**: Recalculates badge progress and unlocks new badges
    - Preserves unlock status (once unlocked, stays unlocked)
    - Longest streak calculation iterates scores oldest-to-newest (ASC order)
- **Badge System** (server/gamification.ts):
  - **Puntuale** (Clock icon, green): 10 tasks completed on-time or early
  - **Fulmineo** (Flame icon, orange): 5 tasks completed >3 days before deadline
  - **Team Hero** (Users icon, blue): 20 consecutive on-time completions (longest streak)
- **API Endpoints** (server/routes.ts):
  - GET /api/gamification/leaderboard (query: limit, weekStart, weekEnd) → Top N users with totalPoints, taskCount, averagePoints, badges[]
  - GET /api/gamification/user-badges/:userId → badge progress and unlock status
  - GET /api/gamification/user-scores/:userId (query: limit) → detailed task scores
  - All endpoints require isAuthenticated middleware
- **Task Completion Integration** (server/routes.ts, PATCH /api/tasks/:id):
  - Fire-and-forget pattern: gamification runs asynchronously after task completion
  - Verifies: completed === true && !existingTask.completed (first-time completion only)
  - Awards points to task OWNER (not assignees)
  - Checks and awards badges after scoring
  - Errors logged but don't block task update response
  - Logging: "[Gamification]" prefix for debugging
- **Frontend Component** (client/src/components/gamification-leaderboard.tsx):
  - Displays Top 3 users with medal icons (Trophy gold, Medal silver, Award bronze)
  - Rank ≥4 users show numeric rank only (conditional rendering prevents crash)
  - Badge display: only unlocked badges shown with icon + name
  - Responsive design: mobile-first with sm: breakpoints
  - Apple-inspired premium dark theme matching existing UI
  - Loading skeleton state and empty state handling
  - Data-testids: "leaderboard-content", "leaderboard-user-{rank}", "badge-{type}-{rank}"
- **Dashboard Integration** (client/src/pages/billboard.tsx):
  - Leaderboard component in right column after RegistrationsPanel
  - Sticky sidebar behavior (lg:sticky lg:top-6)
  - Responsive layout (w-full lg:w-96 flex-shrink-0)
- **Business Rules**:
  - Points awarded to task OWNER only (not assignees or approver)
  - Scoring idempotent: completing same task multiple times doesn't re-award points
  - Badge unlock persistent: once unlocked, badge stays unlocked forever
  - Leaderboard aggregates by week (configurable with weekStart/weekEnd params)
- **Testing**: E2E playwright verification confirmed task completion triggers scoring, leaderboard updates, UI renders without crashes
- **Architect Review**: Complete implementation reviewed and approved with PASS rating after MedalIcon crash fix (rank ≥4 conditional rendering)

## System Architecture

### UI/UX Decisions
- **Design System**: Premium dark Apple-inspired theme with deep blacks, blue accent, Inter font, enhanced shadows, generous spacing, rounded borders, and glassmorphism effects.
- **Responsiveness**: Mobile-first design ensuring optimal experience across various devices.
- **Component Architecture**: Atomic design principles with reusable UI components and a focus on accessibility (ARIA attributes).

### Technical Implementations
- **Frontend**: React 18+ with TypeScript, Vite, Wouter for routing, TanStack Query for server state, shadcn/ui (Radix UI) for UI components, and Tailwind CSS for styling.
- **Backend**: Node.js with Express.js, TypeScript, Drizzle ORM for PostgreSQL, Neon serverless driver.
- **API**: RESTful API under `/api/*` with session-based authentication, CRUD operations, and middleware for logging and JSON.
- **Authentication & Authorization**: Passport-local with bcrypt, `express-session`, `connect-pg-simple`. `isAuthenticated` and `isAdmin` middleware. Features an invitation system with 4-digit access codes and IP-based login lockout. Democratic permission model for core features.
- **Data Layer**: Drizzle ORM with `IStorage` abstraction and Zod schemas for validation.
- **AI Integration**: OpenAI SDK for GPT-5 (meeting summaries), GPT-4o-mini (text rewriting), and Whisper-1 (audio transcription). Includes dynamic import, per-user rate limiting, and cost monitoring.
- **Scheduled Tasks**: Cron jobs for daily task notifications, nightly cost recalculation, and a recording timeout sweep.
- **Database Schema**: Core tables include `sessions`, `users`, `projects`, `tasks`, `events`, `recordings`, `announcements`, `projectRequests`, `absences`, `leads`, `gamificationScores`, and `userBadges`. Extensive foreign keys with cascade deletes. PostgreSQL via Neon serverless driver, Drizzle Kit for migrations.

### Feature Specifications
- **Task Management**: Supports owner, optional approver, and multiple co-owners. Duplication of tasks. All authenticated users can edit and close tasks. Email notifications are sent for new task assignments to all involved users (owner, approver, assignees, including invited users).
- **Events Management**: Authenticated users can create, edit, delete events; public viewing and registration.
- **AI Features**: AI-powered transcription and summarization for meeting recordings; AI text rewriting for task/project descriptions.
- **Admin Features**: User management (excluding invited users from the main list), analytics dashboard with project metrics and Excel export, lead management with status tracking.
- **Public-facing features**: `/info` landing page with product details and screenshots; `/demo` interactive sandbox environment.
- **Gamification**: Scoring system for task completion rewarding owners, weekly leaderboard, and achievement badges (Puntuale, Fulmineo, Team Hero).

## External Dependencies

### UI Component Library
- Radix UI primitives (`@radix-ui/*`)
- shadcn/ui

### Database Services
- Neon Serverless PostgreSQL (`@neondatabase/serverless`)
- Drizzle ORM (`drizzle-orm`)
- Drizzle Kit (`drizzle-kit`)

### Authentication
- Passport.js (`passport`, `passport-local`)
- Bcrypt (`bcrypt`)
- Express Session (`express-session`)
- Connect PG Simple (`connect-pg-simple`)

### AI Services
- OpenAI SDK (`openai`) for GPT-5, GPT-4o-mini, and Whisper-1.

### Utilities
- `date-fns`
- `date-holidays`
- `exceljs`
- `class-variance-authority`
- `clsx` and `tailwind-merge`
- `Zod`
- `React Hook Form`
- `node-cron`
- `express-rate-limit`
- SendGrid (for email notifications)