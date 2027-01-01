"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useController, useForm } from "react-hook-form";
import { runWithNotification } from "~/frontend/lib/runWithNotification";
import { useSubmitGuard } from "~/frontend/hooks/shared/useSubmitGuard";
import { useCompleteInitialProfile } from "~/frontend/features/user/api/useCompleteInitialProfile";
import {
  userInitialProfileSchema,
  type UserInitialProfileInput,
} from "~/shared/schemas";
import { Selectbox } from "~/frontend/components/app-ui/Selectbox";
import PaceSelect from "~/frontend/features/pace/components/PaceSelect";
import { Button } from "~/frontend/components/ui/button";
import { Input } from "~/frontend/components/ui/input";
import { FormField } from "~/frontend/components/app-ui/FormField";
import { genderOptions } from "~/frontend/features/user/constants";

type UserInitialProfileProps = {
  initialValues: Partial<UserInitialProfileInput>;
};

const toOptionalString = (value: string) => (value === "" ? undefined : value);

const toOptionalNumber = (value: string) =>
  value === "" ? undefined : Number(value);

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

  const {
    register,
    control,
    formState: { errors },
  } = form;
  const { field: gender } = useController({ control, name: "gender" });
  const { field: pace } = useController({ control, name: "pace" });

  return (
    <section className="w-full space-y-6 rounded-xl border bg-white p-6 shadow-sm">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">初期設定</h1>
        <p className="text-sm text-muted-foreground">
          TABIRUNを利用するためにプロフィールを設定してください。
        </p>
      </header>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          void save(event);
        }}
      >
        <FormField label="生年月日" error={errors.birthDate?.message}>
          {(fieldProps) => (
            <Input
              {...fieldProps}
              type="date"
              disabled={isCompleting}
              {...register("birthDate", {
                setValueAs: toOptionalString,
              })}
            />
          )}
        </FormField>

        <FormField label="性別" error={errors.gender?.message}>
          {(fieldProps) => (
            <Selectbox
              {...fieldProps}
              onBlur={gender.onBlur}
              items={genderOptions}
              value={gender.value}
              onValueChange={gender.onChange}
              placeholder="選択してください"
              className="w-full"
              disabled={isCompleting}
            />
          )}
        </FormField>

        <FormField label="ランニングのペース" error={errors.pace?.message}>
          {(fieldProps) => (
            <PaceSelect
              {...fieldProps}
              onBlur={pace.onBlur}
              value={pace.value}
              onChangeValue={pace.onChange}
              placeholder="選択してください"
              disabled={isCompleting}
            />
          )}
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="身長(cm)" error={errors.height?.message}>
            {(fieldProps) => (
              <Input
                {...fieldProps}
                type="number"
                step="any"
                inputMode="numeric"
                disabled={isCompleting}
                {...register("height", {
                  setValueAs: toOptionalNumber,
                })}
              />
            )}
          </FormField>

          <FormField label="体重(kg)" error={errors.weight?.message}>
            {(fieldProps) => (
              <Input
                {...fieldProps}
                type="number"
                step="any"
                inputMode="numeric"
                disabled={isCompleting}
                {...register("weight", {
                  setValueAs: toOptionalNumber,
                })}
              />
            )}
          </FormField>
        </div>

        <Button
          size="lg"
          type="submit"
          className="w-full"
          disabled={isCompleting}
        >
          {isCompleting ? "保存中..." : "初期設定を完了"}
        </Button>
      </form>
    </section>
  );
}
