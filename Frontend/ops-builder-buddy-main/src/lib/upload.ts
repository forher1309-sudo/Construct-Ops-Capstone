import { supabase } from "@/integrations/supabase/client";

// 1 year — Supabase allows long-lived signed URLs for private buckets.
const SIGNED_URL_EXPIRY_SECONDS = 60 * 60 * 24 * 365;

export async function uploadChallanImage(file: File): Promise<string> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("challans").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw error;
  const { data, error: signError } = await supabase.storage
    .from("challans")
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);
  if (signError || !data) throw signError ?? new Error("Failed to sign challan URL");
  return data.signedUrl;
}
