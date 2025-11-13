import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Trophy, Medal, Award, Flame, Clock, Users, Gift, ChevronDown, ChevronUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

type BadgeType = {
  type: "puntuale" | "fulmineo" | "team_hero";
  name: string;
  description: string;
  threshold: number;
  progress: number;
  isUnlocked: boolean;
};

type LeaderboardUser = {
  userId: string;
  username: string;
  firstName: string | null;
  lastName: string | null;
  totalPoints: number;
  taskCount: number;
  averagePoints: number;
  badges: BadgeType[];
};

const MEDAL_ICONS = {
  1: Trophy,
  2: Medal,
  3: Award,
};

const MEDAL_COLORS = {
  1: "text-[#ffd60a]",
  2: "text-white/70",
  3: "text-[#ff9500]",
};

const BADGE_ICONS = {
  puntuale: Clock,
  fulmineo: Flame,
  team_hero: Users,
};

const BADGE_COLORS = {
  puntuale: "bg-[#32d74b]/10 text-[#32d74b] border-[#32d74b]/30",
  fulmineo: "bg-[#ff9500]/10 text-[#ff9500] border-[#ff9500]/30",
  team_hero: "bg-[#0a84ff]/10 text-[#0a84ff] border-[#0a84ff]/30",
};

export function GamificationLeaderboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showGiftCardForm, setShowGiftCardForm] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");

  const { data: leaderboard, isLoading } = useQuery<LeaderboardUser[]>({
    queryKey: ["/api/gamification/monthly-leaderboard"],
  });

  const giftCardMutation = useMutation({
    mutationFn: async (message: string) => {
      return await apiRequest("POST", "/api/gamification/request-gift-card", {
        requestMessage: message,
      });
    },
    onSuccess: () => {
      toast({
        title: "Richiesta inviata",
        description: "La tua richiesta per la gift card è stata inviata con successo!",
      });
      setShowGiftCardForm(false);
      setRequestMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/gamification/monthly-leaderboard"] });
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error.message || "Errore durante l'invio della richiesta",
        variant: "destructive",
      });
    },
  });

  const handleSubmitGiftCardRequest = () => {
    if (!requestMessage.trim()) {
      toast({
        title: "Messaggio richiesto",
        description: "Inserisci un messaggio per la richiesta",
        variant: "destructive",
      });
      return;
    }
    giftCardMutation.mutate(requestMessage);
  };

  const isWinner = user && leaderboard && leaderboard.length > 0 && leaderboard[0].userId === user.id;

  if (isLoading) {
    return (
      <Card className="rounded-2xl sm:rounded-3xl border-white/[0.08] bg-gradient-to-br from-[#1a1a1a] to-[#111111] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
        <CardHeader className="border-b border-white/[0.08] p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#ffd60a]" />
            <h2 className="text-lg sm:text-xl font-bold text-white/95">Top Tasker</h2>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="w-10 h-10 rounded-full bg-white/5" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32 bg-white/5" />
                <Skeleton className="h-3 w-20 bg-white/5" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!leaderboard || leaderboard.length === 0) {
    return (
      <Card className="rounded-2xl sm:rounded-3xl border-white/[0.08] bg-gradient-to-br from-[#1a1a1a] to-[#111111] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
        <CardHeader className="border-b border-white/[0.08] p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#ffd60a]" />
            <h2 className="text-lg sm:text-xl font-bold text-white/95">Top Tasker</h2>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <p className="text-sm text-white/50 text-center">Nessun dato disponibile</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl sm:rounded-3xl border-white/[0.08] bg-gradient-to-br from-[#1a1a1a] to-[#111111] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
      <CardHeader className="border-b border-white/[0.08] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#ffd60a]" />
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white/95">Top Tasker</h2>
              <p className="text-xs text-white/50 mt-0.5">Classifica mensile</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#ffd60a]/10 border border-[#ffd60a]/30 w-fit">
            <Gift className="w-4 h-4 text-[#ffd60a]" />
            <span className="text-xs font-medium text-[#ffd60a]">Premio: Amazon 30€</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 space-y-3" data-testid="leaderboard-content">
        {leaderboard.map((user, index) => {
          const rank = index + 1;
          const MedalIcon = MEDAL_ICONS[rank as keyof typeof MEDAL_ICONS];
          const medalColor = MEDAL_COLORS[rank as keyof typeof MEDAL_COLORS];
          const displayName = user.username || `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Utente";
          const unlockedBadges = user.badges?.filter(b => b.isUnlocked) || [];

          return (
            <div
              key={user.userId}
              className="flex items-start gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/[0.03] border border-white/[0.06] hover-elevate transition-all"
              data-testid={`leaderboard-user-${rank}`}
            >
              <div className="flex flex-col items-center gap-1 min-w-[40px]">
                {MedalIcon ? (
                  <>
                    <MedalIcon className={`w-6 h-6 sm:w-7 sm:h-7 ${medalColor}`} />
                    <span className="text-xs font-bold text-white/70">#{rank}</span>
                  </>
                ) : (
                  <span className="text-xl font-bold text-white/70">#{rank}</span>
                )}
              </div>

              <Avatar className="w-10 h-10 sm:w-12 sm:h-12 border-2 border-white/10">
                <AvatarImage src={undefined} />
                <AvatarFallback className="bg-[#0a84ff]/20 text-[#0a84ff] text-sm font-bold">
                  {displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm sm:text-base font-bold text-white/95 truncate" data-testid={`leaderboard-username-${rank}`}>
                      {displayName}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-xs px-2 py-0.5 bg-[#ffd60a]/10 text-[#ffd60a] border-[#ffd60a]/30">
                        {user.totalPoints} pts
                      </Badge>
                      <span className="text-xs text-white/50">
                        {user.taskCount} task
                      </span>
                    </div>
                  </div>
                </div>

                {unlockedBadges.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {unlockedBadges.map((badge) => {
                      const BadgeIcon = BADGE_ICONS[badge.type as keyof typeof BADGE_ICONS];
                      const badgeColor = BADGE_COLORS[badge.type as keyof typeof BADGE_COLORS];
                      return (
                        <Badge
                          key={badge.type}
                          variant="outline"
                          className={`text-xs px-2 py-0.5 ${badgeColor}`}
                          data-testid={`badge-${badge.type}-${rank}`}
                        >
                          <BadgeIcon className="w-3 h-3 mr-1" />
                          {badge.name}
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isWinner && (
          <div className="mt-4 p-4 rounded-xl bg-[#ffd60a]/5 border border-[#ffd60a]/20" data-testid="gift-card-request-section">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#ffd60a]" />
                <h3 className="text-sm font-bold text-white/95">Richiedi Gift Card</h3>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowGiftCardForm(!showGiftCardForm)}
                className="text-white/70 hover:text-white"
                data-testid="button-toggle-gift-card-form"
              >
                {showGiftCardForm ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </div>

            {showGiftCardForm && (
              <div className="space-y-3 mt-3">
                <div>
                  <label className="text-xs text-white/70 mb-2 block">
                    Messaggio per l'admin (richiesto)
                  </label>
                  <Textarea
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    placeholder="Inserisci un messaggio per richiedere la gift card..."
                    className="resize-none min-h-[80px] bg-white/[0.03] border-white/10 text-white placeholder:text-white/40"
                    data-testid="input-gift-card-message"
                  />
                </div>
                <Button
                  onClick={handleSubmitGiftCardRequest}
                  disabled={giftCardMutation.isPending || !requestMessage.trim()}
                  className="w-full bg-[#ffd60a] text-black hover:bg-[#ffd60a]/90"
                  data-testid="button-submit-gift-card-request"
                >
                  {giftCardMutation.isPending ? "Invio in corso..." : "Invia Richiesta"}
                </Button>
                <p className="text-xs text-white/50 text-center">
                  L'admin riceverà una notifica email con la tua richiesta
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
