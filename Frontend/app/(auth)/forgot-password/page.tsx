import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import ForgotPasswordForm from "./ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Recover access to your primealfatrade trading journal account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      headline="Forgot password"
      tagline="We'll email you a secure link to set a new password."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
