import { useEffect, useMemo, useState } from "react";
import { Check, Command, FileText, LogOut, Monitor, Moon, Palette, PanelRightClose, PanelRightOpen, Search, Settings, ShieldCheck, Sun, Type, X } from "lucide-react";
import ReportWorkspace from "./ReportWorkspace";

type SessionUser={displayName:string;userName:string};
const API=import.meta.env.VITE_API_BASE_URL??"";
const labels:Record<string,string>={ForooshMojoodiShoab:"فروش و موجودی شعب",ForooshMojoodiKala:"فروش و موجودی کالا",ForooshMojoodiKalaShoab:"فروش و موجودی کالا در شعب",ForooshMojoodiKalaShoabMahanehNew:"فروش و موجودی ماهانه شعب",AmalkardeKalaeeyMoshtariyan:"عملکرد کالایی مشتریان",AmalkardeKalaeeyMoshtariyan_Address:"عملکرد کالایی مشتریان با آدرس",ForooshWebService:"فروش وب‌سرویس بدون اطلاعات مشتری",ForooshKhalesMojoodi:"فروش خالص و موجودی",ForooshMojodi_Codegeneric:"فروش و موجودی با کد ژنریک",ForooshPakhshKala:"فروش کالا با تاریخ پخش",ForooshkhalesMojoodi:"فروش خالص و موجودی",TaghirNerkhWebService:"تغییر نرخ وب‌سرویس",RavandForooshNew:"روند فروش",VazyateEnghezayeKala:"وضعیت انقضای کالا",ZamaneBeroozResani:"زمان آخرین بروزرسانی",TaminMojoodiWebService:"موجودی معادل وب‌سرویس",TaminForooshWebService:"فروش معادل وب‌سرویس",MojoodiTaminkonandeganParsdaroo:"موجودی پارس دارو",ForooshTaminkonandehgan:"درخواست‌های فروش تأمین‌کنندگان"};
export default function PortalArea({user,onLogout}:{user:SessionUser;onLogout:()=>void}){
  const [reports,setReports]=useState<string[]>([]);
  const [selected,setSelected]=useState(()=>window.location.pathname.toLowerCase()==="/portal/report"?(new URLSearchParams(window.location.search).get("name")??""):"");
  const standaloneReport=window.location.pathname.toLowerCase()==="/portal/report"&&new URLSearchParams(window.location.search).get("run")==="1";
  const [query,setQuery]=useState("");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [sidebarCollapsed,setSidebarCollapsed]=useState(()=>window.innerWidth<=650);
  const [theme,setTheme]=useState<"light"|"dark"|"system">(()=> {const saved=localStorage.getItem("supplier.theme");return saved==="dark"||saved==="light"?saved:"light";});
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
  const filtered=useMemo(()=>reports.filter(r=>(labels[r]??r).toLocaleLowerCase().includes(query.toLocaleLowerCase())||r.toLocaleLowerCase().includes(query.toLocaleLowerCase())),[reports,query]);
  const reportGroups=useMemo(()=>{
    const definitions=[
      {title:"درخواست‌های فروش",match:(name:string)=>name==="ForooshTaminkonandehgan"},
      {title:"فروش و موجودی",match:(name:string)=>(name.startsWith("Foroosh")&&name!=="ForooshTaminkonandehgan"&&!name.toLowerCase().includes("webservice"))||name==="RavandForooshNew"},
      {title:"عملکرد مشتریان",match:(name:string)=>name.startsWith("AmalkardeKalaeey")},
      {title:"گزارش‌های وب‌سرویس",match:(name:string)=>name.toLowerCase().includes("webservice")||name==="TaghirNerkhWebService"},
      {title:"کالا و انقضا",match:(name:string)=>name==="VazyateEnghezayeKala"||name==="MojoodiTaminkonandeganParsdaroo"},
      {title:"سایر گزارش‌ها",match:(name:string)=>name==="ZamaneBeroozResani"||name==="ForooshTaminkonandehgan"}
    ];
    const assigned=new Set<string>();
    const groups=definitions.map(definition=>{
      const items=filtered.filter(name=>!assigned.has(name)&&definition.match(name));
      items.forEach(name=>assigned.add(name));
      return {...definition,reports:items};
    }).filter(group=>group.reports.length>0);
    const remaining=filtered.filter(name=>!assigned.has(name));
    if(remaining.length)groups.push({title:"سایر گزارش‌ها",match:()=>false,reports:remaining});
    return groups;
  },[filtered]);
  if(standaloneReport){
    return selected
      ? <main className="report-tab-page" dir="rtl"><ReportWorkspace reportName={selected} onBack={()=>window.location.replace("/portal")}/></main>
      : <main className="report-tab-page" dir="rtl"><div className="area-alert error">نام گزارش در نشانی صفحه مشخص نشده است.</div><button className="area-primary" onClick={()=>window.location.replace("/portal")}>بازگشت به گزارش‌ها</button></main>;
  }
  return <div className={`area-shell portal-area ${sidebarCollapsed?"sidebar-collapsed":""}`} dir="rtl">
    <aside className="area-sidebar"><a className="area-brand" href="/portal"><span className="area-brand-logo"><img src="https://upload.wikimedia.org/wikipedia/commons/a/a3/Minoo.svg" alt="لوگوی گروه صنعتی مینو"/></span><b>Supplier <small>پنل تأمین‌کننده</small></b></a><div className="area-side-label">فضای کاری</div><div className="area-nav active"><FileText size={18}/>گزارش‌های من</div><div className="area-sidebar-products" aria-hidden="true"><span>دنیای محصولات مینو</span><small>کیفیت و طعم ماندگار</small></div><div className="area-sidebar-foot"><span className="area-avatar">{(user.displayName||user.userName).slice(0,1)}</span><div><b>{user.displayName||user.userName}</b><small>کاربر سامانه</small></div></div></aside>
    <main className="area-main"><header className="area-topbar"><div><span className="area-breadcrumb">پنل تأمین‌کننده</span><h1>{selected?"اجرای گزارش":"گزارش‌های من"}</h1></div><div className="area-top-actions"><button className="area-icon-btn" onClick={()=>setSidebarCollapsed(x=>!x)} title={sidebarCollapsed?"باز کردن منو":"بستن منو"}>{sidebarCollapsed?<PanelRightOpen size={17}/>:<PanelRightClose size={17}/>}</button><button className="area-icon-btn portal-settings-trigger" onClick={()=>setSettingsOpen(true)} title="تنظیمات ظاهری"><Settings size={17}/> تنظیمات ظاهری</button>{!selected&&<label className="area-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جستجوی گزارش"/></label>}<button className="area-logout" onClick={onLogout}><LogOut size={16}/> خروج</button></div></header>
      <section className="area-content">
        {!selected&&<>
          <div className="area-intro"><div><span>گزارش‌های اختصاص‌یافته</span><h2>گزارش‌های قابل دسترس</h2><p>فقط گزارش‌هایی در این فهرست قرار می‌گیرند که مدیر سامانه به حساب شما اختصاص داده است.</p></div><strong>{reports.length} گزارش</strong></div>
          {error&&<div className="area-alert error">{error}</div>}
          {loading?<div className="area-loading">در حال دریافت گزارش‌ها...</div>:filtered.length===0?<div className="area-panel area-empty"><ShieldCheck size={28}/><b>گزارش مجازی برای نمایش وجود ندارد.</b><span>در صورت نیاز با مدیر سامانه تماس بگیرید.</span></div>:<>{reportGroups.map(group=><section className="portal-report-group" key={group.title}><header><h3>{group.title}</h3><span>{group.reports.length} گزارش</span></header><div className="portal-report-grid">{group.reports.map(name=><button className="portal-report" key={name} onClick={()=>setSelected(name)}><span><FileText size={19}/></span><b>{labels[name]??name}</b><small dir="ltr">{name}</small><i>باز کردن گزارش ←</i></button>)}</div></section>)}</>}
        </>}
        {selected&&<ReportWorkspace reportName={selected} onBack={()=>setSelected("")}/>}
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
