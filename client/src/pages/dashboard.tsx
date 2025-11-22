import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, FolderKanban, CheckCircle2, Clock, Users as UsersIcon, Calendar, MapPin } from "lucide-react";
import { Link } from "wouter";
import { format, isAfter } from "date-fns";
import { it } from "date-fns/locale";
import type { Project, Task, User, Event } from "@shared/schema";

type ProjectWithDetails = Project & {
  tasks: Task[];
  createdBy: User;
};

export default function Dashboard() {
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

  const { data: projects, isLoading: projectsLoading } = useQuery<ProjectWithDetails[]>({
    queryKey: ["/api/projects"],
    enabled: isAuthenticated,
  });

  const { data: myTasks, isLoading: tasksLoading } = useQuery<(Task & { project: Project; assignedTo: User })[]>({
    queryKey: ["/api/tasks/my"],
    enabled: isAuthenticated,
  });

  const { data: events, isLoading: eventsLoading } = useQuery<Event[]>({
    queryKey: ["/api/events"],
    enabled: isAuthenticated,
  });

  if (authLoading) {
    return null;
  }

  const activeProjects = projects?.length || 0;
  const totalTasks = projects?.reduce((acc, p) => acc + p.tasks.length, 0) || 0;
  const completedTasks = projects?.reduce((acc, p) => acc + p.tasks.filter(t => t.completed).length, 0) || 0;
  const pendingTasks = myTasks?.filter(t => !t.completed).length || 0;

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Dashboard</h1>
            <p className="text-sm md:text-base text-muted-foreground mt-1">Panoramica dei progetti e task attivi</p>
          </div>
          <Link href="/projects/new">
            <Button data-testid="button-new-project" className="w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Nuovo Progetto
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Progetti Attivi</p>
                  <p className="text-3xl md:text-4xl font-bold mt-2" data-testid="text-active-projects">{activeProjects}</p>
                </div>
                <div className="p-2 md:p-3 rounded-md bg-primary/10">
                  <FolderKanban className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Task Totali</p>
                  <p className="text-3xl md:text-4xl font-bold mt-2" data-testid="text-total-tasks">{totalTasks}</p>
                </div>
                <div className="p-2 md:p-3 rounded-md bg-primary/10">
                  <Clock className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Task Completati</p>
                  <p className="text-3xl md:text-4xl font-bold mt-2" data-testid="text-completed-tasks">{completedTasks}</p>
                </div>
                <div className="p-2 md:p-3 rounded-md bg-primary/10">
                  <CheckCircle2 className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">I Miei Task</p>
                  <p className="text-3xl md:text-4xl font-bold mt-2" data-testid="text-my-tasks">{pendingTasks}</p>
                </div>
                <div className="p-2 md:p-3 rounded-md bg-primary/10">
                  <UsersIcon className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:space-y-0 pb-4">
                <CardTitle className="text-lg md:text-xl">Progetti Recenti</CardTitle>
                <Link href="/projects">
                  <Button variant="ghost" size="sm" data-testid="button-view-all-projects">
                    Vedi tutti
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {projectsLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-full" />
                      </div>
                    ))}
                  </div>
                ) : projects && projects.length > 0 ? (
                  <div className="space-y-4">
                    {projects.slice(0, 5).map((project) => {
                      const progress = project.tasks.length > 0
                        ? (project.tasks.filter(t => t.completed).length / project.tasks.length) * 100
                        : 0;

                      return (
                        <Link key={project.id} href={`/projects/${project.id}`}>
                          <div className="p-4 border border-border rounded-md hover-elevate cursor-pointer" data-testid={`card-project-${project.id}`}>
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex-1">
                                <h3 className="font-semibold mb-1">{project.title}</h3>
                                {project.description && (
                                  <p className="text-sm text-muted-foreground line-clamp-1">
                                    {project.description}
                                  </p>
                                )}
                              </div>
                              {project.deadline && (
                                <Badge variant="outline" className="ml-2">
                                  {format(new Date(project.deadline), "d MMM", { locale: it })}
                                </Badge>
                              )}
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">
                                  {project.tasks.filter(t => t.completed).length} / {project.tasks.length} task
                                </span>
                                <span className="font-medium">{Math.round(progress)}%</span>
                              </div>
                              <Progress value={progress} className="h-2" />
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <FolderKanban className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                    <p className="text-muted-foreground mb-4">Nessun progetto ancora</p>
                    <Link href="/projects/new">
                      <Button data-testid="button-create-first-project">
                        <Plus className="w-4 h-4 mr-2" />
                        Crea il primo progetto
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg md:text-xl">I Miei Task</CardTitle>
              </CardHeader>
              <CardContent>
                {tasksLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : myTasks && myTasks.length > 0 ? (
                  <div className="space-y-3">
                    {myTasks.filter(t => !t.completed).slice(0, 5).map((task) => (
                      <div
                        key={task.id}
                        className="p-3 border border-border rounded-md"
                        data-testid={`task-${task.id}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Badge 
                            variant="outline" 
                            className="text-xs px-2 py-0.5 font-mono shrink-0"
                            data-testid={`task-number-${task.id}`}
                          >
                            #{String(task.taskNumber).padStart(3, '0')}
                          </Badge>
                          <p className="font-medium text-sm">{task.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">
                            {task.project.title}
                          </Badge>
                          {task.deadline && (
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(task.deadline), "d MMM", { locale: it })}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                    {myTasks.filter(t => !t.completed).length > 5 && (
                      <Link href="/my-tasks">
                        <Button variant="ghost" size="sm" className="w-full" data-testid="button-view-all-tasks">
                          Vedi tutti
                        </Button>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <CheckCircle2 className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-50" />
                    <p className="text-sm text-muted-foreground">Nessun task assegnato</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Prossimi Eventi Section */}
        <div className="mt-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:space-y-0 pb-4">
              <CardTitle className="text-lg md:text-xl">Prossimi Eventi</CardTitle>
              <Link href="/events">
                <Button variant="ghost" size="sm" data-testid="button-view-all-events">
                  Vedi tutti
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {eventsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="h-32 w-full" />
                    </div>
                  ))}
                </div>
              ) : events && events.length > 0 ? (
                (() => {
                  const now = new Date();
                  const upcomingEvents = events
                    .filter(event => new Date(event.eventDate) >= now)
                    .slice(0, 3);

                  return upcomingEvents.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {upcomingEvents.map((event) => (
                        <Link key={event.id} href={`/events#event-${event.id}`}>
                          <div
                            className="p-4 border border-border rounded-lg hover-elevate cursor-pointer"
                            data-testid={`card-event-${event.id}`}
                          >
                          <div className="flex items-start gap-3 mb-3">
                            <div className="p-2 rounded-md bg-primary/10 shrink-0">
                              <Calendar className="w-5 h-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-base mb-1 line-clamp-2" data-testid={`event-title-${event.id}`}>
                                {event.title}
                              </h3>
                              {event.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                  {event.description}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-sm">
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              <span className="text-muted-foreground">
                                {format(new Date(event.eventDate), "d MMMM yyyy 'alle' HH:mm", { locale: it })}
                              </span>
                            </div>
                            
                            {event.location && (
                              <div className="flex items-center gap-2 text-sm">
                                <MapPin className="w-4 h-4 text-muted-foreground" />
                                <span className="text-muted-foreground line-clamp-1">
                                  {event.location}
                                </span>
                              </div>
                            )}
                            
                            {event.isRecurring && event.recurrencePattern && (
                              <Badge variant="secondary" className="text-xs">
                                Ricorrente: {event.recurrencePattern}
                              </Badge>
                            )}
                          </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                      <p className="text-muted-foreground mb-2">Nessun evento in programma</p>
                      <p className="text-sm text-muted-foreground">
                        Gli eventi passati sono visibili nella pagina Eventi
                      </p>
                    </div>
                  );
                })()
              ) : (
                <div className="text-center py-12">
                  <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                  <p className="text-muted-foreground mb-4">Nessun evento ancora</p>
                  <p className="text-sm text-muted-foreground">
                    Gli eventi verranno visualizzati qui quando creati
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
