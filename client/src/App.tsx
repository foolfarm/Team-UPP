import { Switch, Route } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Footer } from "@/components/footer";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/landing";
import Billboard from "@/pages/billboard";
import Login from "@/pages/login";
import Register from "@/pages/register";
import InvitePage from "@/pages/invite";
import InvitationRequired from "@/pages/invitation-required";
import MyTasks from "@/pages/my-tasks";
import Projects from "@/pages/projects";
import Team from "@/pages/team";
import Users from "@/pages/users";
import AdminCompletedTasksPage from "@/pages/admin-completed-tasks";
import NotFound from "@/pages/not-found";

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1">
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

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/invite/:token" component={InvitePage} />
        <Route path="/invitation-required" component={InvitationRequired} />
        <Route component={Login} />
      </Switch>
    );
  }

  return (
    <Switch>
      <Route path="/invite/:token" component={InvitePage} />
      <Route>
        {() => (
          <AuthenticatedLayout>
            <Switch>
              <Route path="/" component={Billboard} />
              <Route path="/dashboard" component={Billboard} />
              <Route path="/my-tasks" component={MyTasks} />
              <Route path="/projects" component={Projects} />
              <Route path="/team" component={Team} />
              <Route path="/users" component={Users} />
              <Route path="/admin/completed-tasks" component={AdminCompletedTasksPage} />
              <Route component={NotFound} />
            </Switch>
          </AuthenticatedLayout>
        )}
      </Route>
    </Switch>
  );
}

function App() {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
