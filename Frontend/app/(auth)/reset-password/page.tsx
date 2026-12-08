import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/AuthShell";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata: Metadata = {
  title: "Set a new password",
  description: "Choose a new password for your primealfatrade account.",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      headline="Set a new password"
      tagline="Your secure session is active — choose a strong new password."
    >
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
