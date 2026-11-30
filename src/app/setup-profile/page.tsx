import { redirect } from "next/navigation";

import { PageLayout } from "~/app/_components/PageLayout";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { Login } from "~/frontend/features/auth/screens/Login";
import { UserInitialProfile } from "~/frontend/features/user/screens/UserInitialProfile";
import { auth } from "~/server/auth";
import { db } from "~/server/db";
import {
  getUserProfileSettings,
  getProfileFormInitialValues,
} from "~/server/features/user/service";

export default async function SetupProfilePage() {
  const session = await auth();

  if (!session?.user?.id) {
    return (
      <PageLayout session={session}>
        <main>
          <PageContainer size="narrow">
            <div className="py-10">
              <Login />
            </div>
          </PageContainer>
        </main>
      </PageLayout>
    );
  }

  const user = await getUserProfileSettings(db, session.user.id);

  if (!user) {
    redirect("/");
  }

  if (user.profileCompletedAt) {
    redirect("/");
  }

  return (
    <PageLayout session={session}>
      <main>
        <PageContainer size="narrow">
          <div className="flex min-h-[calc(100dvh-4rem)] items-center py-10 md:min-h-[calc(100dvh-5rem)]">
            <UserInitialProfile
              initialValues={getProfileFormInitialValues(user)}
            />
          </div>
        </PageContainer>
      </main>
    </PageLayout>
  );
}
