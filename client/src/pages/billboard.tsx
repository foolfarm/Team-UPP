import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, CheckCircle2, Circle, Clock, User } from "lucide-react";
import { format, isPast, isWithinInterval, addDays } from "date-fns";
import { it } from "date-fns/locale";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  deadline: Date | null;
  completed: boolean;
  projectId: string;
  assignedToId: string | null;
  project: {
    id: string;
    title: string;
    description: string | null;
  };
  assignedTo: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    profileImageUrl: string | null;
  } | null;
  createdBy: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    profileImageUrl: string | null;
  };
};

type GroupBy = "assignee" | "status" | "deadline" | "project";

export default function Billboard() {
  const { user } = useAuth();
  const [groupBy, setGroupBy] = useState<GroupBy>("assignee");
  const [showCompleted, setShowCompleted] = useState(true);

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  const getDeadlineStatus = (deadline: Date | null) => {
    if (!deadline) return { label: "Nessuna scadenza", color: "bg-muted text-muted-foreground" };
    
    const now = new Date();
    if (isPast(deadline)) return { label: "Scaduto", color: "bg-destructive text-destructive-foreground" };
    if (isWithinInterval(deadline, { start: now, end: addDays(now, 3) })) {
      return { label: "Scade presto", color: "bg-yellow-500/20 text-yellow-500 border border-yellow-500/30" };
    }
    return { label: format(deadline, "d MMM yyyy", { locale: it }), color: "bg-primary/20 text-primary border border-primary/30" };
  };

  const getInitials = (firstName: string | null, lastName: string | null, email: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  const getUserName = (firstName: string | null, lastName: string | null, email: string) => {
    if (firstName && lastName) {
      return `${firstName} ${lastName}`;
    }
    return email;
  };

  const filteredTasks = allTasks?.filter(task => showCompleted ? true : !task.completed) || [];

  const groupedTasks = filteredTasks.reduce((acc, task) => {
    let key: string;
    
    switch (groupBy) {
      case "assignee":
        key = task.assignedTo 
          ? getUserName(task.assignedTo.firstName || null, task.assignedTo.lastName || null, task.assignedTo.email)
          : "Non assegnato";
        break;
      case "status":
        key = task.completed ? "Completato" : "Da completare";
        break;
      case "deadline":
        if (!task.deadline) {
          key = "Senza scadenza";
        } else if (isPast(task.deadline)) {
          key = "Scaduto";
        } else if (isWithinInterval(task.deadline, { start: new Date(), end: addDays(new Date(), 7) })) {
          key = "Questa settimana";
        } else {
          key = "Prossimamente";
        }
        break;
      case "project":
        key = task.project.title;
        break;
      default:
        key = "Altro";
    }

    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(task);
    return acc;
  }, {} as Record<string, Task[]>);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Foolfarm</h1>
              <p className="text-sm text-muted-foreground mt-1">Project Billboard</p>
            </div>
            
            <div className="flex items-center gap-4">
              {user ? (
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={user.profileImageUrl || undefined} />
                    <AvatarFallback>
                      {getInitials(user.firstName || null, user.lastName || null, user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium">
                    {getUserName(user.firstName || null, user.lastName || null, user.email)}
                  </span>
                </div>
              ) : (
                <Button onClick={handleLogin} data-testid="button-signin">
                  Sign In
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Raggruppa per:</span>
              <Select value={groupBy} onValueChange={(value) => setGroupBy(value as GroupBy)}>
                <SelectTrigger className="w-40" data-testid="select-group-by">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="assignee">Assegnatario</SelectItem>
                  <SelectItem value="status">Stato</SelectItem>
                  <SelectItem value="deadline">Scadenza</SelectItem>
                  <SelectItem value="project">Progetto</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              variant={showCompleted ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowCompleted(!showCompleted)}
              data-testid="button-toggle-completed"
            >
              {showCompleted ? "Nascondi completati" : "Mostra completati"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-8 py-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader className="space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="h-3 bg-muted rounded"></div>
                    <div className="h-3 bg-muted rounded w-5/6"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="space-y-12">
            {Object.entries(groupedTasks).map(([groupName, tasks]) => (
              <section key={groupName} data-testid={`group-${groupName}`}>
                <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  {groupName}
                  <Badge variant="secondary" className="ml-2">{tasks.length}</Badge>
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {tasks.map((task) => {
                    const deadlineStatus = getDeadlineStatus(task.deadline);
                    const assignee = task.assignedTo;
                    const creator = task.createdBy;
                    
                    return (
                      <Card 
                        key={task.id} 
                        className="group relative overflow-hidden rounded-2xl border-card-border bg-card hover-elevate transition-all duration-200"
                        data-testid={`task-card-${task.id}`}
                      >
                        <CardHeader className="space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <Avatar className="h-10 w-10 border border-border">
                                <AvatarImage src={assignee?.profileImageUrl || creator.profileImageUrl || undefined} />
                                <AvatarFallback className="text-xs">
                                  {assignee 
                                    ? getInitials(assignee.firstName, assignee.lastName, assignee.email)
                                    : getInitials(creator.firstName, creator.lastName, creator.email)
                                  }
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {assignee 
                                    ? getUserName(assignee.firstName || null, assignee.lastName || null, assignee.email)
                                    : getUserName(creator.firstName || null, creator.lastName || null, creator.email)
                                  }
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {assignee ? "Assegnato" : "Autore"}
                                </p>
                              </div>
                            </div>
                            
                            {task.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                            ) : (
                              <Circle className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                            )}
                          </div>

                          <div>
                            <h3 className="font-semibold text-lg leading-tight line-clamp-2 mb-2" data-testid={`task-title-${task.id}`}>
                              {task.title}
                            </h3>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {task.description || task.project.description || "Nessuna descrizione"}
                            </p>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-3">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {task.project.title}
                            </Badge>
                          </div>

                          {task.deadline && (
                            <div className="flex items-center gap-2 text-xs">
                              <Calendar className="w-3.5 h-3.5" />
                              <Badge className={deadlineStatus.color}>
                                {deadlineStatus.label}
                              </Badge>
                            </div>
                          )}

                          {task.priority && (
                            <div className="flex items-center gap-2">
                              <Badge 
                                variant={task.priority === "high" ? "destructive" : "secondary"}
                                className="text-xs"
                              >
                                Priorità: {task.priority}
                              </Badge>
                            </div>
                          )}
                        </CardContent>

                        <div className="absolute inset-0 border-2 border-transparent group-hover:border-primary/20 rounded-2xl pointer-events-none transition-colors duration-200" />
                      </Card>
                    );
                  })}
                </div>
              </section>
            ))}

            {filteredTasks.length === 0 && (
              <div className="text-center py-20">
                <Clock className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="text-xl font-semibold mb-2">Nessuna attività</h3>
                <p className="text-muted-foreground">
                  {showCompleted ? "Non ci sono attività da visualizzare" : "Tutte le attività sono completate"}
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
