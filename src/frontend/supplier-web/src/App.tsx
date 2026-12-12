import { useEffect, useState, type FormEvent } from "react";
import {
  Activity, ArrowDownLeft, ArrowUpLeft, Bell, Building2, CalendarDays, Check,
  ChevronDown, ChevronLeft, Command, LayoutDashboard, Menu, Moon, MoreHorizontal,
  Package, Palette, PanelRightClose, PanelRightOpen, Search, Settings2, ShoppingBag, Sun, Truck, Users, X
} from "lucide-react";

type Theme = "light" | "dark" | "system";
type SessionUser = { userName: string; displayName: string; taminKonandehSN: number | string; isAdmin: boolean };
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
type Accent = "violet" | "blue" | "emerald" | "rose" | "amber";
type Preferences = { theme: Theme; accent: Accent; density: "comfortable" | "compact"; fontScale: number; sidebarCollapsed: boolean };
const defaults: Preferences = { theme: "light", accent: "violet", density: "comfortable", fontScale: 110, sidebarCollapsed: false };
const palettes: { id: Accent; label: string; color: string }[] = [
  { id: "violet", label: "بنفش", color: "#7257e8" }, { id: "blue", label: "آبی", color: "#3478e5" },
  { id: "emerald", label: "سبز", color: "#079b78" }, { id: "rose", label: "صورتی", color: "#df547d" },
  { id: "amber", label: "کهربایی", color: "#d58a21" },
];
function loadPreferences(): Preferences {
  try { const saved = JSON.parse(localStorage.getItem("supplier.preferences.v1") ?? "{}"); return { ...defaults, ...saved, fontScale: Number(saved.fontScale) > 100 ? Number(saved.fontScale) : 110 }; }
  catch { return defaults; }
}
const navigation = [
  { heading: "میز کار", links: [{ name: "داشبورد", icon: LayoutDashboard }, { name: "گزارش‌ها", icon: Activity }, { name: "تقویم کاری", icon: CalendarDays }] },
  { heading: "مدیریت کسب‌وکار", links: [{ name: "تأمین‌کنندگان", icon: Truck }, { name: "کالاها", icon: Package }, { name: "فروش", icon: ShoppingBag }, { name: "شعب و واحدها", icon: Building2 }] },
  { heading: "مدیریت سیستم", links: [{ name: "کاربران و دسترسی‌ها", icon: Users }, { name: "تنظیمات سیستم", icon: Settings2 }] },
];
const kpis = [
  { title: "تأمین‌کنندگان فعال", value: "۲۴۸", change: "+۱۲.۸٪", icon: Truck, color: "violet" },
  { title: "تعداد کالاها", value: "۱٬۸۴۲", change: "+۵.۲٪", icon: Package, color: "blue" },
  { title: "سفارش‌های در انتظار", value: "۳۶", change: "۸.۴٪", icon: ShoppingBag, color: "orange" },
  { title: "ارزش خرید ماه", value: "۱۲.۸ میلیارد", change: "+۱۸.۶٪", icon: Activity, color: "green" },
];
const recent = [
  { name: "شرکت پخش بهار", code: "SUP-1024", category: "مواد غذایی", amount: "۲٬۴۵۰٬۰۰۰٬۰۰۰", status: "فعال", avatar: "ب" },
  { name: "توزیع کالای پارس", code: "SUP-1023", category: "کالای مصرفی", amount: "۱٬۸۲۰٬۰۰۰٬۰۰۰", status: "فعال", avatar: "پ" },
  { name: "بازرگانی آریا", code: "SUP-1022", category: "تجهیزات", amount: "۹۸۰٬۰۰۰٬۰۰۰", status: "در انتظار", avatar: "آ" },
  { name: "صنایع غذایی سپهر", code: "SUP-1021", category: "مواد غذایی", amount: "۷۶۰٬۰۰۰٬۰۰۰", status: "فعال", avatar: "س" },
];

const modulePages: Record<string, { description: string; action: string; columns: string[]; rows: string[][] }> = {
  "گزارش‌ها": { description: "گزارش‌های مدیریتی و خروجی‌های سامانه", action: "ایجاد گزارش", columns: ["عنوان گزارش", "دسته‌بندی", "آخرین اجرا", "وضعیت"], rows: [["گزارش خرید ماهانه", "خرید", "امروز", "آماده"], ["عملکرد تأمین‌کنندگان", "تأمین", "دیروز", "آماده"], ["گزارش گردش کالا", "انبار", "۱۴۰۵/۰۹/۲۰", "پیش‌نویس"]] },
  "تقویم کاری": { description: "برنامه‌ها، قرارها و یادآوری‌های کاری", action: "ثبت رویداد", columns: ["عنوان رویداد", "تاریخ", "ساعت", "وضعیت"], rows: [["جلسه بررسی سفارش‌ها", "۱۴۰۵/۰۹/۲۳", "۱۰:۰۰", "برنامه‌ریزی‌شده"], ["پیگیری تأمین‌کننده بهار", "۱۴۰۵/۰۹/۲۴", "۱۲:۳۰", "در انتظار"]] },
  "تأمین‌کنندگان": { description: "مدیریت اطلاعات و وضعیت تأمین‌کنندگان", action: "افزودن تأمین‌کننده", columns: ["نام تأمین‌کننده", "شناسه", "دسته‌بندی", "وضعیت"], rows: [["شرکت پخش بهار", "SUP-1024", "مواد غذایی", "فعال"], ["توزیع کالای پارس", "SUP-1023", "کالای مصرفی", "فعال"], ["بازرگانی آریا", "SUP-1022", "تجهیزات", "در انتظار"], ["صنایع غذایی سپهر", "SUP-1021", "مواد غذایی", "فعال"]] },
  "کالاها": { description: "فهرست کالاها و اطلاعات پایه موجودی", action: "افزودن کالا", columns: ["نام کالا", "کد کالا", "دسته‌بندی", "وضعیت"], rows: [["برنج هاشمی", "ITM-1001", "مواد غذایی", "فعال"], ["روغن مایع", "ITM-1002", "مواد غذایی", "فعال"], ["دستمال کاغذی", "ITM-1003", "بهداشتی", "فعال"]] },
  "فروش": { description: "مدیریت سفارش‌ها و عملیات فروش", action: "ثبت سفارش", columns: ["شماره سفارش", "مشتری", "مبلغ", "وضعیت"], rows: [["SO-2048", "فروشگاه مرکزی", "۲۴۵٬۰۰۰٬۰۰۰", "تأییدشده"], ["SO-2047", "شعبه غرب", "۸۲٬۰۰۰٬۰۰۰", "در انتظار"], ["SO-2046", "فروشگاه بهار", "۱۲۰٬۰۰۰٬۰۰۰", "ارسال‌شده"]] },
  "شعب و واحدها": { description: "مدیریت شعب، انبارها و واحدهای سازمانی", action: "افزودن واحد", columns: ["نام واحد", "کد واحد", "شهر", "وضعیت"], rows: [["شعبه مرکزی", "BR-001", "تهران", "فعال"], ["شعبه غرب", "BR-002", "کرج", "فعال"], ["انبار شماره یک", "WH-001", "تهران", "فعال"]] },
  "کاربران و دسترسی‌ها": { description: "مدیریت کاربران سامانه و سطح دسترسی آن‌ها", action: "افزودن کاربر", columns: ["نام کاربر", "نام کاربری", "نقش", "وضعیت"], rows: [["علی رضایی", "a.rezaei", "مدیر فروش", "فعال"], ["مریم احمدی", "m.ahmadi", "اپراتور", "فعال"], ["رضا محمدی", "r.mohammadi", "انباردار", "غیرفعال"]] },
  "تنظیمات سیستم": { description: "تنظیمات عمومی و شخصی‌سازی محیط سامانه", action: "شخصی‌سازی ظاهر", columns: ["بخش تنظیمات", "توضیحات", "وضعیت"], rows: [["ظاهر سامانه", "قالب، رنگ و اندازه نوشته‌ها", "قابل تنظیم"], ["اطلاعات سازمان", "نام و مشخصات سازمان", "در نسخه بعدی"], ["اعلان‌ها", "تنظیم رویدادهای اطلاع‌رسانی", "در نسخه بعدی"]] },
};

export default function App() {
  const [prefs, setPrefs] = useState(loadPreferences);
  const [settings, setSettings] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [active, setActive] = useState("داشبورد");
  const [search, setSearch] = useState("");
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [userNameInput, setUserNameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/me`, { credentials: "include" })
      .then(async response => response.ok ? setSessionUser(await response.json()) : setSessionUser(null))
      .catch(() => setSessionUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName: userNameInput, password: passwordInput })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message ?? "ورود انجام نشد. اتصال API را بررسی کنید.");
      setSessionUser(result as SessionUser);
      setPasswordInput("");
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "ارتباط با سرویس ورود برقرار نشد.");
    } finally { setLoginLoading(false); }
  };

  const handleLogout = async () => {
    try { await fetch(`${API_BASE}/api/auth/logout`, { method: "POST", credentials: "include" }); }
    finally { setSessionUser(null); setActive("داشبورد"); }
  };
  useEffect(() => {
    localStorage.setItem("supplier.preferences.v1", JSON.stringify(prefs));
    const dark = prefs.theme === "dark" || (prefs.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.accent = prefs.accent;
    document.documentElement.dataset.density = prefs.density;
    document.documentElement.style.setProperty("--font-scale", String(prefs.fontScale / 100));
  }, [prefs]);
  const change = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setPrefs(p => ({ ...p, [key]: value }));
  const rows = recent.filter(r => (r.name + r.code + r.category).includes(search));
  const selectedPage = modulePages[active];
  const selectedRows = selectedPage?.rows.filter(row => row.join(" ").toLocaleLowerCase().includes(search.toLocaleLowerCase())) ?? [];

  if (authLoading) return <div className="auth-screen"><div className="auth-card"><div className="brand-mark"><Command size={22}/></div><h1>Supplier</h1><p>در حال بررسی نشست کاربری...</p></div></div>;
  if (!sessionUser) return <div className="auth-screen"><form className="auth-card" onSubmit={handleLogin}>
    <div className="auth-logo"><Command size={23}/></div><span className="auth-eyebrow">سامانه مدیریت تأمین</span><h1>خوش آمدید</h1><p>برای ورود، اطلاعات حساب کاربری خود را وارد کنید.</p>
    <label>نام کاربری<input autoComplete="username" value={userNameInput} onChange={e=>setUserNameInput(e.target.value)} required /></label>
    <label>کلمه عبور<input type="password" autoComplete="current-password" value={passwordInput} onChange={e=>setPasswordInput(e.target.value)} required /></label>
    {loginError && <div className="auth-error" role="alert">{loginError}</div>}
    <button className="auth-submit" type="submit" disabled={loginLoading}>{loginLoading ? "در حال ورود..." : "ورود به سامانه"}</button>
    <small>احراز هویت از طریق سرویس اصلی Supplier انجام می‌شود.</small>
  </form></div>;

  return <div className="app-shell">
    {mobileMenu && <button className="scrim" aria-label="بستن منو" onClick={() => setMobileMenu(false)} />}
    <aside className={`sidebar ${prefs.sidebarCollapsed ? "collapsed" : ""} ${mobileMenu ? "mobile-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><Command size={21}/></div><div className="brand-copy"><b>Supplier</b><span>مدیریت هوشمند تأمین</span></div><button className="icon-btn close-mobile" onClick={() => setMobileMenu(false)}><X size={18}/></button></div>
      <button className="workspace"><span className="workspace-logo">S</span><span className="workspace-copy"><b>سازمان نمونه</b><small>نسخه سازمانی</small></span><ChevronDown size={15}/></button>
      <nav>{navigation.map(group => <section className="nav-group" key={group.heading}><label>{group.heading}</label>{group.links.map(link => <button key={link.name} onClick={() => { setActive(link.name); setMobileMenu(false); }} className={`nav-link ${active === link.name ? "active" : ""}`} title={prefs.sidebarCollapsed ? link.name : undefined} aria-current={active === link.name ? "page" : undefined}><link.icon size={18}/><span>{link.name}</span></button>)}</section>)}</nav>
      <div className="sidebar-bottom"><div className="support"><b>به راهنمایی نیاز دارید؟</b><span>تیم پشتیبانی کنار شماست.</span><a>ارتباط با پشتیبانی ←</a></div><div className="profile"><div className="user-avatar">ع</div><div className="profile-copy"><b>{sessionUser.displayName || sessionUser.userName}</b><small>{sessionUser.isAdmin ? "مدیر سیستم" : "کاربر سامانه"}</small></div><button className="icon-btn" onClick={() => setSettings(true)} aria-label="تنظیمات پروفایل"><MoreHorizontal size={19}/></button></div></div>
    </aside>
    <main className={`main ${prefs.sidebarCollapsed ? "wide" : ""}`}>
      <header className="topbar"><div className="top-left"><button className="icon-btn mobile-trigger" onClick={() => setMobileMenu(true)} aria-label="باز کردن منو"><Menu size={20}/></button><button className="icon-btn sidebar-toggle" onClick={() => change("sidebarCollapsed", !prefs.sidebarCollapsed)} aria-label={prefs.sidebarCollapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"} aria-expanded={!prefs.sidebarCollapsed} title={prefs.sidebarCollapsed ? "باز کردن منو" : "جمع کردن منو"}>{prefs.sidebarCollapsed ? <PanelRightOpen size={19}/> : <PanelRightClose size={19}/>}</button><div className="breadcrumb">میز کار <ChevronLeft size={14}/><b>{active}</b></div></div><div className="top-actions"><label className="search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجو در سامانه..."/></label><button className="icon-btn notification" aria-label="اعلان‌ها"><Bell size={19}/><i/></button><button className="user-menu" onClick={handleLogout} title="خروج از حساب"><div className="user-avatar mini">{(sessionUser.displayName || sessionUser.userName).slice(0,1)}</div>{sessionUser.displayName || sessionUser.userName}<ChevronDown size={14}/></button></div></header>
      <div className="page">
        {active === "داشبورد" ? <>
        <div className="welcome"><div><span className="date-line"><i/> محیط عملیاتی</span><h1>سلام، {sessionUser.displayName || sessionUser.userName}</h1><p>ورود شما با موفقیت انجام شد.</p></div></div>
        <section className="panel api-status-panel"><div className="api-status-icon"><Activity size={24}/></div><div><h2>احراز هویت به سرویس اصلی متصل است</h2><p>اطلاعات کسب‌وکار و شاخص‌های داشبورد تا زمان تعریف endpointهای واقعی نمایش داده نمی‌شوند؛ هیچ داده نمونه‌ای به‌عنوان اطلاعات عملیاتی نشان داده نمی‌شود.</p><span className="module-tag">منتظر اتصال APIهای کسب‌وکار</span></div></section>
        <footer>© Supplier · پنل مدیریت</footer>
        </> : <section className="module-page">
          <div className="welcome module-welcome">
            <div><span className="date-line"><i/> بخش مدیریت</span><h1>{active}</h1><p>{selectedPage?.description ?? "مدیریت و مشاهده اطلاعات این بخش"}</p></div>
            <div className="actions"><button className="btn primary" onClick={() => { if (active === "تنظیمات سیستم") setSettings(true); else window.alert("این عملیات پس از اتصال به سرویس‌های اصلی فعال می‌شود."); }}>{active === "تنظیمات سیستم" ? "شخصی‌سازی ظاهر" : selectedPage?.action ?? "افزودن مورد جدید"}</button></div>
          </div>
          <section className="panel table-panel module-table">
            <div className="panel-head"><div><h2>فهرست {active}</h2><p>{selectedRows.length} مورد از اطلاعات نمونه</p></div><span className="module-tag">نسخه نمایشی</span></div>
            <div className="table-scroll"><table><thead><tr>{(selectedPage?.columns ?? ["عنوان", "توضیحات", "وضعیت"]).map(column => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>{selectedRows.map((row,index)=><tr key={index}>{row.map((cell,cellIndex)=><td key={cellIndex}>{cellIndex===row.length-1 ? <span className={/فعال|آماده|تأییدشده|برنامه‌ریزی‌شده|قابل تنظیم/.test(cell) ? "status ok" : "status pending"}>{cell}</span> : cell}</td>)}</tr>)}</tbody>
            </table>{selectedRows.length===0 && <div className="empty">موردی مطابق جستجوی شما پیدا نشد.</div>}</div>
            <div className="table-foot"><span>اطلاعات فعلاً نمونه هستند و هنوز به API متصل نشده‌اند.</span><button className="text-action" onClick={() => setSearch("")}>پاک‌کردن جستجو</button></div>
          </section>
        </section>}
      </div>
    </main>
    {settings && <div className="drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSettings(false);}}><aside className="settings-drawer"><div className="drawer-head"><div><span><Palette size={15}/> شخصی‌سازی</span><h2>تنظیمات ظاهر پنل</h2><p>فضای کاری‌تون رو مطابق سلیقه خودتون بچینید.</p></div><button className="icon-btn" onClick={()=>setSettings(false)} aria-label="بستن"><X size={19}/></button></div><div className="drawer-body">
      <section className="setting"><div className="setting-title"><b>حالت نمایش</b><small>Appearance</small></div><div className="theme-choices">{([{id:"light",label:"روشن",Icon:Sun},{id:"dark",label:"تاریک",Icon:Moon},{id:"system",label:"سیستم",Icon:Settings2}] as const).map(t=><button key={t.id} className={prefs.theme===t.id?"chosen":""} onClick={()=>change("theme",t.id)}><t.Icon size={19}/>{t.label}{prefs.theme===t.id&&<Check size={14}/>}</button>)}</div></section>
      <section className="setting"><div className="setting-title"><b>رنگ اصلی پنل</b><small>Accent color</small></div><div className="palette">{palettes.map(p=><button key={p.id} title={p.label} aria-label={p.label} onClick={()=>change("accent",p.id)} style={{background:p.color}}>{prefs.accent===p.id&&<Check size={15}/>}</button>)}</div><p className="hint">رنگ انتخاب‌شده: {palettes.find(p=>p.id===prefs.accent)?.label}</p></section>
      <section className="setting"><div className="setting-title"><b>تراکم محتوا</b><small>Layout density</small></div><div className="segmented"><button className={prefs.density==="comfortable"?"chosen":""} onClick={()=>change("density","comfortable")}>راحت</button><button className={prefs.density==="compact"?"chosen":""} onClick={()=>change("density","compact")}>فشرده</button></div></section>
      <section className="setting"><div className="setting-title"><b>اندازه نوشته‌ها</b><small>{prefs.fontScale}٪</small></div><input className="range" type="range" min="100" max="125" step="5" value={prefs.fontScale} onChange={e=>change("fontScale",Number(e.target.value))}/><div className="range-labels"><span>کوچک</span><span>بزرگ</span></div></section>
      <section className="setting toggle-setting"><div><b>جمع‌کردن نوار کناری</b><p>فضای بیشتری برای محتوای صفحه</p></div><button role="switch" aria-checked={prefs.sidebarCollapsed} className={`switch ${prefs.sidebarCollapsed?"on":""}`} onClick={()=>change("sidebarCollapsed",!prefs.sidebarCollapsed)}><i/></button></section>
      <div className="note">تنظیمات فعلاً در همین مرورگر ذخیره می‌شود؛ در نسخه نهایی به حساب کاربری متصل خواهد شد.</div>
    </div><div className="drawer-foot"><button className="btn secondary" onClick={()=>setPrefs(defaults)}>بازنشانی</button><button className="btn primary" onClick={()=>setSettings(false)}><Check size={15}/> ذخیره تنظیمات</button></div></aside></div>}
  </div>;
}
