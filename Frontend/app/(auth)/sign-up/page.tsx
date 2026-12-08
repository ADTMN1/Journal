import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import SignUpForm from "./SignUpForm";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your primealfatrade trading journal account.",
};

export default function SignUpPage() {
  return (
    <AuthShell
      headline="Create your account"
      tagline="Build better trading habits, one trade at a time."
    >
      <Suspense fallback={null}>
        <SignUpForm />
      </Suspense>
    </AuthShell>
  );
}
