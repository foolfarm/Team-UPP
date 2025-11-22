import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Plus, Calendar, MapPin, Repeat, Trash2, Users } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

type Event = {
  id: string;
  title: string;
  description: string | null;
  eventDate: Date;
  location: string | null;
  isRecurring: boolean;
  recurrencePattern: string | null;
  recurrenceEndDate: Date | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
};

type Registration = {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  eventId: string;
  registeredAt: Date;
};

type EventFormData = {
  title: string;
  description: string;
  eventDate: string;
  location: string;
  isRecurring: boolean;
  recurrencePattern: string;
  recurrenceEndDate: string;
};

export default function AdminEventsDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [formData, setFormData] = useState<EventFormData>({
    title: "",
    description: "",
    eventDate: "",
    location: "",
    isRecurring: false,
    recurrencePattern: "weekly",
    recurrenceEndDate: "",
  });

  const { data: events } = useQuery<Event[]>({
    queryKey: ["/api/events"],
  });

  const { data: registrations } = useQuery<Registration[]>({
    queryKey: ["/api/events", selectedEventId, "registrations"],
    queryFn: async () => {
      if (!selectedEventId) return [];
      const response = await fetch(`/api/events/${selectedEventId}/registrations`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch registrations");
      return response.json();
    },
    enabled: !!selectedEventId,
  });

  const createEventMutation = useMutation({
    mutationFn: async (data: Partial<EventFormData>) => {
      const response = await apiRequest("POST", "/api/events", {
        ...data,
        eventDate: data.eventDate ? new Date(data.eventDate).toISOString() : null,
        recurrenceEndDate: data.recurrenceEndDate ? new Date(data.recurrenceEndDate).toISOString() : null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      resetForm();
      setShowEventForm(false);
      toast({
        title: "Evento creato",
        description: "L'evento è stato creato con successo",
      });
    },
    onError: () => {
      toast({
        title: "Errore",
        description: "Impossibile creare l'evento",
        variant: "destructive",
      });
    },
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<EventFormData> }) => {
      const response = await apiRequest("PUT", `/api/events/${id}`, {
        ...data,
        eventDate: data.eventDate ? new Date(data.eventDate).toISOString() : undefined,
        recurrenceEndDate: data.recurrenceEndDate ? new Date(data.recurrenceEndDate).toISOString() : undefined,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      resetForm();
      setEditingEvent(null);
      setShowEventForm(false);
      toast({
        title: "Evento aggiornato",
        description: "L'evento è stato aggiornato con successo",
      });
    },
    onError: () => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare l'evento",
        variant: "destructive",
      });
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/events/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({
        title: "Evento eliminato",
        description: "L'evento è stato eliminato con successo",
      });
    },
    onError: () => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare l'evento",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      eventDate: "",
      location: "",
      isRecurring: false,
      recurrencePattern: "weekly",
      recurrenceEndDate: "",
    });
  };

  const handleEdit = (event: Event) => {
    setEditingEvent(event);
    setFormData({
      title: event.title,
      description: event.description || "",
      eventDate: format(new Date(event.eventDate), "yyyy-MM-dd'T'HH:mm"),
      location: event.location || "",
      isRecurring: event.isRecurring,
      recurrencePattern: event.recurrencePattern || "weekly",
      recurrenceEndDate: event.recurrenceEndDate ? format(new Date(event.recurrenceEndDate), "yyyy-MM-dd'T'HH:mm") : "",
    });
    setShowEventForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingEvent) {
      updateEventMutation.mutate({ id: editingEvent.id, data: formData });
    } else {
      createEventMutation.mutate(formData);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-admin-events" className="h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm">
          <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">Gestisci </span>Eventi
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gestione Eventi</DialogTitle>
          <DialogDescription>
            Crea e gestisci eventi visibili nella homepage
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!showEventForm ? (
            <>
              <Button
                onClick={() => {
                  resetForm();
                  setEditingEvent(null);
                  setShowEventForm(true);
                }}
                className="w-full"
                data-testid="button-create-event"
              >
                <Plus className="w-4 h-4 mr-2" />
                Crea Nuovo Evento
              </Button>

              <div className="space-y-3">
                <h3 className="text-sm font-medium">Eventi</h3>
                {events && events.length > 0 ? (
                  <div className="space-y-3">
                    {events.map((event) => (
                      <Card key={event.id} className="p-4" data-testid={`event-card-${event.id}`}>
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium">{event.title}</h4>
                              {event.description && (
                                <p className="text-sm text-muted-foreground mt-1">{event.description}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedEventId(selectedEventId === event.id ? null : event.id)}
                                data-testid={`button-view-registrations-${event.id}`}
                              >
                                <Users className="w-4 h-4 mr-2" />
                                Iscritti
                              </Button>
                            </div>
                          </div>

                          {selectedEventId === event.id && registrations && (
                            <div className="mt-3 p-3 rounded-md bg-muted/50">
                              <h5 className="text-sm font-medium mb-2">Iscritti ({registrations.length})</h5>
                              {registrations.length > 0 ? (
                                <div className="space-y-2">
                                  {registrations.map((reg) => (
                                    <div key={reg.id} className="text-xs text-muted-foreground">
                                      {reg.firstName} {reg.lastName} - {reg.role} ({reg.email})
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground">Nessun iscritto</p>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {format(new Date(event.eventDate), "d MMM yyyy 'alle' HH:mm", { locale: it })}
                            </div>
                            {event.location && (
                              <div className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {event.location}
                              </div>
                            )}
                            {event.isRecurring && (
                              <div className="flex items-center gap-1">
                                <Repeat className="w-3 h-3" />
                                {event.recurrencePattern}
                              </div>
                            )}
                          </div>

                          <div className="flex gap-2 pt-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEdit(event)}
                              data-testid={`button-edit-event-${event.id}`}
                            >
                              Modifica
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                if (confirm("Sei sicuro di voler eliminare questo evento?")) {
                                  deleteEventMutation.mutate(event.id);
                                }
                              }}
                              data-testid={`button-delete-event-${event.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nessun evento creato
                  </p>
                )}
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Titolo</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-event-title"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Descrizione</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  data-testid="input-event-description"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Data e Ora</label>
                <input
                  type="datetime-local"
                  value={formData.eventDate}
                  onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-event-date"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Luogo</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  data-testid="input-event-location"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={formData.isRecurring}
                    onCheckedChange={(checked) => 
                      setFormData({ ...formData, isRecurring: checked === true })
                    }
                    id="recurring"
                    data-testid="checkbox-event-recurring"
                  />
                  <label htmlFor="recurring" className="text-sm font-medium cursor-pointer">
                    Evento ricorrente
                  </label>
                </div>

                {formData.isRecurring && (
                  <div className="space-y-3 pl-6">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Ricorrenza</label>
                      <Select
                        value={formData.recurrencePattern}
                        onValueChange={(value) => setFormData({ ...formData, recurrencePattern: value })}
                      >
                        <SelectTrigger data-testid="select-recurrence-pattern">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">Giornaliero</SelectItem>
                          <SelectItem value="weekly">Settimanale</SelectItem>
                          <SelectItem value="monthly">Mensile</SelectItem>
                          <SelectItem value="yearly">Annuale</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Fine ricorrenza</label>
                      <input
                        type="datetime-local"
                        value={formData.recurrenceEndDate}
                        onChange={(e) => setFormData({ ...formData, recurrenceEndDate: e.target.value })}
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        data-testid="input-recurrence-end-date"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowEventForm(false);
                    setEditingEvent(null);
                    resetForm();
                  }}
                  data-testid="button-cancel-event"
                >
                  Annulla
                </Button>
                <Button
                  type="submit"
                  disabled={createEventMutation.isPending || updateEventMutation.isPending}
                  data-testid="button-save-event"
                >
                  {editingEvent ? "Aggiorna" : "Crea"} Evento
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
