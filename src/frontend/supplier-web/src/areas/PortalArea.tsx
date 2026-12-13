import { useEffect, useMemo, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { themeQuartz, type ColDef } from "ag-grid-community";
import { Check, Command, FileText, LogOut, Monitor, Moon, Palette, Search, Settings, ShieldCheck, Sun, Type, X } from "lucide-react";

type SessionUser={displayName:string;userName:string};
const API=import.meta.env.VITE_API_BASE_URL??"";
const labels:Record<string,string>={ForooshMojoodiShoab:"فروش و موجودی شعب",ForooshMojoodiKala:"فروش و موجودی کالا",ForooshMojoodiKalaShoab:"فروش و موجودی کالا در شعب",ForooshMojoodiKalaShoabMahanehNew:"فروش و موجودی ماهانه شعب",AmalkardeKalaeeyMoshtariyan:"عملکرد کالایی مشتریان",ForooshMojodi_Codegeneric:"فروش و موجودی با کد ژنریک",ForooshPakhshKala:"فروش کالا با تاریخ پخش",ForooshkhalesMojoodi:"فروش خالص و موجودی",TaghirNerkhWebService:"تغییر نرخ وب‌سرویس",RavandForooshNew:"روند فروش",VazyateEnghezayeKala:"وضعیت انقضای کالا",ZamaneBeroozResani:"زمان آخرین بروزرسانی",TaminMojoodiWebService:"موجودی معادل وب‌سرویس",TaminForooshWebService:"فروش معادل وب‌سرویس",MojoodiTaminkonandeganParsdaroo:"موجودی پارس دارو",ForooshTaminkonandehgan:"درخواست‌های فروش تأمین‌کنندگان"};
export default function PortalArea({user,onLogout}:{user:SessionUser;onLogout:()=>void}){
  const [reports,setReports]=useState<string[]>([]);
  const [selected,setSelected]=useState("");
  const [reportRows,setReportRows]=useState<Record<string,unknown>[]>([]);
  const [reportPage,setReportPage]=useState(1);
  const [reportTotal,setReportTotal]=useState(0);
  const [reportLoading,setReportLoading]=useState(false);
  const [reportError,setReportError]=useState("");
  const [reportFilters,setReportFilters]=useState({taminKonandehSNs:"",kalaSNs:"",vahedeTejariSNs:"",sals:"",mahs:"",startDate:"",endDate:"",tarikh:"",typeShobe:"",typeMojoodi:"",typeRooz:"",factorDateIsChecked:"",noeAsnafSNs:"",kalaNOs:""});
  const [query,setQuery]=useState("");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [theme,setTheme]=useState<"light"|"dark"|"system">(()=> (localStorage.getItem("supplier.theme") as "light"|"dark"|"system")||"system");
  const [accent,setAccent]=useState(()=>localStorage.getItem("supplier.accent")||"violet");
  const [fontFamily,setFontFamily]=useState(()=>localStorage.getItem("supplier.font")||"Vazirmatn");
  const [fontScale,setFontScale]=useState(()=>Number(localStorage.getItem("supplier.fontScale")||"1"));
  useEffect(()=>{fetch(`${API}/api/reports`,{credentials:"include"}).then(async r=>{if(!r.ok)throw new Error("دریافت گزارش‌های مجاز انجام نشد.");setReports(await r.json());}).catch(e=>setError(e instanceof Error?e.message:"خطا در دریافت گزارش‌ها")).finally(()=>setLoading(false));},[]);
  useEffect(()=>{
    localStorage.setItem("supplier.theme",theme);
    localStorage.setItem("supplier.accent",accent);
    localStorage.setItem("supplier.font",fontFamily);
    localStorage.setItem("supplier.fontScale",String(fontScale));
    const root=document.documentElement;
    const resolved=theme==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):theme;
    root.dataset.theme=resolved;
    root.dataset.accent=accent;
    root.style.setProperty("--font-scale",String(fontScale));
    const stacks:Record<string,string>={Vazirmatn:"Vazirmatn, Tahoma, sans-serif",Tahoma:"Tahoma, Arial, sans-serif",Arial:"Arial, Tahoma, sans-serif","Noto Sans Arabic":"'Noto Sans Arabic', Tahoma, sans-serif"};
    root.style.setProperty("--app-font-family",stacks[fontFamily]||stacks.Vazirmatn);
    root.style.fontFamily="var(--app-font-family)";
  },[theme,accent,fontFamily,fontScale]);
  useEffect(()=>{
    if(theme!=="system")return;
    const media=window.matchMedia("(prefers-color-scheme: dark)");
    const update=()=>{document.documentElement.dataset.theme=media.matches?"dark":"light";};
    media.addEventListener("change",update);
    return ()=>media.removeEventListener("change",update);
  },[theme]);
  const reportColumns=useMemo<ColDef<Record<string,unknown>>[]>(()=>reportRows.length?Object.keys(reportRows[0]).map(key=>({field:key,headerName:key,tooltipField:key,minWidth:150,flex:1})):[],[reportRows]);
  const loadReport=async(targetPage=1)=>{
    if(!selected)return;
    setReportLoading(true);setReportError("");
    try{
      const params=new URLSearchParams({page:String(targetPage),pageSize:"100"});
      Object.entries(reportFilters).forEach(([key,value])=>{if(value.trim())params.set(key,value.trim());});
      const response=await fetch(`${API}/api/reports/${encodeURIComponent(selected)}/data?${params.toString()}`,{credentials:"include"});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(typeof payload.detail==="string"?payload.detail:typeof payload.message==="string"?payload.message:"اجرای گزارش انجام نشد.");
      const rows=Array.isArray(payload.rows)?payload.rows as Record<string,unknown>[]:[];
      setReportRows(rows);setReportTotal(Number(payload.total)||0);setReportPage(Number(payload.page)||targetPage);
    }catch(e){setReportRows([]);setReportTotal(0);setReportError(e instanceof Error?e.message:"خطا در اجرای گزارش");}
    finally{setReportLoading(false);}
  };
  const filtered=useMemo(()=>reports.filter(r=>(labels[r]??r).toLocaleLowerCase().includes(query.toLocaleLowerCase())||r.toLocaleLowerCase().includes(query.toLocaleLowerCase())),[reports,query]);
  return <div className="area-shell portal-area" dir="rtl">
    <aside className="area-sidebar"><a className="area-brand" href="/portal"><span><Command size={21}/></span><b>Supplier <small>پنل تأمین‌کننده</small></b></a><div className="area-side-label">فضای کاری</div><div className="area-nav active"><FileText size={18}/>گزارش‌های من</div><div className="area-sidebar-foot"><span className="area-avatar">{(user.displayName||user.userName).slice(0,1)}</span><div><b>{user.displayName||user.userName}</b><small>کاربر سامانه</small></div></div></aside>
    <main className="area-main"><header className="area-topbar"><div><span className="area-breadcrumb">پنل تأمین‌کننده</span><h1>گزارش‌های من</h1></div><div className="area-top-actions"><button className="area-icon-btn portal-settings-trigger" onClick={()=>setSettingsOpen(true)} title="تنظیمات ظاهری"><Settings size={17}/> تنظیمات ظاهری</button><label className="area-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جستجوی گزارش"/></label><button className="area-logout" onClick={onLogout}><LogOut size={16}/> خروج</button></div></header>
      <section className="area-content"><div className="area-intro"><div><span>گزارش‌های اختصاص‌یافته</span><h2>گزارش‌های قابل دسترس</h2><p>فقط گزارش‌هایی در این فهرست قرار می‌گیرند که مدیر سامانه به حساب شما اختصاص داده است.</p></div><strong>{reports.length} گزارش</strong></div>
        {error&&<div className="area-alert error">{error}</div>}
        {loading?<div className="area-loading">در حال دریافت گزارش‌ها...</div>:filtered.length===0?<div className="area-panel area-empty"><ShieldCheck size={28}/><b>گزارش مجازی برای نمایش وجود ندارد.</b><span>در صورت نیاز با مدیر سامانه تماس بگیرید.</span></div>:<div className="portal-report-grid">{filtered.map(name=><button className={selected===name?"portal-report selected":"portal-report"} key={name} onClick={()=>{setSelected(name);setReportRows([]);setReportTotal(0);setReportError("");setReportPage(1);setReportFilters({taminKonandehSNs:"",kalaSNs:"",vahedeTejariSNs:"",sals:"",mahs:"",startDate:"",endDate:"",tarikh:"",typeShobe:"",typeMojoodi:"",typeRooz:"",factorDateIsChecked:"",noeAsnafSNs:"",kalaNOs:""});}}><span><FileText size={19}/></span><b>{labels[name]??name}</b><small dir="ltr">{name}</small><i>باز کردن گزارش ←</i></button>)}</div>}
        {selected&&<section className="area-panel report-not-ready"><div className="portal-report-toolbar"><div><FileText size={22}/><h3>{labels[selected]??selected}</h3></div><div><button className="area-primary" disabled={reportLoading} onClick={()=>void loadReport(1)}>{reportLoading?"در حال اجرا...":"اجرای گزارش"}</button><button className="area-secondary" onClick={()=>{setSelected("");setReportRows([]);setReportError("");}}>بستن</button></div></div>
          <p>داده‌ها فقط از API خواندنی و با کنترل دسترسی سمت سرور دریافت می‌شوند. کدهای چندتایی را با کاما جدا کنید.</p>
          <div className="portal-report-filters">
            <label>کد تأمین‌کننده‌ها<input value={reportFilters.taminKonandehSNs} onChange={e=>setReportFilters(x=>({...x,taminKonandehSNs:e.target.value}))} placeholder="خالی = همه موارد مجاز"/></label>
            <label>شناسه کالاها<input value={reportFilters.kalaSNs} onChange={e=>setReportFilters(x=>({...x,kalaSNs:e.target.value}))} placeholder="اختیاری"/></label>
            <label>شناسه شعب / واحدها<input value={reportFilters.vahedeTejariSNs} onChange={e=>setReportFilters(x=>({...x,vahedeTejariSNs:e.target.value}))} placeholder="اختیاری"/></label>
            <label>سال<input value={reportFilters.sals} onChange={e=>setReportFilters(x=>({...x,sals:e.target.value}))} placeholder="مثلاً 1405"/></label>
            <label>ماه<input value={reportFilters.mahs} onChange={e=>setReportFilters(x=>({...x,mahs:e.target.value}))} placeholder="مثلاً 1,2,3"/></label>
            <label>از تاریخ<input value={reportFilters.startDate} onChange={e=>setReportFilters(x=>({...x,startDate:e.target.value}))} placeholder="14050101"/></label>
            <label>تا تاریخ<input value={reportFilters.endDate} onChange={e=>setReportFilters(x=>({...x,endDate:e.target.value}))} placeholder="14051229"/></label>
            <label>تاریخ موجودی<input value={reportFilters.tarikh} onChange={e=>setReportFilters(x=>({...x,tarikh:e.target.value}))} placeholder="اختیاری"/></label>
            <label>نوع شعبه<input value={reportFilters.typeShobe} onChange={e=>setReportFilters(x=>({...x,typeShobe:e.target.value}))} placeholder="اختیاری"/></label>
            <label>نوع موجودی<input value={reportFilters.typeMojoodi} onChange={e=>setReportFilters(x=>({...x,typeMojoodi:e.target.value}))} placeholder="اختیاری"/></label>
            <label>نوع روز<input value={reportFilters.typeRooz} onChange={e=>setReportFilters(x=>({...x,typeRooz:e.target.value}))} placeholder="اختیاری"/></label>
            <label>مبنای تاریخ<input value={reportFilters.factorDateIsChecked} onChange={e=>setReportFilters(x=>({...x,factorDateIsChecked:e.target.value}))} placeholder="0 یا 1"/></label>
            <label>شناسه نوع صنف<input value={reportFilters.noeAsnafSNs} onChange={e=>setReportFilters(x=>({...x,noeAsnafSNs:e.target.value}))} placeholder="اختیاری"/></label>
            <label>کد کالا<input value={reportFilters.kalaNOs} onChange={e=>setReportFilters(x=>({...x,kalaNOs:e.target.value}))} placeholder="اختیاری"/></label>
          </div>
          {reportError&&<div className="area-alert error">{reportError}</div>}
          {reportRows.length>0&&<><div className="portal-ag-grid"><AgGridReact<Record<string,unknown>> rowData={reportRows} columnDefs={reportColumns} defaultColDef={{sortable:true,filter:true,resizable:true}} theme={themeQuartz} enableRtl={true} animateRows={true}/></div><div className="portal-grid-pagination"><span>{reportTotal.toLocaleString("fa-IR")} ردیف | صفحه {reportPage.toLocaleString("fa-IR")}</span><div><button className="area-secondary" disabled={reportPage<=1||reportLoading} onClick={()=>void loadReport(reportPage-1)}>قبلی</button><button className="area-secondary" disabled={reportPage*100>=reportTotal||reportLoading} onClick={()=>void loadReport(reportPage+1)}>بعدی</button></div></div></>}
          {!reportLoading&&!reportError&&reportRows.length===0&&reportTotal===0&&<div className="area-empty">برای مشاهده اطلاعات، «اجرای گزارش» را انتخاب کنید.</div>}
        </section>}
        <div className="area-grid-note"><b>Grid گزارش‌ها</b><span>نمایش داده‌ها با AG Grid پیاده‌سازی شده و زیرساخت مرتب‌سازی، فیلتر، صفحه‌بندی و خروجی CSV آماده است.</span></div>
      </section>
    </main>
    {settingsOpen&&<div className="portal-settings-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSettingsOpen(false);}}>
      <section className="portal-settings" role="dialog" aria-modal="true" aria-labelledby="portal-settings-title">
        <header><div><span>شخصی‌سازی محیط کار</span><h2 id="portal-settings-title">تنظیمات ظاهری</h2><p>تنظیمات فقط برای همین مرورگر ذخیره می‌شوند.</p></div><button className="area-icon-btn" onClick={()=>setSettingsOpen(false)} aria-label="بستن"><X size={19}/></button></header>
        <div className="portal-settings-body">
          <section className="portal-setting-section"><div className="portal-setting-title"><Sun size={17}/><b>پوسته برنامه</b></div><div className="portal-theme-options">
            {([{id:"light",label:"روشن",Icon:Sun},{id:"dark",label:"تیره",Icon:Moon},{id:"system",label:"سیستم",Icon:Monitor}] as const).map(x=><button key={x.id} className={theme===x.id?"chosen":""} onClick={()=>setTheme(x.id)}><x.Icon size={18}/>{x.label}{theme===x.id&&<Check size={14}/>}</button>)}
          </div></section>
          <section className="portal-setting-section"><div className="portal-setting-title"><Palette size={17}/><b>رنگ اصلی</b></div><div className="portal-accent-options">
            {([{id:"violet",label:"بنفش",color:"#6955df"},{id:"blue",label:"آبی",color:"#3478e5"},{id:"emerald",label:"سبز",color:"#079b78"},{id:"rose",label:"صورتی",color:"#df547d"},{id:"amber",label:"کهربایی",color:"#d58a21"}]).map(x=><button key={x.id} title={x.label} aria-label={x.label} className={accent===x.id?"chosen":""} style={{background:x.color}} onClick={()=>setAccent(x.id)}>{accent===x.id&&<Check size={16}/>}</button>)}
          </div></section>
          <section className="portal-setting-section"><div className="portal-setting-title"><Type size={17}/><b>نوع فونت</b></div><select className="portal-font-select" value={fontFamily} onChange={e=>setFontFamily(e.target.value)}><option value="Vazirmatn">وزیرمتن</option><option value="Tahoma">Tahoma</option><option value="Arial">Arial</option><option value="Noto Sans Arabic">Noto Sans Arabic</option></select></section>
          <section className="portal-setting-section"><div className="portal-setting-title"><Type size={17}/><b>اندازه نوشته‌ها</b><strong>{Math.round(fontScale*100)}٪</strong></div><input className="portal-font-range" type="range" min="0.9" max="1.25" step="0.05" value={fontScale} onChange={e=>setFontScale(Number(e.target.value))}/><div className="portal-font-range-labels"><span>کوچک</span><span>معمولی</span><span>بزرگ</span></div></section>
        </div>
        <footer><button className="area-secondary" onClick={()=>{setTheme("system");setAccent("violet");setFontFamily("Vazirmatn");setFontScale(1);}}>بازنشانی تنظیمات</button><button className="area-primary" onClick={()=>setSettingsOpen(false)}>اعمال و بستن</button></footer>
      </section>
    </div>}
  </div>;
}
