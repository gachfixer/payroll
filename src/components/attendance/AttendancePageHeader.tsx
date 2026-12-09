import { PageHeader } from "@/components/ui/PageHeader";

export function AttendancePageHeader() {
  return (
    <PageHeader
      title="My Attendance"
      breadcrumb={[{ label: "My Attendance" }]}
      description="View your daily attendance, working hours and attendance summary."
    />
  );
}
