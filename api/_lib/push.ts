import { sendNotification, setVapidDetails } from "web-push";
import { getSupabaseAdmin } from "./supabase.js";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  icon?: string;
};

let configured = false;

function configureWebPush() {
  if (configured) return;

  const publicKey = process.env.VITE_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    throw new Error("Web Push is not configured");
  }

  setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

export async function sendPushToAll(payload: PushPayload) {
  configureWebPush();

  const supabase = getSupabaseAdmin();
  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth_key");

  if (error) throw error;

  let sent = 0;
  let removed = 0;

  await Promise.all(
    (subscriptions ?? []).map(async (subscription) => {
      try {
        await sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth_key,
            },
          },
          JSON.stringify(payload),
        );
        sent += 1;
      } catch (pushError) {
        const statusCode = (pushError as { statusCode?: number }).statusCode;

        if (statusCode === 404 || statusCode === 410) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("id", subscription.id);
          removed += 1;
          return;
        }

        console.error("Push send failed", pushError);
      }
    }),
  );

  return {
    total: subscriptions?.length ?? 0,
    sent,
    removed,
  };
}