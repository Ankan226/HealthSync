import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { Alert, Avatar, Button } from "@/components/ui";

export default function PhotoUploader({ name, photoUrl, onChange }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pick = async (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setErr("Only JPG, PNG or WebP images are allowed.");
    if (file.size > 5 * 1024 * 1024) return setErr("Image must be smaller than 5 MB.");
    setErr("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const r = await api.uploadPhoto(fd);
      onChange(r.profilePhotoUrl);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setErr("");
    setBusy(true);
    try {
      await api.removePhoto();
      onChange(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar name={name} src={photoUrl} className="h-20 w-20 rounded-xl text-lg" />
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" loading={busy} onClick={() => inputRef.current?.click()}>
              {photoUrl ? "Change photo" : "Upload photo"}
            </Button>
            {photoUrl && (
              <Button type="button" variant="ghost" size="sm" className="text-red-600" disabled={busy} onClick={remove}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-500">JPG, PNG or WebP · max 5 MB</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {err && <Alert tone="error" className="mt-3">{err}</Alert>}
    </div>
  );
}