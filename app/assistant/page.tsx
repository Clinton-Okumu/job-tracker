import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/auth";
import AssistantView from "@/components/assistant-view";
import { LoadingScreen } from "@/components/ui/spinner";

async function AssistantPageContent() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in");
  }

  return <AssistantView userName={session.user.name} />;
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<LoadingScreen label="Loading assistant..." />}>
      <AssistantPageContent />
    </Suspense>
  );
}
