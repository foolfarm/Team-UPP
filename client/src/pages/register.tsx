import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";

type InvitationResponse = {
  email: string | null;
  isValid: boolean;
};

const registerSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type RegisterFormData = z.infer<typeof registerSchema>;

export default function Register() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string>("");
  
  useEffect(() => {
    const params = new URLSearchParams(search);
    const inviteToken = params.get("token");
    if (inviteToken) {
      setToken(inviteToken);
    } else {
      toast({
        variant: "destructive",
        title: "Invalid invitation",
        description: "No invitation token provided. Please use the invitation link you received.",
      });
      setLocation("/login");
    }
  }, [search]);

  const invitationQuery = useQuery<InvitationResponse>({
    queryKey: ["/api/auth/invite", token],
    enabled: !!token,
    retry: false,
  });

  const form = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterFormData) => {
      const response = await apiRequest("POST", "/api/auth/register", {
        username: data.username,
        password: data.password,
        firstName: data.firstName || null,
        lastName: data.lastName || null,
        inviteToken: token,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] });
      toast({
        title: "Account created!",
        description: "Welcome to FoolProject.",
      });
      setLocation("/");
    },
    onError: (error: any) => {
      const message = error.message || "Failed to create account";
      toast({
        variant: "destructive",
        title: "Registration failed",
        description: message,
      });
    },
  });

  const onSubmit = (data: RegisterFormData) => {
    registerMutation.mutate(data);
  };

  if (!token) {
    return null;
  }

  if (invitationQuery.isLoading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0a84ff] mx-auto mb-4" />
          <p className="text-white/60">Validating invitation...</p>
        </div>
      </div>
    );
  }

  if (invitationQuery.isError) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="bg-[#1a1a1a] rounded-3xl p-8 shadow-[0_8px_24px_rgba(0,0,0,0.5)] border border-white/[0.08] text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-500/10 mb-6">
              <AlertCircle className="h-8 w-8 text-red-400" />
            </div>
            <h2 className="text-2xl font-semibold text-white mb-3">Invalid Invitation</h2>
            <p className="text-base text-white/60 mb-8">
              This invitation link is invalid, expired, or has already been used.
            </p>
            <Button
              onClick={() => setLocation("/login")}
              data-testid="button-back-to-login"
              className="w-full h-14 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold"
            >
              Back to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Logo & Branding */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0a84ff] to-[#007aff] mb-6">
            <span className="text-3xl font-bold text-white">FP</span>
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-white mb-3">
            Create Account
          </h1>
          <p className="text-base text-white/60">
            Join FoolProject team workspace
          </p>
        </div>

        {/* Registration Card */}
        <div className="bg-[#1a1a1a] rounded-3xl p-8 shadow-[0_8px_24px_rgba(0,0,0,0.5)] border border-white/[0.08]">
          {/* Invitation Valid Badge */}
          {invitationQuery.data && (
            <div className="mb-6 p-4 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-green-400">Invitation valid</p>
                {invitationQuery.data.email && (
                  <p className="text-xs text-green-400/70 mt-1">
                    Invited as: {invitationQuery.data.email}
                  </p>
                )}
              </div>
            </div>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-white/90">Username *</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        data-testid="input-username"
                        placeholder="Choose a username"
                        className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                        autoComplete="username"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-white/90">First Name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          data-testid="input-firstname"
                          placeholder="First name"
                          className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                          autoComplete="given-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-white/90">Last Name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          data-testid="input-lastname"
                          placeholder="Last name"
                          className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                          autoComplete="family-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-white/90">Password *</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        data-testid="input-password"
                        type="password"
                        placeholder="Create a password"
                        className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                        autoComplete="new-password"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-white/90">Confirm Password *</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        data-testid="input-confirm-password"
                        type="password"
                        placeholder="Confirm your password"
                        className="h-12 rounded-xl bg-black/40 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[#0a84ff]/40 focus-visible:ring-2 focus-visible:border-[#0a84ff]"
                        autoComplete="new-password"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                data-testid="button-register"
                disabled={registerMutation.isPending}
                className="w-full h-14 rounded-xl bg-gradient-to-r from-[#0a84ff] to-[#007aff] hover:from-[#007aff] hover:to-[#0066cc] text-white font-semibold text-base shadow-lg shadow-[#0a84ff]/20 transition-all duration-200"
              >
                {registerMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  "Create Account"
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
                Already have an account?
              </span>
            </div>
          </div>

          {/* Login Link */}
          <div className="text-center">
            <button
              onClick={() => setLocation("/login")}
              data-testid="link-login"
              className="text-[#0a84ff] hover:text-[#007aff] font-medium transition-colors"
            >
              Sign in instead
            </button>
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
