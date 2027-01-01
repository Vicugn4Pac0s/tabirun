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

/**
 * 初期プロフィールの検証付きフォームと、二重送信を防ぐ保存操作を返す。
 * 保存結果をtoastで通知し、成功時は現在の画面を再取得する。
 */
export function useUserInitialProfile(
  initialValues: Partial<UserInitialProfileInput>,
) {
  const router = useRouter();
  const { completeInitialProfile, isCompleting } = useCompleteInitialProfile();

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
  const save = guardSubmit(submit, isCompleting);

  return {
    form,
    save,
    isCompleting: isCompleting || form.formState.isSubmitting,
  };
}
