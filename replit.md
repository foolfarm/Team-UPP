# TeamUpp - Billboard-Style Task Tracker with Events Management

## Overview
TeamUpp is an internal billboard-style task tracking application for the Foolfarm team, visualizing activities as cards with assignments and deadlines. It also includes a democratic events management system allowing all authenticated users to create, edit, and delete events, with public viewing and registration.

Key capabilities include:
- **Hierarchical Task Numbering**: Project-based and global progressive numbering for tasks.
- **Task Ownership Model**: Tasks have an Owner, an optional Approver, and support multiple Co-owners.
- **Task Duplication**: Quick duplication of tasks from the billboard page.
- **Project & Task Management**: Admins manage projects, regular users request project openings. All authenticated users can edit project tasks.
- **Democratic Events Management**: Authenticated users manage events with registration, Google Calendar integration, and participant tracking.
- **Completion Confirmation System**: Democratic task/project completion workflow with admin-only confirmation.
- **Google Calendar Integration**: One-click "Add to Google Calendar" for tasks and events.
- **AI-Powered Meeting Recordings**: All authenticated users can record meetings with automatic transcription and AI-generated summaries.
- **AI-Powered Text Rewriting**: All authenticated users can improve task and project titles/descriptions using GPT-4o-mini, with rate limiting and bilingual support.
- **Admin Announcements Panel**: Post-it style announcements for admins.
- **PDF Attachments**: Secure PDF file attachments for tasks.
- **Team Repository**: Sidebar for admins to share files with the team.
- **Invited Users as Assignees**: Pre-assignment of tasks to invited users.
- **Task Deadline Alerts**: Automated pop-up alerts and a banner for upcoming deadlines.
- **Admin User Management with Access Codes**: Admins manage users and their access codes.
- **Admin Analytics Dashboard**: Admin-only page for project metrics, cost tracking, and Excel export.
- **Absence Management System**: Users manage absences, excluded from cost calculations.
- **Access Control**: Invitation-only registration.
- **Design**: Premium dark Apple-inspired design with mobile responsiveness.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Technology Stack**: React 18+ with TypeScript, Vite, Wouter, TanStack Query, shadcn/ui (Radix UI), Tailwind CSS.
- **Design System**: Premium dark Apple-inspired theme with deep blacks, blue accent, Inter font, enhanced shadows, generous spacing, rounded borders, and glassmorphism effects.
- **Component Architecture**: Atomic design principles with reusable UI components, page-level components, custom hooks, and utility functions.
- **State Management**: TanStack Query for server state, `useAuth` hook for authentication, React hooks for local UI state.

### Backend Architecture
- **Technology Stack**: Node.js with Express.js, TypeScript, Drizzle ORM for PostgreSQL, Neon serverless driver, Passport-local, OpenAI SDK.
- **API Design**: RESTful API under `/api/*` with session-based authentication. CRUD operations, middleware for logging and JSON. Public, authenticated, and admin-only endpoints.
- **Authentication & Authorization**: Passport-local with bcrypt, `express-session`, `connect-pg-simple`. `isAuthenticated` and `isAdmin` middleware. Invitation system with 4-digit access codes and IP-based login lockout. Democratic permission model for tasks, projects, events, recordings, and AI text rewriting for authenticated users. Admin-exclusive features.
- **Data Layer**: Drizzle ORM with `IStorage` abstraction, Zod schemas for validation.
- **AI Integration**: OpenAI with GPT-5 for meeting summaries and GPT-4o-mini for text rewriting, Whisper-1 for transcription. Features dynamic import, per-user rate limiting, and cost monitoring logs. Cron jobs for daily task notifications, nightly cost recalculation, and recording timeout sweeps.

### Database Schema
- **Core Tables**: `sessions`, `users`, `projects`, `projectMembers`, `tasks`, `taskAssignees`, `invitations`, `events`, `registrations`, `recordings`, `announcements`, `projectRequests`, and `absences`.
- **Task Ownership Relations**: `ownerId` (required), `approverId` (optional), `taskAssignees` (junction table for co-owners).
- **Relationships**: Extensive foreign keys with cascade deletes.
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