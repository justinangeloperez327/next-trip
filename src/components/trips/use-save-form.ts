"use client";

import { useState, useTransition, type FormEvent } from "react";

import type { FormState } from "@/app/actions";

/**
 * Submits a form to a server action. Unlike `<form action>`, a failed save
 * leaves what the person typed in place.
 */
export function useSaveForm(
  save: (formData: FormData) => Promise<FormState>,
  onSaved: (state: FormState) => void
) {
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    // Include the pressed button, so a form can have more than one way to save.
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(e.currentTarget, submitter);
    startTransition(async () => {
      let result: FormState;
      try {
        result = await save(formData);
      } catch {
        result = { error: "Couldn't save. Check your connection and try again." };
      }
      startTransition(() => {
        setState(result);
        if (result.savedAt) onSaved(result);
      });
    });
  }

  return { state, pending, onSubmit };
}
