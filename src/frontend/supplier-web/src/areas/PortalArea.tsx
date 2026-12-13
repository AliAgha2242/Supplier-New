import { useEffect, useMemo, useState } from "react";
import { Command, FileText, LogOut, Search, ShieldCheck } from "lucide-react";
import ReportGrid from "./ReportGrid";

type SessionUser={displayName:string;userName:string};
const API=import.meta.env.VITE_API_BASE_URL??"";
const labels:Record<string,string>={ForooshMojoodiShoab:"فروش و موجودی شعب",ForooshMojoodiKala:"فروش و موجودی کالا",ForooshMojoodiKalaShoab:"فروش و موجودی کالا در شعب",RavandForooshNew:"روند فروش",VazyateEnghezayeKala:"وضعیت انقضای کالا",ZamaneBeroozResani:"زمان آخرین بروزرسانی",TaminMojoodiWebService:"موجودی معادل وب‌سرویس",TaminForooshWebService:"فروش معادل وب‌سرویس",ForooshTaminkonandehgan:"درخواست‌های فروش تأمین‌کنندگان"};
export default function PortalArea({user,onLogout}:{user:SessionUser;onLogout:()=>void}){
  const [reports,setReports]=useState<string[]>([]);
  const [selected,setSelected]=useState("");
  const [query,setQuery]=useState("");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{fetch(`${API}/api/reports`,{credentials:"include"}).then(async r=>{if(!r.ok)throw new Error("دریافت گزارش‌های مجاز انجام نشد.");setReports(await r.json());}).catch(e=>setError(e instanceof Error?e.message:"خطا در دریافت گزارش‌ها")).finally(()=>setLoading(false));},[]);
  const filtered=useMemo(()=>reports.filter(r=>(labels[r]??r).toLocaleLowerCase().includes(query.toLocaleLowerCase())||r.toLocaleLowerCase().includes(query.toLocaleLowerCase())),[reports,query]);
  return <div className="area-shell portal-area" dir="rtl">
    <aside className="area-sidebar"><a className="area-brand" href="/portal"><span><Command size={21}/></span><b>Supplier <small>پنل تأمین‌کننده</small></b></a><div className="area-side-label">فضای کاری</div><div className="area-nav active"><FileText size={18}/>گزارش‌های من</div><div className="area-sidebar-foot"><span className="area-avatar">{(user.displayName||user.userName).slice(0,1)}</span><div><b>{user.displayName||user.userName}</b><small>کاربر سامانه</small></div></div></aside>
    <main className="area-main"><header className="area-topbar"><div><span className="area-breadcrumb">پنل تأمین‌کننده</span><h1>گزارش‌های من</h1></div><div className="area-top-actions"><label className="area-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جستجوی گزارش"/></label><button className="area-logout" onClick={onLogout}><LogOut size={16}/> خروج</button></div></header>
      <section className="area-content"><div className="area-intro"><div><span>گزارش‌های اختصاص‌یافته</span><h2>گزارش‌های قابل دسترس</h2><p>فقط گزارش‌هایی در این فهرست قرار می‌گیرند که مدیر سامانه به حساب شما اختصاص داده است.</p></div><strong>{reports.length} گزارش</strong></div>
        {error&&<div className="area-alert error">{error}</div>}
        {loading?<div className="area-loading">در حال دریافت گزارش‌ها...</div>:filtered.length===0?<div className="area-panel area-empty"><ShieldCheck size={28}/><b>گزارش مجازی برای نمایش وجود ندارد.</b><span>در صورت نیاز با مدیر سامانه تماس بگیرید.</span></div>:<div className="portal-report-grid">{filtered.map(name=><button className={selected===name?"portal-report selected":"portal-report"} key={name} onClick={()=>setSelected(name)}><span><FileText size={19}/></span><b>{labels[name]??name}</b><small dir="ltr">{name}</small><i>باز کردن گزارش ←</i></button>)}</div>}
        {selected&&<section className="area-panel report-not-ready"><div><FileText size={22}/><h3>{labels[selected]??selected}</h3></div><p>دسترسی این گزارش برای حساب شما تأیید شده است؛ اما endpoint اجرای آن هنوز از برنامه قدیمی به API جدید منتقل نشده است. پس از انتقال منطق و پارامترهای همین گزارش، نتیجه در Grid پیشرفته نمایش داده خواهد شد.</p><button className="area-secondary" onClick={()=>setSelected("")}>بستن</button></section>}
        <div className="area-grid-note"><b>Grid گزارش‌ها</b><span>نمایش داده‌ها با AG Grid پیاده‌سازی شده و زیرساخت مرتب‌سازی، فیلتر، صفحه‌بندی و خروجی CSV آماده است.</span></div>
      </section>
    </main>
  </div>;
}
