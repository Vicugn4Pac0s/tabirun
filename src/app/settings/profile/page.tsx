import { redirect } from "next/navigation";

import { PageLayout } from "~/app/_components/PageLayout";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { UserProfileEdit } from "~/frontend/features/user/screens/UserProfileEdit";
import { ProtectedPageFallback } from "~/app/_components/ProtectedPageFallback";
import { getProtectedPageState } from "~/server/auth/getProtectedPageState";
import { getProfileFormInitialValues } from "~/server/features/user/service";

export default async function UserProfileEditPage() {
  const state = await getProtectedPageState();
  if (state.status !== "ready") {
    return (
      <PageLayout>
        <ProtectedPageFallback state={state} />
      </PageLayout>
    );
  }
  if (!state.user) redirect("/");

  return (
    <PageLayout session={state.session}>
      <main>
        <PageContainer size="narrow">
          <div className="py-6 md:py-8">
            <UserProfileEdit
              initialValues={getProfileFormInitialValues(state.user)}
            />
          </div>
        </PageContainer>
      </main>
    </PageLayout>
  );
}
