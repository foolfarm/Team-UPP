import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, FolderKanban, Calendar, Users } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CreateProjectDialog } from "@/components/create-project-dialog";
import { RequestProjectDialog } from "@/components/request-project-dialog";
import type { Project, Task, User, ProjectMember } from "@shared/schema";

type ProjectWithDetails = Project & {
  tasks: Task[];
  createdBy: User;
  members?: (ProjectMember & { user: User })[];
};

export default function Projects() {
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
  const [initialRequestId, setInitialRequestId] = useState<string | undefined>(undefined);

  // Check for requestId in URL query params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestId = params.get('requestId');
    if (requestId && user?.isAdmin) {
      setInitialRequestId(requestId);
      setIsCreateDialogOpen(true);
      // Clean up URL
      window.history.replaceState({}, '', '/projects');
    }
  }, [user?.isAdmin]);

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

  const { data: projects, isLoading } = useQuery<ProjectWithDetails[]>({
    queryKey: ["/api/projects"],
    enabled: isAuthenticated,
  });

  if (authLoading) {
    return null;
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-3 sm:py-4 md:py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4 md:mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">Tutti i Progetti</h1>
            <p className="text-sm sm:text-base text-muted-foreground mt-0.5 sm:mt-1">Gestisci tutti i progetti del team</p>
          </div>
          {user?.isAdmin ? (
            <Button onClick={() => setIsCreateDialogOpen(true)} className="w-full sm:w-auto min-h-[44px]" data-testid="button-new-project">
              <Plus className="w-4 h-4 mr-2" />
              Nuovo Progetto
            </Button>
          ) : (
            <Button onClick={() => setIsRequestDialogOpen(true)} className="w-full sm:w-auto min-h-[44px]" data-testid="button-request-project">
              <Plus className="w-4 h-4 mr-2" />
              Apri Progetto
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-full mb-4" />
                  <Skeleton className="h-2 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : projects && projects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => {
              const progress = project.tasks.length > 0
                ? (project.tasks.filter(t => t.completed).length / project.tasks.length) * 100
                : 0;

              return (
                <Link key={project.id} href={`/projects/${project.id}`}>
                  <Card className="hover-elevate cursor-pointer h-full" data-testid={`card-project-${project.id}`}>
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-3">
                        <h3 className="text-lg font-semibold flex-1">{project.title}</h3>
                      </div>
                      
                      {project.description && (
                        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                          {project.description}
                        </p>
                      )}

                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          {project.deadline ? (
                            <span>{format(new Date(project.deadline), "d MMMM yyyy", { locale: it })}</span>
                          ) : (
                            <span>Nessuna scadenza</span>
                          )}
                        </div>

                        {project.members && project.members.length > 0 && (
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-muted-foreground" />
                            <div className="flex items-center gap-1">
                              <div className="flex -space-x-2">
                                {project.members.slice(0, 3).map((member) => (
                                  <Avatar key={member.id} className="w-6 h-6 border-2 border-background">
                                    <AvatarImage src={member.user.profileImageUrl || undefined} />
                                    <AvatarFallback className="text-xs">
                                      {member.user.firstName?.[0] || member.user.username?.[0] || "?"}
                                    </AvatarFallback>
                                  </Avatar>
                                ))}
                              </div>
                              {project.members.length > 3 && (
                                <span className="text-xs text-muted-foreground ml-1">
                                  +{project.members.length - 3}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">
                              {project.tasks.filter(t => t.completed).length} / {project.tasks.length} task completati
                            </span>
                            <span className="font-medium">{Math.round(progress)}%</span>
                          </div>
                          <Progress value={progress} className="h-2" />
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <Badge variant="secondary">
                            {project.tasks.length} task
                          </Badge>
                          {project.members && project.members.length > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {project.members.length} {project.members.length === 1 ? "membro" : "membri"}
                            </span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 md:p-12">
              <div className="text-center">
                <FolderKanban className="w-12 h-12 md:w-16 md:h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">Nessun progetto</h3>
                <p className="text-muted-foreground mb-6">
                  Inizia creando il tuo primo progetto
                </p>
                {user?.isAdmin ? (
                  <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-first-project">
                    <Plus className="w-4 h-4 mr-2" />
                    Crea Progetto
                  </Button>
                ) : (
                  <Button onClick={() => setIsRequestDialogOpen(true)} data-testid="button-request-first-project">
                    <Plus className="w-4 h-4 mr-2" />
                    Apri Progetto
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <CreateProjectDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) {
            setInitialRequestId(undefined);
          }
        }}
        requestId={initialRequestId}
      />
      <RequestProjectDialog
        open={isRequestDialogOpen}
        onOpenChange={setIsRequestDialogOpen}
      />
    </div>
  );
}
