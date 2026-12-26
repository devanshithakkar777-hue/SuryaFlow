import { FileCheck2, ListChecks, Route } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand";
import { getMember } from "@/modules/identity/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const POINTS = [
  { icon: Route, text: "Every application, its stage and who has to act next" },
  { icon: FileCheck2, text: "Documents read by AI and verified by your team" },
  { icon: ListChecks, text: "Site work for technicians, on their phone" },
];

export default async function LoginPage() {
  if (await getMember()) redirect("/");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main className="flex flex-col bg-background justify-center px-6 py-10">
        <div className="mx-auto w-full max-w-sm space-y-7">
          <div className="space-y-6">
            <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
              <BrandMark className="size-9" />
              SuryaFlow
            </p>
            <div className="space-y-1">
              <h1>Sign in to your workspace</h1>
              <p className="text-muted-foreground">Use the account your company&apos;s owner created for you.</p>
            </div>
          </div>
          <LoginForm />
          <p className="border-t pt-4 text-xs text-muted-foreground">
            SuryaFlow never asks for National Portal passwords or OTPs.
          </p>
        </div>
      </main>
      <aside className="relative hidden flex-col justify-end overflow-hidden bg-brand-deep p-14 text-brand-deep-foreground lg:flex">
        {/* A sun rising over rows of panels. */}
        <svg viewBox="0 0 600 420" className="absolute inset-x-0 top-0 w-full" aria-hidden>
          <circle cx="410" cy="250" r="92" className="fill-solar" />
          <path d="M0 250h600v170H0z" className="fill-brand-deep" />
          <g className="stroke-brand-deep-border" strokeWidth="1.5" fill="none">
            <path d="M0 250h600M0 276h600M0 312h600M0 362h600" />
            <path d="M300 250v170M240 250L170 420M180 250L40 420M120 250L-90 420M60 250L-220 420M360 250l70 170M420 250l140 170M480 250l210 170M540 250l280 170" />
          </g>
        </svg>
        <div className="relative max-w-md space-y-8">
          <p className="text-3xl leading-10 font-semibold tracking-tight text-balance">
            Rooftop solar applications, from first bill to handover.
          </p>
          <ul className="space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-brand-deep-muted">
                <Icon className="size-5 shrink-0 text-solar" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
