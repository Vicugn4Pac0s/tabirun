import { useRef, type BaseSyntheticEvent } from "react";

type FormSubmitHandler = (event?: BaseSyntheticEvent) => Promise<void>;

/** 検証開始前に送信をロックし、再描画前の連続送信も防ぐ。 */
export function useSubmitGuard() {
  const locked = useRef(false);

  function guardSubmit(
    submit: FormSubmitHandler,
    isBusy: boolean,
  ): FormSubmitHandler {
    return async (event) => {
      if (locked.current || isBusy) {
        event?.preventDefault();
        return;
      }

      locked.current = true;
      try {
        await submit(event);
      } finally {
        locked.current = false;
      }
    };
  }

  return { guardSubmit, isSubmitLocked: () => locked.current };
}
