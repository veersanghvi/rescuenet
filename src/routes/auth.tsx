import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Siren, Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Rescuenet" },
      { name: "description", content: "Sign in as a volunteer or admin to help coordinate rescues." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);

  const signIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(fd.get("email")),
      password: String(fd.get("password")),
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Welcome back");
    nav({ to: "/dashboard" });
  };

  const signUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: String(fd.get("email")),
      password: String(fd.get("password")),
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: String(fd.get("name") || "") },
      },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Account created — check your inbox to confirm");
  };

  const google = async () => {
    setLoading(true);
    const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (res.error) { setLoading(false); return toast.error(res.error.message); }
    if (res.redirected) return;
    nav({ to: "/dashboard" });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="text-center">
        <span className="inline-grid h-12 w-12 place-items-center rounded-md bg-primary text-primary-foreground">
          <Siren className="h-6 w-6" />
        </span>
        <h1 className="mt-4 font-display text-3xl">Volunteer & admin sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Public reports don't need an account — you can{" "}
          <Link to="/report" className="text-primary hover:underline">report a rescue</Link> directly.
        </p>
      </div>

      <div className="mt-8 rounded-xl border border-border bg-card p-6">
        <Button variant="outline" className="w-full" onClick={google} disabled={loading}>
          Continue with Google
        </Button>
        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-border" /> OR <div className="h-px flex-1 bg-border" />
        </div>

        <Tabs defaultValue="signin">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>
          <TabsContent value="signin">
            <form onSubmit={signIn} className="mt-4 space-y-3">
              <div><Label htmlFor="email">Email</Label><Input id="email" type="email" name="email" required className="mt-2" /></div>
              <div><Label htmlFor="password">Password</Label><Input id="password" type="password" name="password" required className="mt-2" /></div>
              <Button type="submit" className="w-full bg-primary text-primary-foreground" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Sign in
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="signup">
            <form onSubmit={signUp} className="mt-4 space-y-3">
              <div><Label htmlFor="name">Name</Label><Input id="name" name="name" className="mt-2" /></div>
              <div><Label htmlFor="email2">Email</Label><Input id="email2" type="email" name="email" required className="mt-2" /></div>
              <div><Label htmlFor="password2">Password</Label><Input id="password2" type="password" name="password" minLength={6} required className="mt-2" /></div>
              <Button type="submit" className="w-full bg-primary text-primary-foreground" disabled={loading}>Create account</Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
