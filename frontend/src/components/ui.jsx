import { useRef, useState } from "react";
import { initials } from "@/lib/format";

export const cn = (...c) => c.filter(Boolean).join(" ");

export const inputCls =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500";

export function Spinner({ small }) {
  return (
    <span
      className={cn(
        "inline-block animate-spin rounded-full border-2 border-current border-t-transparent",
        small ? "h-3.5 w-3.5" : "h-6 w-6 text-blue-600"
      )}
    />
  );
}

export const Loading = () => (
  <div className="flex justify-center py-16">
    <Spinner />
  </div>
);

export function ErrorState({ error, onRetry }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-red-100 bg-red-50 p-6 text-center">
      <p className="text-sm text-red-700">{error}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Button({ variant = "primary", size = "md", loading, className, children, ...props }) {
  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2.5 text-sm" };
  const variants = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    outline: "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
        sizes[size],
        variants[variant],
        className
      )}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function Field({ as: Tag = "label", label, hint, error, required, className, children }) {
  return (
    <Tag className={cn("block", className)}>
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-slate-800">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-red-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      ) : null}
    </Tag>
  );
}

export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={cn(inputCls, "pr-16")} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

const tones = {
  blue: "bg-blue-50 text-blue-700",
  green: "bg-green-50 text-green-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  slate: "bg-slate-100 text-slate-600",
};
export const Badge = ({ tone = "slate", children, className }) => (
  <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
    {children}
  </span>
);

const alertTones = {
  info: "border-blue-100 bg-blue-50 text-blue-700",
  error: "border-red-100 bg-red-50 text-red-700",
  success: "border-green-100 bg-green-50 text-green-700",
  warn: "border-amber-100 bg-amber-50 text-amber-800",
};
export const Alert = ({ tone = "info", children, className }) => (
  <div className={cn("rounded-lg border px-3 py-2.5 text-sm", alertTones[tone], className)}>{children}</div>
);

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cn("inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            "rounded-md px-4 py-1.5 text-sm font-semibold transition",
            value === t.value ? "bg-blue-50 text-blue-600" : "text-slate-500 hover:text-slate-800"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const Card = ({ className, children }) => (
  <div className={cn("rounded-xl border border-slate-200 bg-white", className)}>{children}</div>
);

export const CardHeader = ({ title, subtitle, action }) => (
  <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
    <div>
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const StatCard = ({ label, value, hint }) => (
  <Card className="p-5">
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </Card>
);

export const PageHeader = ({ title, subtitle, right }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {right}
  </div>
);

export const EmptyState = ({ children }) => <div className="px-5 py-10 text-center text-sm text-slate-500">{children}</div>;

import { assetUrl } from "@/lib/api";

export const Avatar = ({ name, src, className }) => (
  <div
    className={cn(
      "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-xs font-semibold text-slate-600",
      className
    )}
  >
    {src ? <img src={assetUrl(src)} alt={name} className="h-full w-full object-cover" /> : initials(name)}
  </div>
);

export function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        {title && <h3 className="mb-3 text-base font-semibold text-slate-900">{title}</h3>}
        {children}
      </div>
    </div>
  );
}


export function FileDropzone({ file, onChange, maxMB = 10, label = "Drag & drop a file here, or" }) {
  const inputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const allowed = ["image/jpeg", "image/png", "application/pdf"];

  const pick = (f) => {
    if (!f) return;
    if (!allowed.includes(f.type)) return setError("Only JPG, PNG and PDF files are allowed.");
    if (f.size > maxMB * 1024 * 1024) return setError(`File must be smaller than ${maxMB} MB.`);
    setError("");
    onChange(f);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm",
          drag ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-slate-50"
        )}
      >
        {file ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="font-medium text-slate-800">{file.name}</span>
            <span className="text-xs text-slate-500">{Math.max(1, Math.round(file.size / 1024))} KB</span>
            <button type="button" onClick={() => onChange(null)} className="text-xs font-medium text-red-600">
              Remove
            </button>
          </div>
        ) : (
          <>
            <p className="text-slate-500">{label}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              Browse files
            </Button>
            <p className="text-xs text-slate-400">JPG, PNG or PDF · max {maxMB} MB</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.pdf"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function Notifications({ items }) {
  const [read, setRead] = useState(false);
  return (
    <Card>
      <CardHeader
        title="Notifications"
        action={!read && items.length > 0 ? <Badge tone="blue">{items.length} new</Badge> : null}
      />
      {items.length === 0 ? (
        <EmptyState>You're all caught up.</EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id} className="px-5 py-3">
                <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
                  {!read && <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />}
                  {n.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{n.body}</p>
              </li>
            ))}
          </ul>
          <div className="border-t border-slate-100 px-5 py-3">
            <button onClick={() => setRead(true)} className="text-xs font-medium text-blue-600">
              Mark all as read
            </button>
          </div>
        </>
      )}
    </Card>
  );
}