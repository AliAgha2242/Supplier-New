import { useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Save, Trash2, X } from "lucide-react";

type User={taminKonandehLoginSN:number;taminKonandehSN:number;taminKonandehDs:string|null;userName:string;isAdmin:boolean|null;userStatus:boolean|null};
type Group={groupAccessTaminKonandehSN:number;groupAccessTaminKonandehNO:string|null;groupAccessTaminKonandehDS:string|null;reports:string[];userIds:number[]};
type Option={id:string;title:string};
const API=import.meta.env.VITE_API_BASE_URL??"";

export default function AdminCrudPanel({mode}:{mode:"users"|"groups"}) {
 const [users,setUsers]=useState<User[]>([]),[groups,setGroups]=useState<Group[]>([]),[suppliers,setSuppliers]=useState<Option[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [userForm,setUserForm]=useState<{id:number|null;supplierId:string;userName:string;password:string;isAdmin:boolean;userStatus:boolean}>({id:null,supplierId:"",userName:"",password:"",isAdmin:false,userStatus:true});
 const [groupForm,setGroupForm]=useState<{id:number|null;number:string;title:string;reports:string}>({id:null,number:"",title:"",reports:""});
 const load=async()=>{setBusy(true);setError("");try{
  const [u,g,s]=await Promise.all([
   fetch(`${API}/api/admin/users`,{credentials:"include"}),fetch(`${API}/api/admin/access-groups`,{credentials:"include"}),fetch(`${API}/api/admin/lookups/suppliers`,{credentials:"include"})
  ]);
  if(!u.ok||!g.ok||!s.ok)throw new Error("دریافت اطلاعات مدیریت ناموفق بود.");
  setUsers(await u.json());setGroups(await g.json());setSuppliers(await s.json());
 }catch(e){setError(e instanceof Error?e.message:"خطا در دریافت اطلاعات");}finally{setBusy(false);}};
 useEffect(()=>{void load();},[]);
 const saveUser=async()=>{setBusy(true);setError("");setNotice("");try{
  const payload={supplierId:Number(userForm.supplierId),userName:userForm.userName.trim(),password:userForm.password||null,isAdmin:userForm.isAdmin,userStatus:userForm.userStatus};
  if(!payload.supplierId||!payload.userName||(!userForm.id&&!userForm.password))throw new Error("تأمین‌کننده، نام کاربری و برای کاربر جدید رمز عبور الزامی است.");
  const res=await fetch(userForm.id?`${API}/api/admin/users/${userForm.id}`:`${API}/api/admin/users`,{method:userForm.id?"PUT":"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  if(!res.ok){const b=await res.json().catch(()=>({}));throw new Error(b.message??"ذخیره کاربر انجام نشد.");}
  setUserForm({id:null,supplierId:"",userName:"",password:"",isAdmin:false,userStatus:true});setNotice("اطلاعات کاربر ذخیره شد.");await load();
 }catch(e){setError(e instanceof Error?e.message:"خطا");}finally{setBusy(false);}};
 const editUser=(u:User)=>setUserForm({id:u.taminKonandehLoginSN,supplierId:String(u.taminKonandehSN),userName:u.userName,password:"",isAdmin:!!u.isAdmin,userStatus:!!u.userStatus});
 const deleteUser=async(id:number)=>{if(!confirm("حساب کاربری حذف شود؟ در صورت وجود سوابق وابسته، دیتابیس مانع حذف خواهد شد."))return;setBusy(true);try{const r=await fetch(`${API}/api/admin/users/${id}`,{method:"DELETE",credentials:"include"});if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.message??"حذف کاربر ممکن نشد.");}setNotice("حساب حذف شد.");await load();}catch(e){setError(e instanceof Error?e.message:"خطا");}finally{setBusy(false);}};
 const saveGroup=async()=>{setBusy(true);setError("");setNotice("");try{
  if(!groupForm.number.trim()||!groupForm.title.trim())throw new Error("شماره و عنوان گروه الزامی است.");
  const payload={number:groupForm.number.trim(),title:groupForm.title.trim()};
  const r=await fetch(groupForm.id?`${API}/api/admin/access-groups/${groupForm.id}`:`${API}/api/admin/access-groups`,{method:groupForm.id?"PUT":"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.message??"ذخیره گروه ناموفق بود.");}
  const id=groupForm.id??Number((await r.json()).groupAccessTaminKonandehSN);
  const names=groupForm.reports.split(/[,،\\n]/).map(x=>x.trim()).filter(Boolean);
  const rr=await fetch(`${API}/api/admin/access-groups/${id}/reports`,{method:"PUT",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({reportNames:names})});
  if(!rr.ok)throw new Error("گروه ذخیره شد، اما ذخیره فهرست گزارش‌ها ناموفق بود.");
  setGroupForm({id:null,number:"",title:"",reports:""});setNotice("گروه و گزارش‌های آن ذخیره شد.");await load();
 }catch(e){setError(e instanceof Error?e.message:"خطا");}finally{setBusy(false);}};
 const deleteGroup=async(id:number)=>{if(!confirm("گروه حذف شود؟ گروه دارای عضو یا گزارش قابل حذف نیست."))return;setBusy(true);try{const r=await fetch(`${API}/api/admin/access-groups/${id}`,{method:"DELETE",credentials:"include"});if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.message??"حذف گروه ممکن نشد.");}setNotice("گروه حذف شد.");await load();}catch(e){setError(e instanceof Error?e.message:"خطا");}finally{setBusy(false);}};
 const field="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
 return <section className="area-panel" dir="rtl">
  <div className="area-panel-head"><div><h3>{mode==="users"?"مدیریت حساب‌های کاربری":"مدیریت گروه‌ها و گزارش‌ها"}</h3><p>{mode==="users"?"ایجاد، ویرایش، فعال‌سازی و حذف حساب‌ها":"تعریف گروه، ویرایش مشخصات و تعیین گزارش‌های مجاز هر گروه"}</p></div><button className="area-small-btn" onClick={()=>void load()}><RefreshCw size={15}/>بروزرسانی</button></div>
  {error&&<div className="area-alert error">{error}</div>}{notice&&<div className="area-alert success">{notice}</div>}
  {mode==="users"?<>
   <div className="grid gap-3 md:grid-cols-2 mb-5">
    <label>تأمین‌کننده<select className={field} value={userForm.supplierId} onChange={e=>setUserForm({...userForm,supplierId:e.target.value})}><option value="">انتخاب تأمین‌کننده</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.title} ({s.id})</option>)}</select></label>
    <label>نام کاربری<input className={field} value={userForm.userName} onChange={e=>setUserForm({...userForm,userName:e.target.value})}/></label>
    <label>رمز عبور {userForm.id&&<small>(برای حفظ رمز فعلی خالی بگذارید)</small>}<input type="password" className={field} value={userForm.password} onChange={e=>setUserForm({...userForm,password:e.target.value})}/></label>
    <div className="flex flex-wrap gap-5 items-center"><label><input type="checkbox" checked={userForm.isAdmin} onChange={e=>setUserForm({...userForm,isAdmin:e.target.checked})}/> مدیر سامانه</label><label><input type="checkbox" checked={userForm.userStatus} onChange={e=>setUserForm({...userForm,userStatus:e.target.checked})}/> حساب فعال</label></div>
   </div>
   <div className="flex gap-2 mb-5"><button className="area-primary" disabled={busy} onClick={()=>void saveUser()}><Save size={16}/>{userForm.id?"ذخیره ویرایش":"ایجاد کاربر"}</button>{userForm.id&&<button className="area-secondary" onClick={()=>setUserForm({id:null,supplierId:"",userName:"",password:"",isAdmin:false,userStatus:true})}><X size={15}/>لغو ویرایش</button>}</div>
   <div className="area-table-wrap"><table className="area-table"><thead><tr><th>تأمین‌کننده</th><th>نام کاربری</th><th>نقش</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{users.map(u=><tr key={u.taminKonandehLoginSN}><td>{u.taminKonandehDs||u.taminKonandehSN}</td><td dir="ltr">{u.userName}</td><td>{u.isAdmin?"مدیر":"کاربر"}</td><td>{u.userStatus?"فعال":"غیرفعال"}</td><td><button className="area-small-btn" onClick={()=>editUser(u)}><Pencil size={14}/>ویرایش</button> <button className="area-small-btn" onClick={()=>void deleteUser(u.taminKonandehLoginSN)}><Trash2 size={14}/>حذف</button></td></tr>)}</tbody></table></div>
  </>:<>
   <div className="grid gap-3 md:grid-cols-2 mb-4"><label>شماره گروه<input className={field} value={groupForm.number} onChange={e=>setGroupForm({...groupForm,number:e.target.value})}/></label><label>عنوان گروه<input className={field} value={groupForm.title} onChange={e=>setGroupForm({...groupForm,title:e.target.value})}/></label><label className="md:col-span-2">نام گزارش‌ها (هر گزارش در یک خط یا با ویرگول جدا شود)<textarea rows={4} className={field} value={groupForm.reports} onChange={e=>setGroupForm({...groupForm,reports:e.target.value})}/></label></div>
   <div className="flex gap-2 mb-5"><button className="area-primary" disabled={busy} onClick={()=>void saveGroup()}><Plus size={16}/>{groupForm.id?"ذخیره تغییرات گروه":"ایجاد گروه"}</button>{groupForm.id&&<button className="area-secondary" onClick={()=>setGroupForm({id:null,number:"",title:"",reports:""})}>انصراف</button>}</div>
   <div className="area-group-grid">{groups.map(g=><article className="area-panel area-group" key={g.groupAccessTaminKonandehSN}><div className="area-group-title"><div><b>{g.groupAccessTaminKonandehDS}</b><small>شماره: {g.groupAccessTaminKonandehNO}</small></div></div><p>{g.reports.length} گزارش · {g.userIds.length} عضو</p><div className="area-chip-list">{g.reports.map(x=><span key={x}>{x}</span>)}</div><div className="flex gap-2 mt-3"><button className="area-small-btn" onClick={()=>setGroupForm({id:g.groupAccessTaminKonandehSN,number:g.groupAccessTaminKonandehNO??"",title:g.groupAccessTaminKonandehDS??"",reports:g.reports.join("\\n")})}><Pencil size={14}/>ویرایش</button><button className="area-small-btn" onClick={()=>void deleteGroup(g.groupAccessTaminKonandehSN)}><Trash2 size={14}/>حذف</button></div></article>)}</div>
  </>}
 </section>;
}
