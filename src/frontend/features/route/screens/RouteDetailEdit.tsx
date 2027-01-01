"use client";

import { useId, useRef, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  routeUpdateDetailsSchema,
  type RouteUpdateDetailsInput,
} from "~/shared/schemas";
import { useUnsavedChangesGuard } from "~/frontend/hooks/shared/useUnsavedChangesGuard";
import type { RouterOutputs } from "~/trpc/react";
import { BackLink } from "~/frontend/components/app-ui/BackLink";
import { NavigationGuardProvider } from "~/frontend/providers/NavigationGuardProvider";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";
import { Button } from "~/frontend/components/ui/button";
import { Input } from "~/frontend/components/ui/input";
import { getRouteCalculationWarningMessage } from "../lib/getRouteCalculationWarningMessage";
import { RouteImageEditor } from "../components/RouteImageEditor";
import { useCompleteRoute } from "../api/useCompleteRoute";
import { useUpdateRouteDetails } from "../api/useUpdateRouteDetails";

type RouteDetailEditProps = {
  route: Pick<
    RouterOutputs["route"]["getById"],
    | "id"
    | "title"
    | "status"
    | "direction"
    | "directionErrorCode"
    | "images"
    | "maxImagesPerRoute"
  >;
};

/** ルート名の入力を表示する。下書きは完了、完了済みは名前だけを保存する。 */
export function RouteDetailEdit({ route }: RouteDetailEditProps) {
  const router = useRouter();
  const { updateDetails, isUpdating } = useUpdateRouteDetails();
  const { completeRoute, isCompleting } = useCompleteRoute();
  const form = useForm<RouteUpdateDetailsInput>({
    resolver: zodResolver(routeUpdateDetailsSchema),
    defaultValues: { id: route.id, title: route.title },
    mode: "onChange",
  });
  const submitting = useRef(false);
  const { isDirty, isValid, isSubmitting } = form.formState;
  const isSaving = isUpdating || isCompleting || isSubmitting;

  const canSave = isValid && (route.status === "draft" || isDirty);
  const confirmUnsavedChanges = useUnsavedChangesGuard(isDirty);
  const confirmNavigation = () =>
    !submitting.current && !isSaving && confirmUnsavedChanges();

  function handleSave(event: FormEvent<HTMLFormElement>) {
    if (submitting.current || isSaving) {
      event.preventDefault();
      return;
    }

    submitting.current = true;
    const handleSubmit = form.handleSubmit(async (values) => {
      try {
        if (form.formState.isDirty) {
          await updateDetails(values);
          form.reset(values);
        }
        if (route.status === "draft") {
          await completeRoute({ id: route.id });
        }
      } catch {
        toast.error(
          "ルートを保存できませんでした。時間をおいて再度お試しください。",
        );
        return;
      }
      toast.success("ルートを保存しました。");
      router.push(`/routes/${route.id}`);
      router.refresh();
    });
    void handleSubmit(event).finally(() => {
      submitting.current = false;
    });
  }

  const titleId = useId();
  const titleErrorId = `${titleId}-error`;
  const { errors, touchedFields, isSubmitted } = form.formState;
  const titleError =
    touchedFields.title || isSubmitted ? errors.title?.message : undefined;
  const warningCode =
    route.direction?.directionSource === "straight_line"
      ? "TOO_MANY_REQUESTS"
      : route.directionErrorCode;
  const warning = getRouteCalculationWarningMessage(
    warningCode ? { data: { code: warningCode } } : null,
    "details",
  );
  return (
    <NavigationGuardProvider confirmNavigation={confirmNavigation}>
      <section className="space-y-6">
        <BackLink
          href={route.status === "draft" ? "/" : `/routes/${route.id}`}
          disabled={isSaving}
        >
          {route.status === "draft" ? "ホームへ戻る" : "ルート詳細に戻る"}
        </BackLink>
        <h1 className="text-2xl font-semibold">ルートの詳細を入力</h1>
        {warning && <WarningBanner>{warning}</WarningBanner>}
        <RouteImageEditor
          routeId={route.id}
          initialImages={route.images}
          initialImageLimit={route.maxImagesPerRoute}
          disabled={isSaving}
        />
        <form onSubmit={handleSave} className="space-y-6">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">
              <label htmlFor={titleId}>ルート名</label>
            </h2>
            <Input
              id={titleId}
              {...form.register("title")}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? titleErrorId : undefined}
              disabled={isSaving}
            />
            {titleError && (
              <p
                id={titleErrorId}
                role="alert"
                className="text-sm text-destructive"
              >
                {titleError}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" type="submit" disabled={isSaving || !canSave}>
              {isSaving
                ? "保存中..."
                : route.status === "draft"
                  ? "完了"
                  : "保存"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isSaving}
              onClick={() => {
                if (confirmNavigation()) {
                  router.push(`/routes/${route.id}/edit`);
                }
              }}
            >
              地図を編集
            </Button>
          </div>
        </form>
      </section>
    </NavigationGuardProvider>
  );
}
