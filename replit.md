# TeamUpp - Billboard-Style Task Tracker with Events Management

## Overview
TeamUpp (Foolfarm Project Planning) is an internal billboard-style task tracking application designed for the Foolfarm team. It visualizes team activities as cards in a grid, showing assignments and deadlines. It also features a democratic events management system where all authenticated users can create, edit, and delete events, with public event viewing and registration capabilities.

Key capabilities include:
- **Hierarchical Task Numbering**: Tasks have a project-based identifier (e.g., "Fasteer-task 1") and a global progressive number (e.g., "#001").
- **Task Ownership Model**: Each task has a required Owner (ownerId), an optional Approver (approverId), and supports multiple Co-owners through the taskAssignees junction table. The Owner is responsible for task completion, the Approver validates the work, and Co-owners collaborate on execution.
- **Task Duplication**: Quick duplicate functionality on billboard page allows cloning tasks with "(copia)" appended to title, status reset to pending, and all fields pre-filled except PDF attachments.
- **Project & Task Management**: Admins can create, edit, and delete projects, while regular users submit project opening requests for admin approval. Projects support multi-user assignment. All authenticated users can democratically edit project tasks.
- **Democratic Events Management**: Dedicated events page where all authenticated users can create, edit, and delete events. Features event registration, Google Calendar integration, and participant tracking. Events display with recurrence support and visual indicators for past events.
- **Completion Confirmation System**: Democratic completion workflow where any authenticated user can mark tasks and projects as completed, followed by admin-only confirmation via sidebar thumbs-up buttons. Sidebar sections "Task Completati" and "Progetti Completati" display completed items awaiting admin confirmation. Timestamps track both completion (`completedAt`) and admin confirmation (`confirmedCompletedAt`).
- **Admin Completed Tasks Dashboard**: An admin-only page to view and export completed tasks.
- **Google Calendar Integration**: One-click "Add to Google Calendar" for tasks and events.
- **AI-Powered Meeting Recordings**: All authenticated users can record meetings with automatic transcription and AI-generated summaries. RecordingButton is visible to all users on the billboard page.
- **AI-Powered Text Rewriting**: All authenticated users can improve task and project titles/descriptions using GPT-4o-mini. Available in all create/edit dialogs (tasks and projects) with rate limiting (10 requests per minute per user), input validation (3-2000 characters), and bilingual support (Italian/English). Provides instant feedback via toast notifications.
- **Admin Announcements Panel**: Post-it style announcements for admins to create, pin, and delete.
- **PDF Attachments**: Tasks support PDF file attachments with secure upload interface that doesn't interfere with form input.
- **Team Repository**: Sidebar section where admins can upload up to 4 files for team sharing. All authenticated users can view and download repository files.
- **Invited Users as Assignees**: Tasks can be pre-assigned to invited users before registration.
- **Task Deadline Alerts**: Automated pop-up alerts for upcoming task deadlines.
- **Admin User Management with Access Codes**: Admins can manage users and view their 4-digit access codes.
- **Sidebar Scadenze (Deadlines) Sections**: Two dedicated sidebar sections - "Scadenze Task" displays upcoming task deadlines (30 days) with urgency indicators and click-to-navigate to specific tasks; "Scadenze Progetti" displays upcoming project deadlines with click-to-navigate to project detail pages. Task navigation includes URL query parameters for auto-scroll and 3-second visual highlighting.
- **Admin Analytics Dashboard**: Admin-only page displaying project metrics, including proportional cost tracking based on user daily rates and task concurrency, with Excel export functionality.
- **Absence Management System**: Users can manage their absences, which are excluded from analytics cost calculations.
- **Access Control**: Invitation-only registration system.
- **Design**: Premium dark Apple-inspired design with mobile responsiveness.

## Recent Changes

### November 11, 2025 - Public Landing Page /info
- **New Public Route**: Created dedicated landing page at `/info` accessible without authentication
- **Target Audience**: Showcases TeamUpp for Startup, PMI (piccole e medie imprese), and Scaleup companies
- **Design Consistency**: Apple-inspired dark premium design matching existing app theme
- **Comprehensive Sections**:
  - Hero section with AI-focused messaging and dual CTAs
  - Social proof metrics (40% time savings, 5-50+ team members, 100% transparency)
  - 6 feature cards (Billboard, AI Meeting Intelligence, Analytics, Events, Workflow, Security)
  - Benefits section highlighting scalability, AI integration, productivity, and collaboration
  - Visual showcase with stock images demonstrating team collaboration
  - Tech stack section featuring OpenAI, Google Calendar, PostgreSQL integrations
  - Final CTA with external link to foolfarm.com/richiedi-informazioni
  - Footer with Foolfarm branding
- **SEO Optimization**: Complete meta tags (title, description, Open Graph) managed via useEffect
- **Fully Responsive**: Tested and verified on mobile (375x667), tablet (768x1024), desktop (1920x1080)
- **External CTAs**: Multiple call-to-action buttons linking to foolfarm.com/richiedi-informazioni
- **Stock Images**: 7 professional stock images showcasing team collaboration and modern workspaces
- **Component Standards**: All shadcn Button and Badge components follow strict sizing guidelines without custom overrides

### November 11, 2025 - Recording Progress Indicator
- **ProcessingRecordingsIndicator Component**: Global persistent indicator showing recording processing status
- **Smart Polling System**: Monitors /api/recordings every 5 seconds to track status changes
- **Status Transition Detection**: Compares previous and current recording states to trigger appropriate notifications
- **Dual Notifications**: 
  - Success toast when recording completes (processing → completed)
  - Error toast with detailed message when recording fails (processing → failed)
- **Non-Blocking Experience**: Users can navigate freely while recordings are processed in background
- **Visual Feedback**: 
  - Animated spinner and progress bar during processing
  - Recording title and status message
  - Clear indication that processing continues in background
- **Global Persistence**: Indicator appears below header on all authenticated pages

### November 11, 2025 - Enhanced Deadline Alert System
- **Updated TaskDeadlineAlert**: Migrated to new ownership model (ownerId, approverId, taskAssignees) from deprecated assignedToId
- **New DeadlineBanner Component**: Visible alert banner on billboard page showing tasks due within 7 days
- **Dual Alert System**: 
  - Pop-up alerts every 24 hours for tasks due in 48 hours
  - Always-visible banner for tasks due in 7 days
- **Urgency Categorization**: Tasks categorized as critical (<24h), urgent (<48h), or upcoming (<7 days) with color-coded badges
- **Interactive Features**: 
  - Expandable/collapsible banner
  - "Mostra tutti" button to view all tasks when more than 5
  - Dismissable banner (hides for current session)
- **Role-Based Filtering**: Shows tasks where user is Owner, Approver, or Co-owner

### November 11, 2025 - Event Registrations Relocated to Right Column
- **UI Reorganization**: Moved event registrations from left sidebar to right column panel on billboard page
- **RegistrationsPanel Component**: New component displaying registrations grouped by event with scrollable list
- **Removed Components**: 
  - Removed RegistrationsSidebarSection from left sidebar
  - Removed EventsSection participant display from billboard main content
- **API Enhancement**: Created `/api/registrations/upcoming` endpoint for future event registrations
- **Layout Consistency**: RegistrationsPanel styled consistently with AnnouncementsPanel above it

### November 10, 2025 - Task Ownership Model Implementation
- **Schema Update**: Renamed `assignedToId` to `ownerId` (required field) and added `approverId` (optional field)
- **Three-tier Ownership**: 
  - Owner: Required, responsible for task completion
  - Approver: Optional, validates completed work
  - Co-owners: Multiple users via taskAssignees junction table
- **UI Improvements**: 
  - Task cards display Owner with avatar, Approver when present, and Co-owners count
  - Improved task card layout with badges on separate line from title for better readability
  - Robust null handling prevents stale rendering when approver is removed
- **Forms**: CreateTaskDialog and EditTaskDialog updated with Owner (required) and Approvatore (optional) select fields
- **Migration**: Successfully updated 3 existing tasks from assignedToId to ownerId

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Technology Stack**: React 18+ with TypeScript, Vite, Wouter for routing, TanStack Query for server state, shadcn/ui (Radix UI) for components, Tailwind CSS for styling.
- **Design System**: Premium dark Apple-inspired theme featuring deep blacks, a premium blue accent, Inter font, enhanced shadows, generous spacing, rounded borders, and glassmorphism effects on modals.
- **Component Architecture**: Utilizes Atomic design principles with reusable UI components, page-level components for routes, custom hooks, and utility functions.
- **State Management**: TanStack Query for server state, `useAuth` hook for authentication, and React hooks for local UI state.

### Backend Architecture
- **Technology Stack**: Node.js with Express.js, TypeScript, Drizzle ORM for PostgreSQL, Neon serverless driver, Passport-local for authentication, OpenAI SDK for AI features.
- **API Design**: RESTful API under `/api/*` with session-based authentication. CRUD operations for core entities. Middleware for logging and JSON parsing. Public endpoints for event viewing and registration, authenticated endpoints for user-specific actions (including event management, meeting recording creation/viewing, and AI text rewriting), and admin-only endpoints for management tasks (e.g., analytics, user management, project request approval, announcements).
- **Authentication & Authorization**: Passport-local with bcrypt (cost 12), `express-session` with `connect-pg-simple`. Implements `isAuthenticated` and `isAdmin` middleware. Features an invitation system with 4-digit access codes for onboarding and IP-based login lockout protection. A democratic permission model allows all authenticated users to create, edit, and delete any task, project, or event, and to record/view meeting recordings and use AI text rewriting. Admin-exclusive features include user management, invitation generation, analytics, announcements, and project creation approval.
- **Data Layer**: Drizzle ORM with `IStorage` abstraction. Schema definitions and Zod schemas for validation.
- **AI Integration**: OpenAI integration with GPT-5 for meeting summaries and GPT-4o-mini for text rewriting. Features dynamic import to prevent startup crashes, per-user rate limiting, and comprehensive cost monitoring logs.

### Database Schema
- **Core Tables**: `sessions`, `users` (with `accessCode` and `dailyRate`), `projects` (with `completed`, `completedAt`, `confirmedCompletedAt`), `projectMembers`, `tasks` (with `taskNumber`, `projectTaskNumber`, `ownerId`, `approverId`, `completed`, `completedAt`, `confirmedCompletedAt`), `taskAssignees`, `invitations`, `events`, `registrations`, `recordings`, `announcements`, `projectRequests`, and `absences`.
- **Task Ownership Relations**: 
  - `ownerId` (required, NOT NULL) → `users.id` with CASCADE on delete
  - `approverId` (optional, nullable) → `users.id` with SET NULL on delete
  - `taskAssignees` junction table for many-to-many co-owner relationships
- **Relationships**: Extensive use of foreign keys with cascade deletes for maintaining data integrity.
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

### AI Services
- OpenAI SDK (`openai`)
  - GPT-5 for meeting summaries
  - GPT-4o-mini for text rewriting
  - Whisper-1 for audio transcription

### Utilities
- date-fns
- date-holidays
- exceljs
- class-variance-authority
- clsx and tailwind-merge
- Zod
- React Hook Form
- node-cron
- express-rate-limit