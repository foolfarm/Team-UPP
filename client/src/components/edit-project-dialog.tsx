import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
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
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { insertProjectSchema, type User, type Project } from "@shared/schema";
import { z } from "zod";
import { Edit3 } from "lucide-react";
import { format } from "date-fns";
import { AiRewriteButton } from "@/components/ai-rewrite-button";

const projectFormSchema = insertProjectSchema.extend({
  deadline: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
  completed: z.boolean().optional(),
}).omit({ createdById: true });

type ProjectFormData = z.infer<typeof projectFormSchema>;

interface EditProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project & { 
    members?: { user: User }[] 
  };
}

export function EditProjectDialog({ open, onOpenChange, project }: EditProjectDialogProps) {
  const { toast } = useToast();

  const form = useForm<ProjectFormData>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      title: project.title,
      description: project.description || "",
      deadline: project.deadline ? format(new Date(project.deadline), "yyyy-MM-dd") : "",
      memberIds: project.members?.map(m => m.user.id) || [],
      completed: project.completed || false,
    },
  });

  // Fetch users for member selection
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Reset form when project changes
  useEffect(() => {
    form.reset({
      title: project.title,
      description: project.description || "",
      deadline: project.deadline ? format(new Date(project.deadline), "yyyy-MM-dd") : "",
      memberIds: project.members?.map(m => m.user.id) || [],
      completed: project.completed || false,
    });
  }, [project, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: ProjectFormData) => {
      // Update project fields
      const projectPayload = {
        title: data.title,
        description: data.description,
        deadline: data.deadline ? new Date(data.deadline).toISOString() : null,
        completed: data.completed,
      };
      await apiRequest("PATCH", `/api/projects/${project.id}`, projectPayload);
      
      // Update members if changed
      const currentMemberIds = project.members?.map(m => m.user.id) || [];
      const newMemberIds = data.memberIds || [];
      
      // Remove members that are no longer selected
      const membersToRemove = currentMemberIds.filter(id => !newMemberIds.includes(id));
      for (const userId of membersToRemove) {
        await apiRequest("DELETE", `/api/projects/${project.id}/members/${userId}`, undefined);
      }
      
      // Add new members
      const membersToAdd = newMemberIds.filter(id => !currentMemberIds.includes(id));
      if (membersToAdd.length > 0) {
        await apiRequest("POST", `/api/projects/${project.id}/members`, {
          userIds: membersToAdd,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", project.id] });
      toast({
        title: "Successo",
        description: "Progetto aggiornato con successo",
      });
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
        description: "Impossibile aggiornare il progetto",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ProjectFormData) => {
    updateMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit3 className="w-5 h-5" />
            Modifica Progetto
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <FormLabel>Titolo Progetto</FormLabel>
                    <AiRewriteButton
                      currentValue={field.value || ""}
                      onRewrite={(improvedText) => form.setValue("title", improvedText)}
                      disabled={updateMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Input
                      placeholder="Es. Nuovo Sito Web"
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
                      disabled={updateMutation.isPending}
                    />
                  </div>
                  <FormControl>
                    <Textarea
                      placeholder="Descrizione del progetto..."
                      className="resize-none"
                      rows={4}
                      {...field}
                      value={field.value || ""}
                      data-testid="textarea-project-description"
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
                  <FormLabel>Scadenza (opzionale)</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
                      data-testid="input-project-deadline"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="completed"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border border-border p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="checkbox-project-completed"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="cursor-pointer">
                      Progetto Completato
                    </FormLabel>
                    <FormDescription>
                      Marca questo progetto come completato. Un admin dovrà confermare il completamento.
                    </FormDescription>
                  </div>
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
                  <ScrollArea className="h-[200px] rounded-md border border-border p-4">
                    <div className="space-y-3">
                      {users.map((user) => (
                        <FormField
                          key={user.id}
                          control={form.control}
                          name="memberIds"
                          render={({ field }) => {
                            return (
                              <FormItem
                                key={user.id}
                                className="flex flex-row items-start space-x-3 space-y-0"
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
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium leading-none">
                                    {user.firstName} {user.lastName}
                                  </span>
                                  {user.isAdmin && (
                                    <Badge variant="secondary" className="text-xs">
                                      Admin
                                    </Badge>
                                  )}
                                </div>
                              </FormItem>
                            );
                          }}
                        />
                      ))}
                    </div>
                  </ScrollArea>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={updateMutation.isPending}
                data-testid="button-cancel"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                data-testid="button-save-project"
              >
                {updateMutation.isPending ? "Salvataggio..." : "Salva Modifiche"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
