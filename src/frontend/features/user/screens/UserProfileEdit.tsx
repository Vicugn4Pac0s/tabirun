"use client";

import Link from "next/link";
import { useController } from "react-hook-form";
import { Selectbox } from "~/frontend/components/app-ui/Selectbox";
import PaceSelect from "~/frontend/features/pace/components/PaceSelect";
import { Button } from "~/frontend/components/ui/button";
import { Input } from "~/frontend/components/ui/input";
import { FormField } from "~/frontend/components/app-ui/FormField";
import { genderOptions } from "~/frontend/features/user/constants";
import { useUserProfileEdit } from "~/frontend/features/user/hooks/useUserProfileEdit";
import type { UserProfileUpdateInput } from "~/shared/schemas";

type UserProfileEditProps = { initialValues: UserProfileUpdateInput };

const toNullableString = (value: string) => (value === "" ? null : value);

const toNullableNumber = (value: string) =>
  value === "" ? null : Number(value);

/**
 * プロフィールの編集フォームとホームへのリンクを表示する。
 * 保存成功時はホームへ遷移して再取得し、失敗時は入力を保ってtoastを表示する。
 */
export function UserProfileEdit({ initialValues }: UserProfileEditProps) {
  const { form, save, isUpdating } = useUserProfileEdit(initialValues);
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const { field: gender } = useController({ control, name: "gender" });
  const { field: pace } = useController({ control, name: "pace" });
  // zodResolverはパスのないフォーム全体のエラーを空文字キーに格納する。
  const formError =
    Object.entries(errors).find(([field]) => field === "")?.[1]?.message ??
    errors.root?.message;

  return (
    <section>
      <header className="mb-6 flex flex-col gap-2 border-b border-border pb-6 md:mb-8 md:flex-row md:items-center md:justify-between md:gap-4">
        <h1 className="text-2xl font-semibold md:text-[2rem]">
          プロフィールを編集
        </h1>
        <Link
          href="/"
          className="self-start text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 md:self-auto"
        >
          ← 登録ルートに戻る
        </Link>
      </header>
      <form
        className="space-y-6"
        onSubmit={(event) => {
          void save(event);
        }}
      >
        <FormField label="生年月日" error={errors.birthDate?.message}>
          {(fieldProps) => (
            <Input
              {...fieldProps}
              type="date"
              disabled={isUpdating}
              {...register("birthDate", {
                setValueAs: toNullableString,
              })}
            />
          )}
        </FormField>

        <FormField label="性別" error={errors.gender?.message}>
          {(fieldProps) => (
            <Selectbox
              {...fieldProps}
              onBlur={gender.onBlur}
              items={[{ value: "unset", label: "未設定" }, ...genderOptions]}
              value={gender.value ?? "unset"}
              onValueChange={(value) =>
                gender.onChange(value === "unset" ? null : value)
              }
              placeholder="選択してください"
              className="w-full"
              disabled={isUpdating}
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
              disabled={isUpdating}
            />
          )}
        </FormField>

        <div className="grid grid-cols-2 gap-4 md:gap-6">
          <FormField label="身長(cm)" error={errors.height?.message}>
            {(fieldProps) => (
              <Input
                {...fieldProps}
                type="number"
                step="any"
                inputMode="numeric"
                disabled={isUpdating}
                {...register("height", {
                  setValueAs: toNullableNumber,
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
                disabled={isUpdating}
                {...register("weight", {
                  setValueAs: toNullableNumber,
                })}
              />
            )}
          </FormField>
        </div>

        <div className="border-t border-border pt-6">
          {formError && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {formError}
            </p>
          )}
          <Button
            size="lg"
            type="submit"
            className="w-full md:w-auto md:min-w-36"
            disabled={isUpdating}
          >
            {isUpdating ? "更新中..." : "保存する"}
          </Button>
        </div>
      </form>
    </section>
  );
}
