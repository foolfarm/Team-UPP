import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Calendar, CheckCircle2, Circle, Clock, User, Plus, Copy, Check, X, Pencil, Trash2, LogOut } from "lucide-react";
import { format, isPast, isWithinInterval, addDays } from "date-fns";
import { it } from "date-fns/locale";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import AdminEventsDialog from "@/components/admin-events-dialog";
import EventsSection from "@/components/events-section";
import { CreateTaskDialog } from "@/components/create-task-dialog";
import { EditTaskDialog } from "@/components/edit-task-dialog";
import foolProjectLogo from "@assets/generated_images/FoolProject_logo_icon_monogram_e64d0bd1.png";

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

type Invitation = {
  id: string;
  token: string;
  email: string | null;
  usedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  createdBy: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
  usedBy: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
};


type GroupBy = "assignee" | "status" | "deadline" | "project";

export default function Billboard() {
  const { user, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  const [groupBy, setGroupBy] = useState<GroupBy>("assignee");
  const [showCompleted, setShowCompleted] = useState(true);
  const [showAdminDialog, setShowAdminDialog] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [showCreateTaskDialog, setShowCreateTaskDialog] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: invitations } = useQuery<Invitation[]>({
    queryKey: ["/api/invitations"],
    enabled: !!user?.isAdmin,
  });

  const createInvitationMutation = useMutation({
    mutationFn: async (email?: string) => {
      return apiRequest("POST", "/api/invitations", { email: email || null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invitations"] });
      setInviteEmail("");
      toast({
        title: "Invito creato",
        description: "Il link di invito è stato generato con successo",
      });
    },
    onError: () => {
      toast({
        title: "Errore",
        description: "Impossibile creare l'invito",
        variant: "destructive",
      });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return apiRequest("DELETE", `/api/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Task eliminato",
        description: "Il task è stato eliminato con successo",
      });
      setTaskToDelete(null);
    },
    onError: () => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare il task",
        variant: "destructive",
      });
    },
  });

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  const copyInviteLink = (token: string) => {
    const link = `${window.location.origin}/invite/${token}`;
    navigator.clipboard.writeText(link);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
    toast({
      title: "Link copiato",
      description: "Il link di invito è stato copiato negli appunti",
    });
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

  const getInitials = (firstName: string | null | undefined, lastName: string | null | undefined, email: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  const getUserName = (firstName: string | null | undefined, lastName: string | null | undefined, email: string) => {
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
          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-4">
              <img 
                src={foolProjectLogo} 
                alt="FoolProject Logo" 
                className="h-12 w-12"
                data-testid="img-foolproject-logo"
              />
              <div>
                <h1 className="text-3xl font-bold tracking-tight" data-testid="text-brand-name">FoolProject</h1>
                <p className="text-sm text-muted-foreground mt-1" data-testid="text-brand-tagline">
                  Sistema di Project Planning Interno - Gestisci progetti, assegna task ai colleghi e monitora i progressi del team in tempo reale
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {user ? (
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback>
                      {user.username.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium">
                    {user.username}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={logout}
                    disabled={isLoggingOut}
                    data-testid="button-logout"
                    className="gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    {isLoggingOut ? "Uscita..." : "Logout"}
                  </Button>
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

            {user && (
              <>
                <CreateTaskDialog 
                  open={showCreateTaskDialog} 
                  onOpenChange={setShowCreateTaskDialog}
                />
                <EditTaskDialog 
                  task={taskToEdit}
                  open={!!taskToEdit} 
                  onOpenChange={(open) => !open && setTaskToEdit(null)}
                />
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => setShowCreateTaskDialog(true)}
                  data-testid="button-create-task-header"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Crea Task
                </Button>
              </>
            )}

            {user?.isAdmin && (
              <>
                <AdminEventsDialog />
                <Dialog open={showAdminDialog} onOpenChange={setShowAdminDialog}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="ml-auto" data-testid="button-admin-invites">
                      <Plus className="w-4 h-4 mr-2" />
                      Gestisci Inviti
                    </Button>
                  </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Gestione Inviti</DialogTitle>
                    <DialogDescription>
                      Genera link di invito per far accedere nuovi membri al team
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4">
                    <div className="space-y-3 p-4 rounded-lg border">
                      <label className="text-sm font-medium">
                        Email (Opzionale)
                      </label>
                      <input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="user@example.com"
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        data-testid="input-invitation-email"
                      />
                      <p className="text-xs text-muted-foreground">
                        Lascia vuoto per creare un invito generico utilizzabile da chiunque
                      </p>
                      <Button
                        onClick={() => createInvitationMutation.mutate(inviteEmail || undefined)}
                        disabled={createInvitationMutation.isPending}
                        className="w-full"
                        data-testid="button-generate-invitation"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Genera Invito
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-sm font-medium">Inviti Esistenti</h3>
                      {invitations && invitations.length > 0 ? (
                        <div className="space-y-2">
                          {invitations.map((inv) => (
                            <Card key={inv.id} className="p-4">
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    {inv.usedAt ? (
                                      <Badge variant="secondary" className="gap-1">
                                        <Check className="w-3 h-3" />
                                        Usato
                                      </Badge>
                                    ) : new Date() > new Date(inv.expiresAt) ? (
                                      <Badge variant="destructive" className="gap-1">
                                        <X className="w-3 h-3" />
                                        Scaduto
                                      </Badge>
                                    ) : (
                                      <Badge variant="default" className="gap-1">
                                        Attivo
                                      </Badge>
                                    )}
                                    <span className="text-xs text-muted-foreground">
                                      Creato {format(new Date(inv.createdAt), "d MMM yyyy", { locale: it })}
                                    </span>
                                  </div>
                                  <p className="text-xs text-muted-foreground truncate">
                                    {inv.usedAt 
                                      ? `Usato da ${inv.usedBy?.email || "Utente sconosciuto"}`
                                      : `Scade ${format(new Date(inv.expiresAt), "d MMM yyyy", { locale: it })}`
                                    }
                                  </p>
                                </div>
                                {!inv.usedAt && new Date() <= new Date(inv.expiresAt) && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => copyInviteLink(inv.token)}
                                    data-testid={`button-copy-invite-${inv.id}`}
                                  >
                                    {copiedToken === inv.token ? (
                                      <>
                                        <Check className="w-4 h-4 mr-2" />
                                        Copiato
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-4 h-4 mr-2" />
                                        Copia Link
                                      </>
                                    )}
                                  </Button>
                                )}
                              </div>
                            </Card>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          Nessun invito creato
                        </p>
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-8 py-8">
        <EventsSection />
        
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
                    const canEdit = user?.isAdmin || user?.id === task.createdBy.id;
                    
                    // Calcola il tasso di completamento del progetto
                    const projectTasks = allTasks?.filter(t => t.projectId === task.projectId) || [];
                    const completedTasks = projectTasks.filter(t => t.completed).length;
                    const totalTasks = projectTasks.length;
                    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
                    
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
                            
                            <div className="flex items-center gap-2">
                              {task.completed ? (
                                <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                              ) : (
                                <Circle className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                              )}
                            </div>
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

                          {canEdit && (
                            <div className="flex items-center gap-2 pt-2 border-t">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="flex-1"
                                onClick={() => setTaskToEdit(task)}
                                data-testid={`button-edit-task-${task.id}`}
                              >
                                <Pencil className="w-3.5 h-3.5 mr-2" />
                                Modifica
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="flex-1 text-destructive hover:text-destructive"
                                onClick={() => setTaskToDelete(task.id)}
                                data-testid={`button-delete-task-${task.id}`}
                              >
                                <Trash2 className="w-3.5 h-3.5 mr-2" />
                                Elimina
                              </Button>
                            </div>
                          )}
                          
                          {/* Barra di progresso del progetto */}
                          <div className="pt-4 border-t space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Completamento progetto</span>
                              <span className="font-medium text-[#0a84ff]">{completionRate}%</span>
                            </div>
                            <Progress 
                              value={completionRate} 
                              className="h-2"
                              data-testid={`progress-project-${task.projectId}`}
                            />
                            <p className="text-xs text-muted-foreground">
                              {completedTasks} di {totalTasks} task completati
                            </p>
                          </div>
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

      <AlertDialog open={!!taskToDelete} onOpenChange={(open) => !open && setTaskToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questo task? Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => taskToDelete && deleteTaskMutation.mutate(taskToDelete)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
