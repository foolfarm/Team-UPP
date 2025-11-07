# Foolfarm Project Planning - Billboard-Style Task Tracker with Events Management

## Overview

Foolfarm Project Planning is an internal billboard-style task tracking application designed for the Foolfarm team. The system displays all team activities as cards in an immediately visible grid layout, showing who's working on what and upcoming deadlines at a glance. Additionally, the system includes an **events management section** where admins can create and manage events (including recurring events), and authenticated users can view upcoming events and register autonomously.

**Landing Page**: Non-authenticated users see a clean landing page with the TeamUpp logo and a single "Login / Registrati" button. This landing page serves as the entry point for all external visitors.

**Google Calendar Integration**: Both tasks and events feature one-click "Add to Google Calendar" buttons that open Google Calendar with pre-filled event details, making it easy to sync work activities with personal calendars without requiring API authentication or OAuth.

**Events Participant Display**: Event cards dynamically show participant lists (with count and names) when registrations exist, replacing the "Registrati" button. After the first registration, the card displays all participants and offers an "Aggiungi Registrazione" button for additional registrations.

**AI-Powered Meeting Recordings**: The system includes an advanced meeting recording feature with automatic transcription and AI-generated summaries. Administrators can record meetings directly in the browser (max 60 minutes), which are then automatically transcribed using OpenAI Whisper and summarized using GPT-4o-mini. All authenticated users can view recordings and their AI-generated summaries, providing valuable meeting documentation and action item tracking.

Built with a premium dark Apple-inspired design aesthetic, the billboard (dashboard) is accessible only to authenticated team members.

**Access Control**: The application uses an invitation-only registration system. Only administrators can generate invitation links to onboard new team members. Users cannot self-register without a valid invitation token, and attempting to access the registration page without a token redirects to the landing page.

The application is a full-stack TypeScript solution with a React frontend and Express backend, utilizing PostgreSQL for data persistence and custom username/password authentication with Passport-local for secure user management.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React 18+ with TypeScript
- Vite as the build tool and development server
- Wouter for client-side routing (lightweight alternative to React Router)
- TanStack Query (React Query) for server state management and data fetching
- shadcn/ui component library built on Radix UI primitives
- Tailwind CSS for styling with custom design tokens

**Design System:**
- **Premium Dark Theme**: Apple-inspired design with sophisticated aesthetics
- Background: Deep blacks (#0a0a0a to #121212) with elevated surfaces
- Primary Accent: Premium blue (#0a84ff) for actions and focus states
- Typography: Inter font family with refined weights (400, 500, 600, 700)
- Shadows: Enhanced depth with stronger shadows (30-60% opacity)
- Elevation System: Subtle hover and active states with rgba overlays
- Spacing system: Generous padding (6, 8, 12, 16, 20) for breathing room
- Border radius: Refined with rounded-xl and rounded-2xl for cards
- Component polish: Glassmorphism effects with backdrop-blur on modals and overlays

**Component Architecture:**
- Atomic design pattern with reusable UI components in `/client/src/components/ui/`
- Page components in `/client/src/pages/` handle route-level logic:
  - `/` - Landing page (public, shows logo and "Login / Registrati" button)
  - `/login` - Login page (public)
  - `/register` - Registration page (requires invitation token)
  - `/dashboard` - Billboard/dashboard (protected, requires authentication)
- Custom hooks in `/client/src/hooks/` for cross-cutting concerns (auth, mobile detection, toast notifications)
- Utility functions in `/client/src/lib/` including Google Calendar URL generation
- Billboard displays all tasks in card grid layout with project completion tracking

**Google Calendar Integration:**
- URL-based integration using Google Calendar's public URL scheme
- No API keys or OAuth required - simple link generation
- Functions: `generateTaskGoogleCalendarUrl()` and `generateEventGoogleCalendarUrl()`
- Automatically populates title, description, date/time, and location
- Opens in new tab with pre-filled Google Calendar event creation form

**State Management Strategy:**
- Server state managed via TanStack Query with query invalidation on mutations
- Authentication state provided through `useAuth` hook
- Local UI state handled with React hooks
- Query client configured with disabled refetch on window focus and infinite stale time

### Backend Architecture

**Technology Stack:**
- Node.js with Express.js framework
- TypeScript with ESNext modules
- Drizzle ORM for database operations
- Neon serverless PostgreSQL driver
- Passport-local strategy with bcrypt for authentication

**API Design:**
- RESTful API endpoints under `/api/*` prefix
- Session-based authentication with PostgreSQL session store
- Middleware for request logging and JSON body parsing
- CRUD operations for users, projects, tasks, events, and registrations
- Relational data loading with Drizzle's query API
- **Trust Proxy Configuration**: `app.set('trust proxy', 1)` trusts only the first hop (Replit's reverse proxy) to prevent IP spoofing attacks via X-Forwarded-For header manipulation while enabling proper rate limiting
- **Public endpoints**: 
  - GET /api/events (no authentication required) returns all events with registrations data including participant information
  - POST /api/registrations (no authentication required) allows autonomous event registration
- **Admin-only endpoints**:
  - PUT/DELETE /api/events (admin only) for event modification/deletion
  - GET /api/events/:id/registrations (admin only) returns registration data with PII
- **Authenticated user endpoints**:
  - POST /api/events (all authenticated users) allows event creation
  - POST/PATCH/DELETE /api/tasks (creator or admin) task management with ownership checks

**Authentication & Authorization:**
- Custom username/password authentication using Passport-local strategy
- Bcrypt password hashing (cost factor 12) for secure password storage
- Session management with `express-session` and `connect-pg-simple`
- Cookie-based sessions with 7-day TTL and httpOnly/secure flags
- `isAuthenticated` middleware protects authenticated routes
- `isAdmin` middleware restricts administrative operations to users with isAdmin flag
- Rate limiting on login endpoint (5 attempts per 15 minutes per IP)
- **Protected dashboard access**: Billboard/dashboard route (/dashboard) requires authentication - unauthenticated users are redirected to landing page
- **Public endpoints**: Landing page (/), login page (/login), events list (GET /api/events) and event registration (POST /api/registrations) remain public
- **Invitation-only registration**: New users must have a valid invitation token to register
- **Admin-only operations**: 
  - Invite generation (only users with `isAdmin = true` can create invitation links)
  - Event modification/deletion (update/delete events - all users can create events)
  - Task management for all users (admin can edit/delete any user's tasks)
  - View event registrations with PII
  - User management endpoints
  - Recording creation (POST /api/recordings with audio upload)
  - Recording deletion (DELETE /api/recordings/:id)
- **Task permissions**: 
  - Admin users can create, edit, and delete ALL tasks (regardless of creator)
  - Normal users can create, edit, and delete ONLY their own tasks (createdById check)
  - Authorization enforced at API level with 403 errors for unauthorized access
- **Recording permissions**:
  - Admin-only creation: Only users with isAdmin flag can record meetings and upload audio
  - All authenticated users: Can view recordings list and AI summaries
  - Admin-only deletion: Only admins can delete recordings
  - Authorization enforced at API and UI levels (RecordingButton component hidden for non-admins)

**Invitation System Details:**
- **Bearer Token Model**: Invitations use 256-bit cryptographically secure tokens (64-char hex)
- **Optional Email Binding**: Admin can optionally specify target email for enhanced security
- **Atomic Consumption**: Tokens are atomically marked as used with `WHERE token=X AND usedAt IS NULL` to prevent race conditions and replay attacks
- **7-Day Expiration**: Tokens expire after 7 days by default
- **Single-Use Enforcement**: Database-level atomicity ensures each token can only be consumed once
- **Admin Bootstrap**: First user with admin username automatically becomes admin
- **Registration Flow**: Token validated during POST /api/auth/register, consumed atomically, user created with bcrypt-hashed password
- **Security Features**: Email verification (if specified), expiration checking, used-token rejection, atomic consumption
- **UI Integration**: Admin area in billboard provides invitation generation form with optional email input

**Data Layer:**
- Storage abstraction layer (`IStorage` interface) for database operations
- `DatabaseStorage` implementation handles all database interactions
- Drizzle ORM schema definitions in `/shared/schema.ts`
- Type-safe database queries using Drizzle's query builder
- Zod schemas generated from Drizzle tables for runtime validation

### Database Schema

**Core Tables:**
- `sessions`: Session storage (required for passport sessions) with sid, session data, and expiration
- `users`: User profiles with id, username, email, passwordHash, **isAdmin flag**, **status** (active/inactive), **lastLoginAt**, timestamps
- `projects`: Projects with title, description, deadline, creator reference, timestamps
- `tasks`: Tasks with title, description, **status** (pending/in_progress/completed), **priority** (low/medium/high), assignee, project reference, **creator reference** (createdById), deadline, completion flag, timestamps
- `invitations`: Invitation tokens with id, token (unique), optional email, usedAt, usedById, createdById, expiresAt (7 days default), timestamps
- **`events`**: Events with id, title, description, eventDate, location, **isRecurring flag**, **recurrencePattern** (daily/weekly/monthly/yearly), **recurrenceEndDate**, createdById, timestamps
- **`registrations`**: Autonomous event registrations (separate from users table) with id, firstName, lastName, role, email, eventId, registeredAt timestamp
- **`recordings`**: Meeting recordings with id, title, duration (seconds), transcription (full text from Whisper), summary (AI-generated max 5000 chars), **status** (pending/processing/completed/failed), createdById, recordedAt, updatedAt timestamps

**Relationships:**
- Projects reference users (created_by_id → users.id) with cascade delete
- Tasks reference projects (project_id → projects.id) with cascade delete
- Tasks reference assignee (assigned_to_id → users.id) with cascade delete
- **Tasks reference creator** (created_by_id → users.id) with cascade delete
- Invitations reference creator (created_by_id → users.id) with cascade delete
- Invitations reference user who accepted (used_by_id → users.id) with set null
- **Events reference creator** (created_by_id → users.id) with cascade delete
- **Registrations reference event** (event_id → events.id) with cascade delete (registrations are NOT linked to users table)
- **Recordings reference creator** (created_by_id → users.id) with cascade delete
- Drizzle relations enable nested query loading (projects with tasks, tasks with assignee/project/creator, invitations with creator/usedBy, events with creator and registrations, registrations with event, recordings with creator)

**Database Configuration:**
- PostgreSQL via Neon serverless driver with WebSocket support
- Drizzle Kit for schema migrations
- Environment variable `DATABASE_URL` required for connection
- Migration files stored in `/migrations` directory

### External Dependencies

**UI Component Library:**
- Radix UI primitives (@radix-ui/*) for accessible, unstyled components
- shadcn/ui pattern for component composition and customization
- Components include: Dialog, Dropdown Menu, Select, Checkbox, Avatar, Toast, Sidebar, and more

**Database Services:**
- Neon Serverless PostgreSQL (@neondatabase/serverless)
- WebSocket support via 'ws' package for serverless connections
- Drizzle ORM (drizzle-orm) for type-safe database operations
- Drizzle Kit (drizzle-kit) for schema management

**Authentication:**
- Passport.js with passport-local strategy
- Bcrypt for password hashing
- Express Session for session management
- Connect PG Simple for PostgreSQL session store

**Development Tools:**
- Replit-specific plugins for development experience (@replit/vite-plugin-*)
- Runtime error overlay for better debugging
- Development banner and cartographer integration

**Utilities:**
- date-fns for date formatting and manipulation (with Italian locale)
- class-variance-authority for component variant management
- clsx and tailwind-merge for conditional class composition
- Zod for runtime schema validation
- React Hook Form with Zod resolver for form handling

**Build & Deployment:**
- Vite for frontend bundling and dev server
- esbuild for backend compilation
- TypeScript compiler for type checking
- Path aliases configured for clean imports (@/, @shared/, @assets/)