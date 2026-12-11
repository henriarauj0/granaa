"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { ConfigMissing } from "@/components/config-missing";
import { LoadingScreen } from "@/components/loading-screen";
import { supabaseConfigured } from "@/lib/supabase";

export default function Home() {
  const { session, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && supabaseConfigured) router.replace(session ? "/inicio" : "/entrar");
  }, [loading, session, router]);

  if (!supabaseConfigured) return <ConfigMissing />;
  return <LoadingScreen />;
}
