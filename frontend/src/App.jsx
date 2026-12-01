import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { homeFor } from "@/lib/constants";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppShell from "@/components/AppShell";

import AuthPage from "@/pages/auth/AuthPage";
import ForgotPassword from "@/pages/auth/ForgotPassword";
import ResetPassword from "@/pages/auth/ResetPassword";
import DoctorStatus from "@/pages/auth/DoctorStatus";

import PatientDashboard from "@/pages/patient/PatientDashboard";
import FindDoctor from "@/pages/patient/FindDoctor";
import PatientAppointments from "@/pages/patient/PatientAppointments";
import MedicalHistory from "@/pages/patient/MedicalHistory";
import PatientPrescriptions from "@/pages/patient/PatientPrescriptions";

import DoctorDashboard from "@/pages/doctor/DoctorDashboard";
import DoctorSchedule from "@/pages/doctor/DoctorSchedule";
import Availability from "@/pages/doctor/Availability";
import DoctorPatients from "@/pages/doctor/DoctorPatients";
import PatientRecord from "@/pages/doctor/PatientRecord";
import DoctorPrescriptions from "@/pages/doctor/DoctorPrescriptions";

import AdminDashboard from "@/pages/admin/AdminDashboard";
import DoctorApprovals from "@/pages/admin/DoctorApprovals";
import AdminUsers from "@/pages/admin/AdminUsers";
import AuditLog from "@/pages/admin/AuditLog";

import ProfilePage from "@/pages/shared/ProfilePage";

function RootRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user.role) : "/auth"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/doctor-status" element={<DoctorStatus />} />

      <Route element={<ProtectedRoute role="patient" />}>
        <Route path="/patient" element={<AppShell role="patient" />}>
          <Route index element={<PatientDashboard />} />
          <Route path="find-doctor" element={<FindDoctor />} />
          <Route path="appointments" element={<PatientAppointments />} />
          <Route path="medical-history" element={<MedicalHistory />} />
          <Route path="prescriptions" element={<PatientPrescriptions />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="doctor" />}>
        <Route path="/doctor" element={<AppShell role="doctor" />}>
          <Route index element={<DoctorDashboard />} />
          <Route path="schedule" element={<DoctorSchedule />} />
          <Route path="availability" element={<Availability />} />
          <Route path="patients" element={<DoctorPatients />} />
          <Route path="patients/:patientId" element={<PatientRecord />} />
          <Route path="prescriptions" element={<DoctorPrescriptions />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="admin" />}>
        <Route path="/admin" element={<AppShell role="admin" />}>
          <Route index element={<AdminDashboard />} />
          <Route path="approvals" element={<DoctorApprovals />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="audit-log" element={<AuditLog />} />
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}