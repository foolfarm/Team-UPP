# TeamUpp - Billboard-Style Task Tracker with Events Management

## Overview
TeamUpp is an internal billboard-style task tracking application for the Foolfarm team. It visualizes activities as cards with assignments and deadlines. The application also features a democratic events management system where all authenticated users can create, edit, and delete events, with public viewing and registration.

Key capabilities include:
- **Light/Dark Theme Toggle**: User-controlled theme preference.
- **Hierarchical Task Numbering**: Project-based and global progressive numbering.
- **Task Ownership Model**: Tasks support an Owner, an optional Approver, and multiple Co-owners.
- **Project & Task Management**: Admins manage projects, users request projects, and all authenticated users edit project tasks.
- **Democratic Events Management**: Authenticated users manage events with registration, Google Calendar integration, and participant tracking.
- **Completion Confirmation System**: Democratic task/project completion with admin confirmation.
- **Gamification System (Top Tasker)**: Automated scoring, monthly leaderboard, medals, and achievement badges.
- **AI-Powered Meeting Recordings**: Transcription and AI-generated summaries.
- **AI-Powered Text Rewriting**: GPT-4o-mini powered text improvement for titles/descriptions.
- **Admin Announcements Panel**: Post-it style announcements.
- **PDF Attachments & Team Repository**: Secure file attachments and admin-managed repository.
- **Task Deadline Alerts**: Automated pop-up alerts and banners.
- **Admin User Management & Analytics**: User management, access codes, project metrics, cost tracking, and Excel exports.
- **Absence Management System**: Users manage absences, excluded from cost calculations.
- **Access Control**: Invitation-only registration.
- **Public Landing Page & Interactive Demo**: `/info` showcases TeamUpp, and `/demo` provides a functional sandbox.
- **Lead Acquisition System**: Public form for lead generation with admin management.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
- **Design System**: Premium Apple-inspired theme with light/dark modes, blue accent, Inter font, enhanced shadows, generous spacing, rounded borders, and glassmorphism effects.
- **Theme System**: User-toggleable light/dark theme with `ThemeProvider` context, `localStorage` persistence, and semantic Tailwind tokens for consistent theming.
- **Responsiveness**: Mobile-first design, with Billboard layout using an `xl` breakpoint for side-by-side display.
- **Billboard Layout**: Toolbar and Hero Stats sections constrained to `max-w-6xl mx-auto` for visual alignment. Right sidebar includes Latest Tasks panel (4 most recent tasks with owner and deadline), Announcements, Upcoming Events, and Gamification Leaderboard.
- **Component Architecture**: Atomic design principles, reusable UI components, accessibility focus (ARIA attributes), and comprehensive `data-testid` attributes for deterministic testing.

### Technical Implementations
- **Frontend**: React 18+, TypeScript, Vite, Wouter for routing, TanStack Query for server state, shadcn/ui (Radix UI) for UI, Tailwind CSS (`darkMode: ["class"]`), and `ThemeProvider`.
- **Backend**: Node.js, Express.js, TypeScript, Drizzle ORM for PostgreSQL, Neon serverless driver.
- **API**: RESTful API under `/api/*` with session-based authentication, CRUD, and middleware.
- **Authentication & Authorization**: Passport-local with bcrypt, `express-session`, `connect-pg-simple`. `isAuthenticated` and `isAdmin` middleware. Invitation system with 4-digit access codes and IP-based login lockout.
- **Data Layer**: Drizzle ORM with `IStorage` abstraction and Zod schemas.
- **AI Integration**: OpenAI SDK for GPT-5 (meeting summaries), GPT-4o-mini (text rewriting), and Whisper-1 (audio transcription). Includes dynamic import, per-user rate limiting, and cost monitoring.
- **Scheduled Tasks**: Cron jobs for daily task notifications, nightly cost recalculation, and recording timeout sweeps.
- **Database Schema**: Core tables include `sessions`, `users`, `projects`, `tasks`, `events`, `recordings`, `announcements`, `projectRequests`, `absences`, `leads`, `gamificationScores`, `userBadges`, `user_hourly_rates`, and `task_cost_summaries`. Uses PostgreSQL via Neon and Drizzle Kit for migrations.
    - `user_hourly_rates`: Tracks historical hourly rates.
    - `task_cost_summaries`: Stores `total_hours`, `total_cost`, and participant breakdown (JSON) for completed tasks.

### Feature Specifications
- **Task Management**: Owner or Admin task completion with mandatory hours confirmation. Tasks support owner, optional approver, and multiple co-owners. Task duplication. Time tracking with entries, hourly rates, and cost calculations. Task completion flow involves user confirmation of hours, with costs calculated using the owner's historical hourly rate. All authenticated users can edit tasks and add time entries. Email notifications for new task assignments.
- **Time Tracking & Cost System**: Time entry logging per task. User hourly rates with historical tracking. Absence validation prevents time entries on absent days. Automated cost calculation on task completion. Cost summaries stored in `task_cost_summaries`. Admin completed tasks panel (`/admin/completed-tasks`) with filtering, cost breakdowns, edit/delete functionality, and Excel export. Admins can edit completed task details (title, description, confirmed hours) with automatic cost recalculation. Project costs aggregation panel (`/admin/project-costs`) displays aggregate metrics per project. User costs aggregation panel (`/admin/user-costs`) shows total hours, costs, and current hourly rate per user, counting only completed and confirmed tasks, with search, sorting, and Excel export. User costs are aggregated from `task_cost_summaries.breakdown` which stores per-user hours and costs using owner's hourly rate at task completion.
- **Events Management**: Authenticated users can create, edit, delete events; public viewing and registration.
- **AI Features**: AI-powered transcription and summarization for meeting recordings; AI text rewriting for task/project descriptions.
- **Admin Features**: User management, analytics dashboard, lead management, and completed tasks reporting.
- **Public-facing features**: `/info` landing page and `/demo` interactive sandbox.
- **Gamification**: Scoring system for task completion, monthly leaderboard, and achievement badges.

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