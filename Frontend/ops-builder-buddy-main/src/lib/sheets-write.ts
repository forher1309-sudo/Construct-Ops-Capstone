const APPS_SCRIPT_URL =
  import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined;

export async function postRow(
  tab: string,
  fields: Record<string, string | number>
): Promise<void> {

  if (!APPS_SCRIPT_URL) {
    throw new Error("Submission URL not configured");
  }

  console.log("POST ROW PAYLOAD:", {
    ...fields,
    tab,
  });

  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain",
    },
    body: JSON.stringify({
      ...fields,
      tab,
    }),
  });
}

export async function updateProject(project: any) {

  if (!APPS_SCRIPT_URL) {
    throw new Error("Submission URL not configured");
  }

  console.log("UPDATE PROJECT PAYLOAD:", {
    action: "update_project",
    project,
  });

  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain",
    },
    body: JSON.stringify({
      action: "update_project",
      project,
    }),
  });

  return true;
}

export async function updateActivity(
  activity: Record<string, string | number>,
  originalActivityID?: string
) {
  if (!APPS_SCRIPT_URL) {
    throw new Error("Submission URL not configured");
  }

  console.log("UPDATE ACTIVITY PAYLOAD:", {
    action: "update_activity",
    activity,
    originalActivityID,
  });

  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain",
    },
    body: JSON.stringify({
      action: "update_activity",
      activity,
      originalActivityID,
    }),
  });

  return true;
}

export async function postOutward(
  fields: Record<string, string | number>
): Promise<void> {
  if (!APPS_SCRIPT_URL) throw new Error("Submission URL not configured");

  console.log("POST OUTWARD:", { ...fields });

  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ ...fields, tab: "Material_Outward" }),
  });
}

export async function updateMaterialEntry(
  tab: string,
  entry: Record<string, string | number>,
  originalEntryId?: string
) {
  if (!APPS_SCRIPT_URL) throw new Error("Submission URL not configured");
  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ action: "update_material_entry", tab, entry, originalEntryId }),
  });
}

export async function deleteMaterialEntry(tab: string, entryId: string) {
  if (!APPS_SCRIPT_URL) throw new Error("Submission URL not configured");
  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ action: "delete_material_entry", tab, entryId }),
  });
}

// Header-based partial update for Material_Inward.
// Only the provided `fields` are written; everything else is untouched.
export async function patchMaterialInward(
  entryId: string,
  fields: Record<string, string | number>,
) {
  if (!APPS_SCRIPT_URL) throw new Error("Submission URL not configured");
  await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ action: "patch_material_inward", entryId, fields }),
  });
}