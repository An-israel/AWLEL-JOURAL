"use client";

import { Forward } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { FieldError, Label, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { forwardSubmission } from "../actions";

export interface ForwardFile {
  id: string;
  name: string;
  meta: string;
  /** Ticked when the dialog opens: the latest manuscript. */
  preselected: boolean;
}

/** Commas, semicolons, spaces or new lines between addresses all work. */
const splitEmails = (raw: string) =>
  raw
    .split(/[\s,;]+/)
    .map((e) => e.replace(/^<|>$/g, "").trim())
    .filter(Boolean);

/**
 * Emails a copy of the submission, with the chosen files attached, to any
 * addresses typed in. Staff only; the author is not told.
 */
export function ForwardButton({ submissionId, files }: { submissionId: string; files: ForwardFile[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState("");
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState(() => new Set(files.filter((f) => f.preselected).map((f) => f.id)));
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setError(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Forward aria-hidden /> Forward
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader
          title="Forward this submission"
          description="The people you list get its details and the files you tick, attached. The author isn't told."
        />
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const list = splitEmails(emails);
            if (list.length === 0) return setError("Type at least one email address.");
            start(async () => {
              const r = await forwardSubmission({
                submissionId,
                emails: list,
                note: note || undefined,
                fileIds: [...picked],
              });
              if (!r.ok) {
                setError(r.fieldErrors?.emails);
                return void toast.error(r.message);
              }
              toast.success(r.message ?? "Sent");
              setEmails("");
              setNote("");
              setError(undefined);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          <div>
            <Label htmlFor="fw-to">Send to</Label>
            <Textarea
              id="fw-to"
              rows={2}
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="name@unn.edu.ng, another@unn.edu.ng"
              className="mt-1.5"
              aria-describedby="fw-to-hint fw-to-error"
              aria-invalid={error ? true : undefined}
              autoComplete="email"
            />
            <p id="fw-to-hint" className="mt-1 text-xs text-ink-muted">
              One or more email addresses, separated by commas.
            </p>
            <FieldError id="fw-to-error">{error}</FieldError>
          </div>
          <div>
            <Label htmlFor="fw-note">Message (optional)</Label>
            <Textarea
              id="fw-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Please find below a new submission to the journal."
              className="mt-1.5"
            />
          </div>
          {files.length ? (
            <fieldset>
              <legend className="text-sm font-medium">Attach</legend>
              <ul className="mt-1.5 space-y-1.5">
                {files.map((f) => (
                  <li key={f.id}>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4"
                        checked={picked.has(f.id)}
                        onChange={(e) =>
                          setPicked((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(f.id);
                            else next.delete(f.id);
                            return next;
                          })
                        }
                      />
                      <span>
                        {f.name}
                        <span className="block text-xs text-ink-muted">{f.meta}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : (
            <p className="text-sm text-ink-muted">
              No files have been uploaded, so only the details will be sent.
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Sending…" : "Send"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
