import { createFileRoute } from "@tanstack/react-router";
import { ActivityListView } from "@/features/ActivityListView";
import { PageHeader } from "@/components/PageHeader";

export const Route = createFileRoute("/supervisor/activities")({
  component: () => (
    <div>
      <PageHeader title="Activity List" subtitle="Read-only view of all activities." />
      <ActivityListView />
    </div>
  ),
});
