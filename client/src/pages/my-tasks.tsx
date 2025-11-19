import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Circle } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Project, Task, User } from "@shared/schema";

type TaskWithDetails = Task & {
  project: Project;
  assignedTo: User;
};

export default function MyTasks() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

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

  const { data: tasks, isLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/tasks/my"],
    enabled: isAuthenticated,
  });

  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: string; completed: boolean }) => {
      return await apiRequest("PATCH", `/api/tasks/${taskId}`, { completed });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks/my"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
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
        description: "Impossibile aggiornare il task",
        variant: "destructive",
      });
    },
  });

  if (authLoading) {
    return null;
  }

  const pendingTasks = tasks?.filter(t => !t.completed) || [];
  const completedTasks = tasks?.filter(t => t.completed) || [];

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6">
        <div className="mb-4 md:mb-6">
          <h1 className="text-2xl md:text-3xl font-bold">I Miei Task</h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1">
            Tutti i task assegnati a te
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : tasks && tasks.length > 0 ? (
          <div className="space-y-6">
            {pendingTasks.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg md:text-xl">
                    <Circle className="w-4 h-4 md:w-5 md:h-5" />
                    Da completare ({pendingTasks.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {pendingTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start gap-2 md:gap-3 p-3 md:p-4 border border-border rounded-md hover-elevate"
                        data-testid={`task-${task.id}`}
                      >
                        <Checkbox
                          checked={task.completed}
                          onCheckedChange={(checked) => {
                            toggleTaskMutation.mutate({
                              taskId: task.id,
                              completed: !!checked,
                            });
                          }}
                          data-testid={`checkbox-task-${task.id}`}
                          className="mt-1"
                        />
                        <div className="flex-1 min-w-0">
                          <Link href={`/projects/${task.projectId}`}>
                            <div className="flex items-center gap-1 md:gap-2 mb-1 flex-wrap">
                              <Badge 
                                variant="outline" 
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0"
                                data-testid={`task-number-${task.id}`}
                              >
                                {task.project?.title || 'NO PROJECT'}-task {task.projectTaskNumber}
                              </Badge>
                              <Badge 
                                variant="outline"
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0 text-muted-foreground"
                                data-testid={`task-global-number-${task.id}`}
                              >
                                #{String(task.taskNumber).padStart(3, '0')}
                              </Badge>
                              <p className="text-sm md:text-base font-medium hover:text-primary cursor-pointer">
                                {task.title}
                              </p>
                            </div>
                          </Link>
                          {task.description && (
                            <p className="text-xs md:text-sm text-muted-foreground mb-2 line-clamp-2">
                              {task.description}
                            </p>
                          )}
                          <div className="flex items-center gap-1 md:gap-2 flex-wrap">
                            <Badge variant="secondary" className="text-[10px] md:text-xs">
                              {task.project.title}
                            </Badge>
                            {task.deadline && (
                              <Badge variant="outline" className="text-[10px] md:text-xs">
                                {format(new Date(task.deadline), "d MMM yyyy", { locale: it })}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {completedTasks.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg md:text-xl">
                    <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5" />
                    Completati ({completedTasks.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {completedTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start gap-2 md:gap-3 p-3 md:p-4 border border-border rounded-md opacity-60"
                        data-testid={`task-${task.id}`}
                      >
                        <Checkbox
                          checked={task.completed}
                          onCheckedChange={(checked) => {
                            toggleTaskMutation.mutate({
                              taskId: task.id,
                              completed: !!checked,
                            });
                          }}
                          data-testid={`checkbox-task-${task.id}`}
                          className="mt-1"
                        />
                        <div className="flex-1 min-w-0">
                          <Link href={`/projects/${task.projectId}`}>
                            <div className="flex items-center gap-1 md:gap-2 mb-1 flex-wrap">
                              <Badge 
                                variant="outline" 
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0 line-through"
                                data-testid={`task-number-${task.id}`}
                              >
                                {task.project?.title || 'NO PROJECT'}-task {task.projectTaskNumber}
                              </Badge>
                              <Badge 
                                variant="outline"
                                className="text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 font-mono shrink-0 text-muted-foreground line-through"
                                data-testid={`task-global-number-${task.id}`}
                              >
                                #{String(task.taskNumber).padStart(3, '0')}
                              </Badge>
                              <p className="text-sm md:text-base font-medium line-through hover:text-primary cursor-pointer">
                                {task.title}
                              </p>
                            </div>
                          </Link>
                          {task.description && (
                            <p className="text-xs md:text-sm text-muted-foreground mb-2 line-through line-clamp-2">
                              {task.description}
                            </p>
                          )}
                          <div className="flex items-center gap-1 md:gap-2 flex-wrap">
                            <Badge variant="secondary" className="text-[10px] md:text-xs">
                              {task.project.title}
                            </Badge>
                            {task.deadline && (
                              <Badge variant="outline" className="text-[10px] md:text-xs">
                                {format(new Date(task.deadline), "d MMM yyyy", { locale: it })}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 md:p-12">
              <div className="text-center">
                <CheckCircle2 className="w-12 h-12 md:w-16 md:h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">Nessun task assegnato</h3>
                <p className="text-muted-foreground">
                  Non hai task assegnati al momento
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
