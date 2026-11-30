import { SessionProvider } from "next-auth/react";
import { Header } from "~/frontend/components/app-ui/Header";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";
import { redirect } from "next/navigation";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { UserProfileEdit } from "~/frontend/features/user/screens/UserProfileEdit";
import { ProtectedPageFallback } from "~/app/_components/ProtectedPageFallback";
import { getProtectedPageState } from "~/server/auth/getProtectedPageState";
import { getProfileFormInitialValues } from "~/server/features/user/service";

export default async function UserProfileEditPage() {
  const state = await getProtectedPageState();
  if (state.status !== "ready") {
    return <ProtectedPageFallback state={state} />;
  }
  if (!state.user) redirect("/");

  return (
    <SessionProvider session={state.session}>
      <div className="min-h-screen bg-background text-foreground">
        <Header>
          <AuthUserMenu />
        </Header>
        <main>
          <PageContainer size="narrow">
            <div className="py-6 md:py-8">
              <UserProfileEdit
                initialValues={getProfileFormInitialValues(state.user)}
              />
            </div>
          </PageContainer>
        </main>
      </div>
    </SessionProvider>
  );
}
