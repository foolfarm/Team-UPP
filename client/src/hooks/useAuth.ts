import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, getQueryFn } from "@/lib/queryClient";

export type User = {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  isAdmin: boolean;
};

export function useAuth() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  // Query user session
  const { data: user, isLoading, error } = useQuery<User | null>({
    queryKey: ["/api/auth/session"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      console.log("[useAuth] Starting logout...");
      try {
        const response = await apiRequest("POST", "/api/auth/logout", undefined);
        console.log("[useAuth] Logout response:", response.status);
        return response;
      } catch (error) {
        console.error("[useAuth] Logout error:", error);
        throw error;
      }
    },
    onSuccess: async () => {
      console.log("[useAuth] Logout successful, clearing session...");
      queryClient.setQueryData(["/api/auth/session"], null);
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] });
      console.log("[useAuth] Redirecting to login...");
      setLocation("/login");
    },
    onError: (error) => {
      console.error("[useAuth] Logout mutation error:", error);
      // Force redirect to login even if logout failed
      queryClient.setQueryData(["/api/auth/session"], null);
      setLocation("/login");
    },
  });

  const isAuthenticated = !!user && !error;
  const isAdmin = user?.isAdmin || false;

  return {
    user,
    isAuthenticated,
    isAdmin,
    isLoading,
    logout: () => logoutMutation.mutate(),
    isLoggingOut: logoutMutation.isPending,
  };
}
