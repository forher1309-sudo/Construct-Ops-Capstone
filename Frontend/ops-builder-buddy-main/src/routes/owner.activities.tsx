import { createFileRoute } from "@tanstack/react-router";
import { ActivityListView } from "@/features/ActivityListView";
import { PageHeader } from "@/components/PageHeader";

export const Route = createFileRoute("/owner/activities")({
  component: () => (
    <div>
      <PageHeader title="Activity List" subtitle="All activities across projects." />
      <ActivityListView />
    </div>
  ),
});
