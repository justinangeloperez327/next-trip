"use client";

import { useState, useTransition, type FormEvent } from "react";

import type { FormState } from "@/app/actions";
import { SAVE_FAILED, trySave } from "@/lib/save";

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
      const result: FormState = await trySave(() => save(formData), { error: SAVE_FAILED });
      startTransition(() => {
        setState(result);
        if (result.savedAt) onSaved(result);
      });
    });
  }

  return { state, pending, onSubmit };
}
