"use client";
import { useState } from "react";
import { api } from "./ui";
export function UploadField({
  name,
  initial,
  disabled,
}: {
  name: string;
  initial: string;
  disabled: boolean;
}) {
  const [url, setUrl] = useState(initial);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        type="url"
        name={name}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        readOnly={disabled}
        placeholder="https://…"
      />
      <input
        type="file"
        aria-label={"Upload " + name.replaceAll("_", " ")}
        disabled={disabled || busy}
        accept={
          name === "presentation_pdf"
            ? "application/pdf"
            : "image/png,image/jpeg,image/webp"
        }
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          setMessage("Uploading…");
          try {
            const signed = await api("uploads/sign", {
              type: file.type,
              size: file.size,
            });
            const body = new FormData();
            Object.entries(signed.fields).forEach(([k, v]) =>
              body.append(k, String(v)),
            );
            body.append("file", file);
            const response = await fetch(signed.url, { method: "POST", body });
            if (!response.ok) throw Error("Upload failed. Please try again.");
            setUrl(signed.fileUrl);
            setMessage("File uploaded. Save your project to keep this link.");
          } catch (err) {
            setMessage((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      {message && <small role="status">{message}</small>}
    </>
  );
}
