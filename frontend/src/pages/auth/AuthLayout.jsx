import { cn } from "@/components/ui";

export default function AuthLayout({ children, wide }) {
  return (
    <div className="auth-page relative flex min-h-screen items-center justify-center overflow-hidden p-4 sm:p-8">

      {/* Full-screen moving background */}
      <video
        className="auth-video"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
      >
        <source
          src="/healthcare-background.mp4"
          type="video/mp4"
        />
      </video>

      {/* Background overlay */}
      <div className="auth-overlay" />

      {/* Decorative lighting */}
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />

      {/* Authentication card */}
      <div
        className={cn(
          "auth-container relative z-10 grid w-full overflow-hidden rounded-3xl",
          "border border-white/40 shadow-2xl",
          "lg:grid-cols-[0.9fr_1.1fr]",
          wide ? "max-w-6xl" : "max-w-5xl"
        )}
      >

        {/* Left branding */}
        <section className="auth-brand-panel hidden flex-col justify-between p-10 text-white lg:flex xl:p-14">

          <div>
            <div className="mb-16 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/30 bg-white/20 text-2xl">
                ✚
              </div>

              <div>
                <h1 className="text-2xl font-bold">
                  HealthSync
                </h1>
                <p className="text-xs tracking-widest text-blue-50">
                  Whatever we save, saves us.
                </p>
              </div>
            </div>

            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-2 text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              SMART HEALTHCARE PLATFORM
            </div>

            <h2 className="mb-6 text-4xl font-bold leading-tight xl:text-5xl">
              Your Health.
              <br />
              Your Doctors.
              <br />
              <span className="text-blue-100">
                One Connected Platform.
              </span>
            </h2>

            <p className="max-w-sm text-base leading-7 text-white/90">
              A smarter way to manage appointments, medical records,
              prescriptions and healthcare interactions.
            </p>
          </div>

          <div className="mt-12">
            <div className="mb-5 h-px bg-white/30" />

            <div className="flex justify-between text-xs text-white/90">
              <span>Secure Healthcare Access</span>
              <span>© {new Date().getFullYear()} HealthSync</span>
            </div>
          </div>
        </section>

        {/* Right authentication form */}
        <section className="auth-form-panel min-w-0 p-6 sm:p-10 xl:p-12">

          <div className="mb-8 text-center lg:hidden">
            <h1 className="text-3xl font-bold text-slate-900">
              HealthSync
            </h1>
            <p className="text-sm text-slate-500">
              Your care, connected.
            </p>
          </div>

          <div className="mx-auto w-full max-w-xl">
            {children}
          </div>

        </section>
      </div>
    </div>
  );
}
