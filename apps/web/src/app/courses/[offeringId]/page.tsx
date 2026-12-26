import { redirect } from "next/navigation";

export default async function CourseHome({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  redirect(`/courses/${offeringId}/setup`);
}
