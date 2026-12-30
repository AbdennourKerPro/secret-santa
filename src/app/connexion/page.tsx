import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { accountsEnabled, safeReturn } from "@/lib/account/config";
import { currentAccount } from "@/lib/account/session";
import { LoginFallback, LoginPanel } from "../compte/LoginPanel";

export const metadata = { title: "Connexion", robots: { index: false } };

type Search = Promise<{ next?: string | string[] }>;

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return <Suspense fallback={<LoginFallback />}>
    <LoginContent searchParams={searchParams} />
  </Suspense>;
}

async function LoginContent({ searchParams }: { searchParams: Search }) {
  if (!accountsEnabled()) notFound();
  const next = safeReturn((await searchParams).next);
  if (await currentAccount()) redirect(next);
  return <LoginPanel next={next} />;
}
