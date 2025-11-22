import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Plus, Calendar, MapPin, Repeat, Trash2, Users, CalendarPlus, UserPlus, Edit } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { generateEventGoogleCalendarUrl } from "@/lib/googleCalendar";
import { useAuth } from "@/hooks/useAuth";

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
  registrations: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
    email: string;
    eventId: string;
    registeredAt: Date;
  }[];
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

type RegistrationFormData = {
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  eventId: string;
};

export default function EventsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showRegistrationDialog, setShowRegistrationDialog] = useState(false);
  
  const [eventFormData, setEventFormData] = useState<EventFormData>({
    title: "",
    description: "",
    eventDate: "",
    location: "",
    isRecurring: false,
    recurrencePattern: "weekly",
    recurrenceEndDate: "",
  });

  const [registrationFormData, setRegistrationFormData] = useState<Omit<RegistrationFormData, "eventId">>({
    firstName: "",
    lastName: "",
    role: "",
    email: "",
  });

  const { data: events, isLoading } = useQuery<Event[]>({
    queryKey: ["/api/events"],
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
      resetEventForm();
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
      resetEventForm();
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

  const registerMutation = useMutation({
    mutationFn: async (data: RegistrationFormData) => {
      const response = await apiRequest("POST", "/api/registrations", data);
      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      setRegistrationFormData({ firstName: "", lastName: "", role: "", email: "" });
      setShowRegistrationDialog(false);
      setSelectedEvent(null);
      toast({
        title: "Registrazione completata",
        description: "Ti sei registrato con successo all'evento",
      });
    },
    onError: () => {
      toast({
        title: "Errore",
        description: "Impossibile completare la registrazione",
        variant: "destructive",
      });
    },
  });

  const resetEventForm = () => {
    setEventFormData({
      title: "",
      description: "",
      eventDate: "",
      location: "",
      isRecurring: false,
      recurrencePattern: "weekly",
      recurrenceEndDate: "",
    });
  };

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event);
    setEventFormData({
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

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingEvent) {
      updateEventMutation.mutate({ id: editingEvent.id, data: eventFormData });
    } else {
      createEventMutation.mutate(eventFormData);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEvent) {
      registerMutation.mutate({
        ...registrationFormData,
        eventId: selectedEvent.id,
      });
    }
  };

  const sortedEvents = events?.sort((a, b) => 
    new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()
  ) || [];

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Calendar className="w-8 h-8 text-primary" />
              Eventi
            </h1>
            <p className="text-muted-foreground mt-2">
              Gestisci e visualizza tutti gli eventi del team
            </p>
          </div>
          <Button
            onClick={() => {
              resetEventForm();
              setEditingEvent(null);
              setShowEventForm(true);
            }}
            data-testid="button-create-event"
          >
            <Plus className="w-4 h-4 mr-2" />
            Crea Evento
          </Button>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Caricamento eventi...</p>
          </div>
        ) : sortedEvents.length === 0 ? (
          <Card className="p-12 text-center">
            <Calendar className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessun evento</h3>
            <p className="text-muted-foreground mb-6">
              Inizia creando il tuo primo evento
            </p>
            <Button
              onClick={() => {
                resetEventForm();
                setEditingEvent(null);
                setShowEventForm(true);
              }}
              data-testid="button-create-first-event"
            >
              <Plus className="w-4 h-4 mr-2" />
              Crea Primo Evento
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedEvents.map((event) => {
              const isPastEvent = new Date(event.eventDate) < new Date();
              
              return (
                <Card 
                  key={event.id}
                  id={`event-${event.id}`}
                  className={`group relative overflow-hidden rounded-2xl border-card-border bg-card hover-elevate transition-all duration-200 ${
                    isPastEvent ? 'opacity-60' : ''
                  }`}
                  data-testid={`event-card-${event.id}`}
                >
                  <CardHeader className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg">{event.title}</h3>
                        {isPastEvent && (
                          <Badge variant="secondary" className="mt-1">Passato</Badge>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleEditEvent(event)}
                          data-testid={`button-edit-event-${event.id}`}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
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
                    
                    {event.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {event.description}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="flex flex-col gap-2 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-4 h-4 flex-shrink-0" />
                        <span>{format(new Date(event.eventDate), "EEEE d MMMM yyyy 'alle' HH:mm", { locale: it })}</span>
                      </div>
                      
                      {event.location && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4 flex-shrink-0" />
                          <span>{event.location}</span>
                        </div>
                      )}
                      
                      {event.isRecurring && event.recurrencePattern && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Repeat className="w-4 h-4 flex-shrink-0" />
                          <span className="capitalize">{event.recurrencePattern}</span>
                        </div>
                      )}
                    </div>

                    {!isPastEvent && (
                      <div className="flex flex-col gap-3 mt-4">
                        <Button
                          variant="outline"
                          className="w-full bg-primary/10 border-primary/30 text-primary hover:bg-primary/20 hover:text-primary"
                          onClick={() => {
                            const url = generateEventGoogleCalendarUrl({
                              title: event.title,
                              description: event.description || undefined,
                              eventDate: event.eventDate,
                              location: event.location || undefined,
                            });
                            window.open(url, '_blank');
                          }}
                          data-testid={`button-add-event-to-calendar-${event.id}`}
                        >
                          <CalendarPlus className="w-4 h-4 mr-2" />
                          Aggiungi a Calendar
                        </Button>

                        {event.registrations && event.registrations.length > 0 ? (
                          <div className="space-y-2" data-testid={`event-participants-${event.id}`}>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 text-sm font-medium">
                                <Users className="w-4 h-4" />
                                <span>Partecipanti ({event.registrations.length})</span>
                              </div>
                            </div>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {event.registrations.map((registration) => (
                                <div
                                  key={registration.id}
                                  className="text-sm text-muted-foreground py-1 px-2 bg-muted/50 rounded"
                                  data-testid={`participant-${registration.id}`}
                                >
                                  {registration.firstName} {registration.lastName}
                                  <span className="text-xs ml-2">({registration.role})</span>
                                </div>
                              ))}
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full"
                              onClick={() => {
                                setSelectedEvent(event);
                                setShowRegistrationDialog(true);
                              }}
                              data-testid={`button-add-registration-${event.id}`}
                            >
                              <UserPlus className="w-4 h-4 mr-2" />
                              Aggiungi Registrazione
                            </Button>
                          </div>
                        ) : (
                          <Button
                            className="w-full"
                            onClick={() => {
                              setSelectedEvent(event);
                              setShowRegistrationDialog(true);
                            }}
                            data-testid={`button-register-event-${event.id}`}
                          >
                            <UserPlus className="w-4 h-4 mr-2" />
                            Registrati
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Event Form Dialog */}
        <Dialog open={showEventForm} onOpenChange={setShowEventForm}>
          <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingEvent ? "Modifica Evento" : "Crea Nuovo Evento"}</DialogTitle>
              <DialogDescription>
                {editingEvent ? "Aggiorna i dettagli dell'evento" : "Crea un nuovo evento visibile a tutto il team"}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmitEvent} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Titolo</label>
                <input
                  type="text"
                  value={eventFormData.title}
                  onChange={(e) => setEventFormData({ ...eventFormData, title: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-event-title"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Descrizione</label>
                <textarea
                  value={eventFormData.description}
                  onChange={(e) => setEventFormData({ ...eventFormData, description: e.target.value })}
                  className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  data-testid="input-event-description"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Data e Ora</label>
                <input
                  type="datetime-local"
                  value={eventFormData.eventDate}
                  onChange={(e) => setEventFormData({ ...eventFormData, eventDate: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-event-date"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Luogo</label>
                <input
                  type="text"
                  value={eventFormData.location}
                  onChange={(e) => setEventFormData({ ...eventFormData, location: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  data-testid="input-event-location"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={eventFormData.isRecurring}
                    onCheckedChange={(checked) => 
                      setEventFormData({ ...eventFormData, isRecurring: checked === true })
                    }
                    id="recurring"
                    data-testid="checkbox-event-recurring"
                  />
                  <label htmlFor="recurring" className="text-sm font-medium cursor-pointer">
                    Evento ricorrente
                  </label>
                </div>

                {eventFormData.isRecurring && (
                  <div className="space-y-3 pl-6">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Ricorrenza</label>
                      <Select
                        value={eventFormData.recurrencePattern}
                        onValueChange={(value) => setEventFormData({ ...eventFormData, recurrencePattern: value })}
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
                        value={eventFormData.recurrenceEndDate}
                        onChange={(e) => setEventFormData({ ...eventFormData, recurrenceEndDate: e.target.value })}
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
                    resetEventForm();
                  }}
                  data-testid="button-cancel-event"
                >
                  Annulla
                </Button>
                <Button
                  type="submit"
                  disabled={createEventMutation.isPending || updateEventMutation.isPending}
                  className="flex-1"
                  data-testid="button-save-event"
                >
                  {editingEvent ? "Aggiorna" : "Crea"} Evento
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Registration Dialog */}
        <Dialog open={showRegistrationDialog} onOpenChange={setShowRegistrationDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Registrati all'evento</DialogTitle>
              <DialogDescription>
                {selectedEvent?.title}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Nome</label>
                <input
                  type="text"
                  value={registrationFormData.firstName}
                  onChange={(e) => setRegistrationFormData({ ...registrationFormData, firstName: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-registration-firstname"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Cognome</label>
                <input
                  type="text"
                  value={registrationFormData.lastName}
                  onChange={(e) => setRegistrationFormData({ ...registrationFormData, lastName: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-registration-lastname"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Ruolo</label>
                <input
                  type="text"
                  value={registrationFormData.role}
                  onChange={(e) => setRegistrationFormData({ ...registrationFormData, role: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  placeholder="Es. Sviluppatore, Designer, Manager"
                  data-testid="input-registration-role"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <input
                  type="email"
                  value={registrationFormData.email}
                  onChange={(e) => setRegistrationFormData({ ...registrationFormData, email: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  required
                  data-testid="input-registration-email"
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowRegistrationDialog(false);
                    setSelectedEvent(null);
                  }}
                  data-testid="button-cancel-registration"
                >
                  Annulla
                </Button>
                <Button
                  type="submit"
                  disabled={registerMutation.isPending}
                  className="flex-1"
                  data-testid="button-submit-registration"
                >
                  Registrati
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
