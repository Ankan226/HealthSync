import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useAsync } from "@/lib/hooks";
import { byDateAsc, patientNotifications } from "@/lib/appointments";
import { fmtStamp, todayIST } from "@/lib/format";
import PhotoUploader from "@/components/PhotoUploader";
import { Alert, Badge, Button, Card, CardHeader, ErrorState, Field, Loading, Notifications, PageHeader, inputCls } from "@/components/ui";

const GENDERS = [["male", "Male"], ["female", "Female"], ["other", "Other"], ["prefer_not_to_say", "Prefer not to say"]];
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const addAllergy = (list, text) => {
  const t = text.trim();
  if (!t || list.length >= 20 || list.some((v) => v.toLowerCase() === t.toLowerCase())) return list;
  return [...list, t];
};

function AllergyInput({ value, onChange, text, setText }) {
  const add = () => {
    onChange(addAllergy(value, text));
    setText("");
  };
  return (
    <div>
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {value.map((a) => (
            <span key={a} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
              {a}
              <button type="button" onClick={() => onChange(value.filter((v) => v !== a))} className="text-slate-400 hover:text-red-600">×</button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text.trim() && add()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Type an allergy (e.g. Penicillin) and press Enter"
          className={inputCls}
        />
        <Button type="button" variant="outline" onClick={add}>Add</Button>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const isDoctor = user.role === "doctor";
  const [form, setForm] = useState(null);
  const [pendingAllergy, setPendingAllergy] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const { data, error, reload } = useAsync(async () => {
    const pr = await api.profile();
    let appts = [];
    let rx = [];
    if (!isDoctor) {
      const [a, p] = await Promise.all([api.myAppointments(), api.myPrescriptions()]);
      appts = [...a.appointments].sort(byDateAsc);
      rx = p.prescriptions;
    }
    return { profile: pr.profile, appts, rx };
  }, []);

  useEffect(() => {
    if (!data) return;
    const p = data.profile;
    setPhoto(p.profilePhotoUrl);
    setForm({
      fullName: p.fullName,
      phoneNumber: p.phoneNumber || "",
      dateOfBirth: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : "",
      gender: p.gender || "",
      bloodGroup: p.bloodGroup || "",
      allergies: p.allergies || [],
      qualification: p.doctor?.qualification || "",
      experience: p.doctor?.experience ?? "",
      consultationFee: p.doctor?.consultationFee ?? "",
      bio: p.doctor?.bio || "",
    });
  }, [data]);

  if (!data || !form) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const p = data.profile;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (form.fullName.trim().length < 2) return setMsg({ tone: "error", text: "Please enter your full name." });

    const allergies = addAllergy(form.allergies, pendingAllergy);

    const payload = { fullName: form.fullName, phoneNumber: form.phoneNumber, gender: form.gender, bloodGroup: form.bloodGroup, allergies };
    if (isDoctor) {
      Object.assign(payload, {
        qualification: form.qualification,
        experience: Number(form.experience),
        consultationFee: Number(form.consultationFee),
        bio: form.bio,
      });
    } else {
      payload.dateOfBirth = form.dateOfBirth;
    }

    setBusy(true);
    try {
      const r = await api.updateProfile(payload);
      updateUser({ fullName: r.profile.fullName });
      setPendingAllergy("");
      setForm((f) => ({ ...f, allergies: r.profile.allergies || allergies }));
      setMsg({
        tone: "success",
        text: `Profile saved.${!isDoctor ? ` Allergies on file: ${(r.profile.allergies || []).join(", ") || "none"}.` : ""}`,
      });
      reload();
    } catch (ex) {
      setMsg({ tone: "error", text: ex.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={isDoctor ? "My Profile" : "Profile and Notifications"} subtitle="Manage your personal details and photo." />

      <div className={isDoctor ? "max-w-3xl" : "grid gap-6 lg:grid-cols-[1.6fr_1fr]"}>
        <Card>
          <CardHeader title="Personal details" subtitle={`Member since ${fmtStamp(p.createdAt)}`} />
          <form onSubmit={save} className="space-y-5 p-5">
            <PhotoUploader
              name={form.fullName}
              photoUrl={photo}
              onChange={(url) => {
                setPhoto(url);
                updateUser({ profilePhotoUrl: url });
              }}
            />

            {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name"><input className={inputCls} value={form.fullName} onChange={set("fullName")} /></Field>
              <Field label="Email" hint="Email can't be changed."><input disabled className={inputCls} value={p.email} /></Field>
              <Field label="Phone"><input type="tel" className={inputCls} value={form.phoneNumber} onChange={set("phoneNumber")} /></Field>

              {!isDoctor && (
                <>
                  <Field label="Date of birth"><input type="date" max={todayIST()} className={inputCls} value={form.dateOfBirth} onChange={set("dateOfBirth")} /></Field>
                  <Field label="Gender">
                    <select className={inputCls} value={form.gender} onChange={set("gender")}>
                      <option value="">Select</option>
                      {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </Field>
                  <Field label="Blood group">
                    <select className={inputCls} value={form.bloodGroup} onChange={set("bloodGroup")}>
                      <option value="">Select</option>
                      {BLOOD.map((b) => <option key={b}>{b}</option>)}
                    </select>
                  </Field>
                </>
              )}
            </div>

            {!isDoctor && (
              <Field as="div" label="Allergies" hint="Shared with doctors you book so they can treat you safely. Press Enter or Add after each one. Anything left in the box is saved when you press Save.">
                <AllergyInput value={form.allergies} onChange={(allergies) => setForm((f) => ({ ...f, allergies }))} text={pendingAllergy} setText={setPendingAllergy} />
              </Field>
            )}

            {isDoctor && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Specialty" hint="Specialty and license changes need admin review."><input disabled className={inputCls} value={p.doctor?.specialization || ""} /></Field>
                  <Field label="Medical license number">
                    <div className="flex items-center gap-2">
                      <input disabled className={inputCls} value={p.doctor?.medicalRegistrationNumber || ""} />
                      <Badge tone="green">{p.doctor?.verificationStatus}</Badge>
                    </div>
                  </Field>
                  <Field label="Qualification"><input className={inputCls} value={form.qualification} onChange={set("qualification")} /></Field>
                  <Field label="Years of experience"><input type="number" min="0" className={inputCls} value={form.experience} onChange={set("experience")} /></Field>
                  <Field label="Consultation fee (₹)"><input type="number" min="0" className={inputCls} value={form.consultationFee} onChange={set("consultationFee")} /></Field>
                </div>
                <Field label="Short bio" hint={`${form.bio.length}/500 · Shown to patients when they choose a doctor.`}>
                  <textarea rows={3} maxLength={500} className={inputCls} value={form.bio} onChange={set("bio")} />
                </Field>
              </>
            )}

            <Button type="submit" loading={busy}>Save changes</Button>
          </form>
        </Card>

        {!isDoctor && <Notifications items={patientNotifications(data.appts, data.rx)} />}
      </div>
    </>
  );
}