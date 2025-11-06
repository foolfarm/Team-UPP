# Foolfarm Project Management - Design Guidelines

## Design Approach
**Apple-Inspired Premium Dark Interface**
- Sophisticated, luxurious aesthetic with deep blacks and refined grays
- Elevated surfaces with subtle depth and translucency
- Minimal borders, generous spacing, exceptional polish
- Smooth, purposeful animations that enhance understanding

## Color System

**Foundation**:
- Canvas Background: Near-black (#0a0a0a to #121212)
- Elevated Surface: Dark gray (#1a1a1a to #1e1e1e)
- Hover Surface: Slightly lighter (#242424)
- Borders: Subtle gray with 10% opacity (#ffffff at 0.1)

**Accents**:
- Primary Action: Premium blue (#0a84ff or #007aff)
- Success: Refined green (#32d74b)
- Warning: Soft amber (#ffd60a)
- Text Primary: Pure white (#ffffff at 95%)
- Text Secondary: Light gray (#ffffff at 60%)
- Text Tertiary: Muted gray (#ffffff at 40%)

**Gradients**:
- Subtle radial overlays on surfaces (from center, 5% opacity)
- Linear gradients for status bars (10° angle, subtle)
- Mesh gradients for empty states

## Typography System

**Font Family**: SF Pro Display / Inter as fallback
- Primary: 400, 500, 600, 700 weights

**Refined Scale**:
- Page Headers: text-4xl font-semibold tracking-tight
- Section Titles: text-2xl font-semibold
- Card Headers: text-lg font-semibold
- Body Text: text-base font-normal
- Metadata: text-sm font-medium tracking-wide
- Labels: text-xs font-medium uppercase tracking-wider

## Layout System

**Spacing**: Tailwind units 3, 4, 6, 8, 12, 16, 20
- Surface padding: p-6 to p-8
- Section spacing: space-y-8 to space-y-12
- Generous margins: my-12 between major sections
- Breathing room: All cards and components have ample whitespace

**Grid**: 
- Sidebar: w-72 with backdrop-blur effect
- Main content: max-w-7xl with px-12 py-8
- Dashboard cards: grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8
- Stats: grid-cols-2 md:grid-cols-4 gap-6

## Visual Effects

**Elevation System**:
- Level 1 (Cards): Subtle shadow + 1px border with 8% white opacity
- Level 2 (Modals): Medium shadow + backdrop blur + border
- Level 3 (Dropdowns): Strong shadow + heavy blur + glow

**Glassmorphism**:
- Navigation sidebar: backdrop-blur-xl with 80% dark background
- Modals: backdrop-blur-2xl with 90% dark background
- Floating elements: backdrop-blur-lg with gradient overlay

**Shadows**:
- Subtle: 0 1px 3px rgba(0,0,0,0.3)
- Medium: 0 4px 12px rgba(0,0,0,0.4)
- Strong: 0 8px 24px rgba(0,0,0,0.5)

## Component Library

### Navigation Sidebar
- Full-height backdrop-blur panel (bg-black/80)
- Logo area: h-20 with refined wordmark
- Navigation items: h-12 with rounded-lg, subtle hover glow
- Active state: Soft gradient background + accent left border
- User profile: Bottom-pinned with avatar + blur background card

### Project Cards
- Elevated surface with rounded-2xl
- Padding: p-8
- Gradient header overlay (subtle)
- Refined progress bar: h-1.5 with glow effect on fill
- Metadata row with icons + text (text-sm)
- Hover: Lift effect with increased shadow + subtle scale

### Task Items
- Clean list with 1px dividers (white/5%)
- Each task: py-5 px-8
- Custom checkbox with smooth check animation
- Three-column layout: Checkbox | Content | Meta
- Hover: Subtle background lift + action buttons fade in
- Priority indicator: Colored accent bar on left edge

### Modals & Overlays
- Centered overlay with heavy backdrop blur
- Modal: max-w-3xl with rounded-3xl
- Deep shadow with subtle glow
- Header: h-20 with large title
- Form inputs: Refined with internal shadows
- Footer: Spacious button layout (h-14 buttons)

### Buttons
- Primary: Gradient background, rounded-xl, px-8 py-3.5, font-semibold
- Secondary: Border with subtle glow, same dimensions
- Ghost: Hover background only
- On images: backdrop-blur-md background with 20% white/black overlay

### Form Inputs
- Height: h-12 for inputs, h-14 for primary buttons
- Rounded-xl borders
- Internal subtle shadow for depth
- Focus: Glow ring effect (accent color at 40% opacity)
- Placeholders: text-white/30

### Avatars
- Sizes: w-10 h-10 (standard), w-12 h-12 (prominent)
- Rounded-full with subtle border (white/10%)
- Avatar stacks: -space-x-3 with border separation
- Online indicator: Absolute positioned dot with glow

### Data Tables
- No visible borders, use spacing for separation
- Header: Sticky with blur background
- Row padding: px-8 py-5
- Hover: Subtle lift with background change
- Sortable: Refined arrow icons

## Dashboard Layout

**Hero Stats Bar**: 4 elevated cards with gradient backgrounds, large numbers (text-5xl font-bold), icon in corner

**Active Projects Grid**: 3-column cards with progress visualization, team avatars, refined metadata

**Task Queue**: Priority-sorted list with color-coded importance bars, assignee faces, smooth check interactions

**Timeline Sidebar**: w-96 glass panel on right with activity feed, timestamps, user avatars

## Key Interactions

- Smooth spring animations for state changes (200-300ms)
- Micro-interactions on hover (subtle scale, glow)
- Drag preview with elevated shadow + slight rotation
- Toast notifications: Top-right with slide + fade, backdrop blur
- Loading states: Refined skeleton screens with shimmer
- Page transitions: Subtle fade (150ms)

## Accessibility

- WCAG AAA contrast ratios maintained on dark backgrounds
- Focus rings use accent color with increased visibility
- All interactive states clearly differentiated
- Proper semantic HTML maintained
- Screen reader labels for all icon buttons
- Keyboard shortcuts overlay (Cmd+K trigger)

## Responsive Behavior

- Mobile: Hidden sidebar with slide-out drawer
- Tablet: 2-column project grids
- Desktop: Full 3-column with sidebar visible
- Fluid typography scaling between breakpoints
- Touch targets minimum 44px on mobile