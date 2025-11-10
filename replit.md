# Foolfarm Project Planning - Billboard-Style Task Tracker with Events Management

## Overview
Foolfarm Project Planning is an internal billboard-style task tracking application for the Foolfarm team. It displays team activities as cards in a grid, showing assignments and deadlines. It also features an events management section for admins to create and manage recurring events, and for authenticated users to view and register for events autonomously.

Key features include:
- **Landing Page**: Non-authenticated users see a "Login / Registrati" button.
- **Hierarchical Task Numbering**: Each task has a two-tier identifier system:
  - **Primary**: Project-based numbering displayed as "{ProjectName}-task {N}" (e.g., "Fasteer-task 1", "Slowcart-task 2"). Resets per project. Tasks without project show "NO PROJECT-task {N}".
  - **Secondary**: Global progressive numbering "#001, #002, #003..." displayed as muted badge. Never resets.
  - Backend uses transactional retry logic (max 3 attempts) to auto-calculate projectTaskNumber with unique composite index (projectId, projectTaskNumber).
  - All views (billboard, my-tasks, project-detail) display dual-badge pattern with responsive flex-wrap layout.
- **Project & Task Management**: Users can create projects standalone via "Crea Progetto" button or inline during task creation using Select dropdown with "+ Crea nuovo progetto" option.
- **Multi-User Project Assignment**: Projects support multiple team members via checkbox selection during creation. Project cards display member avatars (showing first 3 + overflow count). Backend uses junction table `project_members` with composite unique constraint and transactional, idempotent member insertion.
- **Admin Completed Tasks Dashboard**: Admin-only page (/admin/completed-tasks) displays all completed tasks with sortable table (by task number or project) and CSV export functionality.
- **Google Calendar Integration**: One-click "Add to Google Calendar" for tasks and events, pre-filling details without requiring API authentication.
- **Events Participant Display**: Event cards dynamically show participant lists (count and names) and offer an "Aggiungi Registrazione" button.
- **AI-Powered Meeting Recordings**: Admins can record meetings (max 60 mins) with automatic transcription (OpenAI Whisper) and AI-generated summaries (GPT-4o-mini). All authenticated users can view recordings and summaries. Recordings section positioned below tasks area.
- **Admin Announcements Panel**: Post-it style announcements panel on the right side of billboard. Admins can create, pin, and delete announcements. Pinned announcements appear first. Color-coded post-it notes design.
- **Invited Users as Assignees**: Users invited but not yet registered appear in the assignee dropdown as "virtual users" with "(Invitato)" label. Tasks can be pre-assigned to invited users before they complete registration.
- **Task Deadline Alerts**: Automated pop-up alerts that notify users every 24 hours about tasks expiring within 48 hours. Uses localStorage to track alert frequency. Shows task details with color-coded urgency indicators.
- **Admin User Management with Access Codes**: Admin area displays assigned 4-digit access codes for each user in both the user table and edit dialog. Codes are shown as read-only badges in monospace font for easy readability.
- **Sidebar Scadenze (Deadlines) Section**: Dedicated section in the left sidebar displaying upcoming task deadlines. Features include:
  - Real-time list of non-completed tasks with deadlines within the next 30 days
  - Ordered by deadline (most urgent first)
  - Color-coded urgency badges: 0-2 days (red/destructive), 3-7 days (blue/default), 8+ days (gray/secondary)
  - Shows days remaining in format: "Oggi" (today), "1g", "Xg"
  - Displays task title, project-task ID, and deadline date with Clock icon
  - Scrollable area (200px height) for multiple tasks
  - Auto-refresh every 60 seconds to keep data current
  - Empty state: "Nessuna scadenza imminente"
- **Billboard Layout**: Two-column layout with main content (tasks + recordings) on left and announcements panel (sticky) on right side on desktop. Vertical single-column layout on mobile devices.
- **Admin Analytics Dashboard**: Admin-only analytics page (/analytics) displaying project metrics with year-based filtering (2021-2025). Features include:
  - Working days calculation excluding weekends and Italian statutory holidays (using date-holidays library with CET/CEST timezone support)
  - **Proportional Cost Tracking**: Each user has a `dailyRate` (€/day) configurable by admins. Analytics uses a sophisticated proportional cost allocation algorithm:
    - **Algorithm**: For each working day in a task's duration, the user's dailyRate is divided by the number of concurrent tasks the user is working on that day
    - **Example**: If a user has dailyRate=100€/day and works on 2 tasks simultaneously for 5 days, each task receives (100€ / 2) × 5 = 250€
    - **Implementation**: Pre-computes user task calendars (Map<userId, Map<date, Set<taskIds>>>) to efficiently calculate concurrent task counts
    - **Deduplication**: Assignees from both `taskAssignees` junction table and legacy `assignedTo` field are merged to prevent double-counting
    - **Working Days Only**: Excludes weekends and Italian statutory holidays using date-holidays library
    - Task cost = sum of proportional daily costs across all working days
    - User cost in project = sum of their proportional task costs
    - Project total cost = sum of all task costs
    - **Note**: Historical analytics totals may differ from previous calculations due to proportional allocation logic (effective Nov 2025)
  - KPI summary cards: Total Projects, Working Days, Total Cost (€), Total Tasks, Completed Tasks
  - Per-project analytics: start/end dates, total working days, total cost, task counts, user breakdown
  - Expandable project cards showing detailed user participation with daily rates, proportional costs, and task distribution
  - Excel export functionality with server-side generation (exceljs) downloading progetti_YYYY.xlsx including cost columns
  - Per-user working days distribution: proportional days based on concurrent task allocation (fractional values possible)
  - Currency formatting via Intl.NumberFormat for consistent € display
- **Access Control**: Invitation-only registration system. Admins generate invitation links, and users cannot self-register without a valid token.
- **Design**: Premium dark Apple-inspired design for the authenticated billboard/dashboard.
- **Mobile Responsive Design**: Fully responsive mobile-first design with adaptive layouts for all pages (Dashboard, My Tasks, Projects, Team). Mobile header with SidebarTrigger for navigation. Reduced padding and optimized button sizes for mobile viewports (<768px). Layout switches from two-column to vertical on mobile.

The application is a full-stack TypeScript solution with a React frontend, Express backend, PostgreSQL for data, and custom username/password authentication with Passport-local.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Technology Stack**: React 18+ with TypeScript, Vite, Wouter for routing, TanStack Query for server state, shadcn/ui (Radix UI) for components, Tailwind CSS for styling.
- **Design System**: Premium dark Apple-inspired theme with deep blacks, a premium blue accent, Inter font, enhanced shadows, generous spacing, and rounded borders. Glassmorphism effects on modals.
- **Component Architecture**: Atomic design, reusable UI components, page-level components for routes (/, /login, /register, /dashboard), custom hooks for cross-cutting concerns, and utility functions for Google Calendar URL generation.
- **State Management**: TanStack Query for server state, `useAuth` hook for authentication state, React hooks for local UI state.

### Backend Architecture
- **Technology Stack**: Node.js with Express.js, TypeScript, Drizzle ORM for PostgreSQL, Neon serverless driver, Passport-local for authentication.
- **API Design**: RESTful API under `/api/*` with session-based authentication. CRUD operations for users, projects, tasks, events, and registrations. Middleware for logging and JSON parsing. `app.set('trust proxy', 1)` for IP handling.
  - **Public Endpoints**: `GET /api/events` (events with registrations), `POST /api/registrations` (event registration).
  - **Admin-only Endpoints**: `GET /api/events/:id/registrations`, recording management, announcements management, user management, invitation management, `GET /api/analytics/projects?year=YYYY` (project analytics with working days calculation), `GET /api/analytics/projects/export?year=YYYY` (Excel export).
  - **Authenticated User Endpoints**: All authenticated users can create, edit, and delete any task, project, or event (democratic permissions). `GET /api/tasks/upcoming` (upcoming tasks with deadlines within 30 days, ordered by deadline).
- **Authentication & Authorization**: Passport-local with bcrypt (cost 12), `express-session` with `connect-pg-simple` (7-day TTL, httpOnly/secure cookies). `isAuthenticated` and `isAdmin` middleware. Rate limiting on login.
  - **Invitation System**: Simplified 4-digit code onboarding. Admins generate invitation links (256-bit token) and a separate 4-digit `accessCode`. Both are required for registration (`POST /api/auth/onboard`). Tokens expire after 7 days. Rate limiting on onboarding.
  - **Login Lockout Protection**: IP-based brute-force protection for 4-digit access code authentication. Max 3 failed attempts per IP before 15-minute lockout. Progressive feedback messages ("Tentativi rimasti: 2/1" → "Bloccato per 15 minuti"). In-memory tracking with automatic cleanup. Lockout persists even with correct code. Uses secure `req.ip` (respects `trust proxy` config) to prevent header spoofing bypass.
  - **Permissions**: Democratic permission model where all authenticated users can create, edit, and delete any task, project, or event. Multi-user assignment supported for both tasks and projects. Admin-exclusive features: user management, invitation generation, analytics dashboard, announcements, and meeting recordings creation.
- **Data Layer**: Drizzle ORM with `IStorage` abstraction. Schema definitions in `/shared/schema.ts`, Zod schemas for validation.

### Database Schema
- **Core Tables**:
    - `sessions`: Passport session storage.
    - `users`: User profiles with `id`, `username`, `email`, `passwordHash`, `accessCode` (4-digit personal login code), `isAdmin` flag, `dailyRate` (numeric, daily cost rate in €/day for analytics cost calculation), `status`, `lastLoginAt`.
    - `projects`: `title`, `description`, `deadline`, `creator`.
    - `projectMembers`: Junction table for multi-user project assignment with `projectId`, `userId`, composite unique constraint on (projectId, userId), cascade delete.
    - `tasks`: `taskNumber` (serial, auto-increment, unique global progressive), `projectTaskNumber` (integer, per-project sequential numbering), `title`, `description`, `status`, `priority`, `assignee`, `project`, `creator`, `deadline`. Unique composite index on (projectId, projectTaskNumber) prevents duplicates within same project.
    - `invitations`: `token`, `accessCode` (4-digit unique code), `firstName`, `lastName`, `email` (optional), `uses`, `maxUses`, `usedAt`, `usedById`, `createdById`, `expiresAt`.
    - `events`: `title`, `description`, `eventDate`, `location`, `isRecurring`, `recurrencePattern`, `recurrenceEndDate`, `createdById`.
    - `registrations`: `firstName`, `lastName`, `role`, `email`, `eventId`.
    - `recordings`: `title`, `duration`, `transcription`, `summary`, `status`, `createdById`.
    - `announcements`: `title`, `content`, `isPinned`, `color`, `createdById`.
- **Relationships**: Cascade deletes for projects, tasks, events, recordings, announcements, and projectMembers related to creators/references. Registrations linked to events. Invitations linked to creators and users.
- **Configuration**: PostgreSQL via Neon serverless driver, Drizzle Kit for migrations.

## External Dependencies

### UI Component Library
- Radix UI primitives (`@radix-ui/*`)
- shadcn/ui pattern

### Database Services
- Neon Serverless PostgreSQL (`@neondatabase/serverless`)
- Drizzle ORM (`drizzle-orm`)
- Drizzle Kit (`drizzle-kit`)

### Authentication
- Passport.js (`passport`) with `passport-local`
- Bcrypt (`bcrypt`)
- Express Session (`express-session`)
- Connect PG Simple (`connect-pg-simple`)

### Utilities
- date-fns (with Italian locale)
- date-holidays (Italian statutory holidays calendar)
- exceljs (server-side Excel generation)
- class-variance-authority
- clsx and tailwind-merge
- Zod
- React Hook Form with Zod resolver
- node-cron (scheduled background tasks)

## Recent Updates (November 2025)

### Absence Management System
Complete absence tracking system integrated with analytics cost calculation. Users can create, view, and delete their own absences. Absence days are automatically excluded from proportional cost calculations in analytics.

**Key Components**:
- Frontend: `/absences` page with form, table, and date range picker. Accessible via sidebar menu item "Assenze" (CalendarOff icon)
- Backend: `absences` table, CRUD API endpoints (`GET/POST/DELETE /api/absences`), cron job infrastructure
- Analytics: `calculateProportionalTaskCosts` utility excludes absence periods from cost attribution
- Automation: Nightly cron job at 23:59 (Europe/Rome timezone) in `server/cronJobs.ts`

**Files Modified**: `client/src/App.tsx`, `client/src/components/app-sidebar.tsx`, `client/src/pages/absences.tsx`, `server/index.ts`, `server/cronJobs.ts`, `server/routes.ts`, `server/utils/costAllocation.ts`, `shared/schema.ts`