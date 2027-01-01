"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { runWithNotification } from "~/frontend/lib/runWithNotification";
import { useSubmitGuard } from "~/frontend/hooks/shared/useSubmitGuard";
import { useCompleteInitialProfile } from "~/frontend/features/user/api/useCompleteInitialProfile";
import {
  userInitialProfileSchema,
  type UserInitialProfileInput,
} from "~/shared/schemas";
import { InitialProfileForm } from "~/frontend/features/user/components/InitialProfileForm";

type UserInitialProfileProps = {
  initialValues: Partial<UserInitialProfileInput>;
};

/**
 * 初期プロフィールの入力と保存を表示する。
 * 保存成功後は同じ画面を再取得し、サーバー側のプロフィール完了判定を更新する。
 */
export function UserInitialProfile({ initialValues }: UserInitialProfileProps) {
  const router = useRouter();
  const { completeInitialProfile, isCompleting: isCompletingProfile } =
    useCompleteInitialProfile();

  const form = useForm<UserInitialProfileInput>({
    resolver: zodResolver(userInitialProfileSchema),
    defaultValues: initialValues,
  });

  const { guardSubmit } = useSubmitGuard();
  const submit = form.handleSubmit(async (values) => {
    const saved = await runWithNotification({
      action: () => completeInitialProfile(values),
      successMessage: "初期設定を保存しました。",
      errorMessage:
        "初期設定を保存できませんでした。時間をおいて再度お試しください。",
    });
    if (!saved) return;

    router.refresh();
  });
  const save = guardSubmit(submit, isCompletingProfile);
  const isCompleting = isCompletingProfile || form.formState.isSubmitting;

  return (
    <section className="w-full space-y-6 rounded-xl border bg-white p-6 shadow-sm">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">初期設定</h1>
        <p className="text-sm text-muted-foreground">
          TABIRUNを利用するためにプロフィールを設定してください。
        </p>
      </header>
      <InitialProfileForm
        form={form}
        onSubmit={save}
        isSubmitting={isCompleting}
      />
    </section>
  );
}
