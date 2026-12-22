"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";

import { addComment, deleteComment, voteOnStop } from "@/app/feedback-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StopFeedback as Feedback } from "@/lib/feedback";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { cn } from "@/lib/utils";
import { FieldError } from "./field-error";
import { useSaveForm } from "./use-save-form";

const NONE: Feedback = { up: [], down: [], mine: null, comments: [] };

/** Votes and comments on one stop, open to everyone on the trip. */
export function StopFeedback({
  tripId,
  activityId,
  title,
  feedback = NONE,
}: {
  tripId: string;
  activityId: string;
  title: string;
  feedback?: Feedback;
}) {
  const [shown, setVote] = useOptimistic(feedback, (f, mine: boolean | null): Feedback => {
    const others = (names: string[]) => names.filter((n) => n !== "You");
    return {
      ...f,
      mine,
      up: mine === true ? [...others(f.up), "You"] : others(f.up),
      down: mine === false ? [...others(f.down), "You"] : others(f.down),
    };
  });
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const panelId = useId();

  function run(save: () => Promise<string | null>, vote?: { mine: boolean | null }) {
    setError(null);
    startTransition(async () => {
      if (vote) setVote(vote.mine);
      const err = await trySave(save, SAVE_FAILED);
      startTransition(() => setError(err));
    });
  }

  function vote(up: boolean) {
    // Pressing your own vote again takes it back.
    const mine = shown.mine === up ? null : up;
    run(() => voteOnStop(tripId, activityId, mine), { mine });
  }

  const count = shown.comments.length;

  return (
    <div className="space-y-2 pt-1 print:hidden">
      <div className="-ml-2 flex items-center gap-1">
        <VoteButton up title={title} feedback={shown} onVote={() => vote(true)} />
        <VoteButton up={false} title={title} feedback={shown} onVote={() => vote(false)} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground px-2 tabular-nums has-[>svg]:px-2"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`Comments on ${title}: ${count}`}
          title="Comments"
          onClick={() => setOpen(!open)}
        >
          <MessageCircle aria-hidden />
          {count > 0 && count}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {open && (
        <div id={panelId} className="space-y-3 border-l-2 pl-3">
          {count > 0 && (
            <ul className="space-y-3">
              {shown.comments.map((c) => (
                <li key={c.id} className="text-sm">
                  <span className="text-muted-foreground flex flex-wrap items-center gap-x-2">
                    <span className="text-foreground font-medium">{c.name}</span>
                    {c.date}
                    {c.canDelete && (
                      <button
                        type="button"
                        className="focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-[3px] disabled:opacity-50"
                        disabled={pending}
                        aria-label={`Delete comment by ${c.name}`}
                        onClick={() => run(() => deleteComment(tripId, c.id))}
                      >
                        Delete
                      </button>
                    )}
                  </span>
                  <span className="block wrap-anywhere whitespace-pre-line">{c.text}</span>
                </li>
              ))}
            </ul>
          )}
          <CommentForm save={(formData) => addComment(tripId, activityId, formData)} />
        </div>
      )}
    </div>
  );
}

function VoteButton({
  up,
  title,
  feedback,
  onVote,
}: {
  up: boolean;
  title: string;
  feedback: Feedback;
  onVote: () => void;
}) {
  const names = up ? feedback.up : feedback.down;
  const pressed = feedback.mine === up;
  const Icon = up ? ThumbsUp : ThumbsDown;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "px-2 tabular-nums has-[>svg]:px-2",
        pressed ? "bg-secondary text-ink" : "text-muted-foreground"
      )}
      aria-pressed={pressed}
      aria-label={`Vote ${up ? "for" : "against"} ${title}: ${names.length}`}
      title={names.length > 0 ? names.join(", ") : up ? "Vote for this" : "Vote against this"}
      onClick={onVote}
    >
      <Icon className={pressed ? "fill-current" : undefined} aria-hidden />
      {names.length > 0 && names.length}
    </Button>
  );
}

function CommentForm({ save }: { save: Parameters<typeof useSaveForm>[0] }) {
  const { state, pending, onSubmit } = useSaveForm(save, () => {});
  const id = useId();
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <Label htmlFor={id}>Add a comment</Label>
      {/* A save clears the field. */}
      <Textarea
        key={state.savedAt ?? 0}
        id={id}
        name="text"
        rows={2}
        required
        maxLength={1000}
        aria-describedby={`${id}-error`}
      />
      <FieldError id={`${id}-error`} errors={state.fieldErrors?.text} />
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Posting…" : "Post comment"}
      </Button>
    </form>
  );
}
