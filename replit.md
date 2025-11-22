# TeamUpp - Billboard-Style Task Tracker with Events Management

## Overview
TeamUpp is an internal billboard-style task tracking application for the Foolfarm team, designed to visualize activities as cards with assignments and deadlines. It also incorporates a democratic events management system where all authenticated users can create, edit, and delete events, with public viewing and registration.

## Recent Changes (November 22, 2025)
- **Billboard Upcoming Events Panel**: Replaced "Registrazioni Riunioni" section with "Prossimi Eventi" in Billboard page right sidebar:
  - New component `UpcomingEventsPanel` shows next 3 upcoming events sorted by date ascending
  - **Sidebar Order**: Positioned between Annunci and Top Tasker (Annunci → Prossimi Eventi → Top Tasker)
  - Smart filtering: events with date >= now (includes same-day events)
  - Compact sidebar design with calendar icon, event title, date/time, location
  - Hash anchor navigation: clicking card navigates to `/events#event-{id}` with automatic scroll
  - "Vedi tutti" button links to full Events page
  - Empty state: "Nessun evento in programma" when no upcoming events
  - All interactive elements instrumented with data-testid for testing
  - Events page updated with `id="event-{id}"` on cards to support hash anchor scrolling
  - Verified with Playwright tests across desktop (1920x1080) and tablet (768x1024) viewports
- **Dashboard Upcoming Events Section**: Added "Prossimi Eventi" section to Dashboard showing next 3 upcoming events (same features as Billboard panel but in full-width card format)

## Previous Changes (November 21, 2025)
- **Billboard Toolbar Restructuring**: Transformed toolbar from vertical sidebar layout to compact horizontal full-width bar positioned below header:
  - Sticky positioning (`top-[65px]`) to remain visible during scroll
  - Full-width design with glassmorphism effect (bg-card/95, backdrop-blur)
  - All controls on single row: Vista dropdown, Active/Completed tabs, action buttons
  - Responsive with overflow-x-auto for horizontal scrolling on mobile
  - Admin-only buttons (Gestisci Eventi, Test Notifiche, Gestisci Inviti) conditionally rendered
  - Hero Stats Bar repositioned after toolbar (instead of before)
  - Verified with Playwright tests across desktop (1920x1080), tablet (768x1024), and mobile (375x667)

## Previous Changes (November 19, 2025)
- **I Miei Task Visibility Fix**: Fixed critical bug where tasks didn't appear in "I Miei Task" page after completion. Modified `/api/tasks/my` endpoint to include tasks where user is owner, approver, or assignee (previously only showed tasks where user was assignee)
- **Production Logout Fix**: Added `res.clearCookie('connect.sid')` to logout endpoint with proper security flags (httpOnly, secure in production, sameSite: lax) to ensure session cookie is removed from browser
- **Mobile Responsiveness Improvements**: Comprehensive mobile-first responsive design updates across Dashboard, I Miei Task, and Billboard/Project Detail pages:
  - Reduced text sizes on mobile with md: breakpoints (text-2xl md:text-3xl for titles, text-3xl md:text-4xl for numbers)
  - Smaller badges on mobile (text-[10px] md:text-xs) for better readability
  - Reduced padding on mobile (p-3 md:p-4 for cards, p-4 md:p-6 for containers)
  - Responsive icons and avatars (w-4 h-4 md:w-5 md:h-5 for icons, w-5 h-5 md:w-6 md:h-6 for avatars)
  - Flexible button layouts with hidden text on small screens
  - Line clamping for task descriptions (line-clamp-2) to prevent overflow
- **End-to-End Testing**: Verified logout fix, responsive design, and I Miei Task visibility with Playwright tests

## Previous Changes (November 18, 2025)
- **Project Costs Aggregation Feature**: New admin page (`/admin/project-costs`) showing total costs, hours, and task count aggregated by project with expandable task details
- **Enhanced Delete UX**: Added loading spinner and disabled state to delete button during mutation for better user feedback
- **Completed Task Delete Functionality**: Implemented admin-only deletion of completed tasks with confirmation dialog and proper security (isAdmin middleware)
- **Cache Invalidation Fix**: Corrected query cache invalidation strategy using `exact: false` to match all filtered/sorted query variants
- **End-to-End Testing**: Verified deletion flow with Playwright (AlertDialog confirmation, DELETE 200 OK, UI auto-refresh, success toast)
- **Fixed Task Completati Page Crash**: Resolved frontend crash caused by incorrect JSON structure in `breakdown` field of `task_cost_summaries` table
- **Populated User Hourly Rates**: Successfully migrated all production users from `daily_rate` to `user_hourly_rates` table with historical tracking
- **Cost Calculation Fix**: All 16 completed tasks now have correctly calculated costs based on owner hourly rates (€6.25/h to €70.50/h range)
- **TypeScript Code Quality**: Eliminated all 20 LSP errors in `admin-completed-tasks.tsx` by adding explicit type annotations
- **Production Data Migration**: Converted breakdown JSON from string to object format and added missing `userId` field for proper frontend rendering

Key capabilities include:
- **Light/Dark Theme Toggle**: Users can switch between light and dark themes using a lightbulb icon in the header, with preference saved to localStorage.
- **Hierarchical Task Numbering**: Project-based and global progressive numbering for tasks.
- **Task Ownership Model**: Tasks have an Owner, an optional Approver, and support multiple Co-owners.
- **Project & Task Management**: Admins manage projects, regular users request project openings. All authenticated users can edit project tasks.
- **Democratic Events Management**: Authenticated users manage events with registration, Google Calendar integration, and participant tracking.
- **Completion Confirmation System**: Democratic task/project completion workflow with admin-only confirmation.
- **Gamification System (Top Tasker)**: Automated scoring system rewarding task owners for on-time completion with a monthly leaderboard, medal display, and achievement badges.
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

## System Architecture

### UI/UX Decisions
- **Design System**: Premium Apple-inspired theme supporting both light and dark modes with deep blacks/whites, blue accent, Inter font, enhanced shadows, generous spacing, rounded borders, and glassmorphism effects.
- **Theme System**: User-toggleable light/dark theme with ThemeProvider context, localStorage persistence, and lightbulb toggle button in authenticated header. All components use semantic Tailwind tokens (`bg-card`, `bg-muted`, `text-foreground`, `border-border`, etc.) to ensure consistent theming across the entire application.
- **Responsiveness**: Mobile-first design ensuring optimal experience across various devices. Billboard layout uses xl breakpoint (1280px) for side-by-side layout.
- **Component Architecture**: Atomic design principles with reusable UI components and a focus on accessibility (ARIA attributes).

### Technical Implementations
- **Frontend**: React 18+ with TypeScript, Vite, Wouter for routing, TanStack Query for server state, shadcn/ui (Radix UI) for UI components, Tailwind CSS with dark mode support (`darkMode: ["class"]`), and ThemeProvider context for theme management.
- **Backend**: Node.js with Express.js, TypeScript, Drizzle ORM for PostgreSQL, Neon serverless driver.
- **API**: RESTful API under `/api/*` with session-based authentication, CRUD operations, and middleware for logging and JSON.
- **Authentication & Authorization**: Passport-local with bcrypt, `express-session`, `connect-pg-simple`. `isAuthenticated` and `isAdmin` middleware. Features an invitation system with 4-digit access codes and IP-based login lockout. Democratic permission model for core features.
- **Data Layer**: Drizzle ORM with `IStorage` abstraction and Zod schemas for validation.
- **AI Integration**: OpenAI SDK for GPT-5 (meeting summaries), GPT-4o-mini (text rewriting), and Whisper-1 (audio transcription). Includes dynamic import, per-user rate limiting, and cost monitoring.
- **Scheduled Tasks**: Cron jobs for daily task notifications, nightly cost recalculation, and a recording timeout sweep.
- **Database Schema**: Core tables include `sessions`, `users`, `projects`, `tasks`, `events`, `recordings`, `announcements`, `projectRequests`, `absences`, `leads`, `gamificationScores`, `userBadges`, `user_hourly_rates`, and `task_cost_summaries`. Extensive foreign keys with cascade deletes. PostgreSQL via Neon serverless driver, Drizzle Kit for migrations.
  - **user_hourly_rates**: Tracks historical hourly rates per user with `effective_from` and `effective_to` dates for accurate cost calculations
  - **task_cost_summaries**: Stores total_hours, total_cost, and participant breakdown (JSON) for completed tasks

### Feature Specifications
- **Task Management**: 
  - Owner or Admin task completion with mandatory hours confirmation
  - Tasks support owner, optional approver, and multiple co-owners
  - Duplication of tasks
  - Time tracking system with time entries, hourly rates, and cost calculations
  - **Task Completion Flow**: Only task owner or admin can close tasks. Upon closure, system displays modal with suggested hours (sum of time entries), user confirms/modifies hours, cost automatically calculated using owner's hourly rate × confirmed hours (note: cost always based on owner's rate, even if admin closes the task)
  - All authenticated users can edit tasks and add time entries
  - Email notifications sent for new task assignments to all involved users (owner, approver, assignees, including invited users)
- **Time Tracking & Cost System**:
  - Time entry logging per task with work date, hours, and user tracking
  - User hourly rates with historical tracking via `user_hourly_rates` table (`effective_from`/`effective_to` columns)
  - Absence validation preventing time entries on absent days
  - Automated cost calculation on task completion using owner's confirmed hours × historical hourly rate
  - Cost summaries stored in `task_cost_summaries` with JSON breakdown containing: userId, userName, totalHours, subtotal, and rateBreakdown array
  - Admin completed tasks panel (`/admin/completed-tasks`) with advanced filtering (project, date range, member, cost), expandable cost breakdowns, and Excel export
  - **Project costs aggregation panel** (`/admin/project-costs`): Admin-only page displaying aggregate metrics per project (total costs, hours, task count) with expandable rows showing individual task details sorted by total cost descending
  - Production hourly rates: Ilaria (€6.25/h), Michael (€54/h), Marco (€26/h), Antonio (€30.88/h), Giacomo (€64.25/h), Andrea (€70.50/h), Alessandro (€52/h)
- **Events Management**: Authenticated users can create, edit, delete events; public viewing and registration.
- **AI Features**: AI-powered transcription and summarization for meeting recordings; AI text rewriting for task/project descriptions.
- **Admin Features**: User management (excluding invited users from the main list), analytics dashboard with project metrics and Excel export, lead management with status tracking, completed tasks reporting with cost tracking.
- **Public-facing features**: `/info` landing page with product details and screenshots; `/demo` interactive sandbox environment.
- **Gamification**: Scoring system for task completion rewarding owners, monthly leaderboard with top 3 display, and achievement badges (Puntuale, Fulmineo, Team Hero). Includes tabbed interface for active and completed tasks and quick completion button.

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