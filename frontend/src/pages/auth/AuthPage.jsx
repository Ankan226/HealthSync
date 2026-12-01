import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useForm } from "@/lib/hooks";
import { SPECIALTIES, homeFor } from "@/lib/constants";
import { todayIST } from "@/lib/format";
import { Alert, Button, Field, FileDropzone, PasswordInput, Tabs, inputCls } from "@/components/ui";
import AuthLayout from "./AuthLayout";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;


function validateCommon(v) {
  if (v.fullName.trim().length < 2 || v.fullName.trim().length > 100) return "Full name must be between 2 and 100 characters.";
  if (!EMAIL_RE.test(v.email.trim())) return "Please enter a valid email address.";
  if (!PHONE_RE.test(v.phoneNumber.trim())) return "Please enter a valid phone number.";
  if (v.password.length < 8) return "Password must be at least 8 characters long.";
  if (v.password !== v.confirm) return "Passwords do not match.";
  return "";
}

export default function AuthPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const prefill = location.state?.prefill || {};
  const [tab, setTab] = useState(params.get("tab") === "register" ? "register" : "login");
  const [role, setRole] = useState(params.get("role") === "doctor" ? "doctor" : "patient");
  const [notice, setNotice] = useState("");
  const [loginEmail, setLoginEmail] = useState(prefill.email || "");

  return (
    <AuthLayout wide={tab === "register" && role === "doctor"}>
      <Tabs
        className="mb-5 flex w-full [&>button]:flex-1"
        value={tab}
        onChange={(t) => {
          setTab(t);
          setNotice("");
        }}
        tabs={[
          { value: "login", label: "Login" },
          { value: "register", label: "Register" },
        ]}
      />

      {tab === "login" ? (
        <LoginForm notice={notice} initialEmail={loginEmail} onRegister={() => setTab("register")} />
      ) : (
        <>
          <div className="mb-4 flex items-center gap-3">
            <span className="text-sm font-medium text-slate-800">I am a:</span>
            <Tabs
              className="flex flex-1 [&>button]:flex-1"
              value={role}
              onChange={setRole}
              tabs={[
                { value: "patient", label: "Patient" },
                { value: "doctor", label: "Doctor" },
              ]}
            />
          </div>
          {role === "patient" ? (
            <PatientRegister
              onDone={(email) => {
                setLoginEmail(email);
                setNotice("Account created. Sign in to continue.");
                setTab("login");
              }}
              onSwitch={() => setTab("login")}
            />
          ) : (
            <DoctorRegister prefill={prefill} onSwitch={() => setTab("login")} />
          )}
        </>
      )}
    </AuthLayout>
  );
}



function LoginForm({ notice, initialEmail, onRegister }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [v, , bind] = useForm({ email: initialEmail || "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!v.email || !v.password) return setErr("Email and password are required.");
    setBusy(true);
    try {
      const user = await login(v.email, v.password);
      navigate(homeFor(user.role), { replace: true });
    } catch (ex) {
      if (ex.status === 403 && ex.data?.verificationStatus === "rejected") {
        navigate("/doctor-status", { state: { status: "rejected", email: v.email, reason: ex.data.rejectionReason } });
      } else if (ex.status === 403 && /pending/i.test(ex.message)) {
        navigate("/doctor-status", { state: { status: "pending", email: v.email } });
      } else setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {notice && <Alert tone="success">{notice}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}
      <Field label="Email">
        <input type="email" autoComplete="email" placeholder="you@email.com" className={inputCls} {...bind("email")} />
      </Field>
      <Field label="Password">
        <PasswordInput autoComplete="current-password" placeholder="Your password" {...bind("password")} />
      </Field>
      <div className="text-right">
        <Link to="/forgot-password" className="text-sm font-medium text-slate-700 underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" loading={busy} className="w-full">
        Sign in
      </Button>
      <p className="text-center text-sm text-slate-500">
        New here?{" "}
        <button type="button" onClick={onRegister} className="font-semibold text-slate-800 underline">
          Create an account
        </button>
      </p>
    </form>
  );
}



function PatientRegister({ onDone, onSwitch }) {
  const [v, , bind] = useForm({ fullName: "", email: "", phoneNumber: "", password: "", confirm: "", dateOfBirth: "" });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const problem =
      validateCommon(v) ||
      (!v.dateOfBirth
        ? "Please enter your date of birth."
        : v.dateOfBirth >= todayIST()
        ? "Date of birth must be in the past."
        : !agree
        ? "Please agree to the Terms and Privacy Policy."
        : "");
    if (problem) return setErr(problem);

    setBusy(true);
    try {
      await api.registerPatient({
        fullName: v.fullName.trim(),
        email: v.email.trim(),
        password: v.password,
        phoneNumber: v.phoneNumber.trim(),
        dateOfBirth: v.dateOfBirth, 
      });
      onDone(v.email.trim().toLowerCase());
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      <Field label="Full name">
        <input className={inputCls} placeholder="Alex Johnson" {...bind("fullName")} />
      </Field>
      <Field label="Email">
        <input type="email" className={inputCls} placeholder="you@email.com" {...bind("email")} />
      </Field>
      <Field label="Phone number">
        <input type="tel" className={inputCls} placeholder="+91 98765 43210" {...bind("phoneNumber")} />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <PasswordInput autoComplete="new-password" {...bind("password")} />
      </Field>
      <Field label="Confirm password">
        <PasswordInput autoComplete="new-password" {...bind("confirm")} />
      </Field>
      <Field label="Date of birth">
        <input type="date" max={todayIST()} className={inputCls} {...bind("dateOfBirth")} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-500">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
        <span>
          I agree to the <u>Terms</u> and <u>Privacy Policy</u>
        </span>
      </label>
      <Button type="submit" loading={busy} className="w-full">
        Create account
      </Button>
      <p className="text-center text-sm text-slate-500">
        Already have an account?{" "}
        <button type="button" onClick={onSwitch} className="font-semibold text-slate-800 underline">
          Sign in
        </button>
      </p>
    </form>
  );
}



const SPECIALTY_CANONICAL = {
  cardiologist: "Cardiology",
  dermatologist: "Dermatology",
  "general physician": "General Medicine",
  neurologist: "Neurology",
  pediatrician: "Pediatrics",
  orthopedist: "Orthopedics",
  psychiatrist: "Psychiatry",
  gynecologist: "Gynecology",
  ophthalmologist: "Ophthalmology",
  gastroenterologist: "Gastroenterology",
  endocrinologist: "Endocrinology",
  pulmonologist: "Pulmonology",
  urologist: "Urology",
};

function normalizeDoctorFullName(raw) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^dr\.?\s*/i, "");
  return cleaned ? `Dr. ${cleaned}` : "";
}

function normalizeSpecialty(raw) {
  const trimmed = String(raw || "").trim();
  return SPECIALTY_CANONICAL[trimmed.toLowerCase()] || trimmed;
}

function DoctorRegister({ prefill, onSwitch }) {
  const navigate = useNavigate();
  const [v, , bind] = useForm({
    fullName: prefill.fullName || "",
    email: prefill.email || "",
    phoneNumber: prefill.phoneNumber || "",
    password: "",
    confirm: "",
    specialization: normalizeSpecialty(prefill.specialization || ""),
    qualification: prefill.qualification || "",
    medicalRegistrationNumber: prefill.medicalRegistrationNumber || "",
    experience: prefill.experience || "",
    consultationFee: prefill.consultationFee || "",
  });
  const [file, setFile] = useState(null);
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const isReapply = Boolean(prefill.email);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const problem =
      validateCommon(v) ||
      (!v.specialization
        ? "Please choose a specialty."
        : !v.qualification.trim()
        ? "Qualification is required."
        : !v.medicalRegistrationNumber.trim()
        ? "Medical license number is required."
        : v.experience === "" || Number(v.experience) < 0
        ? "Please enter valid years of experience."
        : v.consultationFee === "" || Number(v.consultationFee) < 0
        ? "Please enter a valid consultation fee."
        : !file
        ? "Please upload your medical license document."
        : !agree
        ? "Please agree to the Terms and Privacy Policy."
        : "");
    if (problem) return setErr(problem);

    const formattedName = normalizeDoctorFullName(v.fullName);
    const canonicalSpec = normalizeSpecialty(v.specialization);

    const payload = {
      fullName: formattedName,
      email: v.email.trim().toLowerCase(),
      phoneNumber: v.phoneNumber.trim(),
      password: v.password,
      specialization: canonicalSpec,
      qualification: v.qualification.trim(),
      medicalRegistrationNumber: v.medicalRegistrationNumber.trim(),
      experience: String(v.experience).trim(),
      consultationFee: String(v.consultationFee).trim(),
    };

    const fd = new FormData();
    Object.entries(payload).forEach(([k, val]) => fd.append(k, val));
    fd.append("medicalLicense", file); 

    setBusy(true);
    try {
      await api.registerDoctor(fd);
      localStorage.setItem(
        "vs_application",
        JSON.stringify({
          email: payload.email,
          fullName: payload.fullName,
          specialization: payload.specialization,
          medicalRegistrationNumber: payload.medicalRegistrationNumber,
          phoneNumber: payload.phoneNumber,
          qualification: payload.qualification,
          experience: payload.experience,
          consultationFee: payload.consultationFee,
        })
      );
      navigate("/doctor-status", { state: { status: "pending", email: payload.email } });
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Alert tone="info">Doctor accounts are reviewed by an admin before activation.</Alert>
      {isReapply && <Alert tone="warn">Update your details and upload your license again to reapply.</Alert>}
      {err && <Alert tone="error">{err}</Alert>}

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Full name">
          <input className={inputCls} placeholder="Dr. Rohan Mehta" {...bind("fullName")} />
        </Field>
        <Field label="Email">
          <input type="email" className={inputCls} {...bind("email")} />
        </Field>
        <Field label="Phone number">
          <input type="tel" className={inputCls} placeholder="+91 98765 43210" {...bind("phoneNumber")} />
        </Field>
        <Field label="Qualification">
          <input className={inputCls} placeholder="MBBS, MD (Neurology)" {...bind("qualification")} />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <PasswordInput autoComplete="new-password" {...bind("password")} />
        </Field>
        <Field label="Confirm password">
          <PasswordInput autoComplete="new-password" {...bind("confirm")} />
        </Field>
        <Field label="Specialty">
          <select className={inputCls} {...bind("specialization")}>
            <option value="">Select specialty</option>
            {SPECIALTIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Medical license number">
          <input className={inputCls} placeholder="DEMO-NEU-2026-001" {...bind("medicalRegistrationNumber")} />
        </Field>
        <Field label="Years of experience">
          <input type="number" min="0" className={inputCls} {...bind("experience")} />
        </Field>
        <Field label="Consultation fee (₹)">
          <input type="number" min="0" className={inputCls} {...bind("consultationFee")} />
        </Field>
      </div>

      <Field as="div" label="Medical license document" hint="Demo license number — not a real medical credential.">
        <FileDropzone file={file} onChange={setFile} />
      </Field>

      <label className="flex items-center gap-2 text-sm text-slate-500">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
        <span>
          I agree to the <u>Terms</u> and <u>Privacy Policy</u>
        </span>
      </label>
      <Button type="submit" loading={busy} className="w-full">
        Submit for approval
      </Button>
      <p className="text-center text-sm text-slate-500">
        Already have an account?{" "}
        <button type="button" onClick={onSwitch} className="font-semibold text-slate-800 underline">
          Sign in
        </button>
      </p>
    </form>
  );
}