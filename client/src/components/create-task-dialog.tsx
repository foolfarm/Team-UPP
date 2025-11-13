import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { insertTaskSchema } from "@shared/schema";
import type { User } from "@shared/schema";
import { z } from "zod";
import { format, parse } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarIcon, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { AiRewriteButton } from "@/components/ai-rewrite-button";
import { ObjectUploader } from "@/components/ObjectUploader";

interface CreateTaskDialogProps {
  projectId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTask?: {
    title?: string;
    description?: string | null;
    projectId?: string;
    ownerId?: string;
    approverId?: string | null;
    assigneeIds?: string[];
    status?: string;
    priority?: string;
    deadline?: Date | null;
  };
  mode?: "create" | "duplicate";
}

const createTaskFormSchemaBase = insertTaskSchema
  .omit({ projectId: true })
  .extend({
    startDate: z.string().optional(),
    deadline: z.string().optional(),
    projectSelection: z.string().optional(),
    newProjectName: z.string().optional(),
  });

const createTaskFormSchemaWithProject = createTaskFormSchemaBase.refine(
  (data) => {
    if (data.projectSelection === "__new__") {
      return !!data.newProjectName && data.newProjectName.trim().length > 0;
    }
    return true;
  },
  {
    message: "Il nome del nuovo progetto è obbligatorio",
    path: ["newProjectName"],
  }
);

const createTaskFormSchemaWithoutProject = createTaskFormSchemaBase.extend({
  projectSelection: z.string().min(1, "Il progetto è obbligatorio"),
}).refine(
  (data) => {
    if (data.projectSelection === "__new__") {
      return !!data.newProjectName && data.newProjectName.trim().length > 0;
    }
    return true;
  },
  {
    message: "Il nome del nuovo progetto è obbligatorio",
    path: ["newProjectName"],
  }
);

type TaskFormData = z.infer<typeof createTaskFormSchemaBase>;

type Project = {
  id: string;
  title: string;
  description: string | null;
};

export function CreateTaskDialog({ projectId, open, onOpenChange, initialTask, mode = "create" }: CreateTaskDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();

  // State for PDF upload
  const [pdfUrl, setPdfUrl] = useState<string>("");
  const [pdfFilename, setPdfFilename] = useState<string>("");
  const [pdfFileSize, setPdfFileSize] = useState<number>(0);

  // Fetch real users only (for Owner/Approver selection)
  const { data: realUsers } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: open,
  });

  // Fetch all users including invited (for Assignee/Co-owner selection)
  const { data: allUsersIncludingInvited } = useQuery<User[]>({
    queryKey: ["/api/users", "includeInvited"],
    queryFn: async () => {
      const response = await fetch("/api/users?includeInvited=true");
      if (!response.ok) throw new Error("Failed to fetch users");
      return response.json();
    },
    enabled: open,
    staleTime: 0,
  });

  const { data: projects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: open && !projectId,
  });

  const form = useForm<TaskFormData>({
    resolver: zodResolver(projectId ? createTaskFormSchemaWithProject : createTaskFormSchemaWithoutProject),
    defaultValues: {
      title: "",
      description: "",
      projectSelection: projectId || "",
      newProjectName: "",
      ownerId: user?.id || "",
      approverId: "",
      assigneeIds: [],
      startDate: "",
      deadline: "",
      status: "pending",
      priority: "medium",
    },
  });

  // Reset form values when dialog opens with duplicate data
  useEffect(() => {
    if (open) {
      if (mode === "duplicate" && initialTask) {
        // When duplicating, reset with initialTask data
        form.reset({
          title: initialTask.title ? `${initialTask.title} (copia)` : "",
          description: initialTask.description || "",
          projectSelection: projectId || initialTask.projectId || "",
          newProjectName: "",
          ownerId: initialTask.ownerId || user?.id || "",
          approverId: initialTask.approverId || "",
          assigneeIds: initialTask.assigneeIds || [],
          startDate: "", // Reset start date when duplicating
          // Convert Date deadline to "yyyy-MM-dd" string format
          deadline: initialTask.deadline ? format(new Date(initialTask.deadline), "yyyy-MM-dd") : "",
          status: "pending",  // Always set to pending when duplicating
          priority: initialTask.priority || "medium",
        });
        // Clear PDF state when duplicating
        setPdfUrl("");
        setPdfFilename("");
        setPdfFileSize(0);
      } else {
        // When creating new task, reset to default values
        form.reset({
          title: "",
          description: "",
          projectSelection: projectId || "",
          newProjectName: "",
          ownerId: user?.id || "",
          approverId: "",
          assigneeIds: [],
          startDate: "",
          deadline: "",
          status: "pending",
          priority: "medium",
        });
        // Also clear PDF state for new tasks
        setPdfUrl("");
        setPdfFilename("");
        setPdfFileSize(0);
      }
    }
  }, [open, mode, initialTask, projectId, user?.id, form]);

  const createMutation = useMutation({
    mutationFn: async (data: TaskFormData) => {
      // Prima trova o crea il progetto
      let targetProjectId = projectId;
      
      if (!targetProjectId) {
        if (data.projectSelection === "__new__" && data.newProjectName) {
          // Crea un nuovo progetto
          const newProjectResponse = await apiRequest("POST", "/api/projects", {
            title: data.newProjectName,
            description: null,
          });
          const newProject = await newProjectResponse.json();
          targetProjectId = newProject.id;
        } else {
          // Usa il progetto selezionato
          targetProjectId = data.projectSelection;
        }
      }
      
      const payload = {
        title: data.title,
        description: data.description,
        projectId: targetProjectId,
        ownerId: data.ownerId,
        approverId: data.approverId || null,
        assigneeIds: data.assigneeIds || [],
        // Append T00:00:00Z to ensure date is stored at midnight UTC
        // This prevents timezone-related date shifts (e.g., selecting Nov 15 shows Nov 14 in UTC-5)
        startDate: data.startDate ? `${data.startDate}T00:00:00Z` : null,
        deadline: data.deadline ? `${data.deadline}T00:00:00Z` : null,
        status: data.status,
        priority: data.priority,
        pdfUrl: pdfUrl || null,
        pdfFilename: pdfFilename || null,
        pdfFileSize: pdfFileSize || null,
        pdfUploadedById: pdfUrl ? user?.id : null,
        pdfUploadedAt: pdfUrl ? new Date().toISOString() : null,
      };
      return await apiRequest("POST", "/api/tasks", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      }
      toast({
        title: "Successo",
        description: "Task creato con successo",
      });
      form.reset({
        title: "",
        description: "",
        projectSelection: projectId || "",
        newProjectName: "",
        ownerId: user?.id || "",
        approverId: "",
        assigneeIds: [],
        startDate: "",
        deadline: "",
        status: "pending",
        priority: "medium",
      });
      // Reset PDF state
      setPdfUrl("");
      setPdfFilename("");
      setPdfFileSize(0);
      onOpenChange(false);
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Errore",
        description: "Impossibile creare il task",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TaskFormData) => {
    createMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto w-[calc(100vw-2rem)] sm:w-full">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">{mode === "duplicate" ? "Duplica Task" : "Nuovo Task"}</DialogTitle>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <FormLabel>Titolo *</FormLabel>
                    <AiRewriteButton
                      currentValue={field.value || ""}
                      onRewrite={(improvedText) => form.setValue("title", improvedText)}
                      disabled={createMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Input
                      placeholder="Inserisci il titolo del task"
                      {...field}
                      data-testid="input-task-title"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <FormLabel>Descrizione</FormLabel>
                    <AiRewriteButton
                      currentValue={field.value || ""}
                      onRewrite={(improvedText) => form.setValue("description", improvedText)}
                      disabled={createMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Textarea
                      placeholder="Inserisci una descrizione del task"
                      className="resize-none h-32"
                      {...field}
                      value={field.value || ""}
                      data-testid="input-task-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {!projectId && (
              <>
                <FormField
                  control={form.control}
                  name="projectSelection"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Progetto *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-project">
                            <SelectValue placeholder="Seleziona un progetto" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__new__" data-testid="option-new-project">
                            + Crea nuovo progetto
                          </SelectItem>
                          {projects?.map((project) => (
                            <SelectItem key={project.id} value={project.id}>
                              {project.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                {form.watch("projectSelection") === "__new__" && (
                  <FormField
                    control={form.control}
                    name="newProjectName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nome Nuovo Progetto *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Inserisci il nome del nuovo progetto"
                            {...field}
                            value={field.value || ""}
                            data-testid="input-new-project-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stato</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || "pending"}>
                      <FormControl>
                        <SelectTrigger data-testid="select-status">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="pending">Da fare</SelectItem>
                        <SelectItem value="in_progress">In corso</SelectItem>
                        <SelectItem value="completed">Completato</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priorità</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || "medium"}>
                      <FormControl>
                        <SelectTrigger data-testid="select-priority">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Bassa</SelectItem>
                        <SelectItem value="medium">Media</SelectItem>
                        <SelectItem value="high">Alta</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Inizio</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-task-start-date"
                          >
                            {field.value ? (
                              format(parse(field.value, "yyyy-MM-dd", new Date()), "PPP", { locale: it })
                            ) : (
                              <span>Seleziona una data</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value ? parse(field.value, "yyyy-MM-dd", new Date()) : undefined}
                          onSelect={(date) => {
                            field.onChange(date ? format(date, "yyyy-MM-dd") : "");
                          }}
                          initialFocus
                          locale={it}
                          data-testid="calendar-task-start-date"
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="deadline"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Scadenza</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-task-deadline"
                          >
                            {field.value ? (
                              format(parse(field.value, "yyyy-MM-dd", new Date()), "PPP", { locale: it })
                            ) : (
                              <span>Seleziona una data</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value ? parse(field.value, "yyyy-MM-dd", new Date()) : undefined}
                          onSelect={(date) => {
                            field.onChange(date ? format(date, "yyyy-MM-dd") : "");
                          }}
                          initialFocus
                          locale={it}
                          data-testid="calendar-task-deadline"
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="ownerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Owner *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-owner">
                          <SelectValue placeholder="Seleziona owner" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {realUsers?.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.firstName} {user.lastName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="approverId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Approvatore</FormLabel>
                    <Select 
                      onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                      value={field.value || "none"}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-approver">
                          <SelectValue placeholder="Seleziona approvatore" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Nessuno</SelectItem>
                        {realUsers?.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.firstName} {user.lastName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="assigneeIds"
              render={() => (
                <FormItem>
                  <FormLabel>Assegna a (opzionale)</FormLabel>
                  <div className="space-y-3 border rounded-md p-4 max-h-60 overflow-y-auto">
                    {allUsersIncludingInvited?.map((user) => (
                      <FormField
                        key={user.id}
                        control={form.control}
                        name="assigneeIds"
                        render={({ field }) => {
                          return (
                            <FormItem
                              key={user.id}
                              className="flex flex-row items-center space-x-3 space-y-0"
                            >
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes(user.id)}
                                  onCheckedChange={(checked) => {
                                    const currentValue = field.value || [];
                                    if (checked) {
                                      field.onChange([...currentValue, user.id]);
                                    } else {
                                      field.onChange(currentValue.filter((id) => id !== user.id));
                                    }
                                  }}
                                  data-testid={`checkbox-assignee-${user.id}`}
                                />
                              </FormControl>
                              <FormLabel className="text-sm font-normal cursor-pointer">
                                {user.username || `${user.firstName} ${user.lastName}`}
                              </FormLabel>
                            </FormItem>
                          );
                        }}
                      />
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>Allegato PDF (opzionale)</FormLabel>
              <ObjectUploader
                buttonVariant="outline"
                buttonClassName="w-full"
                maxNumberOfFiles={1}
                maxFileSize={10485760} // 10MB
                allowedFileTypes={[".pdf", "application/pdf"]}
                onGetUploadParameters={async () => {
                  const result = await apiRequest("/api/objects/upload", {
                    method: "POST",
                    body: JSON.stringify({
                      type: "task-pdf",
                      contentType: "application/pdf",
                    }),
                  });
                  return {
                    method: "PUT" as const,
                    url: result.url,
                  };
                }}
                onComplete={(result) => {
                  if (result.successful && result.successful.length > 0) {
                    const file = result.successful[0];
                    // Get the object URL from the response
                    setPdfUrl(file.uploadURL || "");
                    setPdfFilename(file.name);
                    setPdfFileSize(file.size || 0);
                    toast({
                      title: "PDF caricato",
                      description: `File "${file.name}" caricato con successo`,
                    });
                  }
                }}
                data-testid="button-upload-pdf"
              >
                <FileText className="h-4 w-4 mr-2" />
                {pdfFilename ? `PDF allegato: ${pdfFilename}` : "Allega PDF"}
              </ObjectUploader>
              {pdfFilename && (
                <p className="text-sm text-muted-foreground">
                  File: {pdfFilename} ({(pdfFileSize / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="w-full sm:w-auto min-h-[44px]"
                data-testid="button-cancel-task"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="w-full sm:w-auto min-h-[44px]"
                data-testid="button-submit-task"
              >
                {createMutation.isPending 
                  ? (mode === "duplicate" ? "Duplicazione..." : "Creazione...")
                  : (mode === "duplicate" ? "Duplica Task" : "Crea Task")
                }
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
