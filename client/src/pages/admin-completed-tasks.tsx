import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { AdminCompletedTasks } from "@/components/admin-completed-tasks";

export default function AdminCompletedTasksPage() {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !user?.isAdmin) {
      setLocation("/");
    }
  }, [user, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-white/70">Caricamento...</div>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return null;
  }

  return <AdminCompletedTasks />;
}
