import { useEffect, useMemo, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { themeQuartz, type ColDef } from "ag-grid-community";
import { Command, FileText, KeyRound, LogOut, RefreshCw, Search, ShieldCheck, Users, X } from "lucide-react";

type User = { taminKonandehLoginSN:number; taminKonandehSN:number; taminKonandehDs:string|null; userName:string; isAdmin:boolean|null; userStatus:boolean|null; taminKonandehNo:string|null };
type Group = { groupAccessTaminKonandehSN:number; groupAccessTaminKonandehNO:string|null; groupAccessTaminKonandehDS:string|null; reports:string[]; userIds:number[] };
type SessionUser = { displayName:string; userName:string };
const API = import.meta.env.VITE_API_BASE_URL ?? "";

export default function AdminArea({user,onLogout}:{user:SessionUser;onLogout:()=>void}) {
  const [users,setUsers]=useState<User[]>([]);
  const [groups,setGroups]=useState<Group[]>([]);
  const [selected,setSelected]=useState<User|null>(null);
  const [selectedGroups,setSelectedGroups]=useState<number[]>([]);
  const [query,setQuery]=useState("");
  const [tab,setTab]=useState<"users"|"groups"|"reports">("users");
  const [reports,setReports]=useState<string[]>([]);
  const [selectedReport,setSelectedReport]=useState("");
  const [reportRows,setReportRows]=useState<Record<string,unknown>[]>([]);
  const [reportPage,setReportPage]=useState(1);
  const [reportTotal,setReportTotal]=useState(0);
  const [reportError,setReportError]=useState("");
  const [reportLoading,setReportLoading]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const load=async()=>{
    setLoading(true);setError("");
    try {
      const [u,g,r]=await Promise.all([
        fetch(`${API}/api/admin/users`,{credentials:"include"}),
        fetch(`${API}/api/admin/access-groups`,{credentials:"include"}),
        fetch(`${API}/api/reports`,{credentials:"include"})
      ]);
      if(u.status===403||g.status===403||r.status===403) throw new Error("دسترسی مدیر تأیید نشد.");
      if(!u.ok||!g.ok||!r.ok) throw new Error("دریافت اطلاعات مدیریت انجام نشد.");
      const userRows=await u.json() as User[];
      const groupRows=await g.json() as Group[];
      const reportRows=await r.json() as string[];
      setUsers(userRows);setGroups(groupRows);setReports(reportRows);
      if(selected) {
        const current=userRows.find(x=>x.taminKonandehSN===selected.taminKonandehSN);
        if(current) setSelected(current);
      }
    } catch(e) {setError(e instanceof Error?e.message:"خطا در دریافت اطلاعات");}
    finally {setLoading(false);}
  };
  useEffect(()=>{void load();},[]);

  const reportColumns=useMemo<ColDef<Record<string,unknown>>[]>(()=>reportRows.length?Object.keys(reportRows[0]).map(key=>({field:key,headerName:key,minWidth:150,flex:1})):[],[reportRows]);
  const runReport=async(name=selectedReport,targetPage=1)=>{
    if(!name)return;
    setSelectedReport(name);setReportLoading(true);setReportError("");
    try{
      const response=await fetch(`${API}/api/reports/${encodeURIComponent(name)}/data?page=${targetPage}&pageSize=100`,{credentials:"include"});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(typeof payload.detail==="string"?payload.detail:"اجرای گزارش انجام نشد.");
      setReportRows(Array.isArray(payload.rows)?payload.rows as Record<string,unknown>[]:[]);setReportTotal(Number(payload.total)||0);setReportPage(Number(payload.page)||targetPage);
    }catch(e){setReportRows([]);setReportTotal(0);setReportError(e instanceof Error?e.message:"خطا در اجرای گزارش");}
    finally{setReportLoading(false);}
  };
  const filtered=useMemo(()=>users.filter(x=>[x.taminKonandehDs,x.userName,x.taminKonandehNo].some(v=>(v??"").toLocaleLowerCase().includes(query.toLocaleLowerCase()))),[users,query]);
  const openAssignments=(item:User)=>{
    setSelected(item);
    setSelectedGroups(groups.filter(g=>g.userIds.includes(item.taminKonandehSN)).map(g=>g.groupAccessTaminKonandehSN));
    setNotice("");setError("");
  };
  const save=async()=>{
    if(!selected)return;
    setSaving(true);setError("");setNotice("");
    try{
      const response=await fetch(`${API}/api/admin/users/${selected.taminKonandehSN}/access-groups`,{
        method:"PUT",credentials:"include",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({groupIds:selectedGroups})
      });
      if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.message??"ذخیره دسترسی‌ها انجام نشد.");}
      setNotice("دسترسی‌های تأمین‌کننده با موفقیت ذخیره شد.");
      await load();
      setSelectedGroups(groups.filter(g=>selectedGroups.includes(g.groupAccessTaminKonandehSN)).map(g=>g.groupAccessTaminKonandehSN));
    }catch(e){setError(e instanceof Error?e.message:"خطا در ذخیره دسترسی");}
    finally{setSaving(false);}
  };

  return <div className="area-shell admin-area" dir="rtl">
    <aside className="area-sidebar">
      <a className="area-brand" href="/admin"><span><Command size={21}/></span><b>Supplier <small>مدیریت سامانه</small></b></a>
      <div className="area-side-label">مدیریت سیستم</div>
      <button className={tab==="users"?"area-nav active":"area-nav"} onClick={()=>setTab("users")}><Users size={18}/>کاربران و دسترسی‌ها</button>
      <button className={tab==="groups"?"area-nav active":"area-nav"} onClick={()=>setTab("groups")}><ShieldCheck size={18}/>گروه‌های دسترسی</button>
      <button className={tab==="reports"?"area-nav active":"area-nav"} onClick={()=>setTab("reports")}><FileText size={18}/>همه گزارش‌ها</button>
      <div className="area-sidebar-foot"><span className="area-avatar">{(user.displayName||user.userName).slice(0,1)}</span><div><b>{user.displayName||user.userName}</b><small>مدیر سامانه</small></div></div>
    </aside>
    <main className="area-main">
      <header className="area-topbar"><div><span className="area-breadcrumb">پنل مدیریت</span><h1>{tab==="users"?"کاربران و تخصیص دسترسی":tab==="groups"?"گروه‌های دسترسی":"فهرست کامل گزارش‌ها"}</h1></div><div className="area-top-actions"><button className="area-icon-btn" onClick={()=>void load()} title="بروزرسانی"><RefreshCw size={17}/></button><button className="area-logout" onClick={onLogout}><LogOut size={16}/> خروج</button></div></header>
      <section className="area-content">
        {error&&<div className="area-alert error">{error}</div>}{notice&&<div className="area-alert success">{notice}</div>}
        {tab==="users"&&<>
          <div className="area-intro"><div><span>مدیریت دسترسی گزارش‌ها</span><h2>تأمین‌کنندگان</h2><p>برای هر تأمین‌کننده یک یا چند گروه دسترسی انتخاب کنید. گزارش‌های متصل به آن گروه‌ها برای کاربر نمایش داده می‌شوند.</p></div><strong>{users.length} حساب کاربری</strong></div>
          <div className="area-panel">
            <div className="area-panel-head"><div><h3>فهرست کاربران</h3><p>اطلاعات از View اصلی سامانه خوانده می‌شود.</p></div><label className="area-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جستجوی نام، کد یا نام کاربری"/></label></div>
            {loading?<div className="area-loading"><RefreshCw size={17}/>در حال دریافت کاربران...</div>:<div className="area-table-wrap"><table className="area-table"><thead><tr><th>تأمین‌کننده</th><th>نام کاربری</th><th>گروه‌های دسترسی</th><th>وضعیت</th><th></th></tr></thead><tbody>
              {filtered.map(item=>{const assigned=groups.filter(g=>g.userIds.includes(item.taminKonandehSN));return <tr key={item.taminKonandehLoginSN}><td><b>{item.taminKonandehDs||item.taminKonandehNo||"—"}</b><small>کد: {item.taminKonandehSN}</small></td><td dir="ltr">{item.userName}</td><td>{assigned.length?assigned.map(x=>x.groupAccessTaminKonandehDS).filter(Boolean).join("، "):"بدون گروه"}</td><td><span className={item.userStatus?"area-status on":"area-status off"}>{item.userStatus?"فعال":"غیرفعال"}</span></td><td><button className="area-small-btn" onClick={()=>openAssignments(item)}><KeyRound size={15}/>تخصیص دسترسی</button></td></tr>;})}
            </tbody></table>{!filtered.length&&<div className="area-empty">کاربری پیدا نشد.</div>}</div>}
          </div>
        </>}
        {tab==="reports"&&<>
          <div className="area-intro"><div><span>دسترسی کامل مدیر</span><h2>تمام گزارش‌های سامانه</h2><p>حساب مدیر بدون وابستگی به عضویت در گروه‌های دسترسی، به همه گزارش‌های تعریف‌شده دسترسی دارد.</p></div><strong>{reports.length} گزارش</strong></div>
          <div className="area-panel"><div className="area-table-wrap"><table className="area-table"><thead><tr><th>نام گزارش</th><th>شناسه فنی</th><th>وضعیت دسترسی</th><th>عملیات</th></tr></thead><tbody>{reports.map(name=><tr key={name}><td><b>{name}</b></td><td dir="ltr">{name}</td><td><span className="area-status on">دسترسی مدیر فعال</span></td><td><button className="area-small-btn" onClick={()=>void runReport(name)}>اجرای گزارش</button></td></tr>)}</tbody></table>{reports.length===0&&<div className="area-empty">گزارشی در جدول دسترسی گزارش‌ها پیدا نشد.</div>}</div></div>
        </>}
        {tab==="reports"&&selectedReport&&<section className="area-panel admin-report-preview"><div className="portal-report-toolbar"><div><FileText size={22}/><h3>{selectedReport}</h3></div><button className="area-secondary" onClick={()=>{setSelectedReport("");setReportRows([]);setReportError("");}}>بستن گزارش</button></div>{reportLoading&&<div className="area-loading">در حال اجرای گزارش...</div>}{reportError&&<div className="area-alert error">{reportError}</div>}{reportRows.length>0&&<><div className="portal-ag-grid"><AgGridReact<Record<string,unknown>> rowData={reportRows} columnDefs={reportColumns} defaultColDef={{sortable:true,filter:true,resizable:true}} theme={themeQuartz} enableRtl={true}/></div><div className="portal-grid-pagination"><span>{reportTotal.toLocaleString("fa-IR")} ردیف | صفحه {reportPage.toLocaleString("fa-IR")}</span><div><button className="area-secondary" disabled={reportPage<=1||reportLoading} onClick={()=>void runReport(selectedReport,reportPage-1)}>قبلی</button><button className="area-secondary" disabled={reportPage*100>=reportTotal||reportLoading} onClick={()=>void runReport(selectedReport,reportPage+1)}>بعدی</button></div></div></>}{!reportLoading&&!reportError&&reportRows.length===0&&<div className="area-empty">برای این گزارش رکوردی برنگشت.</div>}</section>}
        {tab==="groups"&&<><div className="area-intro"><div><span>ساختار دسترسی</span><h2>گروه‌های دسترسی</h2><p>هر گروه مجموعه‌ای از گزارش‌ها و تأمین‌کنندگان عضو را در خود نگه می‌دارد.</p></div><strong>{groups.length} گروه</strong></div><div className="area-group-grid">{groups.map(g=><article className="area-panel area-group" key={g.groupAccessTaminKonandehSN}><div className="area-group-title"><ShieldCheck size={20}/><div><b>{g.groupAccessTaminKonandehDS||"گروه بدون عنوان"}</b><small>کد گروه: {g.groupAccessTaminKonandehNO||g.groupAccessTaminKonandehSN}</small></div></div><div className="area-group-stats"><span><Users size={15}/>{g.userIds.length} تأمین‌کننده</span><span><FileText size={15}/>{g.reports.length} گزارش</span></div><div className="area-chip-list">{g.reports.map(r=><span key={r}>{r}</span>)}</div></article>)}</div></>}
      </section>
    </main>
    {selected&&<div className="area-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="area-modal" role="dialog" aria-modal="true" aria-labelledby="assignment-title">
      <header><div><span>تخصیص دسترسی</span><h2 id="assignment-title">{selected.taminKonandehDs||selected.userName}</h2><small>کد تأمین‌کننده: {selected.taminKonandehSN}</small></div><button className="area-icon-btn" onClick={()=>setSelected(null)}><X size={19}/></button></header>
      <p>گروه‌های موردنظر را انتخاب کنید. با ذخیره، عضویت قبلی این تأمین‌کننده با انتخاب جدید جایگزین می‌شود.</p>
      <div className="area-group-options">{groups.map(g=><label key={g.groupAccessTaminKonandehSN}><input type="checkbox" checked={selectedGroups.includes(g.groupAccessTaminKonandehSN)} onChange={e=>setSelectedGroups(old=>e.target.checked?[...old,g.groupAccessTaminKonandehSN]:old.filter(x=>x!==g.groupAccessTaminKonandehSN))}/><span><b>{g.groupAccessTaminKonandehDS||"گروه بدون عنوان"}</b><small>{g.reports.length} گزارش</small></span></label>)}</div>
      {groups.length===0&&<div className="area-empty">ابتدا باید گروه دسترسی در دیتابیس تعریف شده باشد.</div>}
      <footer><button className="area-secondary" onClick={()=>setSelected(null)}>انصراف</button><button className="area-primary" onClick={()=>void save()} disabled={saving||groups.length===0}>{saving?"در حال ذخیره...":"ذخیره دسترسی‌ها"}</button></footer>
    </section></div>}
  </div>;
}
