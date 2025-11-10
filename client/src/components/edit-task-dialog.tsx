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
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { insertTaskSchema } from "@shared/schema";
import type { User } from "@shared/schema";
import { z } from "zod";
import { AiRewriteButton } from "@/components/ai-rewrite-button";
import { ObjectUploader } from "@/components/ObjectUploader";
import { FileText, X } from "lucide-react";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  deadline: Date | null;
  projectId: string;
  ownerId: string;
  approverId: string | null;
  createdById: string;
  pdfUrl: string | null;
  pdfFilename: string | null;
  pdfFileSize: number | null;
  owner?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
  };
  approver?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
  assignees?: Array<{
    id: string;
    taskId: string;
    userId: string;
    user: {
      id: string;
      firstName: string | null;
      lastName: string | null;
    };
  }>;
};

const taskFormSchema = insertTaskSchema.extend({
  status: z.enum(["pending", "in_progress", "completed"]),
  priority: z.enum(["low", "medium", "high"]),
  deadline: z.string().optional(),
  assigneeIds: z.array(z.string()).optional(),
  ownerId: z.string().min(1, "Il proprietario è obbligatorio"),
  approverId: z.string().optional(),
});

type TaskFormData = z.infer<typeof taskFormSchema>;

interface EditTaskDialogProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditTaskDialog({ task, open, onOpenChange }: EditTaskDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  // State for PDF upload
  const [pdfUrl, setPdfUrl] = useState<string>("");
  const [pdfFilename, setPdfFilename] = useState<string>("");
  const [pdfFileSize, setPdfFileSize] = useState<number>(0);
  const [removePdf, setRemovePdf] = useState(false);

  // Initialize PDF state when task changes
  useEffect(() => {
    if (task) {
      setPdfUrl(task.pdfUrl || "");
      setPdfFilename(task.pdfFilename || "");
      setPdfFileSize(task.pdfFileSize || 0);
      setRemovePdf(false);
    }
  }, [task]);

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: open,
  });

  const { data: projects } = useQuery<{ id: string; title: string }[]>({
    queryKey: ["/api/projects"],
    enabled: open,
  });

  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskFormSchema),
    values: task ? {
      title: task.title,
      description: task.description || "",
      projectId: task.projectId,
      ownerId: task.ownerId,
      approverId: task.approverId || "",
      assigneeIds: task.assignees?.map(a => a.userId) || [],
      deadline: task.deadline ? new Date(task.deadline).toISOString().split('T')[0] : "",
      status: task.status as "pending" | "in_progress" | "completed",
      priority: (task.priority as "low" | "medium" | "high") || "medium",
    } : {
      title: "",
      description: "",
      projectId: "",
      ownerId: user?.id || "",
      approverId: "",
      assigneeIds: [],
      deadline: "",
      status: "pending",
      priority: "medium",
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: TaskFormData) => {
      if (!task) return;
      const payload = {
        ...data,
        ownerId: data.ownerId,
        approverId: data.approverId || null,
        assigneeIds: data.assigneeIds || [],
        deadline: data.deadline ? new Date(data.deadline).toISOString() : null,
        pdfUrl: removePdf ? null : (pdfUrl || task.pdfUrl || null),
        pdfFilename: removePdf ? null : (pdfFilename || task.pdfFilename || null),
        pdfFileSize: removePdf ? null : (pdfFileSize || task.pdfFileSize || null),
        pdfUploadedById: (pdfUrl && pdfUrl !== task.pdfUrl) ? user?.id : (removePdf ? null : task.pdfUploadedById),
        pdfUploadedAt: (pdfUrl && pdfUrl !== task.pdfUrl) ? new Date().toISOString() : (removePdf ? null : task.pdfUploadedAt),
      };
      return await apiRequest("PATCH", `/api/tasks/${task.id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Successo",
        description: "Task aggiornato con successo",
      });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "Session expired. Redirecting to login...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Errore",
        description: "Impossibile aggiornare il task",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TaskFormData) => {
    updateMutation.mutate(data);
  };

  if (!task) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Modifica Task</DialogTitle>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                      disabled={updateMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Input
                      placeholder="Inserisci il titolo del task"
                      {...field}
                      data-testid="input-edit-task-title"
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
                      disabled={updateMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Textarea
                      placeholder="Inserisci una descrizione del task"
                      className="resize-none h-32"
                      {...field}
                      value={field.value || ""}
                      data-testid="input-edit-task-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>Allegato PDF (opzionale)</FormLabel>
              {task?.pdfUrl && !removePdf && !pdfUrl ? (
                <div className="flex items-center justify-between p-3 border rounded-md bg-muted/50">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="text-sm truncate">{task.pdfFilename || "file.pdf"}</span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      ({((task.pdfFileSize || 0) / 1024).toFixed(1)} KB)
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRemovePdf(true)}
                    data-testid="button-remove-pdf"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : removePdf ? (
                <div className="flex items-center justify-between p-3 border rounded-md border-destructive/50 bg-destructive/10">
                  <span className="text-sm text-destructive">PDF sarà rimosso al salvataggio</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRemovePdf(false)}
                    data-testid="button-undo-remove-pdf"
                  >
                    Annulla
                  </Button>
                </div>
              ) : (
                <ObjectUploader
                  buttonVariant="outline"
                  buttonClassName="w-full"
                  onComplete={(result) => {
                    if (result.success) {
                      setPdfUrl(result.url);
                      setPdfFilename(result.file.name);
                      setPdfFileSize(result.file.size);
                      setRemovePdf(false);
                      toast({
                        title: "PDF caricato",
                        description: `File "${result.file.name}" caricato con successo`,
                      });
                    }
                  }}
                  data-testid="button-upload-pdf-edit"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  {pdfUrl ? `PDF allegato: ${pdfFilename}` : task?.pdfUrl ? "Sostituisci PDF" : "Allega PDF"}
                </ObjectUploader>
              )}
              {pdfUrl && pdfFilename && (
                <p className="text-sm text-muted-foreground">
                  Nuovo file: {pdfFilename} ({(pdfFileSize / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>

            <FormField
              control={form.control}
              name="projectId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Progetto *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || undefined}>
                    <FormControl>
                      <SelectTrigger data-testid="select-edit-project">
                        <SelectValue placeholder="Seleziona un progetto" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stato</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-status">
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
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-priority">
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

              <FormField
                control={form.control}
                name="deadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scadenza</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-edit-task-deadline"
                      />
                    </FormControl>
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
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-owner">
                          <SelectValue placeholder="Seleziona owner" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {users?.map((user) => (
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
                        <SelectTrigger data-testid="select-edit-approver">
                          <SelectValue placeholder="Seleziona approvatore" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Nessuno</SelectItem>
                        {users?.map((user) => (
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
                    {users?.map((user) => (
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
                                  data-testid={`checkbox-edit-assignee-${user.id}`}
                                />
                              </FormControl>
                              <FormLabel className="text-sm font-normal cursor-pointer">
                                {user.firstName} {user.lastName}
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

            <div className="flex gap-3 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-edit-task"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                data-testid="button-update-task"
              >
                {updateMutation.isPending ? "Aggiornamento..." : "Aggiorna Task"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
