import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, isWithinInterval, addHours, isPast, addDays } from "date-fns";
import { it } from "date-fns/locale";
import { AlertTriangle, Clock, X, ChevronDown, ChevronUp, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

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

type DeadlineBannerProps = {
  userId: string | null;
};

export function DeadlineBanner({ userId }: DeadlineBannerProps) {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false);

  const { data: tasks } = useQuery<TaskWithRelations[]>({
    queryKey: ["/api/tasks"],
    enabled: !!userId,
  });

  if (!userId || !tasks || isDismissed) return null;

  // Filtra i task dell'utente che sono in scadenza entro 7 giorni
  const now = new Date();
  const in7Days = addDays(now, 7);

  const userTasks = tasks.filter((task) => {
    if (!task.deadline || task.completed) {
      return false;
    }

    // Check if user is Owner, Approver, or Co-owner
    const isOwner = task.ownerId === userId;
    const isApprover = task.approverId === userId;
    const isCoOwner = task.assignees?.some((a) => a.userId === userId) || false;

    if (!isOwner && !isApprover && !isCoOwner) {
      return false;
    }

    // Converti la deadline in oggetto Date se è una stringa
    const deadlineDate =
      typeof task.deadline === "string" ? new Date(task.deadline) : task.deadline;

    return !isPast(deadlineDate) && isWithinInterval(deadlineDate, { start: now, end: in7Days });
  });

  // Sort by deadline (most urgent first)
  const sortedTasks = [...userTasks].sort((a, b) => {
    const dateA = typeof a.deadline === "string" ? new Date(a.deadline) : a.deadline!;
    const dateB = typeof b.deadline === "string" ? new Date(b.deadline) : b.deadline!;
    return dateA.getTime() - dateB.getTime();
  });

  // Categorize by urgency
  const in24Hours = addHours(now, 24);
  const in48Hours = addHours(now, 48);

  const criticalTasks = sortedTasks.filter((task) => {
    const deadlineDate =
      typeof task.deadline === "string" ? new Date(task.deadline) : task.deadline!;
    return isWithinInterval(deadlineDate, { start: now, end: in24Hours });
  });

  const urgentTasks = sortedTasks.filter((task) => {
    const deadlineDate =
      typeof task.deadline === "string" ? new Date(task.deadline) : task.deadline!;
    return (
      !isWithinInterval(deadlineDate, { start: now, end: in24Hours }) &&
      isWithinInterval(deadlineDate, { start: now, end: in48Hours })
    );
  });

  const upcomingTasks = sortedTasks.filter((task) => {
    const deadlineDate =
      typeof task.deadline === "string" ? new Date(task.deadline) : task.deadline!;
    return !isWithinInterval(deadlineDate, { start: now, end: in48Hours });
  });

  if (sortedTasks.length === 0) return null;

  const getDeadlineLabel = (deadline: Date | string) => {
    const deadlineDate = typeof deadline === "string" ? new Date(deadline) : deadline;
    const hoursUntil = Math.floor((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60));

    if (hoursUntil < 24) {
      return `Scade tra ${hoursUntil}h`;
    } else {
      const daysUntil = Math.ceil(hoursUntil / 24);
      return `Scade tra ${daysUntil} ${daysUntil === 1 ? "giorno" : "giorni"}`;
    }
  };

  const getUrgencyColor = (deadline: Date | string) => {
    const deadlineDate = typeof deadline === "string" ? new Date(deadline) : deadline;
    const hoursUntil = Math.floor((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60));

    if (hoursUntil < 24) return "bg-red-500/20 text-red-500 border-red-500/30";
    if (hoursUntil < 48) return "bg-orange-500/20 text-orange-500 border-orange-500/30";
    return "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";
  };

  const getBannerColor = () => {
    if (criticalTasks.length > 0) return "bg-red-500/10 border-red-500/30";
    if (urgentTasks.length > 0) return "bg-orange-500/10 border-orange-500/30";
    return "bg-yellow-500/10 border-yellow-500/30";
  };

  const getIconColor = () => {
    if (criticalTasks.length > 0) return "text-red-500";
    if (urgentTasks.length > 0) return "text-orange-500";
    return "text-yellow-500";
  };

  return (
    <Card
      className={`border-2 ${getBannerColor()} shadow-lg mb-8`}
      data-testid="deadline-banner"
    >
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 sm:gap-4 flex-1">
            <div className="flex-shrink-0 mt-1">
              <AlertTriangle className={`w-6 h-6 sm:w-7 sm:h-7 ${getIconColor()}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
<h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white/95">
                  Task in Scadenza
                </h3>
                <div className="flex items-center gap-2 flex-wrap">
                  {criticalTasks.length > 0 && (
                    <Badge variant="destructive" className="text-xs sm:text-sm">
                      {criticalTasks.length} critici (24h)
                    </Badge>
                  )}
                  {urgentTasks.length > 0 && (
                    <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30 text-xs sm:text-sm">
                      {urgentTasks.length} urgenti (48h)
                    </Badge>
                  )}
                  {upcomingTasks.length > 0 && (
                    <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30 text-xs sm:text-sm">
                      {upcomingTasks.length} questa settimana
                    </Badge>
                  )}
                </div>
              </div>

              <p className="text-sm sm:text-base text-gray-700 dark:text-white/70 mb-4">
                Hai <strong>{sortedTasks.length}</strong> task in scadenza nei prossimi 7 giorni
              </p>

              {isExpanded && (
                <div className="space-y-3 mt-4">
                  {(showAllTasks ? sortedTasks : sortedTasks.slice(0, 5)).map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-gray-100/50 dark:bg-white/5 border border-gray-300 dark:border-white/10"
                      data-testid={`deadline-task-${task.id}`}
                    >
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <Badge variant="outline" className="text-xs font-mono flex-shrink-0">
                          #{String(task.taskNumber).padStart(3, "0")}
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white/95 truncate" data-testid={`task-title-${task.id}`}>
                            {task.title}
                          </p>
                          <p className="text-xs text-gray-600 dark:text-white/60 truncate">
                            {task.project.title}
                          </p>
                        </div>
                      </div>
                      <Badge
                        className={`${getUrgencyColor(task.deadline!)} text-xs sm:text-sm flex-shrink-0`}
                        data-testid={`task-deadline-label-${task.id}`}
                      >
                        <Clock className="w-3 h-3 mr-1" />
                        {getDeadlineLabel(task.deadline!)}
                      </Badge>
                    </div>
                  ))}
                  {sortedTasks.length > 5 && !showAllTasks && (
                    <div className="text-center pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAllTasks(true)}
                        data-testid="button-show-all-tasks"
                        className="text-gray-700 dark:text-white/70 hover:text-gray-900 dark:hover:text-white/95"
                      >
                        Mostra tutti i {sortedTasks.length} task
                      </Button>
                    </div>
                  )}
                  {showAllTasks && sortedTasks.length > 5 && (
                    <div className="text-center pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAllTasks(false)}
                        data-testid="button-show-less-tasks"
                        className="text-gray-700 dark:text-white/70 hover:text-gray-900 dark:hover:text-white/95"
                      >
                        Mostra meno
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(!isExpanded)}
              data-testid="button-toggle-deadline-details"
              className="h-8 w-8 sm:h-9 sm:w-9"
            >
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDismissed(true)}
              data-testid="button-dismiss-deadline-banner"
              className="h-8 w-8 sm:h-9 sm:w-9"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
