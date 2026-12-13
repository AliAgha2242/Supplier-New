import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Activity, Building2, Check, ChevronDown, ChevronLeft, Command, FileText, Folder,
  Menu, Moon, Package, Palette, PanelRightClose, PanelRightOpen, Search, Settings2,
  ShieldCheck, ShoppingBag, Sun, Truck, Users, X, LogOut, RefreshCw, LockKeyhole
} from "lucide-react";
import "./styles.css";

type Theme = "light" | "dark" | "system";
type Accent = "violet" | "blue" | "emerald" | "rose" | "amber";
type Preferences = { theme: Theme; accent: Accent; density: "comfortable" | "compact"; fontScale: number; sidebarCollapsed: boolean };
type SessionUser = { userName: string; displayName: string; taminKonandehSN: number | string; isAdmin: boolean };
type LegacyUser = { taminKonandehLoginSN: number; taminKonandehSN: number; taminKonandehDs: string | null; userName: string; isAdmin: boolean | null; userStatus: boolean | null; taminKonandehNo: string | null; vahedeTejariSN: number | null };
type AccessGroup = { groupAccessTaminKonandehSN: number; groupAccessTaminKonandehNO: string | null; groupAccessTaminKonandehDS: string | null; reports: string[]; userIds: number[] };

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
const defaults: Preferences = { theme: "light", accent: "violet", density: "comfortable", fontScale: 110, sidebarCollapsed: false };
const palettes: { id: Accent; label: string; color: string }[] = [
  { id: "violet", label: "بنفش", color: "#7257e8" }, { id: "blue", label: "آبی", color: "#3478e5" },
  { id: "emerald", label: "سبز", color: "#079b78" }, { id: "rose", label: "صورتی", color: "#df547d" },
  { id: "amber", label: "کهربایی", color: "#d58a21" },
];
function loadPreferences(): Preferences {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem("supplier.preferences.v1") ?? "{}") }; }
  catch { return defaults; }
}
const reportInfo: Record<string, { title: string; category: string }> = {
  ForooshMojoodiShoab: { title: "فروش و موجودی شعب", category: "گزارشات عمومی" },
  ForooshMojoodiKala: { title: "فروش و موجودی کالایی", category: "گزارشات عمومی" },
  ForooshMojoodiKalaShoab: { title: "فروش و موجودی کالایی شعب", category: "گزارشات عمومی" },
  ForooshMojoodiKalaShoabMahanehNew: { title: "فروش و موجودی کالایی شعب ماهانه", category: "گزارشات عمومی" },
  RavandForooshNew: { title: "روند فروش", category: "گزارشات عمومی" },
  AmalkardeKalaeeyMoshtariyan: { title: "عملکرد کالایی مشتریان شعب ماهانه", category: "گزارشات مشتریان" },
  AmalkardeKalaeeyMoshtariyan_Address: { title: "عملکرد کالایی مشتریان شعب ماهانه با آدرس", category: "گزارشات مشتریان با آدرس" },
  ForooshPakhshKala: { title: "فروش کالا در شعب با تاریخ پخش", category: "گزارشات فروش با تاریخ پخش" },
  TaminMojoodiWebService: { title: "موجودی معادل وب‌سرویس", category: "گزارشات وب‌سرویس" },
  TaminForooshWebService: { title: "فروش معادل وب‌سرویس", category: "گزارشات وب‌سرویس" },
  ForooshKhalesMojoodi: { title: "فروش خالص و موجودی", category: "گزارشات وب‌سرویس" },
  ForooshkhalesMojoodi: { title: "فروش خالص و موجودی", category: "گزارشات وب‌سرویس" },
  ForooshWebService: { title: "فروش معادل وب‌سرویس", category: "گزارشات وب‌سرویس" },
  TaghirNerkhWebService: { title: "تغییر نرخ", category: "گزارشات تغییر نرخ" },
  ForooshMojodi_Codegeneric: { title: "فروش و موجودی دارو با کد ژنریک", category: "گزارشات کد ژنریک" },
  VazyateEnghezayeKala: { title: "وضعیت انقضای کالا", category: "گزارشات تاریخ انقضا" },
  ZamaneBeroozResani: { title: "زمان آخرین بروزرسانی اطلاعات", category: "گزارشات بروزرسانی" },
  MojoodiTaminkonandeganParsdaroo: { title: "موجودی مواد اولیه پارس دارو", category: "گزارشات پارس دارو" },
  ForooshTaminkonandehgan: { title: "درخواست فروش از تأمین‌کنندگان", category: "درخواست‌های فروش" },
};
const businessLinks = [
  { name: "تأمین‌کنندگان", icon: Truck }, { name: "کالاها", icon: Package },
  { name: "فروش", icon: ShoppingBag }, { name: "شعب و واحدها", icon: Building2 },
];
const reportTitle = (name: string) => reportInfo[name]?.title ?? name;
const reportCategory = (name: string) => reportInfo[name]?.category ?? "سایر گزارش‌ها";

export default function App() {
  const [prefs, setPrefs] = useState(loadPreferences);
  const [settings, setSettings] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [active, setActive] = useState("گزارش‌ها");
  const [search, setSearch] = useState("");
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [userNameInput, setUserNameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [reports, setReports] = useState<string[]>([]);
  const [users, setUsers] = useState<LegacyUser[]>([]);
  const [groups, setGroups] = useState<AccessGroup[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/me`, { credentials: "include" })
      .then(async response => response.ok ? setSessionUser(await response.json()) : setSessionUser(null))
      .catch(() => setSessionUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    if (!sessionUser) return;
    let cancelled = false;
    setDataLoading(true);
    setDataError("");
    const load = async () => {
      const reportResponse = await fetch(`${API_BASE}/api/reports`, { credentials: "include" });
      if (!reportResponse.ok) throw new Error("دریافت فهرست گزارش‌های مجاز انجام نشد.");
      const reportData = await reportResponse.json() as string[];
      let userData: LegacyUser[] = [];
      let groupData: AccessGroup[] = [];
      if (sessionUser.isAdmin) {
        const [userResponse, groupResponse] = await Promise.all([
          fetch(`${API_BASE}/api/admin/users`, { credentials: "include" }),
          fetch(`${API_BASE}/api/admin/access-groups`, { credentials: "include" })
        ]);
        if (!userResponse.ok || !groupResponse.ok) throw new Error("دریافت اطلاعات مدیریت سیستم انجام نشد.");
        userData = await userResponse.json();
        groupData = await groupResponse.json();
      }
      if (!cancelled) { setReports(reportData); setUsers(userData); setGroups(groupData); }
    };
    load().catch(error => { if (!cancelled) setDataError(error instanceof Error ? error.message : "خطا در دریافت اطلاعات"); })
      .finally(() => { if (!cancelled) setDataLoading(false); });
    return () => { cancelled = true; };
  }, [sessionUser]);

  useEffect(() => {
    localStorage.setItem("supplier.preferences.v1", JSON.stringify(prefs));
    const dark = prefs.theme === "dark" || (prefs.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.accent = prefs.accent;
    document.documentElement.dataset.density = prefs.density;
    document.documentElement.style.setProperty("--font-scale", String(prefs.fontScale / 100));
  }, [prefs]);

  const change = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setPrefs(p => ({ ...p, [key]: value }));
  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoginError(""); setLoginLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName: userNameInput, password: passwordInput })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message ?? "ورود انجام نشد. اتصال API را بررسی کنید.");
      setSessionUser(result as SessionUser); setPasswordInput("");
    } catch (error) { setLoginError(error instanceof Error ? error.message : "ارتباط با سرویس ورود برقرار نشد."); }
    finally { setLoginLoading(false); }
  };
  const handleLogout = async () => {
    try { await fetch(`${API_BASE}/api/auth/logout`, { method: "POST", credentials: "include" }); }
    finally { setSessionUser(null); setActive("گزارش‌ها"); setReports([]); setUsers([]); setGroups([]); }
  };

  const navigation = [
    { heading: "گزارش‌ها", links: [{ name: "گزارش‌ها", icon: FileText }] },
    ...(sessionUser?.isAdmin ? [{ heading: "مدیریت سیستم", links: [
      { name: "مدیریت کاربران و دسترسی‌ها", icon: Users }, { name: "گروه‌های دسترسی", icon: ShieldCheck }
    ] }] : []),
    { heading: "مدیریت کسب‌وکار", links: businessLinks }
  ];
  const filteredReports = reports.filter(name => reportTitle(name).toLocaleLowerCase().includes(search.toLocaleLowerCase()) || name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const groupedReports = useMemo(() => filteredReports.reduce<Record<string, string[]>>((acc, name) => {
    const category = reportCategory(name); (acc[category] ??= []).push(name); return acc;
  }, {}), [filteredReports]);
  const filteredUsers = users.filter(user => [user.taminKonandehDs, user.userName, user.taminKonandehNo].some(value => (value ?? "").toLocaleLowerCase().includes(search.toLocaleLowerCase())));

  if (authLoading) return <div className="auth-screen"><div className="auth-card"><div className="auth-logo"><Command size={23}/></div><h1>Supplier</h1><p>در حال بررسی نشست کاربری...</p></div></div>;
  if (!sessionUser) return <div className="auth-screen"><form className="auth-card" onSubmit={handleLogin}>
    <div className="auth-logo"><Command size={23}/></div><span className="auth-eyebrow">سامانه مدیریت تأمین</span><h1>خوش آمدید</h1><p>برای ورود، اطلاعات حساب کاربری خود را وارد کنید.</p>
    <label>نام کاربری<input autoComplete="username" value={userNameInput} onChange={e=>setUserNameInput(e.target.value)} required /></label>
    <label>کلمه عبور<input type="password" autoComplete="current-password" value={passwordInput} onChange={e=>setPasswordInput(e.target.value)} required /></label>
    {loginError && <div className="auth-error" role="alert">{loginError}</div>}
    <button className="auth-submit" type="submit" disabled={loginLoading}>{loginLoading ? "در حال ورود..." : "ورود به سامانه"}</button>
    <small>احراز هویت از طریق سرویس اصلی Supplier انجام می‌شود.</small>
  </form></div>;

  const pageTitle = active;
  return <div className="app-shell">
    {mobileMenu && <button className="scrim" aria-label="بستن منو" onClick={() => setMobileMenu(false)} />}
    <aside className={`sidebar ${prefs.sidebarCollapsed ? "collapsed" : ""} ${mobileMenu ? "mobile-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><Command size={21}/></div><div className="brand-copy"><b>Supplier</b><span>مدیریت هوشمند تأمین</span></div><button className="icon-btn close-mobile" onClick={() => setMobileMenu(false)}><X size={18}/></button></div>
      <div className="workspace"><span className="workspace-logo">S</span><span className="workspace-copy"><b>سامانه تأمین</b><small>پنل کاربران</small></span></div>
      <nav>{navigation.map(group => <section className="nav-group" key={group.heading}><label>{group.heading}</label>{group.links.map(link => <button key={link.name} onClick={() => { setActive(link.name); setSearch(""); setMobileMenu(false); }} className={`nav-link ${active === link.name ? "active" : ""}`} title={prefs.sidebarCollapsed ? link.name : undefined} aria-current={active === link.name ? "page" : undefined}><link.icon size={18}/><span>{link.name}</span></button>)}</section>)}</nav>
      <div className="sidebar-bottom"><div className="profile"><div className="user-avatar">{(sessionUser.displayName || sessionUser.userName).slice(0,1)}</div><div className="profile-copy"><b>{sessionUser.displayName || sessionUser.userName}</b><small>{sessionUser.isAdmin ? "مدیر سیستم" : "کاربر سامانه"}</small></div><button className="icon-btn" onClick={() => setSettings(true)} aria-label="تنظیمات ظاهر"><Palette size={18}/></button></div></div>
    </aside>
    <main className={`main ${prefs.sidebarCollapsed ? "wide" : ""}`}>
      <header className="topbar"><div className="top-left"><button className="icon-btn mobile-trigger" onClick={() => setMobileMenu(true)} aria-label="باز کردن منو"><Menu size={20}/></button><button className="icon-btn sidebar-toggle" onClick={() => change("sidebarCollapsed", !prefs.sidebarCollapsed)} aria-label="تغییر اندازه منو">{prefs.sidebarCollapsed ? <PanelRightOpen size={19}/> : <PanelRightClose size={19}/>}</button><div className="breadcrumb"><b>{pageTitle}</b></div></div><div className="top-actions"><label className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جستجو..."/></label><button className="user-menu" onClick={handleLogout} title="خروج از حساب"><div className="user-avatar mini">{(sessionUser.displayName || sessionUser.userName).slice(0,1)}</div>خروج<LogOut size={15}/></button></div></header>
      <div className="page">
        {dataError && <div className="data-error">{dataError}<button className="text-action" onClick={()=>window.location.reload()}>تلاش مجدد</button></div>}
        {dataLoading && <div className="loading-line"><RefreshCw size={16}/> در حال دریافت اطلاعات از پایگاه داده...</div>}

        {active === "گزارش‌ها" && <section className="module-page">
          <div className="welcome module-welcome"><div><span className="date-line"><i/> گزارش‌های مجاز کاربر</span><h1>گزارش‌ها</h1><p>فقط گزارش‌هایی نمایش داده می‌شوند که از طریق گروه‌های دسترسی قدیمی به حساب شما اختصاص داده شده‌اند.</p></div><span className="module-tag">{reports.length} گزارش مجاز</span></div>
          {Object.keys(groupedReports).length === 0 && !dataLoading ? <div className="empty-panel"><FileText size={30}/><b>گزارشی برای حساب شما تعریف نشده است.</b><span>برای دریافت دسترسی، با مدیر سامانه تماس بگیرید.</span></div> : Object.entries(groupedReports).map(([category, names]) => <section className="report-category panel" key={category}>
            <div className="report-category-head"><div className="category-icon"><Folder size={19}/></div><div><h2>{category}</h2><p>{names.length} گزارش</p></div></div>
            <div className="report-grid">{names.map(name => <article className="report-card" key={name}><div className="report-card-icon"><FileText size={19}/></div><div className="report-card-copy"><b>{reportTitle(name)}</b><small>{name}</small></div><span className="report-access">دارای دسترسی</span></article>)}</div>
          </section>)}
        </section>}

        {active === "مدیریت کاربران و دسترسی‌ها" && sessionUser.isAdmin && <section className="module-page">
          <div className="welcome module-welcome"><div><span className="date-line"><i/> مدیریت سیستم</span><h1>مدیریت کاربران و دسترسی‌ها</h1><p>فهرست حساب‌های کاربری از View اصلی برنامه قبلی خوانده می‌شود؛ رمز عبور هیچ‌گاه در این صفحه دریافت یا نمایش داده نمی‌شود.</p></div><span className="module-tag">{users.length} کاربر</span></div>
          <section className="panel table-panel"><div className="panel-head"><div><h2>کاربران سامانه</h2><p>اطلاعات حساب و گروه‌های دسترسی تخصیص‌یافته</p></div><span className="module-tag">فقط خواندنی</span></div>
            <div className="table-scroll"><table><thead><tr><th>نام کاربر / تأمین‌کننده</th><th>نام کاربری</th><th>گروه‌های دسترسی</th><th>نوع حساب</th><th>وضعیت</th></tr></thead><tbody>
              {filteredUsers.map(user => { const userGroups=groups.filter(group=>group.userIds.includes(user.taminKonandehSN)); return <tr key={user.taminKonandehLoginSN}><td>{user.taminKonandehDs || user.taminKonandehNo || "—"}</td><td dir="ltr">{user.userName}</td><td>{userGroups.length ? userGroups.map(g=>g.groupAccessTaminKonandehDS).filter(Boolean).join("، ") : "بدون گروه"}</td><td>{user.isAdmin ? "مدیر" : "کاربر"}</td><td><span className={user.userStatus ? "status ok" : "status pending"}>{user.userStatus ? "فعال" : "غیرفعال"}</span></td></tr>; })}
            </tbody></table>{filteredUsers.length===0 && <div className="empty">کاربری پیدا نشد.</div>}</div>
          </section>
        </section>}

        {active === "گروه‌های دسترسی" && sessionUser.isAdmin && <section className="module-page">
          <div className="welcome module-welcome"><div><span className="date-line"><i/> مدیریت سیستم</span><h1>گروه‌های دسترسی</h1><p>گروه‌ها، اعضا و گزارش‌های متصل به هر گروه از سه جدول دسترسی برنامه قبلی خوانده می‌شوند.</p></div><span className="module-tag">{groups.length} گروه</span></div>
          <div className="access-group-grid">{groups.map(group=><article className="panel access-group-card" key={group.groupAccessTaminKonandehSN}><div className="access-group-head"><div className="category-icon"><ShieldCheck size={19}/></div><div><h2>{group.groupAccessTaminKonandehDS || "گروه بدون عنوان"}</h2><small>کد گروه: {group.groupAccessTaminKonandehNO || group.groupAccessTaminKonandehSN}</small></div></div><div className="group-stats"><span><Users size={15}/>{group.userIds.length} کاربر</span><span><FileText size={15}/>{group.reports.length} گزارش</span></div><div className="group-report-list">{group.reports.length ? group.reports.map(name=><span key={name}>{reportTitle(name)}</span>) : <small>گزارشی به این گروه اختصاص داده نشده است.</small>}</div></article>)}</div>
          {!groups.length && !dataLoading && <div className="empty-panel">گروه دسترسی‌ای در پایگاه داده ثبت نشده است.</div>}
        </section>}

        {businessLinks.some(link=>link.name===active) && <section className="module-page">
          <div className="welcome module-welcome"><div><span className="date-line"><i/> مدیریت کسب‌وکار</span><h1>{active}</h1><p>این بخش در منوی کاربری قرار دارد؛ اتصال اطلاعات آن پس از انتقال endpointهای واقعی برنامه قبلی انجام می‌شود.</p></div></div>
          <div className="empty-panel"><LockKeyhole size={28}/><b>اتصال اطلاعات این بخش هنوز انجام نشده است.</b><span>در این نسخه هیچ داده آزمایشی به‌عنوان اطلاعات واقعی نمایش داده نمی‌شود.</span></div>
        </section>}
      </div>
    </main>
    {settings && <div className="drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSettings(false);}}><aside className="settings-drawer"><div className="drawer-head"><div><span><Palette size={15}/> شخصی‌سازی</span><h2>تنظیمات ظاهر پنل</h2><p>نمایش پنل را مطابق سلیقه خود تنظیم کنید.</p></div><button className="icon-btn" onClick={()=>setSettings(false)} aria-label="بستن"><X size={19}/></button></div><div className="drawer-body">
      <section className="setting"><div className="setting-title"><b>حالت نمایش</b><small>Appearance</small></div><div className="theme-choices">{([{id:"light",label:"روشن",Icon:Sun},{id:"dark",label:"تاریک",Icon:Moon},{id:"system",label:"سیستم",Icon:Settings2}] as const).map(t=><button key={t.id} className={prefs.theme===t.id?"chosen":""} onClick={()=>change("theme",t.id)}><t.Icon size={19}/>{t.label}{prefs.theme===t.id&&<Check size={14}/>}</button>)}</div></section>
      <section className="setting"><div className="setting-title"><b>رنگ اصلی پنل</b><small>Accent color</small></div><div className="palette">{palettes.map(p=><button key={p.id} title={p.label} aria-label={p.label} onClick={()=>change("accent",p.id)} style={{background:p.color}}>{prefs.accent===p.id&&<Check size={15}/>}</button>)}</div></section>
      <section className="setting"><div className="setting-title"><b>تراکم محتوا</b><small>Layout density</small></div><div className="segmented"><button className={prefs.density==="comfortable"?"chosen":""} onClick={()=>change("density","comfortable")}>راحت</button><button className={prefs.density==="compact"?"chosen":""} onClick={()=>change("density","compact")}>فشرده</button></div></section>
      <section className="setting"><div className="setting-title"><b>اندازه نوشته‌ها</b><small>{prefs.fontScale}٪</small></div><input className="range" type="range" min="100" max="125" step="5" value={prefs.fontScale} onChange={e=>change("fontScale",Number(e.target.value))}/></section>
      <section className="setting toggle-setting"><div><b>جمع‌کردن نوار کناری</b><p>فضای بیشتر برای محتوا</p></div><button role="switch" aria-checked={prefs.sidebarCollapsed} className={`switch ${prefs.sidebarCollapsed?"on":""}`} onClick={()=>change("sidebarCollapsed",!prefs.sidebarCollapsed)}><i/></button></section>
    </div><div className="drawer-foot"><button className="btn secondary" onClick={()=>setPrefs(defaults)}>بازنشانی</button><button className="btn primary" onClick={()=>setSettings(false)}><Check size={15}/> ذخیره تنظیمات</button></div></aside></div>}
  </div>;
}
