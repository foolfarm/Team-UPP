import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, Clock, MapPin, CalendarDays } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { Event } from "@shared/schema";

export function UpcomingEventsPanel() {
  const { data: events, isLoading } = useQuery<Event[]>({
    queryKey: ["/api/events"],
  });

  const now = new Date();
  const upcomingEvents = events
    ?.filter(event => new Date(event.eventDate) >= now)
    .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime())
    .slice(0, 3) || [];

  return (
    <Card data-testid="card-upcoming-events-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg">Prossimi Eventi</CardTitle>
        </div>
        <Link href="/events" data-testid="link-view-all-events">
          <Button variant="ghost" size="sm" data-testid="button-view-all-events">
            Vedi tutti
          </Button>
        </Link>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : upcomingEvents.length > 0 ? (
          <div className="space-y-3">
            {upcomingEvents.map((event) => (
              <Link key={event.id} href={`/events#event-${event.id}`} data-testid={`link-event-${event.id}`}>
                <div
                  className="p-3 border border-border rounded-lg hover-elevate cursor-pointer transition-all"
                  data-testid={`card-event-${event.id}`}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <div className="p-1.5 rounded bg-primary/10 shrink-0">
                      <Calendar className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm line-clamp-2" data-testid={`event-title-${event.id}`}>
                        {event.title}
                      </h4>
                    </div>
                  </div>
                  
                  <div className="space-y-1.5 ml-8">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Clock className="w-3 h-3 text-muted-foreground shrink-0" />
                      <span className="text-muted-foreground line-clamp-1">
                        {format(new Date(event.eventDate), "d MMM 'alle' HH:mm", { locale: it })}
                      </span>
                    </div>
                    
                    {event.location && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
                        <span className="text-muted-foreground line-clamp-1">
                          {event.location}
                        </span>
                      </div>
                    )}
                    
                    {event.isRecurring && event.recurrencePattern && (
                      <Badge variant="secondary" className="text-[10px] md:text-xs mt-1">
                        Ricorrente
                      </Badge>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Calendar className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-sm text-muted-foreground mb-2">
              Nessun evento in programma
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
