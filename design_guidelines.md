# Foolfarm Project Planning - Design Guidelines

## Design Approach
**System-Based Approach** inspired by Linear and Asana
- Prioritizes clarity, efficiency, and information density
- Clean, modern productivity aesthetic
- Minimal distractions to maximize focus on task management

## Typography System

**Font Family**: Inter (Google Fonts)
- Primary: Inter (400, 500, 600, 700)

**Type Scale**:
- Page Headers: text-3xl font-bold
- Section Titles: text-xl font-semibold
- Card Headers: text-lg font-semibold
- Body Text: text-base font-normal
- Metadata/Labels: text-sm font-medium
- Timestamps/Helper: text-xs

## Layout System

**Spacing Primitives**: Tailwind units of 2, 4, 6, 8, 12, 16
- Component padding: p-4 or p-6
- Section spacing: space-y-6 or space-y-8
- Card gaps: gap-4
- Tight elements: space-y-2

**Grid System**:
- Main layout: Sidebar (256px fixed) + Main content (flex-1)
- Dashboard cards: grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6
- Task lists: Single column with dividers
- Project header stats: grid-cols-2 md:grid-cols-4

## Application Structure

### Navigation Sidebar
- Fixed left sidebar (w-64)
- Logo/company name at top (h-16)
- Navigation items with icons (h-10 each)
- User profile section at bottom
- Sections: Dashboard, My Tasks, All Projects, Team Members

### Main Content Area
- Max width container (max-w-7xl mx-auto)
- Padding: px-8 py-6
- Breadcrumb navigation at top (text-sm)
- Page header with title and primary action button

## Component Library

### Project Cards
- Rounded borders (rounded-lg)
- Padding: p-6
- Header: Project name + kebab menu
- Progress bar (h-2 rounded-full, visual % complete)
- Metadata row: Due date, task count, assignee avatars
- Footer: View details link

### Task Items
- List layout with dividers (divide-y)
- Each task: py-4 px-6
- Checkbox (w-5 h-5 rounded) + Task title + Assignee avatar
- Secondary row: Due date badge + project tag
- Hover state reveals action icons (right-aligned)

### Task Creation Modal
- Overlay with centered modal (max-w-2xl)
- Header with title + close button (h-16)
- Form fields: Title (large input), Description (textarea h-32), Assignee (dropdown), Due date (date picker), Project (dropdown)
- Footer: Cancel + Create buttons (h-12)

### Progress Indicators
- Project progress: Full-width bar with percentage label
- Dashboard stats: Large number (text-4xl font-bold) + label below
- Status badges: Rounded-full px-3 py-1 text-xs font-medium

### Buttons
- Primary: px-6 py-2.5 rounded-lg font-medium
- Secondary: px-4 py-2 rounded-md font-medium
- Icon buttons: w-8 h-8 rounded-md (for actions)
- Text buttons: font-medium (no background)

### Form Inputs
- Height: h-10 for text inputs, h-12 for buttons
- Border radius: rounded-md
- Padding: px-3
- Focus ring on all interactive elements
- Labels: text-sm font-medium mb-2

### Avatars & Icons
- User avatars: w-8 h-8 rounded-full (list view), w-10 h-10 (detail view)
- Avatar groups: Overlapping -space-x-2
- Icons: Use Heroicons (CDN), size w-5 h-5 for inline, w-6 h-6 for prominent

### Data Tables
- Striped rows for readability (alternate treatment)
- Sticky header row
- Column padding: px-6 py-4
- Sortable columns with arrow indicators
- Hover row highlight

## Dashboard Layout

**Top Stats Bar**: 4-column grid showing Total Projects, Active Tasks, Completed Tasks, Team Members

**Recent Projects Section**: 3-column grid of project cards with progress indicators

**My Tasks Section**: List view of assigned tasks with quick complete toggle

**Activity Feed**: Timeline-style list of recent updates (right sidebar, w-80)

## Key Interactions

- Drag and drop for task reordering (visual drop zones)
- Quick-complete checkboxes with smooth transition
- Inline editing on double-click for task titles
- Filter dropdowns for project/status/assignee
- Toast notifications for actions (top-right, slide-in)

## Accessibility

- All interactive elements keyboard navigable
- Focus indicators on all inputs and buttons
- ARIA labels for icon-only buttons
- Proper heading hierarchy (h1 → h6)
- Color-independent status indicators (use icons + text)

## Responsive Behavior

- Mobile: Collapsible sidebar (hamburger menu)
- Tablet: 2-column project grid
- Desktop: Full 3-column layouts with sidebar
- Stack form fields vertically on mobile
- Horizontal scrolling for data tables on small screens