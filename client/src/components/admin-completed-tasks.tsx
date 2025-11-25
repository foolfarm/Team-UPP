import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useMemo, Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronDown, ChevronRight, ArrowUp, ArrowDown, Download, Filter, X, FileSpreadsheet, Trash2, Loader2, Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { it } from "date-fns/locale";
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
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type ParticipantBreakdown = {
  userId: string;
  userName: string;
  totalHours: number;
  totalCost?: number; // Optional for compatibility
  subtotal?: number;  // Backend uses this field
  rateBreakdown: Array<{
    rate: number;
    hours: number;
    cost: number;
  }>;
};

type CompletedTask = {
  id: string;
  taskNumber: string;
  projectId: string;
  projectTitle: string;
  title: string;
  description: string;
  completionDate: string | null;
  ownerId: string;
  ownerName: string;
  costSummary: {
    totalHours: number;
    totalCost: number;
    participantBreakdown: Record<string, ParticipantBreakdown>;
  } | null;
};

type SortBy = "completionDate" | "cost" | "hours" | "taskNumber";
type SortOrder = "asc" | "desc";

interface AdminFilters {
  projectId: string | undefined;
  startDate: string | undefined;
  endDate: string | undefined;
  memberId: string | undefined;
  minCost: number | undefined;
  maxCost: number | undefined;
}

interface FilterMetadata {
  projects: Array<{ id: string; title: string }>;
  members: Array<{ id: string; name: string }>;
}

function sanitizeFilters(filters: any): AdminFilters {
  // Helper to safely parse numeric values (preserve 0, reject empty/null/undefined/NaN)
  const parseNumeric = (value: any): number | undefined => {
    // If value is null, undefined, or empty string, return undefined
    if (value === null || value === undefined || value === "") {
      return undefined;
    }
    // If value is already a number, return it (including 0)
    if (typeof value === "number") {
      return isNaN(value) ? undefined : value;
    }
    // If value is a string, try to parse it
    if (typeof value === "string") {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? undefined : parsed;
    }
    return undefined;
  };
  
  return {
    projectId: filters.projectId === "all" || !filters.projectId ? undefined : filters.projectId,
    startDate: !filters.startDate ? undefined : filters.startDate,
    endDate: !filters.endDate ? undefined : filters.endDate,
    memberId: filters.memberId === "all" || !filters.memberId ? undefined : filters.memberId,
    minCost: parseNumeric(filters.minCost),
    maxCost: parseNumeric(filters.maxCost),
  };
}

export function AdminCompletedTasks() {
  // Raw filter inputs (allow "", "all" for UI)
  const [filters, setFilters] = useState({
    projectId: "all",
    startDate: "",
    endDate: "",
    memberId: "all",
    minCost: "",
    maxCost: "",
  });
  
  // Applied filters (sanitized)
  const [appliedFilters, setAppliedFilters] = useState<AdminFilters>({
    projectId: undefined,
    startDate: undefined,
    endDate: undefined,
    memberId: undefined,
    minCost: undefined,
    maxCost: undefined,
  });
  
  // Cached filter metadata
  const [cachedMetadata, setCachedMetadata] = useState<FilterMetadata>({
    projects: [],
    members: [],
  });
  
  const [sortBy, setSortBy] = useState<SortBy>("completionDate");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(true);
  const [taskToDelete, setTaskToDelete] = useState<CompletedTask | null>(null);
  const [taskToEdit, setTaskToEdit] = useState<CompletedTask | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    confirmedHours: "",
  });
  
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: [
      "/api/admin/tasks/completed",
      appliedFilters.projectId,
      appliedFilters.startDate,
      appliedFilters.endDate,
      appliedFilters.memberId,
      appliedFilters.minCost,
      appliedFilters.maxCost,
      sortBy,
      sortOrder,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      
      // Only add defined values
      if (appliedFilters.projectId) params.set("projectId", appliedFilters.projectId);
      if (appliedFilters.startDate) params.set("startDate", appliedFilters.startDate);
      if (appliedFilters.endDate) params.set("endDate", appliedFilters.endDate);
      if (appliedFilters.memberId) params.set("memberId", appliedFilters.memberId);
      if (appliedFilters.minCost !== undefined) params.set("minCost", appliedFilters.minCost.toString());
      if (appliedFilters.maxCost !== undefined) params.set("maxCost", appliedFilters.maxCost.toString());
      if (sortBy) params.set("sortBy", sortBy);
      if (sortOrder) params.set("sortOrder", sortOrder);
      
      const queryString = params.toString();
      const url = `/api/admin/tasks/completed${queryString ? `?${queryString}` : ""}`;
      
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  // Extract tasks and metadata from response
  const tasks = data?.tasks || [];
  const filterMetadata = data?.filterMetadata || cachedMetadata;

  // Update cached metadata when new data arrives
  useEffect(() => {
    if (data?.filterMetadata) {
      setCachedMetadata(data.filterMetadata);
    }
  }, [data]);

  const projects = filterMetadata.projects;
  const members = filterMetadata.members;

  // Filtered tasks (server-side filtered based on appliedFilters)
  const filteredTasks = tasks;

  // Calculate totals from filtered tasks
  const totals = useMemo(() => {
    if (!filteredTasks || filteredTasks.length === 0) {
      return { 
        taskCount: 0, 
        totalHours: 0, 
        totalCost: 0,
        avgHours: 0,
        avgCost: 0
      };
    }
    
    const totalHours = filteredTasks.reduce((sum: number, task: CompletedTask) => sum + (task.costSummary?.totalHours || 0), 0);
    const totalCost = filteredTasks.reduce((sum: number, task: CompletedTask) => sum + (task.costSummary?.totalCost || 0), 0);
    const taskCount = filteredTasks.length;
    
    return {
      taskCount,
      totalHours,
      totalCost,
      avgHours: taskCount > 0 ? totalHours / taskCount : 0,
      avgCost: taskCount > 0 ? totalCost / taskCount : 0,
    };
  }, [filteredTasks]);

  const handleSort = (column: SortBy) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("desc");
    }
  };

  const toggleRow = (taskId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedRows(newExpanded);
  };

  const deleteMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return await apiRequest("DELETE", `/api/tasks/${taskId}`, undefined);
    },
    onSuccess: () => {
      // Invalidate all queries that start with /api/admin/tasks/completed
      queryClient.invalidateQueries({ 
        queryKey: ["/api/admin/tasks/completed"],
        exact: false 
      });
      toast({
        title: "Task Eliminato",
        description: "Il task è stato eliminato con successo.",
      });
      setTaskToDelete(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile eliminare il task.",
        variant: "destructive",
      });
    },
  });

  const handleDeleteClick = (task: CompletedTask, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row expansion
    setTaskToDelete(task);
  };

  const confirmDelete = () => {
    if (taskToDelete) {
      deleteMutation.mutate(taskToDelete.id);
    }
  };

  const handleEditClick = (task: CompletedTask, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row expansion
    setTaskToEdit(task);
    setEditForm({
      title: task.title,
      description: task.description || "",
      confirmedHours: task.costSummary?.totalHours?.toString() || "",
    });
  };

  const editMutation = useMutation({
    mutationFn: async ({ taskId, data }: { taskId: string; data: { title: string; description: string; confirmedHours: number } }) => {
      return await apiRequest("PATCH", `/api/tasks/${taskId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/admin/tasks/completed"],
        exact: false 
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Task Modificato",
        description: "Il task è stato modificato con successo.",
      });
      setTaskToEdit(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile modificare il task.",
        variant: "destructive",
      });
    },
  });

  const confirmEdit = () => {
    if (taskToEdit) {
      const hours = parseFloat(editForm.confirmedHours);
      if (isNaN(hours) || hours <= 0) {
        toast({
          title: "Errore",
          description: "Le ore devono essere un numero positivo.",
          variant: "destructive",
        });
        return;
      }
      editMutation.mutate({
        taskId: taskToEdit.id,
        data: {
          title: editForm.title,
          description: editForm.description,
          confirmedHours: hours,
        },
      });
    }
  };

  const applyFilters = () => {
    const sanitized = sanitizeFilters(filters);
    setAppliedFilters(sanitized);
  };

  const clearFilters = () => {
    setFilters({
      projectId: "all",
      startDate: "",
      endDate: "",
      memberId: "all",
      minCost: "",
      maxCost: "",
    });
    setAppliedFilters({
      projectId: undefined,
      startDate: undefined,
      endDate: undefined,
      memberId: undefined,
      minCost: undefined,
      maxCost: undefined,
    });
  };

  const hasActiveFilters = Object.values(appliedFilters).some((value) => value !== undefined);

  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      
      // Use sanitized filters
      if (appliedFilters.projectId) params.set("projectId", appliedFilters.projectId);
      if (appliedFilters.startDate) params.set("startDate", appliedFilters.startDate);
      if (appliedFilters.endDate) params.set("endDate", appliedFilters.endDate);
      if (appliedFilters.memberId) params.set("memberId", appliedFilters.memberId);
      if (appliedFilters.minCost !== undefined) params.set("minCost", appliedFilters.minCost.toString());
      if (appliedFilters.maxCost !== undefined) params.set("maxCost", appliedFilters.maxCost.toString());
      if (sortBy) params.set("sortBy", sortBy);
      if (sortOrder) params.set("sortOrder", sortOrder);
      
      const queryString = params.toString();
      const url = `/api/admin/tasks/completed/export${queryString ? `?${queryString}` : ""}`;
      
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to export");
      
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `task_completati_${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export error:", error);
    }
  };


  const SortableHeader = ({ column, label }: { column: SortBy; label: string }) => (
    <TableHead
      className="cursor-pointer select-none hover-elevate"
      onClick={() => handleSort(column)}
      data-testid={`header-sort-${column}`}
    >
      <div className="flex items-center gap-1">
        {label}
        {sortBy === column && (
          sortOrder === "asc" ? 
            <ArrowUp className="w-4 h-4" data-testid={`icon-sort-${column}-asc`} /> : 
            <ArrowDown className="w-4 h-4" data-testid={`icon-sort-${column}-desc`} />
        )}
      </div>
    </TableHead>
  );

  if (isLoading) {
    return (
      <div className="container mx-auto p-4 sm:p-6 md:p-8 max-w-7xl">
        <div className="mb-6">
          <Skeleton className="h-10 w-64 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 md:p-8 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1" data-testid="text-page-title">
            Task Completati
          </h1>
          <p className="text-sm text-muted-foreground" data-testid="text-task-count">
            {tasks?.length || 0} task {hasActiveFilters ? "filtrati" : "totali"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            data-testid="button-toggle-filters"
          >
            <Filter className="w-4 h-4 mr-2" />
            {showFilters ? "Nascondi" : "Mostra"} Filtri
          </Button>
          <Button
            variant="default"
            onClick={handleExportExcel}
            disabled={!tasks || tasks.length === 0}
            data-testid="button-export-excel"
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            <span className="hidden sm:inline">Esporta </span>Excel
          </Button>
        </div>
      </div>

      {/* Filters Section */}
      {showFilters && (
        <Card className="mb-6" data-testid="card-filters">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Filtri
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Project Filter */}
              <div className="space-y-2">
                <Label htmlFor="filter-project">Progetto</Label>
                <Select
                  value={filters.projectId}
                  onValueChange={(value) => setFilters({ ...filters, projectId: value })}
                >
                  <SelectTrigger id="filter-project" data-testid="select-filter-project">
                    <SelectValue placeholder="Tutti i progetti" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutti i progetti</SelectItem>
                    {projects?.map((project: { id: string; title: string }) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Start Date Filter */}
              <div className="space-y-2">
                <Label htmlFor="filter-start-date">Data Inizio</Label>
                <Input
                  id="filter-start-date"
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                  data-testid="input-filter-start-date"
                />
              </div>

              {/* End Date Filter */}
              <div className="space-y-2">
                <Label htmlFor="filter-end-date">Data Fine</Label>
                <Input
                  id="filter-end-date"
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                  data-testid="input-filter-end-date"
                />
              </div>

              {/* Member Filter */}
              <div className="space-y-2">
                <Label htmlFor="filter-member">Membro Team</Label>
                <Select
                  value={filters.memberId}
                  onValueChange={(value) => setFilters({ ...filters, memberId: value })}
                >
                  <SelectTrigger id="filter-member" data-testid="select-filter-member">
                    <SelectValue placeholder="Tutti i membri" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutti i membri</SelectItem>
                    {members?.map((member: { id: string; name: string }) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Min Cost Filter */}
              <div className="space-y-2">
                <Label htmlFor="filter-min-cost">Costo Minimo (€)</Label>
                <Input
                  id="filter-min-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={filters.minCost}
                  onChange={(e) => setFilters({ ...filters, minCost: e.target.value })}
                  data-testid="input-filter-min-cost"
                />
              </div>

              {/* Max Cost Filter */}
              <div className="space-y-2">
                <Label htmlFor="filter-max-cost">Costo Massimo (€)</Label>
                <Input
                  id="filter-max-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={filters.maxCost}
                  onChange={(e) => setFilters({ ...filters, maxCost: e.target.value })}
                  data-testid="input-filter-max-cost"
                />
              </div>
            </div>

            {/* Filter Actions */}
            <div className="flex flex-wrap gap-2 mt-4">
              <Button onClick={applyFilters} data-testid="button-apply-filters">
                <Filter className="w-4 h-4 mr-2" />
                Applica Filtri
              </Button>
              <Button
                variant="outline"
                onClick={clearFilters}
                disabled={!hasActiveFilters}
                data-testid="button-clear-filters"
              >
                <X className="w-4 h-4 mr-2" />
                Cancella Filtri
              </Button>
              {hasActiveFilters && (
                <Badge variant="secondary" className="ml-2" data-testid="badge-active-filters">
                  {Object.entries(appliedFilters).filter(([key, value]) => {
                    if (key === 'projectId' || key === 'memberId') {
                      return value !== "all" && value !== "";
                    }
                    return value !== "";
                  }).length} filtri attivi
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Totals Banner */}
      <Card className="mb-6" data-testid="card-totals">
        <CardHeader>
          <CardTitle>Totali</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Task Completati</p>
              <p className="text-2xl font-bold" data-testid="total-tasks">{totals.taskCount}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ore Totali</p>
              <p className="text-2xl font-bold" data-testid="total-hours">{totals.totalHours.toFixed(1)}h</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Costo Totale</p>
              <p className="text-2xl font-bold" data-testid="total-cost">€{totals.totalCost.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Media Ore/Task</p>
              <p className="text-2xl font-bold" data-testid="avg-hours">{totals.avgHours.toFixed(1)}h</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Media Costo/Task</p>
              <p className="text-2xl font-bold" data-testid="avg-cost">€{totals.avgCost.toFixed(2)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Grid */}
      <Card data-testid="card-data-grid">
        <CardContent className="p-0">
          {!tasks || tasks.length === 0 ? (
            <div className="text-center py-12 px-4" data-testid="empty-state">
              <FileSpreadsheet className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-lg font-medium mb-1">Nessun task completato trovato</p>
              <p className="text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Prova a modificare i filtri per visualizzare più risultati"
                  : "Non ci sono ancora task completati"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <SortableHeader column="taskNumber" label="Task #" />
                    <TableHead>Progetto</TableHead>
                    <TableHead>Titolo</TableHead>
                    <TableHead>Owner</TableHead>
                    <SortableHeader column="completionDate" label="Data Completamento" />
                    <SortableHeader column="hours" label="Ore Totali" />
                    <SortableHeader column="cost" label="Costo Totale" />
                    <TableHead className="w-16 text-right">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((task: CompletedTask) => (
                    <Fragment key={task.id}>
                      {/* Main Task Row */}
                      <TableRow
                        className="cursor-pointer hover-elevate"
                        onClick={() => toggleRow(task.id)}
                        data-testid={`row-task-${task.id}`}
                      >
                        <TableCell>
                          {expandedRows.has(task.id) ? (
                            <ChevronDown className="w-4 h-4" data-testid={`icon-collapse-${task.id}`} />
                          ) : (
                            <ChevronRight className="w-4 h-4" data-testid={`icon-expand-${task.id}`} />
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs" data-testid={`badge-task-number-${task.id}`}>
                            #{task.taskNumber.padStart(3, "0")}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium" data-testid={`text-project-${task.id}`}>
                          {task.projectTitle}
                        </TableCell>
                        <TableCell data-testid={`text-title-${task.id}`}>{task.title}</TableCell>
                        <TableCell className="text-muted-foreground" data-testid={`text-owner-${task.id}`}>
                          {task.ownerName}
                        </TableCell>
                        <TableCell data-testid={`text-completion-date-${task.id}`}>
                          {task.completionDate
                            ? format(new Date(task.completionDate), "dd MMM yyyy", { locale: it })
                            : "N/A"}
                        </TableCell>
                        <TableCell data-testid={`text-hours-${task.id}`}>
                          <Badge variant="secondary">
                            {task.costSummary?.totalHours.toFixed(2) || "0.00"} h
                          </Badge>
                        </TableCell>
                        <TableCell data-testid={`text-cost-${task.id}`}>
                          <Badge variant="default" className="bg-primary/10 text-primary border-primary/20">
                            €{task.costSummary?.totalCost.toFixed(2) || "0.00"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => handleEditClick(task, e)}
                              disabled={editMutation.isPending && taskToEdit?.id === task.id}
                              data-testid={`button-edit-${task.id}`}
                              className="hover:bg-primary/10 hover:text-primary"
                            >
                              {editMutation.isPending && taskToEdit?.id === task.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Pencil className="w-4 h-4" />
                              )}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => handleDeleteClick(task, e)}
                              disabled={deleteMutation.isPending && taskToDelete?.id === task.id}
                              data-testid={`button-delete-${task.id}`}
                              className="hover:bg-destructive/10 hover:text-destructive"
                            >
                              {deleteMutation.isPending && taskToDelete?.id === task.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>

                      {/* Expandable Resource Breakdown Row */}
                      {expandedRows.has(task.id) && (
                        <TableRow data-testid={`row-breakdown-${task.id}`}>
                          <TableCell colSpan={9} className="bg-muted/30 p-6">
                            <div className="space-y-4">
                              <h4 className="text-sm font-semibold flex items-center gap-2">
                                Dettaglio Risorse
                              </h4>
                              
                              {task.costSummary && Object.values(task.costSummary.participantBreakdown).length > 0 ? (
                                <div className="grid gap-4 md:grid-cols-2">
                                  {Object.values(task.costSummary.participantBreakdown).map((participant: ParticipantBreakdown) => (
                                    <Card key={participant.userId} data-testid={`card-participant-${participant.userId}`}>
                                      <CardHeader className="pb-3">
                                        <CardTitle className="text-base flex items-center justify-between">
                                          <span data-testid={`text-participant-name-${participant.userId}`}>
                                            {participant.userName}
                                          </span>
                                          <div className="flex gap-2">
                                            <Badge variant="secondary" data-testid={`badge-participant-hours-${participant.userId}`}>
                                              {(participant.totalHours ?? 0).toFixed(2)} h
                                            </Badge>
                                            <Badge variant="default" data-testid={`badge-participant-cost-${participant.userId}`}>
                                              €{(participant.subtotal ?? participant.totalCost ?? 0).toFixed(2)}
                                            </Badge>
                                          </div>
                                        </CardTitle>
                                      </CardHeader>
                                      <CardContent className="space-y-2">
                                        <p className="text-xs text-muted-foreground font-medium mb-2">
                                          Dettaglio tariffe:
                                        </p>
                                        {participant.rateBreakdown.map((rate: { rate: number; hours: number; cost: number }, idx: number) => (
                                          <div
                                            key={idx}
                                            className="flex items-center justify-between text-sm py-1 px-2 rounded bg-background"
                                            data-testid={`breakdown-rate-${participant.userId}-${idx}`}
                                          >
                                            <span className="text-muted-foreground">
                                              €{(rate.rate ?? 0).toFixed(2)}/h × {(rate.hours ?? 0).toFixed(2)}h
                                            </span>
                                            <span className="font-medium">€{(rate.cost ?? 0).toFixed(2)}</span>
                                          </div>
                                        ))}
                                      </CardContent>
                                    </Card>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-sm text-muted-foreground py-4" data-testid={`text-no-breakdown-${task.id}`}>
                                  Nessun dettaglio disponibile per questo task
                                </p>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!taskToDelete} onOpenChange={() => setTaskToDelete(null)}>
        <AlertDialogContent data-testid="dialog-delete-task">
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma Eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare il task <strong>#{taskToDelete?.taskNumber}</strong> - <strong>{taskToDelete?.title}</strong>?
              <br />
              <br />
              Questa azione è irreversibile e eliminerà anche tutte le registrazioni orarie, i costi e i dettagli associati a questo task.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {deleteMutation.isPending ? "Eliminazione..." : "Elimina"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Task Dialog */}
      <Dialog open={!!taskToEdit} onOpenChange={() => setTaskToEdit(null)}>
        <DialogContent className="sm:max-w-[500px]" data-testid="dialog-edit-task">
          <DialogHeader>
            <DialogTitle>Modifica Task</DialogTitle>
            <DialogDescription>
              Modifica i dettagli del task <strong>#{taskToEdit?.taskNumber}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Titolo</Label>
              <Input
                id="edit-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                placeholder="Titolo del task"
                data-testid="input-edit-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descrizione</Label>
              <Textarea
                id="edit-description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                placeholder="Descrizione del task"
                rows={3}
                data-testid="input-edit-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-hours">Ore Confermate</Label>
              <Input
                id="edit-hours"
                type="number"
                step="0.5"
                min="0.5"
                value={editForm.confirmedHours}
                onChange={(e) => setEditForm({ ...editForm, confirmedHours: e.target.value })}
                placeholder="Es. 8.00"
                data-testid="input-edit-hours"
              />
              <p className="text-xs text-muted-foreground">
                Le ore confermate determinano il costo totale del task
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setTaskToEdit(null)}
              data-testid="button-cancel-edit"
            >
              Annulla
            </Button>
            <Button
              onClick={confirmEdit}
              disabled={editMutation.isPending || !editForm.title.trim() || !editForm.confirmedHours}
              data-testid="button-confirm-edit"
            >
              {editMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Salvataggio...
                </>
              ) : (
                "Salva Modifiche"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
