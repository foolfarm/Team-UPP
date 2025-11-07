import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, ArrowUpDown } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

type TaskWithRelations = {
  id: string;
  taskNumber: number;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  deadline: Date | null;
  completed: boolean;
  projectId: string;
  assignedToId: string | null;
  createdById: string;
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
  } | null;
  createdBy: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
};

type SortBy = "taskNumber" | "project";
type SortOrder = "asc" | "desc";

export function AdminCompletedTasks() {
  const [sortBy, setSortBy] = useState<SortBy>("taskNumber");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const { user } = useAuth();

  const { data: allTasks, isLoading } = useQuery<TaskWithRelations[]>({
    queryKey: ["/api/tasks"],
    enabled: !!user?.isAdmin,
  });

  const completedTasks = allTasks?.filter(task => task.status === "completed") || [];

  const sortedTasks = [...completedTasks].sort((a, b) => {
    if (sortBy === "taskNumber") {
      const comparison = a.taskNumber - b.taskNumber;
      return sortOrder === "asc" ? comparison : -comparison;
    } else {
      const comparison = a.project.title.localeCompare(b.project.title);
      return sortOrder === "asc" ? comparison : -comparison;
    }
  });

  const toggleSort = (field: SortBy) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const exportToCSV = () => {
    const headers = [
      "Numero Task",
      "Titolo",
      "Descrizione",
      "Progetto",
      "Assegnato a",
      "Priorità",
      "Scadenza",
      "Creato da"
    ];

    const rows = sortedTasks.map(task => [
      `#${task.taskNumber.toString().padStart(3, "0")}`,
      task.title,
      task.description || "",
      task.project.title,
      task.assignedTo ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}` : "Non assegnato",
      task.priority || "N/A",
      task.deadline ? format(new Date(task.deadline), "dd/MM/yyyy", { locale: it }) : "N/A",
      `${task.createdBy.firstName} ${task.createdBy.lastName}`
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    
    link.setAttribute("href", url);
    link.setAttribute("download", `task_completati_${format(new Date(), "yyyy-MM-dd")}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-white/70">Caricamento...</div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Task Completati</h1>
          <p className="text-white/70">
            {completedTasks.length} task completati
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-white/70">Ordina per:</span>
            <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortBy)}>
              <SelectTrigger className="w-48" data-testid="select-sort-by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="taskNumber">Numero Task</SelectItem>
                <SelectItem value="project">Progetto</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() => toggleSort(sortBy)}
              data-testid="button-toggle-sort-order"
            >
              <ArrowUpDown className="h-4 w-4" />
            </Button>
          </div>

          <Button
            onClick={exportToCSV}
            disabled={completedTasks.length === 0}
            data-testid="button-export-csv"
            className="bg-[#0a84ff] hover:bg-[#0a84ff]/90"
          >
            <Download className="w-4 h-4 mr-2" />
            Esporta CSV
          </Button>
        </div>
      </div>

      {completedTasks.length === 0 ? (
        <div className="text-center py-12 text-white/50">
          Nessun task completato trovato
        </div>
      ) : (
        <div className="rounded-lg border border-white/10 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-white/5">
                <TableHead className="text-white/90 font-semibold">Numero</TableHead>
                <TableHead className="text-white/90 font-semibold">Titolo</TableHead>
                <TableHead className="text-white/90 font-semibold">Progetto</TableHead>
                <TableHead className="text-white/90 font-semibold">Assegnato a</TableHead>
                <TableHead className="text-white/90 font-semibold">Priorità</TableHead>
                <TableHead className="text-white/90 font-semibold">Scadenza</TableHead>
                <TableHead className="text-white/90 font-semibold">Creato da</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedTasks.map((task) => (
                <TableRow
                  key={task.id}
                  className="border-white/10 hover:bg-white/5"
                  data-testid={`row-completed-task-${task.id}`}
                >
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">
                      #{task.taskNumber.toString().padStart(3, "0")}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium text-white/90">
                    {task.title}
                  </TableCell>
                  <TableCell className="text-white/70">
                    {task.project.title}
                  </TableCell>
                  <TableCell className="text-white/70">
                    {task.assignedTo
                      ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}`
                      : "Non assegnato"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        task.priority === "high"
                          ? "destructive"
                          : task.priority === "medium"
                          ? "default"
                          : "secondary"
                      }
                    >
                      {task.priority === "high"
                        ? "Alta"
                        : task.priority === "medium"
                        ? "Media"
                        : "Bassa"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-white/70">
                    {task.deadline
                      ? format(new Date(task.deadline), "dd MMM yyyy", { locale: it })
                      : "N/A"}
                  </TableCell>
                  <TableCell className="text-white/70">
                    {task.createdBy.firstName} {task.createdBy.lastName}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
