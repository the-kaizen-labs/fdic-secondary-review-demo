"use client";

import { Badge, Button } from "@the-kaizen-labs/taproot/uds";
import { ArrowRight, CreditCard, Landmark, LoaderCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { GuideSwitch } from "@/components/guide/guide-switch";
import { demo } from "@/demo/config";
import { usePersona } from "@/demo/store";
import { formatCents } from "@/lib/format";

/**
 * A soft opening for the demo: the staff sign-in a reviewer would see first, then their assignment for the closing.
 * It stands in for agency single sign-on with a PIV card. Nothing is collected, and no credentials are checked.
 */
export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignIn />
    </Suspense>
  );
}

function SignIn() {
  const persona = usePersona();
  // ?welcome=1 opens on the assignment, so the guide can step back to it without signing in again.
  const [stage, setStage] = useState<"sign-in" | "verifying" | "welcome">(useSearchParams().get("welcome") === "1" ? "welcome" : "sign-in");

  useEffect(() => {
    if (stage !== "verifying") return;
    const timer = window.setTimeout(() => setStage("welcome"), 1100);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const first = persona.name.split(" ")[0];
  return (
    <div className="flex min-h-screen flex-col bg-surface-secondary">
      <header className="flex items-center justify-between gap-3 border-b-2 border-[#c0ae6a] bg-[#003256] px-6 py-3 text-[#fff]">
        <div className="flex min-w-0 items-center gap-3">
          <Landmark className="size-5 shrink-0 text-[#fff]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#fff]">{demo.appName}</p>
            <p className="truncate text-xs text-[#cfdfe9]">
              {demo.subtitle} · {demo.customer}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="neutral" className="max-sm:hidden">
            {demo.tag}
          </Badge>
          <div className="rounded-md bg-surface-primary text-on-surface-primary-default">
            <GuideSwitch />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-12 sm:py-20">
        {stage !== "welcome" ? (
          <section aria-labelledby="sign-in-title" className="w-full max-w-[440px] rounded-lg border border-stroke-default bg-surface-primary p-6 shadow-sm sm:p-8">
            <p className="text-xs font-medium tracking-wide text-on-surface-primary-subtle uppercase">FDIC staff sign-in</p>
            <h1 id="sign-in-title" className="mt-2 text-2xl font-semibold [text-wrap:balance]">
              Sign in to Secondary Review
            </h1>
            <p className="mt-2 text-sm text-on-surface-primary-subtle">
              Insert your PIV card, then sign in. Access follows your role in the Division of Resolutions and Receiverships.
            </p>
            <Button className="mt-6 w-full" disabled={stage === "verifying"} onClick={() => setStage("verifying")}>
              {stage === "verifying" ? <LoaderCircle className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
              {stage === "verifying" ? "Verifying your certificate…" : "Sign in with your PIV card"}
            </Button>
            <p className="mt-3 text-center text-xs text-on-surface-primary-subtle">
              Demo stand-in for agency single sign-on. No card is read and nothing is collected.
            </p>
            <div data-demo="notice" className="mt-6 rounded-md bg-surface-secondary p-4 text-xs leading-relaxed text-on-surface-primary-subtle">
              <p className="flex items-center gap-1.5 font-semibold text-on-surface-primary">
                <ShieldCheck className="size-4" aria-hidden="true" /> Authorized use only
              </p>
              <p className="mt-1">
                This is a U.S. Government information system. Use is limited to authorized purposes, and activity may be monitored and
                recorded. Every review action in this tool is logged with who took it, when, and why.
              </p>
            </div>
          </section>
        ) : (
          <section aria-labelledby="welcome-title" data-demo="assignment" className="w-full max-w-[560px] rounded-lg border border-stroke-default bg-surface-primary p-6 shadow-sm sm:p-8">
            <p className="text-xs font-medium tracking-wide text-on-surface-primary-subtle uppercase">
              Signed in · {persona.title}
            </p>
            <h1 id="welcome-title" className="mt-2 text-2xl font-semibold">
              Welcome back, {first}
            </h1>
            <p className="mt-2 text-sm text-on-surface-primary-subtle">You have one closing assigned for secondary review.</p>
            <div className="mt-6 rounded-md border border-stroke-default p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{demo.institution}</p>
                  <p className="text-sm text-on-surface-primary-subtle">Larger covered institution · failed {new Date(`${demo.closing}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
                </div>
                <Badge variant="accent1">Secondary review open</Badge>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-on-surface-primary-subtle">Accounts in this sample</dt>
                  <dd className="font-semibold tabular-nums">50,000</dd>
                </div>
                <div>
                  <dt className="text-xs text-on-surface-primary-subtle">Sample deposits</dt>
                  <dd className="font-semibold tabular-nums">{formatCents(210953205370).replace(/\.\d+$/, "")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-on-surface-primary-subtle">Primary pass</dt>
                  <dd className="font-semibold">Complete</dd>
                </div>
              </dl>
              <p className="mt-4 text-sm">
                The FDIC&apos;s primary pass has proposed each depositor&apos;s insured and uninsured amounts. Your secondary review
                confirms them, so held funds are released and insured deposits are paid correctly.
              </p>
              <p className="mt-2 text-xs text-on-surface-primary-subtle">
                Synthetic demo sample. A larger covered institution under the proposed rule has at least $2 billion in deposits and
                two million deposit accounts.
              </p>
            </div>
            <Button className="mt-6 w-full" nativeButton={false} render={<Link href="/overview" />}>
              Open the closing <ArrowRight className="size-4" />
            </Button>
          </section>
        )}
      </main>
    </div>
  );
}
