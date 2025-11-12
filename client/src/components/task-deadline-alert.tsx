import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, isWithinInterval, addHours, isPast } from "date-fns";
import { it } from "date-fns/locale";
import { AlertCircle, Calendar, Clock, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type TaskWithRelations = {
  id: string;
  taskNumber: number;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  deadline: Date | string | null;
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
  };
  approver: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
  createdBy: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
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
    };
  }>;
};

type TaskDeadlineAlertProps = {
  userId: string | null;
};

const ALERT_STORAGE_KEY_PREFIX = "taskDeadlineAlert_lastShown";
const ALERT_INTERVAL_HOURS = 24;

export function TaskDeadlineAlert({ userId }: TaskDeadlineAlertProps) {
  const [showAlert, setShowAlert] = useState(false);
  const [deadlineTasks, setDeadlineTasks] = useState<TaskWithRelations[]>([]);

  const { data: tasks } = useQuery<TaskWithRelations[]>({
    queryKey: ["/api/tasks"],
    enabled: !!userId,
  });

  useEffect(() => {
    if (!userId || !tasks) return;

    // Filtra i task dell'utente che sono in scadenza entro 48 ore
    const now = new Date();
    const in48Hours = addHours(now, 48);

    const userTasks = tasks.filter(
      (task) => {
        if (!task.deadline || task.completed) {
          return false;
        }

        // Check if user is Owner, Approver, or Co-owner
        const isOwner = task.ownerId === userId;
        const isApprover = task.approverId === userId;
        const isCoOwner = task.assignees?.some(a => a.userId === userId) || false;

        if (!isOwner && !isApprover && !isCoOwner) {
          return false;
        }

        // Converti la deadline in oggetto Date se è una stringa
        const deadlineDate = typeof task.deadline === 'string' 
          ? new Date(task.deadline) 
          : task.deadline;

        return !isPast(deadlineDate) && isWithinInterval(deadlineDate, { start: now, end: in48Hours });
      }
    );

    if (userTasks.length === 0) return;

    // Controlla se sono passate 24 ore dall'ultimo alert (scoped per utente)
    const storageKey = `${ALERT_STORAGE_KEY_PREFIX}_${userId}`;
    const lastShown = localStorage.getItem(storageKey);
    const shouldShow = !lastShown || 
      (Date.now() - parseInt(lastShown, 10)) > (ALERT_INTERVAL_HOURS * 60 * 60 * 1000);

    if (shouldShow) {
      setDeadlineTasks(userTasks);
      setShowAlert(true);
      localStorage.setItem(storageKey, Date.now().toString());
    }
  }, [userId, tasks]);

  const handleClose = () => {
    setShowAlert(false);
  };

  const getDeadlineLabel = (deadline: Date | string) => {
    const deadlineDate = typeof deadline === 'string' ? new Date(deadline) : deadline;
    const now = new Date();
    const hoursUntil = Math.floor((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60));
    
    if (hoursUntil < 24) {
      return `Scade tra ${hoursUntil} ore`;
    } else {
      const daysUntil = Math.ceil(hoursUntil / 24);
      return `Scade tra ${daysUntil} giorni`;
    }
  };

  const getUrgencyColor = (deadline: Date | string) => {
    const deadlineDate = typeof deadline === 'string' ? new Date(deadline) : deadline;
    const now = new Date();
    const hoursUntil = Math.floor((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60));
    
    if (hoursUntil < 12) return "text-red-500";
    if (hoursUntil < 24) return "text-orange-500";
    return "text-yellow-500";
  };

  if (!showAlert || deadlineTasks.length === 0) return null;

  return (
    <Dialog open={showAlert} onOpenChange={setShowAlert}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="dialog-deadline-alert">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-orange-500/10 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-orange-500" />
            </div>
            <div>
              <DialogTitle className="text-2xl">
                Task in Scadenza
              </DialogTitle>
              <DialogDescription className="mt-1">
                Hai {deadlineTasks.length} task in scadenza nelle prossime 48 ore
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-6">
          {deadlineTasks.map((task) => (
            <div
              key={task.id}
              className="p-4 rounded-xl border border-border bg-card hover-elevate"
              data-testid={`deadline-task-${task.id}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs font-mono">
                      #{String(task.taskNumber).padStart(3, "0")}
                    </Badge>
                    <h3 className="font-semibold text-lg" data-testid={`task-title-${task.id}`}>
                      {task.title}
                    </h3>
                  </div>
                  
                  {task.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {task.description}
                    </p>
                  )}
                  
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      <span>{task.project.title}</span>
                    </div>
                    
                    {task.deadline && (
                      <div className={`flex items-center gap-1.5 font-semibold ${getUrgencyColor(task.deadline)}`}>
                        <Clock className="w-4 h-4" />
                        <span data-testid={`task-deadline-label-${task.id}`}>
                          {getDeadlineLabel(task.deadline)}
                        </span>
                        <span className="text-xs text-muted-foreground font-normal">
                          ({format(typeof task.deadline === 'string' ? new Date(task.deadline) : task.deadline, "dd MMM yyyy, HH:mm", { locale: it })})
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 pt-4 border-t">
          <p className="text-sm text-muted-foreground">
            Ti ricorderemo di nuovo tra 24 ore
          </p>
          <Button
            onClick={handleClose}
            data-testid="button-close-deadline-alert"
          >
            <X className="w-4 h-4 mr-2" />
            Ho capito
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
