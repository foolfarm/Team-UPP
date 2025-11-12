# TeamUpp - Billboard-Style Task Tracker with Events Management

## Overview
TeamUpp is an internal billboard-style task tracking application for the Foolfarm team, visualizing activities as cards with assignments and deadlines. It also includes a democratic events management system allowing all authenticated users to create, edit, and delete events, with public viewing and registration.

Key capabilities include:
- **Hierarchical Task Numbering**: Project-based and global progressive numbering for tasks.
- **Task Ownership Model**: Tasks have an Owner, an optional Approver, and support multiple Co-owners.
- **Project & Task Management**: Admins manage projects, regular users request project openings. All authenticated users can edit project tasks.
- **Democratic Events Management**: Authenticated users manage events with registration, Google Calendar integration, and participant tracking.
- **Completion Confirmation System**: Democratic task/project completion workflow with admin-only confirmation.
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

### November 12, 2025 - Democratic Task Editing: All Users Can Close/Edit Tasks
- **Feature Implemented**: Enabled all authenticated users to edit and close tasks (previously restricted to owner/admin)
  - Frontend: `billboard.tsx` now shows edit/close buttons for ALL authenticated users (`canEdit = !!user`)
  - Backend: PATCH `/api/tasks/:id` already permitted any authenticated user (only admin confirmation required)
  - Form mapping fix: `EditTaskDialog` now correctly maps frontend `status` enum to backend `completed` boolean
- **Implementation** (client/src/components/edit-task-dialog.tsx):
  - Destructure `status` from form data before building payload: `const { status, ...restData } = data;`
  - Send ONLY `completed` boolean to backend: `completed: status === "completed"`
  - Prevents payload confusion by excluding `status` string entirely
  - Comprehensive query invalidations after task update: `/api/tasks`, `/api/projects`, `/api/tasks/my`, `/api/projects/${projectId}`
- **UI Changes** (client/src/pages/billboard.tsx):
  - Changed `canEdit` logic from `user?.isAdmin || user?.id === task.createdBy.id` to `!!user`
  - Result: Edit/close task buttons now visible to all authenticated users on billboard
- **Business Rules**:
  - Task editing/closing: ALL authenticated users (democratic model)
  - Task completion confirmation: ADMIN ONLY (via separate confirm-completion endpoint)
  - Maintains audit trail: original creator tracked in `createdBy` field
- **Testing**: Architect review confirmed correct implementation with PASS rating
- **Architect Review**: Complete implementation reviewed and approved with PASS rating after payload fix

### November 12, 2025 - Email Notifications for New Task Assignments
- **Feature Implemented**: Automated email notifications for all users involved when a new task is created
  - Owner, Approver (if exists), and ALL Assignees (including invited users) receive email notification
  - Fire-and-forget asynchronous pattern: email sending doesn't block task creation response
- **Implementation** (server/notifications.ts):
  - `sendNewTaskNotification(taskId)`: Core function handling email notification logic
  - Fetches task details with owner, approver, and project information
  - Retrieves ALL assignee IDs from `taskAssignees` table (includes both real users and invited users)
  - For invited users (ID starts with "invitation-"): Fetches email/name from `invitations` table
  - For real users: Fetches email/name from `users` table
  - Deduplicates recipients using Map structure keyed by user/invitation ID
  - Uses SendGrid integration (`getUncachableSendGridClient()`) to send HTML emails
- **Email Template** (server/notifications.ts, `generateNewTaskEmailTemplate`):
  - Professional Italian-language HTML email with TeamUpp branding
  - Includes: task title, description, deadline, project, owner, approver, assignees list
  - Clear call-to-action directing users to TeamUpp dashboard
  - Responsive design for desktop and mobile clients
- **Integration** (server/routes.ts, POST /api/tasks):
  - After successful task creation, calls `sendNewTaskNotification(taskId)` asynchronously
  - No await: email sending runs in background, doesn't delay API response
  - Errors in email sending are logged but don't affect task creation success
- **Invited Users Support**:
  - Invited users with ID format "invitation-{uuid}" receive emails at their invitation email address
  - Email fetched from `invitations` table instead of `users` table
  - Supports full name display: `firstName + lastName` or falls back to email
- **SendGrid Integration**:
  - Uses existing `@sendgrid/mail` integration with pre-configured API key
  - `getUncachableSendGridClient()` ensures fresh client instance (handles token expiration)
  - From email: `no-reply@teamupp.app` (or fallback to configured sender)
  - Subject format: "TeamUpp - Nuovo Task: {task title}"
- **Logging**:
  - `[New Task Notification]` prefix for all notification-related logs
  - Logs: notification start, email sent per recipient, completion summary
  - Error logs include recipient email and error details for troubleshooting
- **Testing**: E2E playwright verification confirmed task creation triggers email notification system without errors
- **Architect Review**: Complete implementation reviewed and approved with PASS rating after invited users fix

### November 12, 2025 - Admin Users Page: Invited Users Filter
- **Problem Resolved**: Invited users appeared in "Gestione Utenti" page and couldn't be deleted
  - Virtual invited users from `invitations` table appeared in admin users list
  - Deletion attempts failed silently (DELETE endpoint tried to delete from `users` table where they don't exist)
  - Users saw "Andrea Cinelli (Invitato)" and "Michael Cimino (Invitato)" that couldn't be removed
- **Solution** (client/src/pages/users.tsx):
  - Added frontend filter to exclude virtual invited users: `users = allUsers?.filter(user => !user.id.startsWith('invitation-'))`
  - Virtual invited users have ID format "invitation-{uuid}", easy to identify and filter
  - "Gestione Utenti" page now shows ONLY real confirmed users from `users` table
- **Design Decision**: 
  - "Gestione Utenti" is for managing confirmed users, not pending invitations
  - Invited users should be managed via `invitations` table or dedicated "Gestione Inviti" page
  - Frontend filter is robust and works even if backend returns invited users unexpectedly
- **Testing**: E2E playwright verification confirmed no users with "(Invitato)" suffix appear in admin users list
- **Architect Review**: Complete implementation reviewed and approved with PASS rating

### November 12, 2025 - Invited Users Task Assignment Fix
- **Problem Resolved**: Fixed foreign key constraint violation when attempting to assign invited users as Owner or Approver
  - Error: `insert or update on table "tasks" violates foreign key constraint "tasks_approver_id_users_id_fk"`
  - Root cause: Invited users (from invitations table) are not in users table, cannot be foreign key references
- **Backend Changes** (server/routes.ts):
  - GET /api/users: Added `includeInvited` query parameter (default: false)
    - Default: Returns only confirmed users from users table
    - With `includeInvited=true`: Includes virtual users from pending invitations with ID format "invitation-{uuid}"
    - Virtual users include: id, username (with "(Invitato)" suffix), firstName, lastName, email, dailyRate: null
  - POST /api/tasks: Added server-side validation
    - Rejects ownerId/approverId that start with "invitation-" prefix
    - Verifies owner exists in users table before task creation
    - Verifies approver exists in users table (if provided) before task creation
    - Returns clear error messages: "Owner deve essere un utente confermato, non un invitato" / "Approver deve essere un utente confermato"
- **Frontend Changes**:
  - CreateTaskDialog (client/src/components/create-task-dialog.tsx):
    - Separate queries: `realUsers` for Owner/Approver (uses /api/users), `allUsersIncludingInvited` for Assignees (uses /api/users?includeInvited=true)
    - Owner/Approver dropdowns: Only show confirmed users (NO invited users)
    - Assignee checkboxes: Show both confirmed users AND invited users with "(Invitato)" suffix
    - Display logic: `user.username || firstName + lastName` to show suffix for invited users
    - Fixed nullable types for status/priority, apiRequest generic type usage
  - EditTaskDialog (client/src/components/edit-task-dialog.tsx): Same changes as CreateTaskDialog
- **Business Rules Enforced**:
  - Owner: REQUIRED, must be confirmed user (NO invited users allowed)
  - Approver: OPTIONAL, if provided must be confirmed user (NO invited users allowed)
  - Assignees (Co-owners): OPTIONAL, can include BOTH confirmed users AND invited users
  - Invited users display with "(Invitato)" suffix in assignee lists for clear identification
- **Testing**: End-to-end playwright verification confirmed Owner/Approver dropdowns exclude invited users, Assignee checkboxes include invited users with "(Invitato)" suffix
- **Architect Review**: Complete implementation reviewed and approved with PASS rating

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
- **Database Schema**: Core tables include `sessions`, `users`, `projects`, `tasks`, `events`, `recordings`, `announcements`, `projectRequests`, `absences`, and `leads`. Extensive foreign keys with cascade deletes. PostgreSQL via Neon serverless driver, Drizzle Kit for migrations.

### Feature Specifications
- **Task Management**: Supports owner, optional approver, and multiple co-owners. Duplication of tasks.
- **Events Management**: Authenticated users can create, edit, delete events; public viewing and registration.
- **AI Features**: AI-powered transcription and summarization for meeting recordings; AI text rewriting for task/project descriptions.
- **Admin Features**: User management, analytics dashboard with project metrics and Excel export, lead management with status tracking.
- **Public-facing features**: `/info` landing page with product details and screenshots; `/demo` interactive sandbox environment.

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