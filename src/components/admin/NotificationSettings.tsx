import { useEffect, useState } from "react";
import { Bell, BellOff, Check, RefreshCw, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

export default function NotificationSettings() {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission | "unsupported">("unsupported");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const isSupported =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setSupported(isSupported);
    if (!isSupported) return;

    setPermission(Notification.permission);

    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => setSubscribed(Boolean(subscription)))
      .catch(() => setSubscribed(false));
  }, []);

  async function handleEnable() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as
        | string
        | undefined;

      if (!publicKey) {
        throw new Error("VITE_VAPID_PUBLIC_KEY is not configured");
      }

      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);

      if (nextPermission !== "granted") {
        throw new Error("Notification permission was not granted");
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const response = await fetch("/api/admin/push-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to save subscription");
      }

      setSubscribed(true);
      setMessage("Notifications enabled on this device.");
    } catch (enableError) {
      setError(
        enableError instanceof Error
          ? enableError.message
          : "Failed to enable notifications",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription =
        await registration.pushManager.getSubscription();

      if (subscription) {
        await fetch("/api/admin/push-subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });

        await subscription.unsubscribe();
      }

      setSubscribed(false);
      setMessage("Notifications disabled on this device.");
    } catch (disableError) {
      setError(
        disableError instanceof Error
          ? disableError.message
          : "Failed to disable notifications",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/push-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = (await response.json().catch(() => ({}))) as {
        sent?: number;
        total?: number;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to send test push");
      }

      setMessage(
        `Test push sent to ${data.sent ?? 0} of ${data.total ?? 0} device(s).`,
      );
    } catch (testError) {
      setError(
        testError instanceof Error
          ? testError.message
          : "Failed to send test push",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckSeasons() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/check-seasons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = (await response.json().catch(() => ({}))) as {
        checked?: number;
        notified?: unknown[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Season check failed");
      }

      setMessage(
        `Checked ${data.checked ?? 0} series. New-season alerts sent: ${data.notified?.length ?? 0
        }.`,
      );
    } catch (checkError) {
      setError(
        checkError instanceof Error
          ? checkError.message
          : "Season check failed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="glass-panel rounded-3xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Notifications
        </CardTitle>
        <CardDescription>
          Get a push alert when a completed series announces a new season,
          with the trailer link.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!supported && (
          <p className="text-sm text-muted-foreground">
            Push isn’t available in this browser context. On iPhone, add
            Watchfolio to your Home Screen first, open it from the icon, then
            enable notifications here.
          </p>
        )}

        {supported && (
          <>
            <p className="text-sm text-muted-foreground">
              Permission: {permission} · This device:{" "}
              {subscribed ? "subscribed" : "not subscribed"}
            </p>

            <div className="flex flex-wrap gap-3">
              {!subscribed ? (
                <Button
                  type="button"
                  onClick={() => void handleEnable()}
                  disabled={busy}
                >
                  <Bell className="mr-2 h-4 w-4" />
                  {busy ? "Enabling…" : "Enable notifications"}
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={() => void handleTest()}
                    disabled={busy}
                  >
                    <Send className="mr-2 h-4 w-4" />
                    {busy ? "Sending…" : "Send test push"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleCheckSeasons()}
                    disabled={busy}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Check seasons now
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleDisable()}
                    disabled={busy}
                  >
                    <BellOff className="mr-2 h-4 w-4" />
                    Disable on this device
                  </Button>
                </>
              )}
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        {message && (
          <p className="flex items-center gap-2 text-sm text-amber-300">
            <Check className="h-4 w-4" />
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}