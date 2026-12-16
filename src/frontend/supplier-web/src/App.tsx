import { useEffect, useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
ModuleRegistry.registerModules([AllCommunityModule]);
import AdminArea from "./areas/AdminArea";
import PortalArea from "./areas/PortalArea";
import "./areas/areas.css";

type SessionUser = {
  userName: string;
  displayName: string;
  taminKonandehSN: number | string;
  isAdmin: boolean;
};

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

function roleHome(user: SessionUser) {
  return user.isAdmin ? "/admin" : "/portal";
}

function normalizeSession(value: unknown): SessionUser {
  if (!value || typeof value !== "object") {
    throw new Error("پاسخ نشست کاربری از سرور معتبر نیست.");
  }

  const data = value as Record<string, unknown>;
  if (typeof data.userName !== "string" || !data.userName.trim()) {
    throw new Error("اطلاعات نام کاربری در نشست موجود نیست.");
  }

  return {
    userName: data.userName,
    displayName: typeof data.displayName === "string" && data.displayName.trim()
      ? data.displayName
      : data.userName,
    taminKonandehSN: typeof data.taminKonandehSN === "number" || typeof data.taminKonandehSN === "string"
      ? data.taminKonandehSN
      : "",
    isAdmin: data.isAdmin === true
  };
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Enforce the single supported appearance across login, portal and admin.
  useEffect(() => {
    document.documentElement.dataset.theme = "light";
    localStorage.removeItem("supplier.theme");
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/auth/me`, { credentials: "include" })
      .then(async response => {
        if (!response.ok) return null;
        return normalizeSession(await response.json());
      })
      .then(session => {
        if (active) setUser(session);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loading && user) {
      const currentPath = window.location.pathname.toLowerCase();
      const expectedPath = roleHome(user);
      const isKnownPanel = currentPath.startsWith("/admin") || currentPath.startsWith("/portal");
      if (!isKnownPanel || (user.isAdmin && currentPath.startsWith("/portal")) ||
          (!user.isAdmin && currentPath.startsWith("/admin"))) {
        window.location.replace(expectedPath);
      }
    }
  }, [loading, user]);

  const logout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include"
      });
    } finally {
      setUser(null);
      window.location.replace("/login");
    }
  };

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName: userName.trim(), password })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof result.message === "string" ? result.message : "ورود انجام نشد.");
      }

      // Do not trust the login response alone: verify that the browser retained
      // the authentication cookie and that the server can read the new session.
      const sessionResponse = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: "include",
        cache: "no-store"
      });
      if (!sessionResponse.ok) {
        throw new Error("ورود انجام شد، اما نشست کاربری در درخواست بعدی بازیابی نشد. تنظیمات Cookie و دامنه API را بررسی کنید.");
      }

      const signedIn = normalizeSession(await sessionResponse.json());
      setUser(signedIn);
      window.location.replace(roleHome(signedIn));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ارتباط با سرویس ورود برقرار نشد.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="area-auth"><div className="area-auth-card">در حال بررسی نشست کاربری...</div></div>;
  }

  if (user) {
    const currentPath = window.location.pathname.toLowerCase();
    const onAdminPath = currentPath.startsWith("/admin");
    const onPortalPath = currentPath.startsWith("/portal");

    // While the role-based redirect takes place, do not briefly render the
    // other area or show a misleading access-denied screen.
    if ((!onAdminPath && !onPortalPath) ||
        (user.isAdmin && !onAdminPath) ||
        (!user.isAdmin && !onPortalPath)) {
      return <div className="area-auth"><div className="area-auth-card">در حال انتقال به پنل شما...</div></div>;
    }

    return user.isAdmin
      ? <AdminArea user={user} onLogout={logout}/>
      : <PortalArea user={user} onLogout={logout}/>;
  }

  return <div className="area-auth">
    <form className="area-auth-card" onSubmit={login}>
      <div className="area-logo"><img src="/assets/qasem-watermark.webp" alt="نشان قاسم ایران"/></div>
      <span className="area-eyebrow">سامانه مدیریت تأمین</span>
      <h1>ورود به سامانه</h1>
      <p>برای ادامه، نام کاربری و کلمه عبور خود را وارد کنید.</p>
      <label>نام کاربری
        <input autoComplete="username" value={userName}
          onChange={event => setUserName(event.target.value)} required />
      </label>
      <label>کلمه عبور
        <input type="password" autoComplete="current-password" value={password}
          onChange={event => setPassword(event.target.value)} required />
      </label>
      {error && <div className="area-error" role="alert">{error}</div>}
      <button className="area-primary" disabled={busy}>
        <LogIn size={17}/>{busy ? "در حال ورود..." : "ورود"}
      </button>
      <small>احراز هویت از طریق API اصلی Supplier انجام می‌شود.</small>
    </form>
  </div>;
}
