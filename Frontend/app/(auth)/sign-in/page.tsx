import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to primealfatrade trading journal.",
};

export default function SignInPage() {
  return (
    <AuthShell
      headline="Welcome back"
      tagline="Continue your trading journey."
    >
      <Suspense fallback={null}>
        <SignInForm />
      </Suspense>
    </AuthShell>
  );
}
