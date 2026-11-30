"use server";

import { redirect } from "next/navigation";
import { createOrganizationSchema } from "@/lib/validation/organization";
import { createClient } from "@/lib/supabase/server";

export async function createOrganizationAction(formData: FormData) {
  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    country: formData.get("country") || "PK",
    timezone: formData.get("timezone") || "Asia/Karachi",
  });
  if (!parsed.success) redirect("/onboarding?error=invalid_input");

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/login");

  const { error } = await supabase.rpc("create_organization", {
    org_name: parsed.data.name,
    org_slug: parsed.data.slug,
    org_country: parsed.data.country,
    org_timezone: parsed.data.timezone,
  });

  if (error) redirect("/onboarding?error=provisioning_failed");
  redirect("/dashboard");
}
