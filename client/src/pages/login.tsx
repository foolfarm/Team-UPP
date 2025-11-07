import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>("");

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (data: LoginFormData) => {
      const response = await apiRequest("POST", "/api/auth/login", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] });
      toast({
        title: "Bentornato!",
        description: "Login effettuato con successo.",
      });
      setLocation("/dashboard");
    },
    onError: (error: any) => {
      const message = error.message || "Invalid username or password";
      setError(message);
      toast({
        variant: "destructive",
        title: "Login failed",
        description: message,
      });
    },
  });

  const onSubmit = (data: LoginFormData) => {
    setError("");
    loginMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Logo & Branding */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0a84ff] to-[#007aff] mb-6">
            <span className="text-3xl font-bold text-white">TU</span>
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-white mb-3">
            TeamUpp
          </h1>
          <p className="text-base text-white/60">
            Sistema di Project Planning FoolFarm
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-[#1a1a1a] rounded-3xl p-8 shadow-[0_8px_24px_rgba(0,0,0,0.5)] border border-white/[0.08]">
          <h2 className="text-2xl font-semibold text-white mb-8">Sign In</h2>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-white/90">Username</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        data-testid="input-username"
                        placeholder="Enter your username"
                        className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                        autoComplete="username"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-white/90">Password</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        data-testid="input-password"
                        type="password"
                        placeholder="Enter your password"
                        className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                        autoComplete="current-password"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {error && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              )}

              <Button
                type="submit"
                data-testid="button-login"
                disabled={loginMutation.isPending}
                className="w-full h-14 rounded-xl bg-gradient-to-r from-[#0a84ff] to-[#007aff] hover:from-[#007aff] hover:to-[#0066cc] text-white font-semibold text-base shadow-lg shadow-[#0a84ff]/20 transition-all duration-200"
              >
                {loginMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          </Form>

          {/* Divider */}
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#1a1a1a] px-3 text-white/40 tracking-wider font-medium">
                New here?
              </span>
            </div>
          </div>

          {/* Register Link */}
          <div className="text-center">
            <p className="text-sm text-white/60">
              Have an invitation link?{" "}
              <button
                onClick={() => setLocation("/register")}
                data-testid="link-register"
                className="text-[#0a84ff] hover:text-[#007aff] font-medium transition-colors"
              >
                Create account
              </button>
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-xs text-white/40 tracking-wide">
            &copy; {new Date().getFullYear()} Foolfarm. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
