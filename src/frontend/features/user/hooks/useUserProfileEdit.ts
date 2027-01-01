import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { runWithNotification } from "~/frontend/lib/runWithNotification";
import { useSubmitGuard } from "~/frontend/hooks/shared/useSubmitGuard";
import { useUpdateUserProfile } from "~/frontend/features/user/api/useUpdateUserProfile";
import {
  userProfileUpdateSchema,
  type UserProfileUpdateInput,
} from "~/shared/schemas";

/**
 * プロフィールの検証付きフォームと、二重送信を防ぐ保存操作を返す。
 * 保存結果をtoastで通知し、成功時はホームへ遷移して再取得する。
 */
export function useUserProfileEdit(initialValues: UserProfileUpdateInput) {
  const router = useRouter();
  const { updateUserProfile, isUpdating } = useUpdateUserProfile();
  const form = useForm<UserProfileUpdateInput>({
    resolver: zodResolver(userProfileUpdateSchema),
    defaultValues: initialValues,
  });
  const { dirtyFields } = form.formState;
  const { guardSubmit } = useSubmitGuard();
  const submit = form.handleSubmit(async (values) => {
    const changes: UserProfileUpdateInput = {};
    if (dirtyFields.birthDate) changes.birthDate = values.birthDate;
    if (dirtyFields.gender) changes.gender = values.gender;
    if (dirtyFields.pace) changes.pace = values.pace;
    if (dirtyFields.height) changes.height = values.height;
    if (dirtyFields.weight) changes.weight = values.weight;
    const result = userProfileUpdateSchema.safeParse(changes);
    if (!result.success) {
      form.setError("root", { message: "1つ以上の項目を入力してください" });
      return;
    }
    const saved = await runWithNotification({
      action: () => updateUserProfile(result.data),
      successMessage: "プロフィールを更新しました。",
      errorMessage:
        "プロフィールを更新できませんでした。時間をおいて再度お試しください。",
    });
    if (!saved) return;

    router.push("/");
    router.refresh();
  });
  const save = guardSubmit(submit, isUpdating);
  return { form, save, isUpdating: isUpdating || form.formState.isSubmitting };
}
