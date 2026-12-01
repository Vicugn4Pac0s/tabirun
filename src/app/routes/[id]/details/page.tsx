import { TRPCError } from "@trpc/server";
import { notFound } from "next/navigation";

import { DefaultLayout } from "~/app/_components/DefaultLayout";
import { routeIdParamSchema } from "~/shared/schemas";

import { RouteDetailEdit } from "~/frontend/features/route/screens/RouteDetailEdit";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { ProtectedPageFallback } from "~/app/_components/ProtectedPageFallback";
import { getProtectedPageState } from "~/server/auth/getProtectedPageState";
import { api } from "~/trpc/server";

type RouteDetailsPageProps = {
  params: Promise<{ id: string }>;
};

export default async function RouteDetailsPage({
  params,
}: RouteDetailsPageProps) {
  const { id } = await params;
  const parsedId = routeIdParamSchema.safeParse(id);
  if (!parsedId.success) notFound();
  const state = await getProtectedPageState();
  if (state.status !== "ready") {
    return (
      <DefaultLayout>
        <ProtectedPageFallback state={state} />
      </DefaultLayout>
    );
  }

  const route = await api.route
    .getById({ id: parsedId.data })
    .catch((error: unknown) => {
      if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
      throw error;
    });

  return (
    <DefaultLayout session={state.session}>
      <PageContainer size="narrow">
        <div className="py-8">
          <RouteDetailEdit key={route.id} route={route} />
        </div>
      </PageContainer>
    </DefaultLayout>
  );
}
