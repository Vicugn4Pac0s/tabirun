import { redirect } from "next/navigation";

import { PageLayout } from "~/app/_components/PageLayout";
import { auth } from "~/server/auth";
import { db } from "~/server/db";
import { getUserHomePageSettings } from "~/server/features/user/service";
import { api, HydrateClient } from "~/trpc/server";
import { Home } from "~/frontend/features/home/screens/Home";
import { Dashboard } from "~/frontend/features/dashboard/screens/Dashboard";

export default async function HomePage() {
  const session = await auth();

  const user = session?.user?.id
    ? await getUserHomePageSettings(db, session.user.id)
    : null;

  if (user && !user.profileCompletedAt) {
    redirect("/setup-profile");
  }

  if (session?.user?.id) {
    await Promise.all([
      api.user.getCurrent.prefetch(),
      api.route.getByUser.prefetch(),
    ]);
  }

  return (
    <HydrateClient>
      <PageLayout session={session}>
        <main>{session?.user?.id ? <Dashboard /> : <Home />}</main>
      </PageLayout>
    </HydrateClient>
  );
}
