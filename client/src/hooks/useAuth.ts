import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, getQueryFn } from "@/lib/queryClient";

export type User = {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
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
      await apiRequest("POST", "/api/auth/logout", undefined);
    },
    onSuccess: async () => {
      queryClient.setQueryData(["/api/auth/session"], null);
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] });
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
