import { toast } from "sonner";

type RunWithNotificationOptions = {
  action: () => Promise<unknown>;
  successMessage: string;
  errorMessage: string;
};

/** 非同期処理の結果を通知し、失敗時は例外を呼び出し元に伝えず false を返す。 */
export async function runWithNotification({
  action,
  successMessage,
  errorMessage,
}: RunWithNotificationOptions): Promise<boolean> {
  try {
    await action();
  } catch {
    toast.error(errorMessage);
    return false;
  }

  toast.success(successMessage);
  return true;
}
