import { TRPCError } from "@trpc/server";
import { notFound, redirect } from "next/navigation";

import { PageLayout } from "~/app/_components/PageLayout";
import { routeIdParamSchema } from "~/shared/schemas";

import { RouteDetail } from "~/frontend/features/route/screens/RouteDetail";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { ProtectedPageFallback } from "~/app/_components/ProtectedPageFallback";
import { getProtectedPageState } from "~/server/auth/getProtectedPageState";
import { api } from "~/trpc/server";

type RouteDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function RouteDetailPage({
  params,
}: RouteDetailPageProps) {
  const { id } = await params;
  const parsedId = routeIdParamSchema.safeParse(id);
  if (!parsedId.success) notFound();
  const state = await getProtectedPageState();
  if (state.status !== "ready") {
    return (
      <PageLayout>
        <ProtectedPageFallback state={state} />
      </PageLayout>
    );
  }

  const route = await api.route
    .getById({ id: parsedId.data })
    .catch((error: unknown) => {
      if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
      throw error;
    });

  if (route.status === "draft") redirect(`/routes/${route.id}/details`);

  return (
    <PageLayout session={state.session}>
      <main>
        <PageContainer>
          <div className="py-10">
            <RouteDetail key={route.id} route={route} />
          </div>
        </PageContainer>
      </main>
    </PageLayout>
  );
}
