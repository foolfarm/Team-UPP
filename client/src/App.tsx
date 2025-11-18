import { Switch, Route } from "wouter";
import { useState } from "react";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useMutation } from "@tanstack/react-query";
import { Menu, LogOut } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import teamUppLogo from "@assets/generated_images/TeamUpp_logo_icon_design_6d72b36f.png";
import foolFarmLogo from "@assets/Logo FF Usa_1762589317784.png";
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
import AdminProjectCostsPage from "@/pages/admin-project-costs";
import AdminLeadsPage from "@/pages/admin-leads";
import Analytics from "@/pages/analytics";
import Absences from "@/pages/absences";
import EventsPage from "@/pages/events";
import NotFound from "@/pages/not-found";

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const defaultOpen = typeof window !== 'undefined' && window.innerWidth >= 768;
  const { user } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("/api/auth/logout", { method: "POST" });
    },
    onSuccess: () => {
      window.location.href = "/login";
    },
  });

  const logout = () => {
    setIsLoggingOut(true);
    logoutMutation.mutate();
  };
  
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          {/* Enhanced Header */}
          <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-3">
              {/* Left: Sidebar trigger + Brand */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <SidebarTrigger className="min-h-[44px] min-w-[44px] flex-shrink-0 p-0 flex items-center justify-center" data-testid="button-sidebar-trigger">
                  <Menu className="w-5 h-5" />
                </SidebarTrigger>
                <img 
                  src={teamUppLogo} 
                  alt="TeamUpp Logo" 
                  className="h-8 w-8 sm:h-10 sm:w-10 flex-shrink-0"
                  data-testid="img-teamupp-logo"
                />
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base md:text-lg font-bold truncate" data-testid="text-brand-name">TeamUpp</h1>
                  <p className="text-[10px] sm:text-xs text-muted-foreground truncate hidden sm:block" data-testid="text-brand-tagline">
                    Sistema di Project Planning FoolFarm
                  </p>
                </div>
              </div>

              {/* Right: FoolFarm Badge + User + Theme Toggle */}
              <div className="flex items-center gap-2 sm:gap-3">
                {/* FoolFarm Badge - Hidden on small screens */}
                <div className="hidden md:flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-lg border">
                  <img 
                    src={foolFarmLogo} 
                    alt="FoolFarm Logo" 
                    className="h-5 w-auto opacity-90"
                    data-testid="img-foolfarm-logo"
                  />
                  <div className="border-l border-border pl-2">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Area di Lavoro</p>
                  </div>
                </div>

                {/* User Info */}
                {user && (
                  <div className="flex items-center gap-1 sm:gap-2 bg-muted/50 px-2 sm:px-3 py-1.5 rounded-lg border">
                    <Avatar className="h-7 w-7 sm:h-8 sm:w-8 border">
                      <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-xs">
                        {user.username.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs sm:text-sm font-medium truncate max-w-[80px] sm:max-w-[120px] hidden sm:inline">
                      {user.username}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={logout}
                      disabled={isLoggingOut}
                      data-testid="button-logout"
                      className="h-7 px-2"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span className="ml-1 hidden md:inline text-xs">{isLoggingOut ? "..." : "Logout"}</span>
                    </Button>
                  </div>
                )}

                <ThemeToggle />
              </div>
            </div>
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
                <Route path="/admin/project-costs" component={AdminProjectCostsPage} />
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
