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
- **Public Landing Page**: Route `/info` showcasing TeamUpp for Startup, PMI, and Scaleup with 4 real application screenshots.
- **Interactive Demo Page**: Route `/demo` providing a fully functional sandbox simulation of TeamUpp with mock data for prospective customers.

## Recent Changes

### November 12, 2025 - Lead Acquisition System and Admin Management
- **Database Schema**: Added `leads` table with fields: firstName, lastName, email, phone, company, plan, message, status (enum: new, contacted, converted), createdAt
- **Public Lead Form**: Created `/richiedi-informazioni` page with comprehensive form
  - Fields: Nome, Cognome, Email, Telefono (optional), Azienda (optional), Piano di interesse, Messaggio (optional)
  - Form validation using react-hook-form + Zod
  - Success screen with CTAs to `/info` and `/demo`
  - Proper loading states and error handling
- **Admin Lead Management**: Created `/admin/leads` page (admin-only)
  - Stats dashboard: Total leads, new, contacted, converted (with percentages)
  - Lead list with detailed information and status badges
  - Status update dropdown (Nuovo, Contattato, Convertito)
  - Empty state messaging when no leads exist
  - Responsive design matching main application
- **API Routes**: 
  - POST `/api/leads` - Public endpoint with validation for lead creation
  - GET `/api/leads` - Admin-only endpoint to list all leads
  - PATCH `/api/leads/:id` - Admin-only endpoint with enum validation for status updates
- **Landing Page Integration**: Updated all CTAs in `/info` to link to `/richiedi-informazioni`
- **Sidebar Menu**: 
  - Added "Demo" menu item for all authenticated users linking to `/demo`
  - Added "Gestione Lead" menu item (admin-only) linking to `/admin/leads`
- **Admin User Bootstrap**: Created admin user (username: admin, password: admin123) for immediate access
- **Pricing Section**: Three tiers displayed on `/info`:
  - Team Piccolo: 99€/mese (≤10 persone)
  - Team Medio: 249€/mese (≤25 persone) - marked as "Più Popolare"
  - Team Grande: 499€/mese (≤100 persone)
- **Security**: All admin endpoints protected with isAuthenticated + isAdmin middleware
- **Architect Review**: Complete implementation reviewed and approved

### November 12, 2025 - Demo AI Assistant and Recording Upload Showcase
- **AI Assistant Component**: Added floating chat interface (DemoAIAssistant) to demo page
  - Located in bottom-right corner as floating button with premium blue gradient
  - Proper dialog accessibility (role="dialog", aria-labelledby, aria-modal)
  - Mock conversation system showcasing TeamUpp AI capabilities
  - Conversation triggers: project queries, task creation, AI text rewriting examples
  - Explicitly demonstrates GPT-4o-mini for text improvement with before/after examples
  - No emoji per design guidelines, Apple-inspired dark theme
- **Recording Upload Simulation**: Interactive upload feature in Recordings view
  - "Carica Registrazione" button triggers upload form
  - Progress bar simulation (0-100%) with file size display
  - Completion message: "Upload completato! Elaborazione AI in corso..."
  - Demonstrates file upload workflow for audio recordings
- **Enhanced AI Technology References**: Recording cards now explicitly show
  - "Trascrizione (Whisper-1)" section with completion status
  - "Riassunto (GPT-4o)" section with AI-generated summary preview
  - Info banner confirms: "Whisper-1 e riassunti AI generati con GPT-4o"
- **Design Consistency**: All new features maintain Apple-inspired dark premium aesthetic
- **Accessibility**: Proper ARIA attributes for screen readers and automation testing
- **Production Ready**: Architect-approved implementation with all acceptance criteria met

### November 12, 2025 - Interactive Demo Page with Expanded Features
- **New Public Route**: Added `/demo` as a fully accessible public route for prospective customers
- **Sandbox Simulation**: Complete simulation of TeamUpp dashboard with realistic mock data across 5 major feature areas
- **Mock Data Coverage**:
  - 6 tasks with varying statuses, priorities, deadlines, owners, approvers, and co-owners
  - 3 projects with progress tracking, team members, and status indicators
  - 3 events with dates, locations, and registration counts
  - 3 meeting recordings with AI transcription (Whisper-1) and GPT-4o summaries
  - 3 analytics projects with detailed cost breakdowns, working days calculations, user-level metrics
- **Interactive Features**:
  - 5-tab view selector: Tasks, Projects, Events, Recordings (Riunioni), Analytics
  - Task grouping by status, project, or deadline
  - Collapsible analytics project breakdowns with user cost details
  - Responsive design matching main billboard (mobile, tablet, desktop)
- **Recordings Showcase**:
  - Display of completed recordings with duration, creator, and recording date
  - AI-generated summaries highlighting key discussion points
  - Demonstration of Whisper-1 transcription and GPT-4o summarization
- **Analytics Showcase**:
  - KPI cards: Total projects, working days, costs, tasks, and completed tasks
  - Project-level breakdowns with collapsible user details
  - User-specific metrics: daily rate, days worked, total cost, and task count
  - Demonstrates admin analytics dashboard with Excel export capabilities
- **User Experience**:
  - Prominent demo banner indicating sandbox environment
  - Disabled interactive buttons (with eye icon) to prevent confusion
  - Educational info boxes explaining democratic features, AI integration, and analytics
  - Clear CTAs linking to `/info` (landing page) and `/login`
- **Routing Architecture**: Public route evaluated before auth guard, accessible to both guests and authenticated users
- **Testing**: End-to-end verification on desktop and mobile (375x667) with no overflow issues
- **Purpose**: Allow potential customers to explore TeamUpp's complete feature set including AI-powered recordings and advanced analytics before purchase/registration

### November 11, 2025 - Real Screenshots in Landing Page
- **Visual Showcase Updated**: Replaced stock images with 4 authentic TeamUpp screenshots
- **Screenshots Include**:
  - Dashboard principale con Billboard Task Management, statistiche in tempo reale, e banner scadenze
  - Analytics Progetti con metriche dettagliate (costi, giorni lavorativi, completamento task) e export Excel
  - Form creazione Task con Owner/Approver/Co-owners multipli e AI text rewriting integrato
  - Form creazione Progetto con team members selection e AI assistance
- **Layout**: 2x2 grid responsive (1 colonna mobile, 2 colonne tablet/desktop)
- **Image Positioning**: All screenshots use `object-cover object-top` to show top portion consistently
- **Testing**: End-to-end verification on mobile (375x667), tablet (768x1024), desktop (1920x1080)

### November 11, 2025 - Recording Timeout System
- **Problem Resolved**: Fixed registrations stuck in "processing" status indefinitely when server restarts during OpenAI processing
- **Backend Timeout System**: 
  - Reusable helper function `markRecordingTimeout(recordingId)` for timeout logic
  - Cron job runs every 10 minutes to detect stale recordings (processing > 60 minutes)
  - Automatic status update to "failed" with clear error message
  - Comprehensive logging for monitoring and debugging
- **Manual Timeout Endpoint**: POST /api/recordings/:id/timeout for admin manual interventions
- **UI Enhancements**: 
  - ProcessingRecordingsIndicator now displays elapsed time (e.g., "2m 34s" or "1h 5m")
  - Real-time updates every second for accurate feedback
  - Non-blocking user experience with background processing
- **Cron Jobs**: System now runs 3 scheduled tasks:
  - Daily task notifications (08:00 Europe/Rome)
  - Nightly cost recalculation (23:59 Europe/Rome)
  - Recording timeout sweep (every 10 minutes)
- **Production Ready**: Architect-reviewed and confirmed safe for deployment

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