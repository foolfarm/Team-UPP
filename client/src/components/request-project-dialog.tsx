import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FolderPlus } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

const requestProjectSchema = z.object({
  projectName: z.string().min(3, "Il nome deve contenere almeno 3 caratteri"),
  description: z.string().optional(),
});

type RequestProjectFormData = z.infer<typeof requestProjectSchema>;

interface RequestProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RequestProjectDialog({ open, onOpenChange }: RequestProjectDialogProps) {
  const { toast } = useToast();

  const form = useForm<RequestProjectFormData>({
    resolver: zodResolver(requestProjectSchema),
    defaultValues: {
      projectName: "",
      description: "",
    },
  });

  const requestMutation = useMutation({
    mutationFn: async (data: RequestProjectFormData) => {
      const response = await apiRequest("POST", "/api/project-requests", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-requests"] });
      toast({
        title: "Richiesta inviata",
        description: "La tua richiesta di apertura progetto è stata inviata agli admin",
      });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Errore",
        description: "Impossibile inviare la richiesta",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: RequestProjectFormData) => {
    requestMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-[#0a0a0a] border-white/10">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white/90">
            <FolderPlus className="w-5 h-5 text-[#0a84ff]" />
            Apri Progetto
          </DialogTitle>
          <DialogDescription className="text-white/60">
            Richiedi l'apertura di un nuovo progetto. Un amministratore valuterà la richiesta.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="projectName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white/70">Nome Progetto *</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="Es: Nuovo Sito Web Cliente"
                      className="bg-white/5 border-white/10 text-white/90 placeholder:text-white/40"
                      data-testid="input-project-name"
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
                  <FormLabel className="text-white/70">Descrizione</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Descrivi brevemente il progetto e i suoi obiettivi"
                      className="bg-white/5 border-white/10 text-white/90 placeholder:text-white/40 min-h-[100px]"
                      data-testid="input-project-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={requestMutation.isPending}
                data-testid="button-cancel"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={requestMutation.isPending}
                className="bg-[#0a84ff] hover:bg-[#0a84ff]/90"
                data-testid="button-submit-request"
              >
                {requestMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Invio in corso...
                  </>
                ) : (
                  "Invia Richiesta"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
