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
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { insertProjectSchema, type User, type ProjectRequest } from "@shared/schema";
import { z } from "zod";
import { CheckCircle, FolderPlus, User as UserIcon, Calendar, X } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { AiRewriteButton } from "@/components/ai-rewrite-button";

// Type for project request with relations
type ProjectRequestWithRelations = ProjectRequest & {
  requestedBy?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
  };
};

const projectFormSchema = insertProjectSchema.extend({
  deadline: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
}).omit({ createdById: true });

type ProjectFormData = z.infer<typeof projectFormSchema>;

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requestId?: string; // Optional: pre-select a specific request
}

export function CreateProjectDialog({ open, onOpenChange, requestId }: CreateProjectDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.isAdmin || false;
  const [selectedRequest, setSelectedRequest] = useState<ProjectRequestWithRelations | null>(null);

  const form = useForm<ProjectFormData>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      title: "",
      description: "",
      deadline: "",
      memberIds: [],
    },
  });

  // Fetch users for member selection
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Fetch pending project requests (admin only)
  const { data: pendingRequests = [], isLoading: isLoadingRequests } = useQuery<ProjectRequestWithRelations[]>({
    queryKey: ["/api/project-requests"],
    enabled: isAdmin && open,
  });

  // Auto-select request if requestId is provided
  useEffect(() => {
    if (requestId && pendingRequests.length > 0 && !selectedRequest) {
      const request = pendingRequests.find(r => r.id === requestId);
      if (request) {
        setSelectedRequest(request);
      }
    }
  }, [requestId, pendingRequests, selectedRequest]);

  // Pre-fill form when request is selected
  useEffect(() => {
    if (selectedRequest) {
      form.reset({
        title: selectedRequest.projectName,
        description: selectedRequest.description || "",
        deadline: "",
        memberIds: [],
      });
    } else {
      form.reset({
        title: "",
        description: "",
        deadline: "",
        memberIds: [],
      });
    }
  }, [selectedRequest, form]);

  const createMutation = useMutation({
    mutationFn: async (data: ProjectFormData) => {
      // If approving a request, use approve endpoint
      if (selectedRequest) {
        const approveResponse = await apiRequest("PATCH", `/api/project-requests/${selectedRequest.id}/approve`, {
          projectTitle: data.title,
          projectDescription: data.description,
          projectDeadline: data.deadline ? new Date(data.deadline).toISOString() : null,
          memberIds: data.memberIds || [],
        });
        return approveResponse.json();
      }
      
      // Otherwise, create project normally
      const projectPayload = {
        title: data.title,
        description: data.description,
        deadline: data.deadline ? new Date(data.deadline).toISOString() : null,
      };
      const projectResponse = await apiRequest("POST", "/api/projects", projectPayload);
      const project = await projectResponse.json();
      
      // Add members if any were selected
      if (data.memberIds && data.memberIds.length > 0) {
        await apiRequest("POST", `/api/projects/${project.id}/members`, {
          userIds: data.memberIds,
        });
      }
      
      return project;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-requests"] });
      toast({
        title: "Successo",
        description: selectedRequest ? "Richiesta approvata e progetto creato" : "Progetto creato con successo",
      });
      form.reset();
      setSelectedRequest(null);
      onOpenChange(false);
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Non autorizzato",
          description: "Sessione scaduta. Effettua nuovamente il login...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/login";
        }, 500);
        return;
      }
      toast({
        title: "Errore",
        description: selectedRequest ? "Impossibile approvare la richiesta" : "Impossibile creare il progetto",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ProjectFormData) => {
    createMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderPlus className="w-5 h-5" />
            {selectedRequest ? "Approva Richiesta Progetto" : "Nuovo Progetto"}
          </DialogTitle>
          {selectedRequest && (
            <DialogDescription>
              Richiesta di{" "}
              {selectedRequest.requestedBy
                ? `${selectedRequest.requestedBy.firstName} ${selectedRequest.requestedBy.lastName}`
                : "Utente"}
            </DialogDescription>
          )}
        </DialogHeader>

        {/* Pending Requests Section (Admin Only) */}
        {isAdmin && !selectedRequest && pendingRequests && pendingRequests.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">
                Richieste Pendenti ({pendingRequests.length})
              </h3>
            </div>
            <ScrollArea className="h-[200px] border rounded-md p-3">
              <div className="space-y-2">
                {pendingRequests.map((request) => (
                  <Card
                    key={request.id}
                    className="p-3 cursor-pointer hover-elevate transition-all"
                    onClick={() => setSelectedRequest(request)}
                    data-testid={`card-request-${request.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-sm">{request.projectName}</h4>
                          <Badge variant="secondary" className="text-xs">
                            Pending
                          </Badge>
                        </div>
                        {request.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {request.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <UserIcon className="w-3 h-3" />
                            {request.requestedBy
                              ? `${request.requestedBy.firstName} ${request.requestedBy.lastName}`
                              : "Utente"}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {request.createdAt && format(new Date(request.createdAt), "dd MMM yyyy", { locale: it })}
                          </span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRequest(request);
                        }}
                        data-testid={`button-select-request-${request.id}`}
                      >
                        <CheckCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </ScrollArea>
            <Separator />
          </div>
        )}

        {/* Selected Request Badge */}
        {selectedRequest && (
          <div className="flex items-center justify-between p-3 bg-primary/10 rounded-md border border-primary/20">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">
                Approvazione richiesta: {selectedRequest.projectName}
              </span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedRequest(null)}
              data-testid="button-deselect-request"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        )}
        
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
                      disabled={createMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Input
                      placeholder="Inserisci il titolo del progetto"
                      {...field}
                      data-testid="input-project-title"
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
                      placeholder="Inserisci una descrizione del progetto"
                      className="resize-none h-32"
                      {...field}
                      value={field.value || ""}
                      data-testid="input-project-description"
                    />
                  </FormControl>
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
                      data-testid="input-project-deadline"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="memberIds"
              render={() => (
                <FormItem>
                  <FormLabel>Membri del Team</FormLabel>
                  <FormDescription>
                    Seleziona i membri che lavoreranno a questo progetto
                  </FormDescription>
                  <div className="space-y-2 max-h-64 overflow-y-auto border rounded-md p-4">
                    {users.map((user) => (
                      <FormField
                        key={user.id}
                        control={form.control}
                        name="memberIds"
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
                                    return checked
                                      ? field.onChange([...(field.value || []), user.id])
                                      : field.onChange(
                                          field.value?.filter(
                                            (value) => value !== user.id
                                          )
                                        );
                                  }}
                                  data-testid={`checkbox-member-${user.id}`}
                                />
                              </FormControl>
                              <FormLabel className="font-normal cursor-pointer">
                                {user.firstName && user.lastName
                                  ? `${user.firstName} ${user.lastName}`
                                  : user.username}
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
                data-testid="button-cancel-project"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                data-testid={selectedRequest ? "button-approve-request" : "button-create-project"}
              >
                {createMutation.isPending 
                  ? (selectedRequest ? "Approvazione..." : "Creazione...") 
                  : (selectedRequest ? "Approva Richiesta" : "Crea Progetto")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
