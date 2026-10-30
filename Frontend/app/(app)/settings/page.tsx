"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, signOut } from "@/lib/auth";
import { fetchProfile, updateProfile } from "@/lib/data/profile";
import type { AuthenticatedUser } from "@/lib/types";
import {
  ErrorNotice,
  Notice,
  PageHeader,
  SelectField,
  TextField,
} from "@/components/ui";

const CURRENCIES = [
  { value: "USD", label: "USD — US Dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "GBP", label: "GBP — British Pound" },
  { value: "JPY", label: "JPY — Japanese Yen" },
];

const TIMEZONES = [
  { value: "UTC", label: "UTC" },
  { value: "EST", label: "EST (Eastern)" },
  { value: "PST", label: "PST (Pacific)" },
  { value: "CET", label: "CET (Central European)" },
  { value: "SGT", label: "SGT (Singapore)" },
];

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [currency, setCurrency] = useState("USD");
  const [timezone, setTimezone] = useState("UTC");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const currentUser = await getCurrentUser();
      if (!active) return;
      setUser(currentUser);
      const result = await fetchProfile();
      if (!active) return;
      if (result.data) {
        setCurrency(result.data.currency);
        setTimezone(result.data.timezone);
      }
      if (result.error) setError(result.error);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    setError(null);
    const result = await updateProfile({ currency, timezone });
    setSaving(false);
    if (!result.ok) {
      setError(
        result.configured
          ? (result.error ?? "Unable to save preferences.")
          : "Supabase is not configured — preferences were not saved.",
      );
      return;
    }
    setMessage("Preferences saved.");
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Account and application preferences." />

      {error ? <ErrorNotice>{error}</ErrorNotice> : null}
      {message ? <Notice>{message}</Notice> : null}

      <div className="tp-card">
        <h2 className="tp-card__title">Profile</h2>
        <TextField
          label="Display name"
          name="displayName"
          value={user?.name ?? ""}
          readOnly
          disabled
        />
        <TextField
          label="Email address"
          name="email"
          type="email"
          value={user?.email ?? ""}
          readOnly
          disabled
          hint="Managed by your identity provider."
        />
      </div>

      <div className="tp-card">
        <h2 className="tp-card__title">Appearance</h2>
        <div className="tp-grid tp-grid--2" style={{ marginBottom: 0 }}>
          <SelectField
            label="Display currency"
            name="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Time zone"
            name="timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </SelectField>
        </div>
        <button
          type="button"
          className="tp-btn tp-btn--primary"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving…" : "Save preferences"}
        </button>
      </div>

      <div className="tp-card">
        <h2 className="tp-card__title">Account security</h2>
        <p style={{ color: "var(--tp-faint)", fontSize: "14px", margin: "0 0 16px" }}>
          Your session is managed by Supabase Auth. Signing out clears the local
          session cookie and returns you to the sign-in page.
        </p>
        <button
          type="button"
          className="tp-btn tp-btn--danger"
          onClick={handleSignOut}
        >
          Sign out
        </button>
      </div>
    </>
  );
}