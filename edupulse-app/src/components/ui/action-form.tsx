"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useTransition,
  type FormEvent,
  type FormHTMLAttributes,
} from "react";

// React 19 resets an uncontrolled <form action={fn}> after every action, which
// wipes everything the user typed when the server answers with a validation
// error. ActionForm submits through a transition instead, so typed values stay
// put on error and the form is only cleared after a successful submit.
//
// The native `action` prop is kept so the form still works before hydration.

const PendingContext = createContext(false);

export function useActionFormPending(): boolean {
  return useContext(PendingContext);
}

type ActionState = { status: "idle" | "error" | "success" } | undefined;

export function ActionForm({
  action,
  state,
  resetOnSuccess = true,
  children,
  ...props
}: Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & {
  action: (formData: FormData) => void;
  /** The current `useActionState` result; drives reset-on-success and focus. */
  state?: ActionState;
  resetOnSuccess?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const form = formRef.current;
    if (!form || !state) return;

    if (state.status === "success" && resetOnSuccess) {
      form.reset();
    }

    if (state.status === "error") {
      // Move focus to the first invalid field so keyboard and screen-reader
      // users land where the problem is; fall back to the form message.
      const target =
        form.querySelector<HTMLElement>("[aria-invalid='true']") ??
        form.querySelector<HTMLElement>("[data-form-message]");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [state, resetOnSuccess]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => action(formData));
  }

  return (
    <PendingContext.Provider value={isPending}>
      <form
        ref={formRef}
        action={action}
        onSubmit={handleSubmit}
        aria-busy={isPending || undefined}
        {...props}
      >
        {children}
      </form>
    </PendingContext.Provider>
  );
}
