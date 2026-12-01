import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { Avatar, cn } from "@/components/ui";
import GlobalSearch from "@/components/GlobalSearch";
import HelpDialog from "@/components/HelpDialog";

const NAV = {
  patient: [
    { label: "Dashboard", to: "/patient", icon: "⌂", end: true },
    { label: "Find Doctor", to: "/patient/find-doctor", icon: "⚕" },
    { label: "Appointments", to: "/patient/appointments", icon: "▦" },
    { label: "Medical History", to: "/patient/medical-history", icon: "♡" },
    { label: "Prescriptions", to: "/patient/prescriptions", icon: "▤" },
    { label: "Profile", to: "/patient/profile", icon: "◉" },
  ],
  doctor: [
    { label: "Dashboard", to: "/doctor", icon: "⌂", end: true },
    { label: "My Schedule", to: "/doctor/schedule", icon: "▦" },
    { label: "Availability", to: "/doctor/availability", icon: "◷" },
    { label: "Patients", to: "/doctor/patients", icon: "☺" },
    { label: "Prescriptions", to: "/doctor/prescriptions", icon: "▤" },
    { label: "Profile", to: "/doctor/profile", icon: "◉" },
  ],
  admin: [
    { label: "Dashboard", to: "/admin", icon: "⌂", end: true },
    { label: "Doctor Approvals", to: "/admin/approvals", icon: "✓" },
    { label: "Users", to: "/admin/users", icon: "☺" },
    { label: "Audit Log", to: "/admin/audit-log", icon: "▤" },
  ],
};

const PORTAL = { patient: "Patient", doctor: "Doctor", admin: "Administrator" };

export default function AppShell({ role }) {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const [sub, setSub] = useState(PORTAL[role]);
  const [help, setHelp] = useState(false);



  useEffect(() => {
    api
      .profile()
      .then(({ profile }) => {
        updateUser({ fullName: profile.fullName, profilePhotoUrl: profile.profilePhotoUrl });
        if (role === "doctor" && profile.doctor) setSub(profile.doctor.specialization);
      })
      .catch(() => {});
  }, [role]); 

  const doLogout = () => {
    logout();
    navigate("/auth");
  };

  const firstName = user.fullName.replace(/^dr\.?\s+/i, "").split(" ")[0];
  const items = NAV[role];
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  const mobileLink = ({ isActive }) =>
    cn("whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium", isActive ? "bg-blue-600 text-white" : "text-slate-600");

  return (
    <div className="min-h-screen bg-[#f4f7fe] md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#12284c] p-4 text-white md:flex">
        <div className="flex items-center gap-3 px-1 pt-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold">+</div>
          <div>
            <p className="text-lg font-bold leading-5">HealthSync</p>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-blue-300">HEALTHCARE PLATFORM</p>
          </div>
        </div>

        <p className="mb-2 mt-8 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-400">WORKSPACE</p>
        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
          {items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  isActive ? "bg-blue-600 text-white" : "text-slate-200 hover:bg-white/10"
                )
              }
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-xs">{i.icon}</span>
              {i.label}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={() => setHelp(true)}
          className="mt-4 rounded-xl bg-white/5 p-3 text-left transition hover:bg-white/10"
        >
          <p className="text-xs font-semibold">Need assistance?</p>
          <p className="mt-1 text-[11px] leading-4 text-slate-400">Manage your healthcare experience with HealthSync.</p>
          <span className="mt-2 inline-block text-[11px] font-semibold text-blue-300">Get help →</span>
        </button>

        <button onClick={doLogout} className="mt-3 flex items-center gap-2 px-3 py-2 text-sm text-slate-200 hover:text-white">
          <span>↪</span> Logout
        </button>
        <p className="px-3 pt-1 text-[10px] text-slate-500">© {new Date().getFullYear()} HealthSync</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
          <div>
            <p className="text-[11px] text-slate-400">HealthSync / {PORTAL[role]}</p>
            <h2 className="text-lg font-bold text-slate-900">Welcome back, {firstName}</h2>
          </div>
          <div className="flex items-center gap-4">
            <GlobalSearch role={role} pages={items} />
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-slate-900">{user.fullName}</p>
                <p className="text-xs text-slate-500">{sub}</p>
              </div>
              <Avatar name={user.fullName} src={user.profilePhotoUrl} className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700" />
            </div>
          </div>
        </header>

        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={mobileLink}>
              {i.label}
            </NavLink>
          ))}
          <button onClick={() => setHelp(true)} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-600">Help</button>
          <button onClick={doLogout} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-red-500">Logout</button>
        </div>

        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>

        <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-200 bg-white px-8 py-3 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} HealthSync. All rights reserved.</span>
          <span>{PORTAL[role]} Portal · {today}</span>
        </footer>
      </div>

      <HelpDialog open={help} onClose={() => setHelp(false)} role={role} />
    </div>
  );
}