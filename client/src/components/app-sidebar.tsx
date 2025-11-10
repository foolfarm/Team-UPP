import { LayoutDashboard, FolderKanban, CheckSquare, Users, LogOut, UserCog, ListChecks, BarChart3, Clock, Calendar, CalendarOff, AlertCircle, ThumbsUp } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { differenceInDays, format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

const menuItems = [
  {
    title: "Dashboard",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "I Miei Task",
    url: "/my-tasks",
    icon: CheckSquare,
  },
  {
    title: "Tutti i Progetti",
    url: "/projects",
    icon: FolderKanban,
  },
  {
    title: "Eventi",
    url: "/events",
    icon: Calendar,
  },
  {
    title: "Team",
    url: "/team",
    icon: Users,
  },
  {
    title: "Assenze",
    url: "/absences",
    icon: CalendarOff,
  },
];

const adminMenuItems = [
  {
    title: "Gestione Utenti",
    url: "/users",
    icon: UserCog,
  },
  {
    title: "Task Completati",
    url: "/admin/completed-tasks",
    icon: ListChecks,
  },
  {
    title: "Analytics",
    url: "/analytics",
    icon: BarChart3,
  },
];

type Task = {
  id: string;
  title: string;
  deadline: string | null;
  taskNumber: number;
  projectTaskNumber: number;
  completed: boolean;
  project: {
    id: string;
    title: string;
  } | null;
};

type Project = {
  id: string;
  title: string;
  deadline: string | null;
  description: string | null;
  tasks: Task[];
};

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout, isLoggingOut } = useAuth();

  // Fetch upcoming tasks
  const { data: upcomingTasks = [] } = useQuery<Task[]>({
    queryKey: ['/api/tasks/upcoming'],
    enabled: !!user,
    refetchInterval: 60000, // Refetch every minute
  });

  // Fetch upcoming projects
  const { data: upcomingProjects = [] } = useQuery<Project[]>({
    queryKey: ['/api/projects/upcoming'],
    enabled: !!user,
    refetchInterval: 60000, // Refetch every minute
  });

  // Fetch completed tasks
  const { data: completedTasks = [] } = useQuery<Task[]>({
    queryKey: ['/api/tasks/completed'],
    enabled: !!user,
    refetchInterval: 60000, // Refetch every minute
  });

  // Fetch completed projects
  const { data: completedProjects = [] } = useQuery<Project[]>({
    queryKey: ['/api/projects/completed'],
    enabled: !!user,
    refetchInterval: 60000, // Refetch every minute
  });

  // Mutation to confirm task completion (admin only)
  const confirmTaskCompletionMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const response = await apiRequest("PATCH", `/api/tasks/${taskId}/confirm-completion`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks/completed'] });
    },
  });

  // Mutation to confirm project completion (admin only)
  const confirmProjectCompletionMutation = useMutation({
    mutationFn: async (projectId: string) => {
      const response = await apiRequest("PATCH", `/api/projects/${projectId}/confirm-completion`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/completed'] });
    },
  });

  const getUserInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.email) {
      return user.email.substring(0, 2).toUpperCase();
    }
    return "FF";
  };

  const getUserDisplayName = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    return user?.email || "Utente";
  };

  const getDaysUntilDeadline = (deadline: string | null): number => {
    if (!deadline) return 0;
    const now = new Date();
    const deadlineDate = new Date(deadline);
    return differenceInDays(deadlineDate, now);
  };

  const getUrgencyColor = (days: number): string => {
    if (days <= 2) return "destructive";
    if (days <= 7) return "default";
    return "secondary";
  };

  return (
    <Sidebar>
      <SidebarContent>
        <div className="flex items-center h-16 px-6 border-b border-sidebar-border">
          <h1 className="text-lg font-semibold text-sidebar-foreground">Foolfarm</h1>
        </div>
        
        <SidebarGroup>
          <SidebarGroupLabel>Navigazione</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link href={item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-')}`}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Scadenze Task Section */}
        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4" />
            Scadenze Task
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <ScrollArea className="h-[150px]">
              {upcomingTasks.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-task-deadlines">
                  Nessun task in scadenza
                </div>
              ) : (
                <div className="space-y-1">
                  {upcomingTasks.map((task) => {
                    const daysLeft = getDaysUntilDeadline(task.deadline);
                    const urgencyColor = getUrgencyColor(daysLeft);
                    const projectName = task.project?.title || "NO PROJECT";
                    const taskId = `${projectName}-task ${task.projectTaskNumber}`;
                    const isUrgent = daysLeft <= 2;
                    const projectId = task.project?.id;

                    return (
                      <Link
                        key={task.id}
                        href={projectId ? `/projects/${projectId}?taskId=${task.id}` : "#"}
                      >
                        <div
                          className={`px-3 py-2 rounded-md hover-elevate cursor-pointer text-xs ${isUrgent ? 'deadline-urgent' : ''}`}
                          data-testid={`deadline-task-${task.id}`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="flex items-start gap-1.5 flex-1 min-w-0">
                              {isUrgent && <AlertCircle className="w-3.5 h-3.5 shrink-0 text-destructive mt-0.5" />}
                              <span className="font-medium text-sidebar-foreground line-clamp-2">
                                {task.title}
                              </span>
                            </div>
                            <Badge 
                              variant={urgencyColor as "destructive" | "default" | "secondary"}
                              className="shrink-0 text-[10px] px-1.5 py-0"
                            >
                              {daysLeft === 0 ? "Oggi" : daysLeft === 1 ? "1g" : `${daysLeft}g`}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <span className="truncate">{taskId}</span>
                          </div>
                          {task.deadline && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{format(new Date(task.deadline), "d MMM", { locale: it })}</span>
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Scadenze Progetti Section */}
        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4" />
            Scadenze Progetti
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <ScrollArea className="h-[150px]">
              {upcomingProjects.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-project-deadlines">
                  Nessun progetto in scadenza
                </div>
              ) : (
                <div className="space-y-1">
                  {upcomingProjects.map((project) => {
                    const daysLeft = getDaysUntilDeadline(project.deadline);
                    const urgencyColor = getUrgencyColor(daysLeft);
                    const isUrgent = daysLeft <= 2;
                    const completedTasks = project.tasks.filter(t => t.completed).length;
                    const totalTasks = project.tasks.length;

                    return (
                      <Link
                        key={project.id}
                        href={`/projects/${project.id}`}
                      >
                        <div
                          className={`px-3 py-2 rounded-md hover-elevate cursor-pointer text-xs ${isUrgent ? 'deadline-urgent' : ''}`}
                          data-testid={`deadline-project-${project.id}`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="flex items-start gap-1.5 flex-1 min-w-0">
                              {isUrgent && <AlertCircle className="w-3.5 h-3.5 shrink-0 text-destructive mt-0.5" />}
                              <span className="font-medium text-sidebar-foreground line-clamp-2">
                                {project.title}
                              </span>
                            </div>
                            <Badge 
                              variant={urgencyColor as "destructive" | "default" | "secondary"}
                              className="shrink-0 text-[10px] px-1.5 py-0"
                            >
                              {daysLeft === 0 ? "Oggi" : daysLeft === 1 ? "1g" : `${daysLeft}g`}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <span className="truncate">{totalTasks} task ({completedTasks} completati)</span>
                          </div>
                          {project.deadline && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{format(new Date(project.deadline), "d MMM", { locale: it })}</span>
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Task Completati Section */}
        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4" />
            Task Completati
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <ScrollArea className="h-[150px]">
              {completedTasks.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-completed-tasks">
                  Nessun task completato
                </div>
              ) : (
                <div className="space-y-1">
                  {completedTasks.map((task) => {
                    const projectName = task.project?.title || "NO PROJECT";
                    const taskId = `${projectName}-task ${task.projectTaskNumber}`;
                    const projectId = task.project?.id;

                    return (
                      <div
                        key={task.id}
                        className="px-3 py-2 rounded-md hover-elevate text-xs"
                        data-testid={`completed-task-${task.id}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={projectId ? `/projects/${projectId}?taskId=${task.id}` : "#"}
                            className="flex-1 min-w-0"
                          >
                            <span className="font-medium text-sidebar-foreground line-clamp-2 block">
                              {task.title}
                            </span>
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                              <span className="truncate">{taskId}</span>
                            </div>
                          </Link>
                          {user?.isAdmin && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="shrink-0 h-6 w-6"
                              onClick={() => confirmTaskCompletionMutation.mutate(task.id)}
                              disabled={confirmTaskCompletionMutation.isPending}
                              data-testid={`button-confirm-task-${task.id}`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Progetti Completati Section */}
        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4" />
            Progetti Completati
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <ScrollArea className="h-[150px]">
              {completedProjects.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-completed-projects">
                  Nessun progetto completato
                </div>
              ) : (
                <div className="space-y-1">
                  {completedProjects.map((project) => {
                    const completedTasksCount = project.tasks.filter(t => t.completed).length;
                    const totalTasks = project.tasks.length;

                    return (
                      <div
                        key={project.id}
                        className="px-3 py-2 rounded-md hover-elevate text-xs"
                        data-testid={`completed-project-${project.id}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/projects/${project.id}`}
                            className="flex-1 min-w-0"
                          >
                            <span className="font-medium text-sidebar-foreground line-clamp-2 block">
                              {project.title}
                            </span>
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                              <span className="truncate">{totalTasks} task ({completedTasksCount} completati)</span>
                            </div>
                          </Link>
                          {user?.isAdmin && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="shrink-0 h-6 w-6"
                              onClick={() => confirmProjectCompletionMutation.mutate(project.id)}
                              disabled={confirmProjectCompletionMutation.isPending}
                              data-testid={`button-confirm-project-${project.id}`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </SidebarGroupContent>
        </SidebarGroup>

        {user?.isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminMenuItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={location === item.url}>
                      <Link href={item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-')}`}>
                        <item.icon className="w-4 h-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 mb-3">
            <Avatar className="w-8 h-8">
              <AvatarFallback className="text-xs">{getUserInitials()}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate" data-testid="text-user-name">
                {getUserDisplayName()}
              </p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={logout}
            disabled={isLoggingOut}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4 mr-2" />
            {isLoggingOut ? "Disconnessione..." : "Esci"}
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
