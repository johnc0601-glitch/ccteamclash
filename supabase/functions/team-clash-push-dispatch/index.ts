import {createClient} from "npm:@supabase/supabase-js@2.110.8";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

type DeliveryConfig = {
  public_key: string;
  private_key: string;
  dispatch_token: string;
  subject: string;
  dispatch_url: string | null;
  enabled: boolean;
};

type OutboxItem = {
  id: string;
  profile_id: string;
  category: string;
  title: string;
  body: string;
  url: string;
  source_type: string;
  source_id: string;
  attempts: number;
  expires_at: string;
  processing_at: string;
};

type StoredSubscription = {
  id: string;
  profile_id: string;
  endpoint: string;
  p256dh: string;
  auth_secret: string;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({error: "Method not allowed"}, {status: 405});
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = readServiceKey();
  if (!supabaseUrl || !serviceKey) {
    return Response.json({error: "Supabase admin environment unavailable"}, {status: 500});
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: {persistSession: false, autoRefreshToken: false},
  });

  const {data: configRows, error: configError} = await admin
    .rpc("get_push_delivery_config");
  const config = (Array.isArray(configRows) ? configRows[0] : configRows) as DeliveryConfig | null;

  if (
    configError
    || !config?.enabled
    || !config.public_key
    || !config.private_key
    || !config.dispatch_token
  ) {
    return Response.json({error: "Push delivery is not configured"}, {status: 503});
  }

  const suppliedToken = req.headers.get("x-team-clash-dispatch") ?? "";
  if (suppliedToken !== config.dispatch_token) {
    return Response.json({error: "Unauthorized"}, {status: 401});
  }

  const {data: claimedRows, error: claimError} = await admin
    .rpc("claim_push_notification_outbox", {p_limit: 50});
  if (claimError) {
    console.error("Push outbox claim failed.", {code:claimError.code});
    return Response.json({error: "Could not claim push outbox"}, {status: 500});
  }

  const items = (claimedRows ?? []) as OutboxItem[];
  if (!items.length) {
    return Response.json({ok: true, claimed: 0, sent: 0, skipped: 0, retried: 0});
  }

  const profileIds = [...new Set<string>(items.map((item) => item.profile_id))];
  const {data: subscriptionRows, error: subscriptionError} = await admin
    .from("launch_push_subscriptions")
    .select("id,profile_id,endpoint,p256dh,auth_secret")
    .in("profile_id", profileIds)
    .eq("enabled", true);

  if (subscriptionError) {
    await releaseClaims(admin, items, "Subscriptions could not be loaded.");
    return Response.json({error: "Could not load push subscriptions"}, {status: 500});
  }

  const subscriptions = (subscriptionRows ?? []) as StoredSubscription[];
  const subscriptionsByProfile = new Map<string, StoredSubscription[]>();
  for (const subscription of subscriptions) {
    const list = subscriptionsByProfile.get(subscription.profile_id) ?? [];
    list.push(subscription);
    subscriptionsByProfile.set(subscription.profile_id, list);
  }

  let applicationServer: Awaited<ReturnType<typeof createApplicationServer>>;
  try { applicationServer = await createApplicationServer(config); }
  catch { await releaseClaims(admin,items,"Delivery keys unavailable."); return Response.json({error:"Delivery keys unavailable"},{status:503}); }
  let sent = 0;
  let skipped = 0;
  let retried = 0;

  for (const item of items) {
    const profileSubscriptions = subscriptionsByProfile.get(item.profile_id) ?? [];
    if (!profileSubscriptions.length) {
      await admin
        .from("launch_notification_outbox")
        .update({
          skipped_at: new Date().toISOString(),
          processing_at: null,
          last_error: "No active push subscriptions.",
        })
        .eq("id", item.id).eq("attempts",item.attempts).eq("processing_at",item.processing_at).is("sent_at",null).is("skipped_at",null);
      skipped += 1;
      continue;
    }

    let successfulDevices = 0;
    const transientErrors: string[] = [];

    for (const subscription of profileSubscriptions) {
      try {
        const {data:eligible,error:eligibilityError}=await admin.rpc("push_device_delivery_eligible",{
          p_item_id:item.id,p_attempt:item.attempts,p_processing_at:item.processing_at,
          p_subscription_id:subscription.id,p_endpoint:subscription.endpoint,
        });
        if(eligibilityError){transientErrors.push("Device eligibility could not be verified.");continue;}
        if(eligible!==true)continue;
        const subscriber = applicationServer.subscribe({
          endpoint: subscription.endpoint,
          keys: {
            p256dh: normalizeBase64Url(subscription.p256dh),
            auth: normalizeBase64Url(subscription.auth_secret),
          },
        });

        await subscriber.pushTextMessage(
          JSON.stringify({
            title: item.title,
            body: item.body,
            url: item.url,
            tag: `team-clash-${item.category}-${item.source_id}`,
          }),
          {},
        );

        successfulDevices += 1;
        await admin
          .from("launch_push_subscriptions")
          .update({last_seen_at: new Date().toISOString()})
          .eq("id", subscription.id).eq("profile_id",item.profile_id).eq("endpoint",subscription.endpoint).eq("enabled",true);
      } catch (error) {
        if (error instanceof webpush.PushMessageError && error.isGone()) {
          await admin
            .from("launch_push_subscriptions")
            .delete()
            .eq("id", subscription.id).eq("profile_id",item.profile_id).eq("endpoint",subscription.endpoint);
          continue;
        }

        transientErrors.push("Push provider did not accept the notification.");
      }
    }

    if (successfulDevices > 0) {
      await admin
        .from("launch_notification_outbox")
        .update({
          sent_at: new Date().toISOString(),
          processing_at: null,
          last_error: transientErrors.length
            ? `Delivered to ${successfulDevices} device(s); ${transientErrors.length} device(s) failed.`
            : null,
        })
        .eq("id", item.id).eq("attempts",item.attempts).eq("processing_at",item.processing_at).is("sent_at",null).is("skipped_at",null);
      sent += 1;
      continue;
    }

    const errorText = transientErrors.slice(0, 3).join(" | ") || "No active subscription accepted the push.";
    if (transientErrors.length === 0 || item.attempts >= 5) {
      await admin
        .from("launch_notification_outbox")
        .update({
          skipped_at: new Date().toISOString(),
          processing_at: null,
          last_error: errorText.slice(0, 1000),
        })
        .eq("id", item.id).eq("attempts",item.attempts).eq("processing_at",item.processing_at).is("sent_at",null).is("skipped_at",null);
      skipped += 1;
    } else {
      await admin
        .from("launch_notification_outbox")
        .update({
          processing_at: null,
          last_error: errorText.slice(0, 1000),
        })
        .eq("id", item.id).eq("attempts",item.attempts).eq("processing_at",item.processing_at).is("sent_at",null).is("skipped_at",null);
      retried += 1;
    }
  }

  return Response.json({
    ok: true,
    claimed: items.length,
    sent,
    skipped,
    retried,
  });
});

async function createApplicationServer(config: DeliveryConfig) {
  let exportedVapidKeys: webpush.ExportedVapidKeys;
  try {
    exportedVapidKeys = JSON.parse(config.private_key) as webpush.ExportedVapidKeys;
  } catch {
    throw new Error("Stored VAPID key export is invalid JSON.");
  }

  const vapidKeys = await webpush.importVapidKeys(exportedVapidKeys, {
    extractable: false,
  });

  const derivedPublicKey = await webpush.exportApplicationServerKey(vapidKeys);
  if (normalizeBase64Url(derivedPublicKey) !== normalizeBase64Url(config.public_key)) {
    throw new Error("Stored VAPID public/private keys do not match.");
  }

  return webpush.ApplicationServer.new({
    contactInformation: config.subject || "https://ccteamclash.com",
    vapidKeys,
  });
}

async function releaseClaims(
  admin: ReturnType<typeof createClient<any, 'public'>>,
  items: OutboxItem[],
  message: string,
) {
  for(const item of items)await admin.from("launch_notification_outbox")
    .update({processing_at:null,last_error:message})
    .eq("id",item.id).eq("attempts",item.attempts).eq("processing_at",item.processing_at)
    .is("sent_at",null).is("skipped_at",null);
}

function readServiceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;

  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!raw) return undefined;
  try {
    const keys = JSON.parse(raw) as Record<string, string>;
    return keys.default;
  } catch {
    return undefined;
  }
}

function normalizeBase64Url(value: string) {
  return value.trim().replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

