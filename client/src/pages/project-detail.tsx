import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, ArrowLeft, Calendar, CheckCircle2, Circle, Trash2, Edit } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Project, Task, User } from "@shared/schema";
import { CreateTaskDialog } from "@/components/create-task-dialog";
import { EditProjectDialog } from "@/components/edit-project-dialog";
import { TaskCompletionModal } from "@/components/task-completion-modal";

type ProjectWithDetails = Project & {
  tasks: (Task & { 
    owner: User;
    approver: User | null;
    assignees?: Array<{
      id: string;
      userId: string;
      user: User;
    }>;
  })[];
  createdBy: User;
};

export default function ProjectDetail() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated, isAdmin, isLoading: authLoading } = useAuth();
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isEditProjectOpen, setIsEditProjectOpen] = useState(false);
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);
  const [taskToComplete, setTaskToComplete] = useState<Task & { owner: User; approver: User | null } | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, authLoading, toast]);

  const { data: project, isLoading } = useQuery<ProjectWithDetails>({
    queryKey: ["/api/projects", id],
    enabled: isAuthenticated && !!id,
  });

  // Handle task highlighting and scrolling from URL
  useEffect(() => {
    if (!isLoading && project) {
      // Get taskId from URL query params
      const taskIdFromUrl = new URLSearchParams(window.location.search).get('taskId');
      
      if (taskIdFromUrl) {
        setHighlightedTaskId(taskIdFromUrl);
        
        // Scroll to task after a brief delay to ensure DOM is ready
        setTimeout(() => {
          const taskElement = document.querySelector(`[data-task-id="${taskIdFromUrl}"]`);
          if (taskElement) {
            taskElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 300);

        // Remove highlight after 3 seconds
        setTimeout(() => {
          setHighlightedTaskId(null);
        }, 3000);
      }
    }
  }, [isLoading, project]);

  const completeTaskMutation = useMutation({
    mutationFn: async ({ taskId, confirmedHours }: { taskId: string; confirmedHours: number }) => {
      return await apiRequest("PATCH", `/api/tasks/${taskId}`, { 
        completed: true,
        confirmedHours 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks/my"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setTaskToComplete(null);
      toast({
        title: "Successo",
        description: "Task completato con successo",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Errore",
        description: "Impossibile completare il task",
        variant: "destructive",
      });
    },
  });

  const reopenTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return await apiRequest("PATCH", `/api/tasks/${taskId}`, { completed: false });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks/my"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Successo",
        description: "Task riaperto con successo",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Errore",
        description: "Impossibile riaprire il task",
        variant: "destructive",
      });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return await apiRequest("DELETE", `/api/tasks/${taskId}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks/my"] });
      toast({
        title: "Successo",
        description: "Task eliminato con successo",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Errore",
        description: "Impossibile eliminare il task",
        variant: "destructive",
      });
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("DELETE", `/api/projects/${id}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Successo",
        description: "Progetto eliminato con successo",
      });
      setShowDeleteDialog(false);
      setLocation("/projects");
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Errore",
        description: "Impossibile eliminare il progetto",
        variant: "destructive",
      });
    },
  });

  if (authLoading) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <Skeleton className="h-8 w-48 mb-6" />
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="text-center py-12">
            <p className="text-muted-foreground">Progetto non trovato</p>
            <Button onClick={() => setLocation("/projects")} className="mt-4">
              Torna ai progetti
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const progress = project.tasks.length > 0
    ? (project.tasks.filter(t => t.completed).length / project.tasks.length) * 100
    : 0;

  const pendingTasks = project.tasks.filter(t => !t.completed);
  const completedTasks = project.tasks.filter(t => t.completed);

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6">
        <Button
          variant="ghost"
          onClick={() => setLocation("/projects")}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Torna ai progetti
        </Button>

        <Card className="mb-6">
          <CardContent className="p-4 md:p-6">
            <div className="flex flex-col md:flex-row items-start justify-between gap-4 mb-4">
              <div className="flex-1 w-full md:w-auto">
                <h1 className="text-2xl md:text-3xl font-bold mb-2" data-testid="text-project-title">{project.title}</h1>
                {project.description && (
                  <p className="text-sm md:text-base text-muted-foreground" data-testid="text-project-description">
                    {project.description}
                  </p>
                )}
              </div>
              {isAdmin && (
                <div className="flex gap-2 w-full md:w-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditProjectOpen(true)}
                    data-testid="button-edit-project"
                    className="flex-1 md:flex-initial"
                  >
                    <Edit className="w-4 h-4 md:mr-2" />
                    <span className="hidden sm:inline">Modifica Progetto</span>
                    <span className="sm:hidden">Modifica</span>
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setShowDeleteDialog(true)}
                    data-testid="button-delete-project"
                    className="flex-1 md:flex-initial"
                  >
                    <Trash2 className="w-4 h-4 md:mr-2" />
                    <span className="hidden sm:inline">Elimina Progetto</span>
                    <span className="sm:hidden">Elimina</span>
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {project.deadline && (
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Scadenza:</span>
                  <span className="font-medium" data-testid="text-project-deadline">
                    {format(new Date(project.deadline), "d MMMM yyyy", { locale: it })}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">Task:</span>
                <span className="font-medium">
                  {completedTasks.length} / {project.tasks.length} completati
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progresso complessivo</span>
                <span className="font-medium" data-testid="text-project-progress">{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="h-3" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:space-y-0 pb-4">
            <CardTitle className="text-lg md:text-xl">Task del Progetto</CardTitle>
            <Button onClick={() => setIsCreateTaskOpen(true)} data-testid="button-add-task" className="w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Nuovo Task
            </Button>
          </CardHeader>
          <CardContent>
            {project.tasks.length > 0 ? (
              <div className="space-y-6">
                {pendingTasks.length > 0 && (
                  <div>
                    <h3 className="text-xs md:text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                      <Circle className="w-4 h-4" />
                      Da completare ({pendingTasks.length})
                    </h3>
                    <div className="space-y-2">
                      {pendingTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`flex items-start gap-2 md:gap-3 p-3 md:p-4 border border-border rounded-md hover-elevate transition-all ${
                            highlightedTaskId === task.id ? 'ring-2 ring-primary bg-accent/20' : ''
                          }`}
                          data-testid={`task-${task.id}`}
                          data-task-id={task.id}
                        >
                          <Circle className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1 md:gap-2 mb-1 flex-wrap">
                              <Badge 
                                variant="outline" 
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0"
                                data-testid={`task-number-${task.id}`}
                              >
                                {project?.title || 'NO PROJECT'}-task {task.projectTaskNumber}
                              </Badge>
                              <Badge 
                                variant="outline"
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0 text-muted-foreground"
                                data-testid={`task-global-number-${task.id}`}
                              >
                                #{String(task.taskNumber).padStart(3, '0')}
                              </Badge>
                              <p className="text-sm md:text-base font-medium">{task.title}</p>
                            </div>
                            {task.description && (
                              <p className="text-xs md:text-sm text-muted-foreground mb-2 line-clamp-2">{task.description}</p>
                            )}
                            <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                              <div className="flex items-center gap-1 md:gap-2">
                                <Avatar className="w-5 h-5 md:w-6 md:h-6">
                                  <AvatarImage src={task.owner.profileImageUrl || undefined} />
                                  <AvatarFallback className="text-[10px] md:text-xs">
                                    {task.owner.firstName?.[0]}{task.owner.lastName?.[0]}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-xs md:text-sm text-muted-foreground">
                                  {task.owner.firstName} {task.owner.lastName}
                                </span>
                              </div>
                              {task.approverId && task.approver && (
                                <Badge variant="outline" className="text-[10px] md:text-xs">
                                  Approver: {task.approver.firstName} {task.approver.lastName}
                                </Badge>
                              )}
                              {task.deadline && (
                                <Badge variant="outline" className="text-[10px] md:text-xs">
                                  {format(new Date(task.deadline), "d MMM", { locale: it })}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-1 md:gap-2 shrink-0">
                            {(task.ownerId === user?.id || user?.isAdmin) && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setTaskToComplete(task)}
                                data-testid={`button-complete-task-${task.id}`}
                                className="bg-green-500/10 dark:bg-green-500/20 border-green-500/30 text-green-600 dark:text-green-500 hover:bg-green-500/20"
                              >
                                <CheckCircle2 className="w-3 h-3 md:w-4 md:h-4 sm:mr-2" />
                                <span className="hidden sm:inline">Completa</span>
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteTaskMutation.mutate(task.id)}
                              data-testid={`button-delete-task-${task.id}`}
                            >
                              <Trash2 className="w-3 h-3 md:w-4 md:h-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {completedTasks.length > 0 && (
                  <div>
                    <h3 className="text-xs md:text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Completati ({completedTasks.length})
                    </h3>
                    <div className="space-y-2">
                      {completedTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`flex items-start gap-2 md:gap-3 p-3 md:p-4 border border-border rounded-md opacity-60 transition-all ${
                            highlightedTaskId === task.id ? 'ring-2 ring-primary bg-accent/20 opacity-100' : ''
                          }`}
                          data-testid={`task-${task.id}`}
                          data-task-id={task.id}
                        >
                          <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5 text-green-600 dark:text-green-500 shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1 md:gap-2 mb-1 flex-wrap">
                              <Badge 
                                variant="outline" 
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0 line-through"
                                data-testid={`task-number-${task.id}`}
                              >
                                {project?.title || 'NO PROJECT'}-task {task.projectTaskNumber}
                              </Badge>
                              <Badge 
                                variant="outline"
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0 text-muted-foreground line-through"
                                data-testid={`task-global-number-${task.id}`}
                              >
                                #{String(task.taskNumber).padStart(3, '0')}
                              </Badge>
                              <p className="text-sm md:text-base font-medium line-through">{task.title}</p>
                            </div>
                            {task.description && (
                              <p className="text-xs md:text-sm text-muted-foreground mb-2 line-through line-clamp-2">
                                {task.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                              <div className="flex items-center gap-1 md:gap-2">
                                <Avatar className="w-5 h-5 md:w-6 md:h-6">
                                  <AvatarImage src={task.owner.profileImageUrl || undefined} />
                                  <AvatarFallback className="text-[10px] md:text-xs">
                                    {task.owner.firstName?.[0]}{task.owner.lastName?.[0]}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-xs md:text-sm text-muted-foreground">
                                  {task.owner.firstName} {task.owner.lastName}
                                </span>
                              </div>
                              {task.approverId && task.approver && (
                                <Badge variant="outline" className="text-[10px] md:text-xs">
                                  Approver: {task.approver.firstName} {task.approver.lastName}
                                </Badge>
                              )}
                              {task.deadline && (
                                <Badge variant="outline" className="text-[10px] md:text-xs">
                                  {format(new Date(task.deadline), "d MMM", { locale: it })}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-1 md:gap-2 shrink-0">
                            {(task.ownerId === user?.id || user?.isAdmin) && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => reopenTaskMutation.mutate(task.id)}
                                data-testid={`button-reopen-task-${task.id}`}
                                disabled={reopenTaskMutation.isPending}
                              >
                                <Circle className="w-3 h-3 md:w-4 md:h-4 sm:mr-2" />
                                <span className="hidden sm:inline">Riapri</span>
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteTaskMutation.mutate(task.id)}
                              data-testid={`button-delete-task-${task.id}`}
                            >
                              <Trash2 className="w-3 h-3 md:w-4 md:h-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <CheckCircle2 className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                <p className="text-muted-foreground mb-4">Nessun task ancora</p>
                <Button onClick={() => setIsCreateTaskOpen(true)} data-testid="button-create-first-task">
                  <Plus className="w-4 h-4 mr-2" />
                  Crea il primo task
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <CreateTaskDialog
          projectId={id!}
          open={isCreateTaskOpen}
          onOpenChange={setIsCreateTaskOpen}
        />

        <EditProjectDialog
          project={project}
          open={isEditProjectOpen}
          onOpenChange={setIsEditProjectOpen}
        />

        {taskToComplete && (
          <TaskCompletionModal
            taskId={taskToComplete.id}
            taskTitle={taskToComplete.title}
            open={!!taskToComplete}
            onOpenChange={(open) => {
              if (!open) setTaskToComplete(null);
            }}
            onConfirm={(confirmedHours: number) => {
              completeTaskMutation.mutate({
                taskId: taskToComplete.id,
                confirmedHours,
              });
            }}
            isLoading={completeTaskMutation.isPending}
          />
        )}

        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Conferma Eliminazione</AlertDialogTitle>
              <AlertDialogDescription>
                Sei sicuro di voler eliminare il progetto "{project.title}"? 
                Questa azione eliminerà anche tutti i task associati e non può essere annullata.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="button-cancel-delete-project">
                Annulla
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => deleteProjectMutation.mutate()}
                disabled={deleteProjectMutation.isPending}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                data-testid="button-confirm-delete-project"
              >
                {deleteProjectMutation.isPending ? "Eliminazione..." : "Elimina"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
