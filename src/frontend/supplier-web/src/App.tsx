import { useEffect, useState, type FormEvent } from "react";
import { Command, LockKeyhole, LogIn } from "lucide-react";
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

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const area = window.location.pathname.startsWith("/admin") ? "admin" : "portal";

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/me`, { credentials: "include" })
      .then(async response => response.ok ? setUser(await response.json()) : setUser(null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: "POST", credentials: "include" });
    } finally {
      setUser(null);
      window.location.assign("/login");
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
        body: JSON.stringify({ userName, password })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message ?? "ورود انجام نشد.");
      const signedIn = result as SessionUser;
      setUser(signedIn);
      window.location.assign(signedIn.isAdmin ? "/admin" : "/portal");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ارتباط با سرویس ورود برقرار نشد.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="area-auth"><div className="area-auth-card">در حال بررسی نشست کاربری...</div></div>;

  if (!user) return <div className="area-auth">
    <form className="area-auth-card" onSubmit={login}>
      <div className="area-logo"><Command size={24}/></div>
      <span className="area-eyebrow">سامانه مدیریت تأمین</span>
      <h1>ورود به سامانه</h1>
      <p>برای ادامه، نام کاربری و کلمه عبور خود را وارد کنید.</p>
      <label>نام کاربری<input autoComplete="username" value={userName} onChange={event => setUserName(event.target.value)} required /></label>
      <label>کلمه عبور<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
      {error && <div className="area-error" role="alert">{error}</div>}
      <button className="area-primary" disabled={busy}><LogIn size={17}/>{busy ? "در حال ورود..." : "ورود"}</button>
      <small>احراز هویت از طریق API اصلی Supplier انجام می‌شود.</small>
    </form>
  </div>;

  if (area === "admin" && !user.isAdmin) return <div className="area-auth"><div className="area-auth-card access-denied"><LockKeyhole size={32}/><h1>دسترسی غیرمجاز</h1><p>این بخش فقط برای مدیران سامانه قابل دسترسی است.</p><a href="/portal">بازگشت به پنل کاربری</a></div></div>;
  if (area === "portal" && user.isAdmin) return <div className="area-auth"><div className="area-auth-card access-denied"><LockKeyhole size={32}/><h1>پنل کاربران</h1><p>برای حساب مدیر، از پنل مدیریت استفاده کنید.</p><a href="/admin">ورود به پنل ادمین</a></div></div>;

  return user.isAdmin
    ? <AdminArea user={user} onLogout={logout}/>
    : <PortalArea user={user} onLogout={logout}/>;
}
