import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, CalendarIcon, Trash2, Edit } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Absence, User } from "@shared/schema";
import { cn } from "@/lib/utils";

type AbsenceWithUser = Absence & {
  user: User;
};

const absenceSchema = z.object({
  userId: z.string().min(1, "Utente richiesto"),
  startDate: z.date({ required_error: "Data inizio richiesta" }),
  endDate: z.date({ required_error: "Data fine richiesta" }),
  type: z.enum(["permesso", "malattia", "ferie"], { required_error: "Tipo richiesto" }),
  notes: z.string().optional(),
}).refine((data) => data.endDate >= data.startDate, {
  message: "La data fine deve essere successiva o uguale alla data inizio",
  path: ["endDate"],
});

type AbsenceFormData = z.infer<typeof absenceSchema>;

export default function Absences() {
  const { toast } = useToast();
  const { user, isAuthenticated } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAbsence, setEditingAbsence] = useState<AbsenceWithUser | null>(null);

  const { data: absences, isLoading } = useQuery<AbsenceWithUser[]>({
    queryKey: ["/api/absences"],
    enabled: isAuthenticated,
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: isAuthenticated && user?.isAdmin,
  });

  const form = useForm<AbsenceFormData>({
    resolver: zodResolver(absenceSchema),
    defaultValues: {
      userId: user?.id || "",
      type: "ferie",
      notes: "",
    },
  });

  const createAbsenceMutation = useMutation({
    mutationFn: async (data: AbsenceFormData) => {
      return await apiRequest("POST", "/api/absences", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/absences"] });
      setIsDialogOpen(false);
      form.reset();
      setEditingAbsence(null);
      toast({
        title: "Successo",
        description: "Assenza creata con successo",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile creare l'assenza",
        variant: "destructive",
      });
    },
  });

  const updateAbsenceMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AbsenceFormData> }) => {
      return await apiRequest("PUT", `/api/absences/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/absences"] });
      setIsDialogOpen(false);
      form.reset();
      setEditingAbsence(null);
      toast({
        title: "Successo",
        description: "Assenza aggiornata con successo",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile aggiornare l'assenza",
        variant: "destructive",
      });
    },
  });

  const deleteAbsenceMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/absences/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/absences"] });
      toast({
        title: "Successo",
        description: "Assenza eliminata con successo",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Errore",
        description: error.message || "Impossibile eliminare l'assenza",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AbsenceFormData) => {
    if (editingAbsence) {
      updateAbsenceMutation.mutate({ id: editingAbsence.id, data });
    } else {
      createAbsenceMutation.mutate(data);
    }
  };

  const handleEdit = (absence: AbsenceWithUser) => {
    setEditingAbsence(absence);
    form.reset({
      userId: absence.userId,
      startDate: new Date(absence.startDate),
      endDate: new Date(absence.endDate),
      type: absence.type as "permesso" | "malattia" | "ferie",
      notes: absence.notes || "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Sei sicuro di voler eliminare questa assenza?")) {
      deleteAbsenceMutation.mutate(id);
    }
  };

  const getAbsenceTypeLabel = (type: string) => {
    switch (type) {
      case "permesso":
        return "Permesso/ROL";
      case "malattia":
        return "Malattia";
      case "ferie":
        return "Ferie";
      default:
        return type;
    }
  };

  const getAbsenceTypeBadgeColor = (type: string) => {
    switch (type) {
      case "permesso":
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400";
      case "malattia":
        return "bg-red-500/20 text-red-600 dark:text-red-400";
      case "ferie":
        return "bg-green-500/20 text-green-600 dark:text-green-400";
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400";
    }
  };

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6">
        <div className="mb-4 md:mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Assenze</h1>
            <p className="text-muted-foreground mt-1">
              Gestisci le assenze del team
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setEditingAbsence(null);
              form.reset({
                userId: user?.id || "",
                type: "ferie",
                notes: "",
              });
            }
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-absence">
                <Plus className="w-4 h-4 mr-2" />
                Aggiungi Assenza
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editingAbsence ? "Modifica Assenza" : "Nuova Assenza"}
                </DialogTitle>
                <DialogDescription>
                  {editingAbsence
                    ? "Modifica i dettagli dell'assenza"
                    : "Inserisci i dettagli della nuova assenza"}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {user?.isAdmin && (
                    <FormField
                      control={form.control}
                      name="userId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Utente</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-user">
                                <SelectValue placeholder="Seleziona utente" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {users?.map((u) => (
                                <SelectItem key={u.id} value={u.id}>
                                  {u.firstName} {u.lastName}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Data Inizio</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                                data-testid="input-start-date"
                              >
                                {field.value ? (
                                  format(field.value, "PPP", { locale: it })
                                ) : (
                                  <span>Seleziona data</span>
                                )}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Data Fine</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                                data-testid="input-end-date"
                              >
                                {field.value ? (
                                  format(field.value, "PPP", { locale: it })
                                ) : (
                                  <span>Seleziona data</span>
                                )}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-type">
                              <SelectValue placeholder="Seleziona tipo" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="permesso">Permesso/ROL</SelectItem>
                            <SelectItem value="malattia">Malattia</SelectItem>
                            <SelectItem value="ferie">Ferie</SelectItem>
                          </SelectContent>
                        </Select>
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
                            placeholder="Aggiungi eventuali note..."
                            {...field}
                            data-testid="input-notes"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <DialogFooter>
                    <Button
                      type="submit"
                      data-testid="button-submit-absence"
                      disabled={createAbsenceMutation.isPending || updateAbsenceMutation.isPending}
                    >
                      {createAbsenceMutation.isPending || updateAbsenceMutation.isPending
                        ? "Salvataggio..."
                        : editingAbsence
                        ? "Aggiorna"
                        : "Crea"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : absences && absences.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Elenco Assenze</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2 md:p-4">Utente</th>
                      <th className="text-left p-2 md:p-4">Tipo</th>
                      <th className="text-left p-2 md:p-4">Dal</th>
                      <th className="text-left p-2 md:p-4">Al</th>
                      <th className="text-left p-2 md:p-4">Note</th>
                      <th className="text-right p-2 md:p-4">Azioni</th>
                    </tr>
                  </thead>
                  <tbody>
                    {absences.map((absence) => (
                      <tr key={absence.id} className="border-b hover-elevate" data-testid={`absence-${absence.id}`}>
                        <td className="p-2 md:p-4">
                          {absence.user.firstName} {absence.user.lastName}
                        </td>
                        <td className="p-2 md:p-4">
                          <Badge className={getAbsenceTypeBadgeColor(absence.type)}>
                            {getAbsenceTypeLabel(absence.type)}
                          </Badge>
                        </td>
                        <td className="p-2 md:p-4">
                          {format(new Date(absence.startDate), "dd/MM/yyyy")}
                        </td>
                        <td className="p-2 md:p-4">
                          {format(new Date(absence.endDate), "dd/MM/yyyy")}
                        </td>
                        <td className="p-2 md:p-4 text-sm text-muted-foreground">
                          {absence.notes || "-"}
                        </td>
                        <td className="p-2 md:p-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {(user?.isAdmin || absence.userId === user?.id) && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEdit(absence)}
                                  data-testid={`button-edit-${absence.id}`}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDelete(absence.id)}
                                  data-testid={`button-delete-${absence.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-muted-foreground">Nessuna assenza registrata</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
