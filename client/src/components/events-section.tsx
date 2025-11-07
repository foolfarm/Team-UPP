import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Calendar, MapPin, Repeat, Users, UserPlus, CalendarPlus } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateEventGoogleCalendarUrl } from "@/lib/googleCalendar";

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

type RegistrationFormData = {
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  eventId: string;
};

export default function EventsSection() {
  const { toast } = useToast();
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showRegistrationDialog, setShowRegistrationDialog] = useState(false);
  const [formData, setFormData] = useState<Omit<RegistrationFormData, "eventId">>({
    firstName: "",
    lastName: "",
    role: "",
    email: "",
  });

  const { data: events } = useQuery<Event[]>({
    queryKey: ["/api/events"],
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegistrationFormData) => {
      const response = await apiRequest("POST", "/api/registrations", data);
      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events", variables.eventId, "registrations"] });
      setFormData({ firstName: "", lastName: "", role: "", email: "" });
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

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEvent) {
      registerMutation.mutate({
        ...formData,
        eventId: selectedEvent.id,
      });
    }
  };

  const upcomingEvents = events?.filter(event => new Date(event.eventDate) >= new Date()) || [];

  if (!upcomingEvents.length) {
    return null;
  }

  return (
    <>
      <section className="mb-12" data-testid="events-section">
        <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2">
          <Calendar className="w-6 h-6 text-primary" />
          Eventi Prossimi
          <Badge variant="secondary" className="ml-2">{upcomingEvents.length}</Badge>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {upcomingEvents.map((event) => (
            <Card 
              key={event.id} 
              className="group relative overflow-hidden rounded-2xl border-card-border bg-card hover-elevate transition-all duration-200"
              data-testid={`event-card-${event.id}`}
            >
              <CardHeader className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-lg">{event.title}</h3>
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
                    Aggiungi a Google Calendar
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
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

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
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
                data-testid="input-registration-firstname"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Cognome</label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
                data-testid="input-registration-lastname"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Ruolo</label>
              <input
                type="text"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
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
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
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
    </>
  );
}
