import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Footer } from "@/components/footer";
import { ProcessingRecordingsIndicator } from "@/components/processing-recordings-indicator";
import { ThemeProvider } from "@/contexts/theme-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/hooks/useAuth";
import { Menu } from "lucide-react";
import Landing from "@/pages/landing";
import Billboard from "@/pages/billboard";
import Login from "@/pages/login";
import Register from "@/pages/register";
import InvitePage from "@/pages/invite";
import InvitationRequired from "@/pages/invitation-required";
import InfoPage from "@/pages/info";
import Demo from "@/pages/demo";
import RichiediInformazioniPage from "@/pages/richiedi-informazioni";
import MyTasks from "@/pages/my-tasks";
import Projects from "@/pages/projects";
import ProjectDetail from "@/pages/project-detail";
import Team from "@/pages/team";
import Users from "@/pages/users";
import AdminCompletedTasksPage from "@/pages/admin-completed-tasks";
import AdminLeadsPage from "@/pages/admin-leads";
import Analytics from "@/pages/analytics";
import Absences from "@/pages/absences";
import EventsPage from "@/pages/events";
import NotFound from "@/pages/not-found";

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  // Default open only on desktop (screens >= 768px)
  const defaultOpen = typeof window !== 'undefined' && window.innerWidth >= 768;
  
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          {/* Header with sidebar trigger */}
          <header className="flex items-center justify-between p-3 sm:p-4 border-b border-border sticky top-0 bg-background z-50">
            <div className="flex items-center">
              <SidebarTrigger className="min-h-[44px] min-w-[44px] p-0 flex items-center justify-center" data-testid="button-sidebar-trigger">
                <Menu className="w-5 h-5" />
              </SidebarTrigger>
              <h1 className="text-base sm:text-lg md:text-xl font-semibold ml-2">TeamUpp</h1>
            </div>
            <ThemeToggle />
          </header>
          
          <ProcessingRecordingsIndicator />
          
          <main className="flex-1 overflow-auto">
            {children}
          </main>
          <Footer />
        </div>
      </div>
    </SidebarProvider>
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  return (
    <Switch>
      {/* Public routes accessible to all users */}
      <Route path="/demo" component={Demo} />
      <Route path="/info" component={InfoPage} />
      <Route path="/richiedi-informazioni" component={RichiediInformazioniPage} />
      <Route path="/invite/:token" component={InvitePage} />
      
      {/* Auth-dependent routes */}
      <Route>
        {() => {
          if (!isAuthenticated) {
            return (
              <Switch>
                <Route path="/" component={Landing} />
                <Route path="/login" component={Login} />
                <Route path="/register" component={Register} />
                <Route path="/invitation-required" component={InvitationRequired} />
                <Route component={Login} />
              </Switch>
            );
          }

          return (
            <AuthenticatedLayout>
              <Switch>
                <Route path="/" component={Billboard} />
                <Route path="/dashboard" component={Billboard} />
                <Route path="/my-tasks" component={MyTasks} />
                <Route path="/absences" component={Absences} />
                <Route path="/events" component={EventsPage} />
                <Route path="/projects/:id" component={ProjectDetail} />
                <Route path="/projects" component={Projects} />
                <Route path="/team" component={Team} />
                <Route path="/users" component={Users} />
                <Route path="/admin/completed-tasks" component={AdminCompletedTasksPage} />
                <Route path="/admin/leads" component={AdminLeadsPage} />
                <Route path="/analytics" component={Analytics} />
                <Route component={NotFound} />
              </Switch>
            </AuthenticatedLayout>
          );
        }}
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
