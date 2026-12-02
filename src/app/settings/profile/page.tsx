import { redirect } from "next/navigation";

import { DefaultLayout } from "~/app/_components/DefaultLayout";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { UserProfileEdit } from "~/frontend/features/user/screens/UserProfileEdit";
import { ProtectedPageFallback } from "~/app/_components/ProtectedPageFallback";
import { getProtectedPageState } from "~/server/auth/getProtectedPageState";
import { getProfileFormInitialValues } from "~/server/features/user/service";

export default async function UserProfileEditPage() {
  const state = await getProtectedPageState();
  if (state.status !== "ready") {
    return (
      <DefaultLayout>
        <ProtectedPageFallback state={state} />
      </DefaultLayout>
    );
  }
  if (!state.user) redirect("/");

  return (
    <DefaultLayout session={state.session}>
      <PageContainer size="narrow">
        <div className="py-6 md:py-8">
          <UserProfileEdit
            initialValues={getProfileFormInitialValues(state.user)}
          />
        </div>
      </PageContainer>
    </DefaultLayout>
  );
}
