import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Clock, User } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

type LatestTask = {
  id: string;
  title: string;
  deadline: Date | null;
  owner: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    profileImageUrl: string | null;
  };
};

export function LatestTasksPanel() {
  const { data: tasks, isLoading } = useQuery<any[]>({
    queryKey: ["/api/tasks"],
  });

  // Prendi gli ultimi 4 task ordinati per data di creazione
  const latestTasks = tasks
    ?.slice()
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 4) || [];

  const getInitials = (firstName: string | null, lastName: string | null, email: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  const getFullName = (firstName: string | null, lastName: string | null, email: string) => {
    if (firstName && lastName) {
      return `${firstName} ${lastName}`;
    }
    if (firstName) return firstName;
    if (lastName) return lastName;
    return email.split('@')[0];
  };

  return (
    <Card className="rounded-2xl sm:rounded-3xl bg-card border shadow-lg" data-testid="panel-latest-tasks">
      <CardHeader className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          Ultimi Task
        </h3>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-muted rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : latestTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun task disponibile
          </p>
        ) : (
          latestTasks.map((task) => (
            <div 
              key={task.id} 
              className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 hover-elevate transition-all"
              data-testid={`latest-task-${task.id}`}
            >
              <Avatar className="h-8 w-8 border border-border flex-shrink-0">
                {task.owner.profileImageUrl ? (
                  <AvatarImage src={task.owner.profileImageUrl} alt={task.owner.email} />
                ) : null}
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  {getInitials(task.owner.firstName, task.owner.lastName, task.owner.email)}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 min-w-0">
                <p 
                  className="text-sm font-medium truncate" 
                  title={task.title}
                  data-testid={`latest-task-title-${task.id}`}
                >
                  {task.title}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <User className="w-3 h-3 text-muted-foreground" />
                  <p 
                    className="text-xs text-muted-foreground truncate"
                    data-testid={`latest-task-owner-${task.id}`}
                  >
                    {getFullName(task.owner.firstName, task.owner.lastName, task.owner.email)}
                  </p>
                </div>
                {task.deadline && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <Clock className="w-3 h-3 text-muted-foreground" />
                    <p 
                      className="text-xs text-muted-foreground"
                      data-testid={`latest-task-deadline-${task.id}`}
                    >
                      {format(new Date(task.deadline), "d MMM yyyy", { locale: it })}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
