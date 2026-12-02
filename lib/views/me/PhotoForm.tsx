"use client";

import { useActionState, useState } from "react";
import Avatar from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Field, FormMessage } from "../ui/Field";

// View: the "Profile photo" part of /me/edit — a preview (the current photo or the initials; once a
// file is chosen, that file), Upload (one file input) and Remove photo (with a confirmation). The
// error sits next to the field, in our voice. Without photo uploads configured, a short note replaces
// the input (Remove photo still works for a photo saved earlier).
// The browser's check here (type and size) is only a quick hint so a too-big file isn't sent for
// nothing: the SERVER checks the file's real bytes again (UserModel.checkPhoto) — the browser is
// never trusted. The forms send NO user id: the Server Actions use the logged-in account.
// A Client Component for useActionState, the preview and the confirmation dialog.

export type PhotoFormState = { error?: string; message?: string; done?: number };

type Props = {
  name: string;
  photoUrl?: string;
  configured: boolean;
  notConfiguredNote: string;
  invalidMessage: string;
  maxBytes: number;
  uploadAction: (state: PhotoFormState, formData: FormData) => Promise<PhotoFormState>;
  removeAction: (state: PhotoFormState, formData: FormData) => Promise<PhotoFormState>;
};

const TYPES = ["image/jpeg", "image/png", "image/webp"];

const fileInputClasses =
  "block w-full text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-control file:border file:border-border-strong " +
  "file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-ink hover:file:bg-subtle";

// The file input and the preview of the chosen file. Re-created (key) after every answer from the
// server, so the choice and its preview are cleared together with the form.
function Picker({ name, photoUrl, error, invalidMessage, maxBytes, pending }: {
  name: string;
  photoUrl?: string;
  error?: string;
  invalidMessage: string;
  maxBytes: number;
  pending: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="shrink-0">
        {preview ? (
          // A local preview (blob: address) of the chosen file — next/image can't show those
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" aria-hidden="true" className="h-16 w-16 rounded-full bg-subtle object-cover" />
        ) : (
          <Avatar name={name} size="xl" photoUrl={photoUrl} />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Field label="Choose a photo" hint="JPEG, PNG or WebP, up to 2 MB. It is cropped to a square around your face." error={hint ?? error}>
          <input
            type="file"
            name="photo"
            accept={TYPES.join(",")}
            className={fileInputClasses}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (preview) URL.revokeObjectURL(preview);
              if (!file) {
                setPreview(null);
                setHint(null);
              } else if (!TYPES.includes(file.type) || file.size > maxBytes) {
                setPreview(null);
                setHint(invalidMessage);
              } else {
                setPreview(URL.createObjectURL(file));
                setHint(null);
              }
            }}
          />
        </Field>
        <div>
          <Button type="submit" variant="secondary" disabled={pending || hint !== null}>
            {pending ? "Uploading…" : "Upload photo"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function PhotoForm({ name, photoUrl, configured, notConfiguredNote, invalidMessage, maxBytes, uploadAction, removeAction }: Props) {
  const [uploadState, upload, uploading] = useActionState(uploadAction, {});
  const [removeState, remove, removing] = useActionState(removeAction, {});
  // The newest answer of the two forms is the one shown
  const latest = (removeState.done ?? 0) > (uploadState.done ?? 0) ? removeState : uploadState;

  return (
    <div className="flex flex-col gap-4">
      {latest.message && <FormMessage tone="success">{latest.message}</FormMessage>}
      {latest === removeState && removeState.error && <FormMessage tone="error">{removeState.error}</FormMessage>}

      {configured ? (
        <form action={upload} noValidate>
          <Picker
            key={uploadState.done ?? 0}
            name={name}
            photoUrl={photoUrl}
            error={latest === uploadState ? uploadState.error : undefined}
            invalidMessage={invalidMessage}
            maxBytes={maxBytes}
            pending={uploading}
          />
        </form>
      ) : (
        <div className="flex items-center gap-4">
          <Avatar name={name} size="xl" photoUrl={photoUrl} />
          <p className="rounded-control bg-subtle px-3 py-2 text-sm text-muted">{notConfiguredNote}</p>
        </div>
      )}

      {photoUrl && (
        <form
          action={remove}
          onSubmit={(event) => {
            if (!window.confirm("Remove your photo? Your initials will show instead.")) event.preventDefault();
          }}
          className="border-t border-border pt-4"
        >
          <Button type="submit" variant="danger" disabled={removing}>
            {removing ? "Removing…" : "Remove photo"}
          </Button>
        </form>
      )}
    </div>
  );
}
