import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { DatePicker } from "@/components/ui/date-picker";
import { Calendar, CheckCircle2, Circle, Clock, User, Plus, Copy, Check, X, Pencil, Trash2, CalendarPlus, Mail, ChevronDown, ChevronUp, Users } from "lucide-react";
import { TaskCompletionModal } from "@/components/task-completion-modal";
import { format, isPast, isWithinInterval, addDays, startOfToday, isBefore } from "date-fns";
import { it } from "date-fns/locale";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createTimeEntryInputSchema } from "@shared/schema";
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
import { CreateTaskDialog } from "@/components/create-task-dialog";
import { CreateProjectDialog } from "@/components/create-project-dialog";
import { RequestProjectDialog } from "@/components/request-project-dialog";
import { EditTaskDialog } from "@/components/edit-task-dialog";
import { RecordingButton } from "@/components/recording-button";
import { RecordingsSection } from "@/components/recordings-section";
import { AnnouncementsPanel } from "@/components/announcements-panel";
import { UpcomingEventsPanel } from "@/components/upcoming-events-panel";
import { GamificationLeaderboard } from "@/components/gamification-leaderboard";
import { TaskDeadlineAlert } from "@/components/task-deadline-alert";
import { DeadlineBanner } from "@/components/deadline-banner";
import { generateTaskGoogleCalendarUrl } from "@/lib/googleCalendar";

type TaskWithRelations = {
  id: string;
  taskNumber: number; // Global progressive task number
  projectTaskNumber: number; // Task number within the project
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  deadline: Date | null;
  startDate: Date | null;
  completed: boolean;
  projectId: string;
  ownerId: string;
  approverId: string | null;
  createdById: string;
  project: {
    id: string;
    title: string;
    description: string | null;
  };
  owner: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    profileImageUrl: string | null;
  };
  approver: {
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
  assignees?: Array<{
    id: string;
    taskId: string;
    userId: string;
    user: {
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      profileImageUrl: string | null;
    };
  }>;
};

type Invitation = {
  id: string;
  token: string;
  accessCode: string;
  firstName: string;
  lastName: string;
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

type TimeEntry = {
  id: string;
  taskId: string;
  userId: string | null;
  workDate: Date;
  hours: number;
  notes: string | null;
  userName: string | null;
  cost: number;
  hourlyRateApplied: number;
  loggedById: string | null;
  loggedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

type GroupBy = "assignee" | "status" | "deadline" | "project";

// Time Entry Form Component
function TimeEntryForm({ taskId, onSuccess }: { taskId: string; onSuccess?: () => void }) {
  const { toast } = useToast();
  
  const form = useForm({
    resolver: zodResolver(createTimeEntryInputSchema),
    defaultValues: {
      hours: 1,
      workDate: new Date(),
      notes: "",
    },
  });
  
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/tasks/${taskId}/time-entries`, data);
    },
    onSuccess: () => {
      toast({ title: "Registrazione ore aggiunta con successo" });
      form.reset({
        hours: 1,
        workDate: new Date(),
        notes: "",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId, "time-entries"] });
      onSuccess?.();
    },
    onError: (error: any) => {
      toast({ 
        title: "Errore nell'aggiunta della registrazione", 
        description: error.message || "Si è verificato un errore",
        variant: "destructive" 
      });
    },
  });
  
  const onSubmit = (data: any) => {
    createMutation.mutate(data);
  };
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" onClick={(e) => e.stopPropagation()}>
        <FormField
          control={form.control}
          name="workDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data lavoro</FormLabel>
              <FormControl>
                <DatePicker 
                  value={field.value} 
                  onChange={field.onChange}
                  placeholder="Seleziona data"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="hours"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Ore</FormLabel>
              <FormControl>
                <Input 
                  type="number" 
                  step="0.5"
                  min="0.5"
                  placeholder="Es: 2.5"
                  data-testid="input-hours"
                  {...field}
                  onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : 0)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Note (opzionale)</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Descrizione del lavoro svolto..."
                  data-testid="textarea-notes"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="flex gap-2">
          <Button 
            type="submit" 
            disabled={createMutation.isPending}
            data-testid="button-submit-time-entry"
          >
            {createMutation.isPending ? "Aggiunta..." : "Aggiungi registrazione"}
          </Button>
          <Button 
            type="button" 
            variant="outline" 
            onClick={(e) => {
              e.stopPropagation();
              form.reset({
                hours: 1,
                workDate: new Date(),
                notes: "",
              });
            }}
            data-testid="button-clear-time-entry"
          >
            Cancella
          </Button>
        </div>
      </form>
    </Form>
  );
}

// Time Entries List Component
function TimeEntriesList({ taskId, currentUserId, isAdmin }: { taskId: string; currentUserId: string | undefined; isAdmin: boolean | undefined }) {
  const { toast } = useToast();
  
  const { data: entries, isLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/tasks", taskId, "time-entries"],
  });
  
  const deleteMutation = useMutation({
    mutationFn: async (entryId: string) => {
      return await apiRequest("DELETE", `/api/tasks/${taskId}/time-entries/${entryId}`);
    },
    onSuccess: () => {
      toast({ title: "Registrazione ore eliminata" });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId, "time-entries"] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Errore nell'eliminazione", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });
  
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-muted rounded w-1/2"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }
  
  if (!entries || entries.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground" data-testid="text-no-time-entries">
        <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">Nessuna registrazione ore</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-3" data-testid="list-time-entries">
      {entries.map((entry) => {
        const canDelete = isAdmin || entry.loggedById === currentUserId;
        
        return (
          <Card key={entry.id} className="hover-elevate" data-testid={`time-entry-${entry.id}`}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs">
                      {format(new Date(entry.workDate), "d MMM yyyy", { locale: it })}
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      {entry.hours}h
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-foreground" data-testid={`time-entry-user-${entry.id}`}>
                    {entry.userName || "Utente sconosciuto"}
                  </p>
                  {entry.notes && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2" data-testid={`time-entry-notes-${entry.id}`}>
                      {entry.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-semibold text-primary" data-testid={`time-entry-cost-${entry.id}`}>
                      €{Number(entry.cost).toFixed(2)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      €{Number(entry.hourlyRateApplied).toFixed(2)}/h
                    </p>
                  </div>
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("Eliminare questa registrazione ore?")) {
                          deleteMutation.mutate(entry.id);
                        }
                      }}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-time-entry-${entry.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default function Billboard() {
  const { user, isAuthenticated, isLoading, logout, isLoggingOut } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [groupBy, setGroupBy] = useState<GroupBy>("assignee");
  const [activeTab, setActiveTab] = useState<"active" | "completed">("active");
  const [showAdminDialog, setShowAdminDialog] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteFirstName, setInviteFirstName] = useState("");
  const [inviteLastName, setInviteLastName] = useState("");
  const [showCreateTaskDialog, setShowCreateTaskDialog] = useState(false);
  const [showCreateProjectDialog, setShowCreateProjectDialog] = useState(false);
  const [showRequestProjectDialog, setShowRequestProjectDialog] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  const [taskToEdit, setTaskToEdit] = useState<TaskWithRelations | null>(null);
  const [taskToDuplicate, setTaskToDuplicate] = useState<TaskWithRelations | null>(null);
  const [taskToComplete, setTaskToComplete] = useState<TaskWithRelations | null>(null);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  const { data: allTasks, isLoading: isLoadingTasks } = useQuery<TaskWithRelations[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: invitations } = useQuery<Invitation[]>({
    queryKey: ["/api/invitations"],
    enabled: !!user?.isAdmin,
  });

  const createInvitationMutation = useMutation({
    mutationFn: async (data: { email?: string; firstName: string; lastName: string }) => {
      return apiRequest("POST", "/api/invitations", data);
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invitations"] });
      setInviteEmail("");
      setInviteFirstName("");
      setInviteLastName("");
      toast({
        title: "Invito creato",
        description: `Codice: ${data.accessCode} - Il link è stato copiato negli appunti`,
      });
      // Copy link to clipboard
      const link = `${window.location.origin}/invite/${data.token}`;
      navigator.clipboard.writeText(link);
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile creare l'invito",
        variant: "destructive",
      });
    },
  });

  const sendNotificationsMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/admin/send-task-notifications");
    },
    onSuccess: (data: any) => {
      toast({
        title: "Notifiche inviate",
        description: data.message || `Email inviate con successo a ${data.sentCount} utenti`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile inviare le notifiche",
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

  const completeTaskMutation = useMutation({
    mutationFn: async ({ taskId, confirmedHours }: { taskId: string; confirmedHours: number }) => {
      return apiRequest("PATCH", `/api/tasks/${taskId}`, { completed: true, confirmedHours });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gamification/leaderboard"] });
      toast({
        title: "Task completato",
        description: "Il task è stato completato con successo",
      });
      setTaskToComplete(null);
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile completare il task",
        variant: "destructive",
      });
    },
  });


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
    const today = startOfToday();
    
    // Un progetto/task è scaduto solo se la deadline è PRIMA di oggi (non il giorno stesso)
    if (isBefore(deadline, today)) return { label: "Scaduto", color: "bg-destructive text-destructive-foreground" };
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

  const filteredTasks = allTasks?.filter(task => {
    if (activeTab === "active") return !task.completed;
    if (activeTab === "completed") return task.completed;
    return true;
  }) || [];

  const groupedTasks = filteredTasks.reduce((acc, task) => {
    let key: string;
    
    switch (groupBy) {
      case "assignee":
        // Group by owner (required field, always present)
        key = getUserName(task.owner.firstName || null, task.owner.lastName || null, task.owner.email);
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
  }, {} as Record<string, TaskWithRelations[]>);

  return (
    <div className="min-h-screen bg-background">
      {/* Integrated Command Toolbar - Centered & Sticky with Header - Mobile Optimized */}
      <div className="sticky top-[65px] z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-2 sm:px-4 md:px-6 lg:px-8 py-2 sm:py-3">
          <div className="flex items-center justify-center gap-1.5 sm:gap-3 md:gap-4 flex-wrap">
            {/* Vista Select - Compact on mobile */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              <span className="hidden sm:inline text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Vista:</span>
              <Select value={groupBy} onValueChange={(value) => setGroupBy(value as GroupBy)}>
                <SelectTrigger className="w-28 sm:w-40 h-8 sm:h-9 bg-muted border-border rounded-lg font-medium text-xs sm:text-sm" data-testid="select-group-by">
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

            {/* Tabs - Compact on mobile */}
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "active" | "completed")} className="flex-shrink-0">
              <TabsList className="h-8 sm:h-9 bg-muted p-0.5">
                <TabsTrigger 
                  value="active" 
                  data-testid="tab-active-tasks"
                  className="h-7 sm:h-8 px-2 sm:px-4 text-xs sm:text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  Attivi
                </TabsTrigger>
                <TabsTrigger 
                  value="completed" 
                  data-testid="tab-completed-tasks"
                  className="h-7 sm:h-8 px-2 sm:px-4 text-xs sm:text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  Completati
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Divider */}
            <div className="h-6 w-px bg-border flex-shrink-0 hidden sm:block" />

            {/* Action Buttons - Compact on mobile */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 flex-wrap">
            {user && (
              <>
                <CreateTaskDialog 
                  open={showCreateTaskDialog} 
                  onOpenChange={(open) => {
                    setShowCreateTaskDialog(open);
                    if (!open) {
                      setTaskToDuplicate(null); // Clear duplicate task when dialog closes
                    }
                  }}
                  initialTask={taskToDuplicate ? {
                    title: taskToDuplicate.title + " (copia)",
                    description: taskToDuplicate.description,
                    projectId: taskToDuplicate.projectId,
                    ownerId: taskToDuplicate.ownerId,
                    approverId: taskToDuplicate.approverId,
                    assigneeIds: taskToDuplicate.assignees?.map(a => a.userId) || [],
                    status: "pending", // Reset to pending for duplicated tasks
                    priority: taskToDuplicate.priority || undefined,
                    deadline: taskToDuplicate.deadline,
                    // PDF metadata is not duplicated by default
                  } : undefined}
                  mode={taskToDuplicate ? "duplicate" : "create"}
                />
                <CreateProjectDialog 
                  open={showCreateProjectDialog} 
                  onOpenChange={setShowCreateProjectDialog}
                />
                <RequestProjectDialog 
                  open={showRequestProjectDialog} 
                  onOpenChange={setShowRequestProjectDialog}
                />
                <EditTaskDialog 
                  task={taskToEdit}
                  open={!!taskToEdit} 
                  onOpenChange={(open) => !open && setTaskToEdit(null)}
                />
                <Button 
                  onClick={() => setShowCreateTaskDialog(true)}
                  data-testid="button-create-task-header"
                  size="sm"
                  className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg bg-primary font-medium text-xs sm:text-sm whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 sm:mr-1.5" />
                  <span className="hidden sm:inline">Task</span>
                </Button>
                {user?.isAdmin ? (
                  <Button 
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCreateProjectDialog(true)}
                    data-testid="button-create-project-header"
                    className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg font-medium text-xs sm:text-sm whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 sm:mr-1.5" />
                    <span className="hidden lg:inline">Progetto</span>
                  </Button>
                ) : (
                  <Button 
                    variant="outline"
                    size="sm"
                    onClick={() => setShowRequestProjectDialog(true)}
                    data-testid="button-request-project-header"
                    className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg font-medium text-xs sm:text-sm whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 sm:mr-1.5" />
                    <span className="hidden lg:inline">Progetto</span>
                  </Button>
                )}
              </>
            )}

            {user?.isAdmin && (
              <>
                <AdminEventsDialog />
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg text-xs sm:text-sm whitespace-nowrap" 
                  data-testid="button-send-notifications"
                  onClick={() => {
                    if (confirm("Inviare le notifiche email di riepilogo attività a tutti gli utenti?")) {
                      sendNotificationsMutation.mutate();
                    }
                  }}
                  disabled={sendNotificationsMutation.isPending}
                >
                  <Mail className="w-3.5 h-3.5 mr-1.5" />
                  <span className="hidden lg:inline">Test </span>Notifiche
                </Button>
                <Dialog open={showAdminDialog} onOpenChange={setShowAdminDialog}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg text-xs sm:text-sm whitespace-nowrap" data-testid="button-admin-invites">
                      <Plus className="w-3.5 h-3.5 sm:mr-1.5" />
                      <span className="hidden lg:inline">Gestisci </span>Inviti
                    </Button>
                  </DialogTrigger>
                <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-2xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Gestione Inviti</DialogTitle>
                    <DialogDescription>
                      Genera link di invito per far accedere nuovi membri al team
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4">
                    <div className="space-y-3 p-4 rounded-lg border">
                      <label className="text-sm font-medium">
                        Nome <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="text"
                        value={inviteFirstName}
                        onChange={(e) => setInviteFirstName(e.target.value)}
                        placeholder="Mario"
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        data-testid="input-invitation-firstname"
                      />
                      
                      <label className="text-sm font-medium">
                        Cognome <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="text"
                        value={inviteLastName}
                        onChange={(e) => setInviteLastName(e.target.value)}
                        placeholder="Rossi"
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        data-testid="input-invitation-lastname"
                      />
                      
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
                        Verrà generato un codice a 4 cifre per l'accesso rapido
                      </p>
                      <Button
                        onClick={() => createInvitationMutation.mutate({ 
                          firstName: inviteFirstName, 
                          lastName: inviteLastName, 
                          email: inviteEmail || undefined 
                        })}
                        disabled={createInvitationMutation.isPending || !inviteFirstName || !inviteLastName}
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
                                <div className="flex-1 min-w-0 space-y-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm">{inv.firstName} {inv.lastName}</span>
                                    <Badge className="bg-primary/20 text-primary font-mono font-bold">
                                      {inv.accessCode}
                                    </Badge>
                                  </div>
                                  <div className="flex items-center gap-2">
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
                                  <div className="flex gap-2">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        navigator.clipboard.writeText(inv.accessCode);
                                        setCopiedCode(inv.accessCode);
                                        setTimeout(() => setCopiedCode(null), 2000);
                                        toast({
                                          title: "Codice copiato",
                                          description: `Codice ${inv.accessCode} copiato`,
                                        });
                                      }}
                                      data-testid={`button-copy-code-${inv.id}`}
                                    >
                                      {copiedCode === inv.accessCode ? (
                                        <>
                                          <Check className="w-4 h-4 mr-2" />
                                          Copiato
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-4 h-4 mr-2" />
                                          Codice
                                        </>
                                      )}
                                    </Button>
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
                                          Link
                                        </>
                                      )}
                                    </Button>
                                  </div>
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
        </div>
      </div>

      {/* Hero Stats Bar */}
      {user && allTasks && (
        <div className="border-b border-border bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12 py-4 sm:py-6 md:py-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
              <div className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1 sm:mb-2">Totale Task</p>
                    <p className="text-3xl sm:text-4xl lg:text-5xl font-bold">{allTasks.length}</p>
                  </div>
                  <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-primary/40" />
                </div>
              </div>
              
              <div className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1 sm:mb-2">Completati</p>
                    <p className="text-3xl sm:text-4xl lg:text-5xl font-bold text-green-600 dark:text-[#32d74b]">{allTasks.filter(t => t.completed).length}</p>
                  </div>
                  <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-green-600/40 dark:text-[#32d74b]/40" />
                </div>
              </div>
              
              <div className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1 sm:mb-2">In Corso</p>
                    <p className="text-3xl sm:text-4xl lg:text-5xl font-bold text-yellow-600 dark:text-[#ffd60a]">{allTasks.filter(t => !t.completed).length}</p>
                  </div>
                  <Clock className="w-8 h-8 sm:w-10 sm:h-10 text-yellow-600/40 dark:text-[#ffd60a]/40" />
                </div>
              </div>
              
              <div className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1 sm:mb-2">Progetti</p>
                    <p className="text-3xl sm:text-4xl lg:text-5xl font-bold">{new Set(allTasks.map(t => t.projectId)).size}</p>
                  </div>
                  <Calendar className="w-8 h-8 sm:w-10 sm:h-10 text-primary/40" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8 lg:px-12 lg:py-12 flex flex-col xl:flex-row gap-6 xl:gap-8">
        <main className="flex-1 min-w-0 w-full xl:w-auto overflow-x-hidden">
        {/* Deadline Banner - Alert visibile per task in scadenza */}
        <DeadlineBanner userId={user?.id || null} />
        
        {isLoadingTasks ? (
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
                <h2 className="text-2xl font-semibold mb-8 flex items-center gap-3">
                  <User className="w-6 h-6 text-primary" />
                  {groupName}
                  <Badge variant="secondary" className="ml-2 text-sm">{tasks.length}</Badge>
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {tasks.map((task) => {
                    const deadlineStatus = getDeadlineStatus(task.deadline);
                    const assignees = task.assignees || [];
                    const owner = task.owner;
                    const approver = task.approver;
                    const creator = task.createdBy;
                    const canEdit = user?.isAdmin || user?.id === task.createdBy.id || user?.id === task.owner.id;
                    
                    // Calcola il tasso di completamento del progetto
                    const projectTasks = allTasks?.filter(t => t.projectId === task.projectId) || [];
                    const completedTasks = projectTasks.filter(t => t.completed).length;
                    const totalTasks = projectTasks.length;
                    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
                    const isExpanded = expandedCards.has(task.id);
                    
                    const toggleExpand = (e: React.MouseEvent) => {
                      e.stopPropagation();
                      setExpandedCards(prev => {
                        const newSet = new Set(prev);
                        if (newSet.has(task.id)) {
                          newSet.delete(task.id);
                        } else {
                          newSet.add(task.id);
                        }
                        return newSet;
                      });
                    };
                    
                    return (
                      <Card 
                        key={task.id} 
                        className="group relative overflow-hidden rounded-2xl sm:rounded-3xl bg-card hover-elevate transition-all duration-300 border shadow-lg cursor-pointer"
                        data-testid={`button-expand-task-${task.id}`}
                        onClick={toggleExpand}
                      >
                        {!isExpanded ? (
                          <CardHeader className="p-4 sm:p-5">
                            <div className="flex items-start gap-3">
                              <Avatar className="h-11 w-11 border-2 border-border flex-shrink-0">
                                <AvatarImage src={owner.profileImageUrl || undefined} />
                                <AvatarFallback className="text-sm font-semibold bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
                                  {getInitials(owner.firstName, owner.lastName, owner.email)}
                                </AvatarFallback>
                              </Avatar>
                              
                              <div className="flex-1 min-w-0 space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-semibold text-base sm:text-lg leading-tight tracking-tight text-foreground line-clamp-2 flex-1" data-testid={`task-title-${task.id}`}>
                                    {task.title}
                                  </h3>
                                  <ChevronDown className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                                </div>
                                
                                <div className="flex items-center gap-2 flex-wrap">
                                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/30">
                                    <span className="text-sm font-medium text-primary" data-testid={`task-owner-${task.id}`}>
                                      {getUserName(owner.firstName, owner.lastName, owner.email)}
                                    </span>
                                  </div>
                                  
                                  {task.approverId && approver && (
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-purple-500/10 dark:bg-purple-500/20 border border-purple-500/30">
                                      <span className="text-xs text-purple-600 dark:text-purple-400 uppercase font-semibold tracking-wide">Approver:</span>
                                      <span className="text-sm font-medium text-purple-700 dark:text-purple-300">
                                        {getUserName(approver.firstName, approver.lastName, approver.email)}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {assignees.length > 0 && (
                                    <>
                                      {assignees.slice(0, 2).map((assignee) => (
                                        <div key={assignee.id} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted border border-border">
                                          <Users className="w-3 h-3 text-muted-foreground" />
                                          <span className="text-sm font-medium text-foreground">
                                            {getUserName(assignee.user.firstName, assignee.user.lastName, assignee.user.email)}
                                          </span>
                                        </div>
                                      ))}
                                      {assignees.length > 2 && (
                                        <Badge variant="outline" className="text-sm px-2.5 py-1 bg-muted">
                                          +{assignees.length - 2} altri
                                        </Badge>
                                      )}
                                    </>
                                  )}
                                  
                                  {task.deadline && (
                                    <Badge className={`${deadlineStatus.color} text-sm font-medium px-2.5 py-1 uppercase tracking-wide`}>
                                      <Calendar className="w-3.5 h-3.5 mr-1.5" />
                                      {deadlineStatus.label}
                                    </Badge>
                                  )}
                                  
                                  {task.completed && (
                                    <Badge variant="outline" className="text-sm px-2.5 py-1 bg-green-500/10 dark:bg-green-500/20 border-green-500/30 text-green-600 dark:text-green-500">
                                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                      Completato
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          </CardHeader>
                        ) : (
                          <>
                            <CardHeader className="space-y-3 sm:space-y-4 md:space-y-6 p-4 sm:p-6 md:p-8">
                              <div className="flex items-start justify-between gap-3 sm:gap-4">
                                <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                                  <Avatar className="h-10 w-10 sm:h-12 sm:w-12 border-2 border-border flex-shrink-0">
                                    <AvatarImage src={owner.profileImageUrl || undefined} />
                                    <AvatarFallback className="text-xs sm:text-sm font-semibold bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
                                      {getInitials(owner.firstName, owner.lastName, owner.email)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <p className="text-sm sm:text-base font-semibold truncate text-foreground" data-testid={`task-owner-${task.id}`}>
                                      {getUserName(owner.firstName, owner.lastName, owner.email)}
                                    </p>
                                    <p className="text-xs sm:text-sm text-muted-foreground truncate">
                                      Owner
                                    </p>
                                    {task.approverId && approver && (
                                      <p className="text-sm text-muted-foreground truncate flex items-center gap-1" data-testid={`task-approver-${task.id}`}>
                                        <span>Approver:</span>
                                        {getUserName(approver.firstName, approver.lastName, approver.email)}
                                      </p>
                                    )}
                                    {assignees.length > 0 && (
                                      <p className="text-sm text-muted-foreground truncate flex items-center gap-1" data-testid={`task-assignees-count-${task.id}`}>
                                        <span>Co-owners:</span>
                                        {assignees.length}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                
                                <div className="flex items-center gap-2">
                                  {task.completed ? (
                                    <CheckCircle2 className="w-6 h-6 text-green-600 dark:text-green-500 flex-shrink-0" />
                                  ) : (
                                    <Circle className="w-6 h-6 text-muted-foreground flex-shrink-0" />
                                  )}
                                  {isExpanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
                                </div>
                              </div>

                              <div className="space-y-3">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Badge 
                                    variant="outline" 
                                    className="text-xs px-2 py-1 bg-primary/10 border-primary/30 text-primary font-mono"
                                    data-testid={`task-number-${task.id}`}
                                  >
                                    {task.project?.title || 'NO PROJECT'}-task {task.projectTaskNumber}
                                  </Badge>
                                  <Badge 
                                    variant="outline"
                                    className="text-xs px-2 py-1 text-muted-foreground font-mono"
                                    data-testid={`task-global-number-${task.id}`}
                                  >
                                    #{String(task.taskNumber).padStart(3, '0')}
                                  </Badge>
                                  {task.completed && (
                                    <Badge 
                                      variant="outline"
                                      className="text-xs px-2 py-1 bg-green-500/10 dark:bg-green-500/20 border-green-500/30 text-green-600 dark:text-green-500"
                                      data-testid={`task-completed-badge-${task.id}`}
                                    >
                                      Completato
                                    </Badge>
                                  )}
                                </div>
                                <h3 className="font-semibold text-lg sm:text-xl leading-snug text-foreground" data-testid={`task-title-${task.id}`}>
                                  {task.title}
                                </h3>
                                <p className="text-sm sm:text-base text-muted-foreground line-clamp-2 leading-relaxed">
                                  {task.description || task.project.description || "Nessuna descrizione"}
                                </p>
                              </div>
                            </CardHeader>

                            <CardContent className="space-y-3 md:space-y-4 p-4 sm:p-6 md:p-8 pt-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="text-sm px-3 py-1 bg-muted">
                              {task.project.title}
                            </Badge>
                            
                            {task.priority && (
                              <Badge 
                                variant={task.priority === "high" ? "destructive" : "secondary"}
                                className="text-sm px-3 py-1"
                              >
                                {task.priority === "high" ? "Alta priorità" : task.priority === "medium" ? "Media priorità" : "Bassa priorità"}
                              </Badge>
                            )}
                          </div>

                          {task.deadline && (
                            <div className="flex items-center gap-3 text-sm">
                              <Calendar className="w-4 h-4 text-muted-foreground" />
                              <Badge className={`${deadlineStatus.color} text-sm px-3 py-1`}>
                                {deadlineStatus.label}
                              </Badge>
                            </div>
                          )}

                          {/* Barra di progresso del progetto */}
                          <div className="pt-6 border-t border-border space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-muted-foreground">Completamento progetto</span>
                              <span className="text-lg font-semibold text-primary">{completionRate}%</span>
                            </div>
                            <Progress 
                              value={completionRate} 
                              className="h-2.5 bg-muted"
                              data-testid={`progress-project-${task.projectId}`}
                            />
                            <p className="text-sm text-muted-foreground">
                              {completedTasks} di {totalTasks} task completati
                            </p>
                          </div>

                              <div className="flex flex-col gap-2 sm:gap-3 pt-4 sm:pt-6 border-t border-border">
                                <Button
                                  variant="outline"
                                  size="default"
                                  className="w-full min-h-[44px] h-11 sm:h-12 rounded-xl text-sm sm:text-base bg-primary/10 border-primary/30 text-primary hover:bg-primary/20"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const url = generateTaskGoogleCalendarUrl({
                                      title: task.title,
                                      description: task.description || undefined,
                                      deadline: task.deadline,
                                      project: task.project.title,
                                    });
                                    window.open(url, '_blank');
                                  }}
                                  data-testid={`button-add-to-calendar-${task.id}`}
                                >
                                  <CalendarPlus className="w-4 h-4 mr-2" />
                                  <span className="truncate">Aggiungi a Calendar</span>
                                </Button>
                                
                                {(task.ownerId === user?.id || user?.isAdmin) && !task.completed && (
                                  <Button
                                    variant="outline"
                                    size="default"
                                    className="w-full min-h-[44px] h-11 sm:h-12 rounded-xl text-sm sm:text-base bg-green-500/10 dark:bg-green-500/20 border-green-500/30 text-green-600 dark:text-green-500 hover:bg-green-500/20"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setTaskToComplete(task);
                                    }}
                                    data-testid={`button-complete-task-${task.id}`}
                                  >
                                    <CheckCircle2 className="w-4 h-4 mr-2" />
                                    <span className="truncate">Completa</span>
                                  </Button>
                                )}
                                
                                {canEdit && (
                                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                                    <Button
                                      variant="ghost"
                                      size="default"
                                      className="w-full sm:flex-1 min-h-[44px] h-11 sm:h-12 rounded-xl text-sm sm:text-base"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTaskToEdit(task);
                                      }}
                                      data-testid={`button-edit-task-${task.id}`}
                                    >
                                      <Pencil className="w-4 h-4 mr-2" />
                                      Modifica
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="default"
                                      className="w-full sm:flex-1 min-h-[44px] h-11 sm:h-12 rounded-xl text-sm sm:text-base"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTaskToDuplicate(task);
                                        setShowCreateTaskDialog(true);
                                      }}
                                      data-testid={`button-duplicate-task-${task.id}`}
                                    >
                                      <Copy className="w-4 h-4 mr-2" />
                                      Duplica
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="default"
                                      className="w-full sm:flex-1 min-h-[44px] h-11 sm:h-12 rounded-xl text-sm sm:text-base text-red-600 dark:text-red-500 hover:bg-red-500/10"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTaskToDelete(task.id);
                                      }}
                                      data-testid={`button-delete-task-${task.id}`}
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Elimina
                                    </Button>
                                  </div>
                                )}
                              </div>

                              {/* Time Entry Section */}
                              <div className="pt-6 border-t border-border space-y-4">
                                <h4 className="text-lg font-semibold flex items-center gap-2">
                                  <Clock className="w-5 h-5 text-primary" />
                                  Registrazione Ore
                                </h4>
                                
                                <TimeEntryForm taskId={task.id} />
                                
                                <div className="pt-4">
                                  <h5 className="text-sm font-medium mb-3 text-muted-foreground">
                                    Ore Registrate
                                  </h5>
                                  <TimeEntriesList 
                                    taskId={task.id} 
                                    currentUserId={user?.id}
                                    isAdmin={user?.isAdmin}
                                  />
                                </div>
                              </div>
                            </CardContent>
                          </>
                        )}

                        <div className="absolute inset-0 border-2 border-transparent group-hover:border-primary/30 rounded-3xl pointer-events-none transition-colors duration-300" />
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
                  {activeTab === "active" ? "Non ci sono task attivi" : "Non ci sono task completati"}
                </p>
              </div>
            )}
          </div>
        )}

        </main>

        {/* Right Column - Announcements, Upcoming Events, and Leaderboard */}
        <aside className="w-full xl:w-96 xl:flex-shrink-0">
          <div className="xl:sticky xl:top-6 space-y-6">
            <AnnouncementsPanel isAdmin={user?.isAdmin || false} />
            <UpcomingEventsPanel />
            <GamificationLeaderboard />
          </div>
        </aside>
      </div>

      {/* Task Deadline Alert - Shows every 24 hours */}
      <TaskDeadlineAlert userId={user?.id || null} />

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

      <TaskCompletionModal
        taskId={taskToComplete?.id || ""}
        taskTitle={taskToComplete?.title || ""}
        open={!!taskToComplete}
        onOpenChange={(open) => !open && setTaskToComplete(null)}
        onConfirm={(confirmedHours) => {
          if (taskToComplete) {
            completeTaskMutation.mutate({ taskId: taskToComplete.id, confirmedHours });
          }
        }}
        isLoading={completeTaskMutation.isPending}
      />
    </div>
  );
}
