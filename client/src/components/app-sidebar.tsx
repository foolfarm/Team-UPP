import { LayoutDashboard, FolderKanban, CheckSquare, Users, LogOut, UserCog, ListChecks, BarChart3, Clock, Calendar, CalendarOff, AlertCircle, FileText, UserIcon, Upload, Download, File, Trash2, Eye, Mail, Euro } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { differenceInDays, format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";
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
import { ObjectUploader } from "@/components/ObjectUploader";
import { useToast } from "@/hooks/use-toast";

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
  {
    title: "Demo",
    url: "/demo",
    icon: Eye,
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
    title: "Costi per Utente",
    url: "/admin/user-costs",
    icon: Euro,
  },
  {
    title: "Progetti",
    url: "/admin/project-costs",
    icon: FolderKanban,
  },
  {
    title: "Analytics",
    url: "/analytics",
    icon: BarChart3,
  },
  {
    title: "Gestione Lead",
    url: "/admin/leads",
    icon: Mail,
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

type ProjectRequest = {
  id: string;
  projectName: string;
  description: string | null;
  createdAt: string;
  status: string;
  requestedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
};

type RepositoryFile = {
  id: string;
  filename: string;
  fileUrl: string;
  fileSize: number;
  contentType: string | null;
  description: string | null;
  createdAt: string | null;
  uploadedBy?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  };
};

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  
  // Store the permanent object URL received from the backend
  const [uploadedObjectUrl, setUploadedObjectUrl] = useState<string>("");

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

  // Fetch pending project requests (admin only)
  const { data: pendingRequests = [] } = useQuery<ProjectRequest[]>({
    queryKey: ['/api/project-requests/pending'],
    enabled: !!user && user.isAdmin,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Fetch repository files
  const { data: repositoryFiles = [] } = useQuery<RepositoryFile[]>({
    queryKey: ['/api/repository-files'],
    enabled: !!user,
    refetchInterval: 30000, // Refetch every 30 seconds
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

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const handleFileUpload = async () => {
    try {
      // Generate a unique filename
      const timestamp = Date.now();
      const filename = `repository-file-${timestamp}`;
      
      // Get upload URL from the server
      const response = await apiRequest('POST', '/api/object-storage/upload-url', { 
        filename 
      });
      const data = await response.json();
      
      // Store the permanent object URL for later use
      if (data.objectUrl) {
        setUploadedObjectUrl(data.objectUrl);
      }
      
      return {
        method: 'PUT' as const,
        url: data.uploadUrl,
      };
    } catch (error) {
      console.error('Failed to get upload URL:', error);
      toast({
        title: "Errore",
        description: "Impossibile ottenere l'URL di caricamento",
        variant: "destructive",
      });
      throw error;
    }
  };

  const handleUploadComplete = async (result: any) => {
    try {
      const file = result.successful[0];
      if (!file) return;
      
      // Use the permanent object URL that we stored earlier
      // If for some reason we don't have it, fall back to constructing it from the upload URL
      let permanentUrl = uploadedObjectUrl;
      
      if (!permanentUrl && file.uploadURL) {
        // Fallback: try to extract object ID from upload URL and construct permanent URL
        const urlParts = file.uploadURL.split('/uploads/');
        if (urlParts.length > 1) {
          const objectId = urlParts[1].split('?')[0];
          permanentUrl = `/objects/uploads/${objectId}`;
        }
      }
      
      if (!permanentUrl) {
        throw new Error("Unable to determine permanent object URL");
      }
      
      // Create repository file record with the permanent URL
      await apiRequest('POST', '/api/repository-files', {
        filename: file.name,
        fileUrl: permanentUrl,  // Use the permanent object URL instead of uploadURL
        fileSize: file.size,
        contentType: file.type,
      });

      // Clear the stored object URL for next upload
      setUploadedObjectUrl("");

      // Refresh the repository files list
      await queryClient.invalidateQueries({ queryKey: ['/api/repository-files'] });

      toast({
        title: "Successo",
        description: "File caricato con successo",
      });
    } catch (error) {
      console.error('Failed to save repository file:', error);
      toast({
        title: "Errore",
        description: "Impossibile salvare il file nel repository",
        variant: "destructive",
      });
      // Clear the stored object URL in case of error
      setUploadedObjectUrl("");
    }
  };

  const handleDeleteFile = async (fileId: string, filename: string) => {
    // Show confirmation dialog
    const confirmed = window.confirm(`Sei sicuro di voler eliminare il file "${filename}"?`);
    
    if (!confirmed) {
      return;
    }

    try {
      // Call DELETE endpoint
      const response = await apiRequest('DELETE', `/api/repository-files/${fileId}`);
      
      if (!response.ok) {
        throw new Error('Failed to delete file');
      }

      // Invalidate the repository files query to refresh the list
      await queryClient.invalidateQueries({ queryKey: ['/api/repository-files'] });

      // Show success toast
      toast({
        title: "File eliminato",
        description: `Il file "${filename}" è stato eliminato con successo`,
      });
    } catch (error) {
      console.error('Failed to delete repository file:', error);
      
      // Show error toast
      toast({
        title: "Errore",
        description: `Impossibile eliminare il file "${filename}"`,
        variant: "destructive",
      });
    }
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

        {/* Repository Section */}
        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Repository
            {repositoryFiles.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0">
                {repositoryFiles.length}/4 file
              </Badge>
            )}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <ScrollArea className="h-[180px]">
              {/* Upload button for admins (only if less than 4 files) */}
              {user?.isAdmin && repositoryFiles.length < 4 && (
                <div className="px-3 pb-2">
                  <ObjectUploader
                    maxNumberOfFiles={1}
                    maxFileSize={50 * 1024 * 1024} // 50MB
                    autoProceed={true}
                    onGetUploadParameters={handleFileUpload}
                    onComplete={handleUploadComplete}
                    buttonVariant="outline"
                    buttonClassName="w-full h-8 text-xs"
                  >
                    <Upload className="w-3 h-3 mr-1.5" />
                    Carica File ({repositoryFiles.length}/4)
                  </ObjectUploader>
                </div>
              )}
              
              {/* File list */}
              {repositoryFiles.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-repository-files">
                  Nessun file disponibile
                </div>
              ) : (
                <div className="space-y-1 px-3">
                  {repositoryFiles.map((file) => (
                    <div
                      key={file.id}
                      className="py-2 rounded-md hover-elevate cursor-pointer text-xs"
                      data-testid={`repository-file-${file.id}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex items-start gap-1.5 flex-1 min-w-0">
                          <File className="w-3.5 h-3.5 shrink-0 text-muted-foreground mt-0.5" />
                          <span className="font-medium text-sidebar-foreground line-clamp-2">
                            {file.filename}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <a
                            href={file.fileUrl}
                            download={file.filename}
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0"
                            data-testid={`download-file-${file.id}`}
                          >
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                          </a>
                          {user?.isAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteFile(file.id, file.filename);
                              }}
                              data-testid={`delete-file-${file.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground ml-5">
                        <span>{formatFileSize(file.fileSize)}</span>
                        {file.uploadedBy && (
                          <>
                            <span>•</span>
                            <span className="truncate">
                              {file.uploadedBy.firstName && file.uploadedBy.lastName
                                ? `${file.uploadedBy.firstName} ${file.uploadedBy.lastName}`
                                : file.uploadedBy.email || "Utente"}
                            </span>
                          </>
                        )}
                      </div>
                      {file.description && (
                        <div className="text-[10px] text-muted-foreground line-clamp-1 mt-1 ml-5">
                          {file.description}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Proposte Progetto Section (Admin Only) */}
        {user?.isAdmin && pendingRequests.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Proposte Progetto
              <Badge variant="default" className="ml-auto text-[10px] px-1.5 py-0">
                {pendingRequests.length}
              </Badge>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <ScrollArea className="h-[180px]">
                {pendingRequests.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-project-requests">
                    Nessuna richiesta pendente
                  </div>
                ) : (
                  <div className="space-y-1">
                    {pendingRequests.map((request) => (
                      <Link
                        key={request.id}
                        href={`/projects?requestId=${request.id}`}
                      >
                        <div
                          className="px-3 py-2 rounded-md hover-elevate cursor-pointer text-xs"
                          data-testid={`project-request-${request.id}`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="font-medium text-sidebar-foreground line-clamp-2">
                              {request.projectName}
                            </span>
                            <Badge variant="secondary" className="shrink-0 text-[10px] px-1.5 py-0">
                              Nuovo
                            </Badge>
                          </div>
                          {request.description && (
                            <p className="text-[10px] text-muted-foreground line-clamp-1 mb-1">
                              {request.description}
                            </p>
                          )}
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <UserIcon className="w-3 h-3" />
                            <span className="truncate">
                              {request.requestedBy
                                ? `${request.requestedBy.firstName} ${request.requestedBy.lastName}`
                                : "Utente"}
                            </span>
                          </div>
                          {request.createdAt && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                              <Calendar className="w-3 h-3" />
                              <span>{format(new Date(request.createdAt), "d MMM", { locale: it })}</span>
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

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
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log("[AppSidebar] Logout button clicked");
              logout();
            }}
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
