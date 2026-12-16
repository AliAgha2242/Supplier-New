import { useEffect, useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { themeQuartz } from "ag-grid-community";
import type { ColDef, ColGroupDef, GridApi } from "ag-grid-community";
import { ArrowRight, ChevronDown, Download, FileText, Play, RefreshCw } from "lucide-react";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";

type Lookup = { id: string; title: string };
type Product = { kalaSN: string; kalaDs: string };
type Props = { reportName: string; onBack: () => void };
type Field = { key: string; label: string; kind: "suppliers"|"branches"|"years"|"months"|"classes"|"products"|"date"|"text"|"radio"|"check"; options?: {value:string;label:string}[]; multiple?: boolean; drug?: boolean; byKalaNo?: boolean; placeholder?: string };


function SearchableMultiSelect({fieldKey,activeKey,setActiveKey,options,value,onChange,placeholder,disabled=false}:{fieldKey:string;activeKey:string|null;setActiveKey:(key:string|null)=>void;options:Lookup[];value:string[];onChange:(value:string[])=>void;placeholder:string;disabled?:boolean}) {
  const [search,setSearch]=useState("");
  const open=activeKey===fieldKey;
  const filtered=options.filter(option=>option.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const selectedTitles=options.filter(option=>value.includes(option.id)).map(option=>option.title);
  const toggle=(id:string)=>onChange(value.includes(id)?value.filter(item=>item!==id):[...value,id]);
  return <div className="report-multi-select">
    <button type="button" className="report-multi-trigger" disabled={disabled} aria-expanded={open} onClick={()=>setActiveKey(open?null:fieldKey)}>
      <span>{value.length?selectedTitles.slice(0,2).join("، ")+(value.length>2? ` و ${value.length-2} مورد دیگر`:""):placeholder}</span><ChevronDown size={15}/>
    </button>
    {open&&<div className="report-multi-panel">
      <input value={search} onChange={event=>setSearch(event.target.value)} placeholder="جستجو در فهرست..."/>
      <div className="report-multi-tools"><button type="button" onClick={()=>onChange(Array.from(new Set([...value,...filtered.map(option=>option.id)])))}>انتخاب موارد نمایش‌داده‌شده</button><button type="button" onClick={()=>onChange([])}>پاک‌کردن</button></div>
      <div className="report-multi-options">{filtered.map(option=><div className="report-multi-option" key={option.id}><input type="checkbox" checked={value.includes(option.id)} onChange={()=>toggle(option.id)}/><span>{option.title}</span></div>)}{filtered.length===0&&<small>{options.length===0?"فهرستی برای انتخاب دریافت نشد.":"موردی پیدا نشد."}</small>}</div>
      <button type="button" className="report-multi-done" onClick={()=>setActiveKey(null)}>تأیید انتخاب‌ها ({value.length})</button>
    </div>}
  </div>;
}

const API = import.meta.env.VITE_API_BASE_URL ?? "";

const columnLabels: Record<string,string> = {
  VahedeTejariDs:"شعبه", KalaNo:"کد کالا", KalaDs:"نام کالا",
  TedadeForush:"تعداد فروش", TedadeForushKarton:"کارتن فروش", Forush:"مبلغ فروش",
  TedadeMah:"تعداد فروش ماه", TedadeKartonMah:"کارتن فروش ماه", MablagheMah:"مبلغ فروش ماه",
  Mojudi:"موجودی تعدادی", MojudiKarton:"موجودی کارتنی", MojudiRiali:"موجودی ریالی",
  TedadeSal:"تعداد فروش سال", TedadKartonSal:"کارتن فروش سال", MablagheSal:"مبلغ فروش سال",
  TedadekhaleseMah:"تعداد فروش خالص", ForushKhaleseMah:"مبلغ فروش خالص", RialBudget:"بودجه ریالی",
  ShamsiDate:"تاریخ شمسی", FactorDate:"تاریخ فاکتور", ExpireDate:"تاریخ انقضا", EnghezaDate:"تاریخ انقضا",
  Quantity:"تعداد", Price:"نرخ", CenterName:"مرکز", VisitorName:"نام ویزیتور",
  CustomerName:"نام مشتری", CustomerTel:"تلفن مشتری", Mojoudi:"موجودی",
  NoeAsnafDs:"نوع صنف", TaminKonandehDs:"تأمین‌کننده", TaminKonandeDs:"تأمین‌کننده", ProductName:"نام کالا",
  TedadeForushKarton:"تعداد فروش کارتنی", TedadKartonForoosh:"تعداد فروش کارتنی", TedadeMah:"تعداد فروش ماه",
  TedadeKartonMah:"تعداد کارتنی ماه", TedadKartonMah:"تعداد کارتنی ماه", MablagheMah:"مبلغ فروش ماه",
  TedadKartonSal:"تعداد کارتنی سال", MablagheSal:"مبلغ فروش سال",
  MojudiKarton:"موجودی کارتنی", MojodiKarton:"موجودی کارتنی", Takhfif:"تخفیف",
  ForushNakhaleseSal:"مبلغ فروش ناخالص سال", TedadeNakhaleseSal:"تعداد فروش ناخالص سال",
  TedadekhaleseSal:"تعداد فروش خالص سال", ForushKhaleseSal:"مبلغ فروش خالص سال",
  ForushNakhaleseMah:"مبلغ فروش ناخالص ماه", TedadeNakhaleseMah:"تعداد فروش ناخالص ماه",
  ForushKhaleseMah:"مبلغ فروش خالص ماه",
  TedadBudget:"تعداد بودجه", RialBudget:"بودجه ریالی", MahDs:"ماه",
  Moshtarino:"کد مشتری", MoshtariDs:"نام مشتری", Tel:"تلفن", Address:"نشانی", ShopName:"نام فروشگاه",
  AsnafDs:"صنف", Taminkonandeno:"کد تأمین‌کننده", Kalano:"کد کالا", Kalads:"نام کالا",
  GenericCode:"کد ژنریک", KalaLatinDs:"نام لاتین کالا", NoeMahsoolDs:"نوع محصول",
  LastTedadAjza:"آخرین تعداد جزء", VahedeSanjeshDs:"واحد سنجش",
  ForusheKhales:"فروش خالص", TedadeForusheKhales:"تعداد فروش خالص",
  TedadeForusheKhales_Kilo:"فروش خالص (کیلو)", ForusheNakhales:"فروش ناخالص",
  TedadeForusheNakhales:"تعداد فروش ناخالص", MarjueieForush:"مرجوعی فروش",
  TedadeMarjueieForush:"تعداد مرجوعی فروش", BargashtiyeTakhfifForush:"برگشت تخفیف فروش",
  MarjueieToziei:"مرجوعی توزیعی", TedadeMarjueieToziei:"تعداد مرجوعی توزیعی",
  BargashtiyeTakhfifToziei:"برگشت تخفیف توزیع", MarjueieSlahi:"مرجوعی اصلاحی",
  TedadeMarjueieSlahi:"تعداد مرجوعی اصلاحی", BargashtiyeMarjueieSlahi:"برگشت مرجوعی اصلاحی",
  Ostan:"استان", city:"شهر", Mantagheh:"منطقه", GLN:"شناسه GLN",
  ProviderName:"تأمین‌کننده", FactorID:"شماره فاکتور", RecordType:"نوع رکورد",
  IsPrize:"جایزه", BatchNumber:"شماره بچ", CityName:"شهر", CustomerID:"شناسه مشتری",
  ProductID:"شناسه کالا", NerkhKharid:"نرخ خرید", NerkhForoosh:"نرخ فروش",
  NerkhMasrafKonandeh:"نرخ مصرف‌کننده", IRC:"IRC", GTIN:"GTIN",
  ShomarehRahgiri:"شماره رهگیری", RoozTaEngheza:"روز تا انقضا", TarikhVaredeh:"تاریخ ورود",
  OCR:"OCR", TedadAjza:"تعداد جزء", MojoodiNerkhForoosh:"ارزش موجودی به نرخ فروش",
  MojoodiNerkhKharid:"ارزش موجودی به نرخ خرید", ServerName:"نام سرور",
  DataBaseName:"نام پایگاه داده", VahedeTejariNo:"کد شعبه", LastDate:"آخرین تاریخ بروزرسانی",
  LastTime:"آخرین ساعت بروزرسانی"
};

const names: Record<string,string> = {
  ForooshMojoodiShoab:"فروش و موجودی شعب",
  ForooshMojoodiKala:"فروش و موجودی کالا",
  ForooshMojoodiKalaShoab:"فروش و موجودی کالایی شعب",
  ForooshMojoodiKalaShoabMahanehNew:"فروش و موجودی کالایی شعب ماهانه",
  AmalkardeKalaeeyMoshtariyan:"عملکرد کالایی مشتریان",
  AmalkardeKalaeeyMoshtariyan_Address:"عملکرد کالایی مشتریان با آدرس",
  RavandForooshNew:"روند فروش",
  ForooshMojodi_Codegeneric:"فروش و موجودی دارو با کد ژنریک",
  VazyateEnghezayeKala:"وضعیت انقضای کالا",
  ForooshPakhshKala:"فروش کالا با تاریخ پخش",
  TaminMojoodiWebService:"موجودی معادل وب‌سرویس",
  TaminForooshWebService:"فروش معادل وب‌سرویس",
  TaghirNerkhWebService:"تغییر نرخ وب‌سرویس",
  ForooshkhalesMojoodi:"فروش خالص و موجودی",
  ForooshKhalesMojoodi:"فروش خالص و موجودی",
  ZamaneBeroozResani:"زمان آخرین بروزرسانی",
  MojoodiTaminkonandeganParsdaroo:"موجودی تأمین‌کنندگان پارس دارو",
  ForooshTaminkonandehgan:"درخواست‌های فروش تأمین‌کنندگان",
  ForooshWebService:"فروش وب‌سرویس"
};

const suppliers: Field = {key:"taminKonandehSNs",label:"تأمین‌کننده",kind:"suppliers",multiple:true};
const branches: Field = {key:"vahedeTejariSNs",label:"شعبه",kind:"branches",multiple:true};
const years: Field = {key:"sals",label:"سال",kind:"years",multiple:true};
const months: Field = {key:"mahs",label:"ماه",kind:"months",multiple:true};
const products: Field = {key:"kalaSNs",label:"کالا",kind:"products",multiple:true};
const dateRange: Field[] = [
  {key:"startDate",label:"از تاریخ",kind:"date",placeholder:"مثلاً 14050101"},
  {key:"endDate",label:"تا تاریخ",kind:"date",placeholder:"مثلاً 14051229"}
];
const reportFields: Record<string,Field[]> = {
  ForooshMojoodiShoab:[suppliers],
  ForooshMojoodiKala:[suppliers,products],
  ForooshMojoodiKalaShoab:[suppliers,products,branches],
  ForooshMojoodiKalaShoabMahanehNew:[
    suppliers,branches,years,months,
    {key:"type",label:"سطح گزارش",kind:"radio",options:[{value:"2",label:"سطح شرکت"},{value:"0",label:"سطح کالا"},{value:"1",label:"سطح شعبه"}]}
  ],
  AmalkardeKalaeeyMoshtariyan:[
    suppliers,branches,years,months,
    {key:"noeAsnafSNs",label:"نوع صنف",kind:"classes",multiple:true},
    {...products,key:"kalaNOs",label:"کالا",byKalaNo:true}
  ],
  AmalkardeKalaeeyMoshtariyan_Address:[
    suppliers,branches,years,months,
    {key:"noeAsnafSNs",label:"نوع صنف",kind:"classes",multiple:true}
  ],
  RavandForooshNew:[
    suppliers,branches,products,...dateRange,
    {key:"typeShobe",label:"سطح شعبه",kind:"radio",options:[{value:"0",label:"سطح شرکت"},{value:"1",label:"سطح شعبه"}]},
    {key:"typeRooz",label:"نمایش زمانی",kind:"radio",options:[{value:"0",label:"تجمیعی"},{value:"1",label:"روزانه"}]},
    {key:"factorDateIsChecked",label:"مبنای تاریخ",kind:"radio",options:[{value:"1",label:"تاریخ فاکتور"},{value:"0",label:"تاریخ درخواست"}]}
  ],
  ForooshMojodi_Codegeneric:[
    {...suppliers,drug:true},branches,
    {key:"kalaSNs",label:"کد کالا / کد ژنریک",kind:"text"},
    {key:"typeShobe",label:"سطح نمایش",kind:"radio",options:[{value:"1",label:"سطح مراکز توزیع"},{value:"0",label:"سطح شرکت"}]},
    {key:"typeMojoodi",label:"نوع اطلاعات",kind:"radio",options:[{value:"1",label:"فقط دارای موجودی یا فروش"},{value:"0",label:"همه"}]}
  ],
  VazyateEnghezayeKala:[suppliers,{...products,byKalaNo:true},branches],
  ForooshPakhshKala:[suppliers,branches,products,...dateRange],
  TaminMojoodiWebService:[suppliers,branches,{key:"tarikh",label:"تاریخ",kind:"date",placeholder:"تاریخ شمسی"}],
  TaminForooshWebService:[suppliers,branches,...dateRange],
  ForooshWebService:[suppliers,branches,...dateRange],
  TaghirNerkhWebService:[suppliers,...dateRange],
  ForooshkhalesMojoodi:[{...suppliers,multiple:false},...dateRange],
  ForooshKhalesMojoodi:[{...suppliers,multiple:false},...dateRange],
  ZamaneBeroozResani:[],
  MojoodiTaminkonandeganParsdaroo:[],
  ForooshTaminkonandehgan:[]
};

export default function ReportWorkspace({reportName,onBack}:Props) {
  const [lookups,setLookups]=useState<Record<string,Lookup[]>>({});
  const [productOptions,setProductOptions]=useState<Product[]>([]);
  const [filters,setFilters]=useState<Record<string,string>>(()=>{const params=new URLSearchParams(window.location.search);return Object.fromEntries(Array.from(params.entries()).filter(([key])=>!["name","run"].includes(key)));});
  const [activeMultiSelect,setActiveMultiSelect]=useState<string|null>(null);
  const [rows,setRows]=useState<Record<string,unknown>[]>([]);
  const [total,setTotal]=useState(0);
  const [pageSize,setPageSize]=useState(reportName==="ForooshMojoodiShoab"?30:reportName==="ForooshTaminkonandehgan"?15:10);
  const [groupBy,setGroupBy]=useState("");
  const [busy,setBusy]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [loadingLookups,setLoadingLookups]=useState(true);
  const [productLoading,setProductLoading]=useState(false);
  const [lookupErrors,setLookupErrors]=useState<string[]>([]);
  const resultTab=new URLSearchParams(window.location.search).get("run")==="1";
  const autoRunStarted=useRef(false);
  useEffect(()=>{if(!resultTab)return;const htmlOverflow=document.documentElement.style.overflow;const bodyOverflow=document.body.style.overflow;document.documentElement.style.overflow="hidden";document.body.style.overflow="hidden";return()=>{document.documentElement.style.overflow=htmlOverflow;document.body.style.overflow=bodyOverflow;};},[resultTab]);
  const [error,setError]=useState("");
  const gridRef=useRef<AgGridReact<Record<string,unknown>>>(null);
  const gridApi=useRef<GridApi<Record<string,unknown>>|null>(null);
  const fields=reportFields[reportName] ?? [];
  const title=names[reportName]??reportName;
  const setValue=(key:string,value:string)=>setFilters(old=>({...old,[key]:value}));

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      setLoadingLookups(true);
      try {
        const needed=new Set(fields.map(f=>f.kind));
        const jobs:Promise<[string,Lookup[]]>[]=[];
        const get=(key:string,url:string)=>jobs.push(fetch(API+url,{credentials:"include"}).then(async r=>{if(!r.ok)throw new Error("دریافت فهرست "+key+" ناموفق بود.");return [key,await r.json() as Lookup[]] as [string,Lookup[]]}));
        if(needed.has("suppliers"))get("suppliers",`/api/reports/lookups/suppliers?isDrug=${fields.some(f=>f.drug)?"true":"false"}`);
        if(needed.has("branches"))get("branches","/api/reports/lookups/branches");
        if(needed.has("years"))get("years","/api/reports/lookups/years");
        if(needed.has("months"))get("months","/api/reports/lookups/months");
        if(needed.has("classes"))get("classes","/api/reports/lookups/customer-types");
        const settled=await Promise.allSettled(jobs);
        const values:[string,Lookup[]][]=[];
        const failures:string[]=[];
        for(const item of settled){if(item.status==="fulfilled")values.push(item.value);else failures.push(item.reason instanceof Error?item.reason.message:"خطا در دریافت یکی از فهرست‌ها");}
        if(active){setLookups(Object.fromEntries(values));setLookupErrors(failures);}
      } catch(e){if(active)setError(e instanceof Error?e.message:"خطا در دریافت فهرست‌های گزارش");}
      finally{if(active)setLoadingLookups(false);}
    };
    void load();
    return ()=>{active=false;};
  },[reportName]);

  useEffect(()=>{
    let active=true;
    const loadProducts=async()=>{
      const supplierIds=filters.taminKonandehSNs??"";
      const productField=fields.find(f=>f.kind==="products");
      if(!productField){setProductOptions([]);return;}
      setProductOptions([]);
      if(!supplierIds){setProductLoading(false);return;}
      setProductLoading(true);
      try{
        const byKalaNo=fields.some(f=>f.kind==="products"&&f.byKalaNo);
        const q=new URLSearchParams({taminKonandehSNs:supplierIds,byKalaNO:String(byKalaNo)});
        const r=await fetch(`${API}/api/reports/lookups/products?${q}`,{credentials:"include"});
        if(!r.ok)throw new Error("دریافت فهرست کالاها ناموفق بود.");
        const data=await r.json() as Product[];
        if(active)setProductOptions(data);
      }catch(e){if(active)setError(e instanceof Error?e.message:"خطا در دریافت کالاها");}
      finally{if(active)setProductLoading(false);}
    };
    void loadProducts();
    return ()=>{active=false;};
  },[filters.taminKonandehSNs,reportName]);


  useEffect(()=>{
    const supplierOptions=lookups.suppliers??[];
    if(supplierOptions.length&&!filters.taminKonandehSNs&&reportName!=="ForooshMojoodiShoab"&&fields.some(f=>f.kind==="suppliers")){
      setValue("taminKonandehSNs",(reportName==="ForooshMojodi_Codegeneric"?supplierOptions.find(option=>Number(option.id)!==0):supplierOptions[0])?.id??supplierOptions[0].id);
    }
    const persianYear=new Intl.DateTimeFormat("en-u-ca-persian-nu-latn",{year:"numeric"}).format(new Date());
    const persianMonth=new Intl.DateTimeFormat("en-u-ca-persian-nu-latn",{month:"numeric"}).format(new Date());
    if((lookups.years??[]).some(x=>x.id===persianYear)&&!filters.sals)setValue("sals",persianYear);
    if((lookups.months??[]).some(x=>x.id===persianMonth)&&!filters.mahs)setValue("mahs",persianMonth);
    if(reportName==="ForooshMojodi_Codegeneric"&&(lookups.branches??[]).length&&!filters.vahedeTejariSNs)setValue("vahedeTejariSNs",lookups.branches.map(x=>x.id).join(","));
    const jalali=(date:Date)=>{
      const parts=new Intl.DateTimeFormat("en-u-ca-persian-nu-latn",{year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
      const part=(type:string)=>parts.find(item=>item.type===type)?.value??"";
      return `${part("year").padStart(4,"0")}/${part("month").padStart(2,"0")}/${part("day").padStart(2,"0")}`;
    };
    if(fields.some(f=>f.key==="startDate")&&!filters.startDate){const firstOfMonth=reportName==="RavandForooshNew"?`${persianYear}/${persianMonth.padStart(2,"0")}/01`:jalali(new Date(Date.now()-30*86400000));setValue("startDate",firstOfMonth);}
    if(fields.some(f=>f.key==="endDate")&&!filters.endDate)setValue("endDate",jalali(new Date()));
    if(fields.some(f=>f.key==="tarikh")&&!filters.tarikh)setValue("tarikh",jalali(new Date(Date.now()-30*86400000)));
  },[lookups,reportName]);

  const validateFilters=():string|null=>{
    const supplierRequired=[
      "ForooshMojoodiKala","ForooshMojoodiKalaShoab","ForooshMojoodiKalaShoabMahanehNew",
      "AmalkardeKalaeeyMoshtariyan","AmalkardeKalaeeyMoshtariyan_Address","RavandForooshNew",
      "ForooshMojodi_Codegeneric","VazyateEnghezayeKala","ForooshPakhshKala",
      "TaminMojoodiWebService","TaminForooshWebService","ForooshWebService",
      "TaghirNerkhWebService","ForooshkhalesMojoodi","ForooshKhalesMojoodi"
    ];
    if(supplierRequired.includes(reportName)&&!filters.taminKonandehSNs)return "لطفاً حداقل یک تأمین‌کننده انتخاب کنید.";
    if(["AmalkardeKalaeeyMoshtariyan","AmalkardeKalaeeyMoshtariyan_Address"].includes(reportName)&&(!filters.sals||!filters.mahs))
      return "برای اجرای این گزارش، انتخاب سال و ماه الزامی است.";
    if(reportName==="ForooshMojoodiKalaShoabMahanehNew"){
      const type=filters.type??fields.find(field=>field.key==="type")?.options?.[0]?.value;
      if(!filters.sals)return "برای اجرای گزارش ماهانه، انتخاب سال الزامی است.";
      if(type==="0"&&!filters.mahs)return "در سطح کالا، انتخاب ماه نیز الزامی است.";
    }
    if(reportName==="RavandForooshNew"&&(filters.typeShobe??"0")==="0"&&filters.vahedeTejariSNs)
      return "برای گزارش در سطح شرکت، نباید شعبه‌ای انتخاب شده باشد.";
    return null;
  };

  const run=async()=>{
    const validationError=validateFilters();
    if(validationError){setError(validationError);return;}
    if(!resultTab){
      const query=new URLSearchParams({name:reportName,run:"1"});
      Object.entries(filters).forEach(([key,value])=>{if(value.trim())query.set(key,value.trim());});
      fields.filter(field=>field.kind==="radio"&&!filters[field.key]).forEach(field=>{if(field.options?.[0])query.set(field.key,field.options[0].value);});
      window.open(`${window.location.origin}/portal/report?${query.toString()}`,"_blank","noopener,noreferrer");
      return;
    }
    setBusy(true);setError("");
    try{
      const query=new URLSearchParams({page:"1",pageSize:"-1"});
      Object.entries(filters).forEach(([key,value])=>{if(value.trim())query.set(key,value.trim());});
      if(reportName==="ForooshMojodi_Codegeneric"&&!filters.vahedeTejariSNs)query.set("vahedeTejariSNs",(lookups.branches??[]).map(option=>option.id).join(","));
      fields.filter(field=>field.kind==="radio"&&!filters[field.key]).forEach(field=>{if(field.options?.[0])query.set(field.key,field.options[0].value);});
      const response=await fetch(`${API}/api/reports/${encodeURIComponent(reportName)}/data?${query}`,{credentials:"include"});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(typeof payload.detail==="string"?payload.detail:typeof payload.message==="string"?payload.message:"اجرای گزارش انجام نشد.");
      const data=Array.isArray(payload.rows)?payload.rows as Record<string,unknown>[]:[];
      setRows(data);setTotal(Number(payload.total)||data.length);
      if(data.length===0)setError("با فیلترهای انتخاب‌شده رکوردی پیدا نشد.");
    }catch(e){setRows([]);setTotal(0);setError(e instanceof Error?e.message:"خطا در اجرای گزارش");}
    finally{setBusy(false);}
  };
  useEffect(()=>{if(resultTab&&!loadingLookups&&!productLoading&&!autoRunStarted.current){autoRunStarted.current=true;void run();}},[resultTab,loadingLookups,productLoading]);

  const flatColumns=useMemo<ColDef<Record<string,unknown>>[]>(()=>rows.length?Object.keys(rows[0]).map(key=>({field:key,headerName:columnLabels[key]??key,tooltipField:key,minWidth:145,flex:1,filter:true,sortable:true,resizable:true,hide:key==="IsSumRow"||key==="isSumRow"})):[],[rows]);
  const columns=useMemo<(ColDef<Record<string,unknown>>|ColGroupDef<Record<string,unknown>>)[]>(()=>{
    const available=new Map(flatColumns.map(column=>[String(column.field),column]));
    const used=new Set<string>();
    const take=(keys:string[])=>keys.flatMap(key=>{const column=available.get(key);if(!column)return[];used.add(key);return[column];});
    const result:(ColDef<Record<string,unknown>>|ColGroupDef<Record<string,unknown>>)[]=[];
    const addBase=(keys:string[])=>result.push(...take(keys));
    const addGroup=(headerName:string,keys:string[])=>{const children=take(keys);if(children.length)result.push({headerName,children});};
    if(reportName==="ForooshMojoodiShoab"){
      addBase(["VahedeTejariDs"]);
      addGroup("فروش از ابتدای سال",["TedadeForush","TedadeForushKarton","Forush"]);
      addGroup("فروش از ابتدای ماه",["TedadeMah","TedadeKartonMah","MablagheMah"]);
      addGroup("موجودی",["Mojudi","MojudiKarton","MojudiRiali"]);
    } else if(reportName==="ForooshMojoodiKala"){
      addBase(["KalaNo","KalaDs"]);
      addGroup("فروش از ابتدای سال",["TedadeForush","TedadKartonForoosh","Forush"]);
      addGroup("فروش از ابتدای ماه",["TedadeMah","TedadKartonMah","MablagheMah"]);
      addGroup("موجودی",["Mojudi","MojudiKarton","MojudiRiali"]);
    } else if(reportName==="ForooshMojoodiKalaShoab"){
      addBase(["VahedeTejariDs","KalaNo","KalaDs"]);
      addGroup("فروش از ابتدای سال",["TedadeSal","TedadKartonSal","MablagheSal"]);
      addGroup("فروش از ابتدای ماه",["TedadeMah","TedadKartonMah","MablagheMah"]);
      addGroup("موجودی",["Mojodi","MojudiKarton","MojudiRiali"]);
    } else if(reportName==="ForooshMojoodiKalaShoabMahanehNew"){
      addBase(["VahedeTejariDs","KalaNo","KalaDs"]);
      addGroup("فروش خالص",["TedadekhaleseMah","ForushKhaleseMah","RialBudget"]);
      addGroup("موجودی تا پایان ماه انتخاب‌شده",["Mojudi","MojudiRiali"]);
    }
    result.push(...flatColumns.filter(column=>!used.has(String(column.field))));
    return result;
  },[flatColumns,reportName]);

  const displayRows=useMemo(()=>{
    if(["ForooshMojoodiShoab","ForooshMojoodiKala","ForooshMojoodiKalaShoab","ForooshMojoodiKalaShoabMahanehNew"].includes(reportName))
      return [...rows].sort((a,b)=>Number(b.IsSumRow===true||b.isSumRow===true)-Number(a.IsSumRow===true||a.isSumRow===true));
    return rows;
  },[rows,reportName]);

  const groupedRows=useMemo(()=>{
    if(!groupBy)return [] as [string,Record<string,unknown>[]][];
    const groups=new Map<string,Record<string,unknown>[]>();
    for(const row of rows){const key=String(row[groupBy]??"—");const bucket=groups.get(key)??[];bucket.push(row);groups.set(key,bucket);}
    return Array.from(groups.entries());
  },[rows,groupBy]);


  const exportExcel=async()=>{
    const validationError=validateFilters();
    if(validationError){setError(validationError);return;}
    setExporting(true);setError("");
    try{
      const query=new URLSearchParams({page:"1",pageSize:"-1"});
      Object.entries(filters).forEach(([key,value])=>{if(value.trim())query.set(key,value.trim());});
      if(reportName==="ForooshMojodi_Codegeneric"&&!filters.vahedeTejariSNs)query.set("vahedeTejariSNs",(lookups.branches??[]).map(option=>option.id).join(","));
      fields.filter(field=>field.kind==="radio"&&!filters[field.key]).forEach(field=>{if(field.options?.[0])query.set(field.key,field.options[0].value);});
      const response=await fetch(`${API}/api/reports/${encodeURIComponent(reportName)}/data?${query}`,{credentials:"include"});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(typeof payload.detail==="string"?payload.detail:"دریافت فایل گزارش ناموفق بود.");
      let data=Array.isArray(payload.rows)?payload.rows as Record<string,unknown>[]:[];
      if(["ForooshMojoodiShoab","ForooshMojoodiKala","ForooshMojoodiKalaShoab"].includes(reportName))
        data=data.filter(row=>row.IsSumRow!==true&&row.isSumRow!==true);
      if(!data.length)throw new Error("داده‌ای برای خروجی گرفتن وجود ندارد.");
      const keys=Object.keys(data[0]).filter(key=>key!=="IsSumRow"&&key!=="isSumRow");
      const escape=(value:unknown)=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
      const table=`<table border="1"><thead><tr>${keys.map(k=>`<th>${escape(columnLabels[k]??k)}</th>`).join("")}</tr></thead><tbody>${data.map(row=>`<tr>${keys.map(k=>`<td>${escape(row[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      const blob=new Blob(["\uFEFF",`<html><head><meta charset="utf-8"></head><body dir="rtl">${table}</body></html>`],{type:"application/vnd.ms-excel;charset=utf-8"});
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");link.href=url;link.download=`${reportName}.xls`;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
    }catch(e){setError(e instanceof Error?e.message:"خطا در تهیه خروجی اکسل");}
    finally{setExporting(false);}
  };

  const multiSelect=(field:Field,options:Lookup[])=>{const isLoading=field.kind==="products"?productLoading:loadingLookups;const placeholder=options.length?field.label+" را انتخاب کنید":isLoading?"در حال دریافت فهرست...":field.kind==="products"&&!filters.taminKonandehSNs?"ابتدا تأمین‌کننده را انتخاب کنید":"فهرستی برای انتخاب وجود ندارد";return field.multiple===false?<select disabled={!options.length} value={(filters[field.key]??"").split(",")[0]??""} onChange={e=>setValue(field.key,e.target.value)}><option value="">{placeholder}</option>{options.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}</select>:<SearchableMultiSelect fieldKey={field.key} activeKey={activeMultiSelect} setActiveKey={setActiveMultiSelect} disabled={!options.length} options={options} value={(filters[field.key]??"").split(",").filter(Boolean)} onChange={values=>setValue(field.key,values.join(","))} placeholder={placeholder}/>;};
  const renderField=(field:Field)=>{
    let control;
    if(field.kind==="suppliers"||field.kind==="branches"||field.kind==="years"||field.kind==="months"||field.kind==="classes"){
      const key=field.kind==="suppliers"?"suppliers":field.kind==="branches"?"branches":field.kind;
      control=multiSelect(field,lookups[key]??[]);
    } else if(field.kind==="products"){
      control=multiSelect(field,productOptions.map(p=>({id:p.kalaSN,title:p.kalaDs})));
    } else if(field.kind==="radio"){
      control=<div className="report-radio-options">{field.options?.map(o=><label key={o.value}><input type="radio" name={field.key} value={o.value} checked={(filters[field.key]??field.options?.[0]?.value)===o.value} onChange={()=>setValue(field.key,o.value)}/><span>{o.label}</span></label>)}</div>;
    } else if(field.kind==="check"){
      control=<label className="report-check"><input type="checkbox" checked={filters[field.key]==="true"} onChange={e=>setValue(field.key,String(e.target.checked))}/> فعال</label>;
    } else if(field.kind==="date"){
      const rawDate=filters[field.key]??"";
      const pickerValue=rawDate
        ? new DateObject({date:rawDate,format:"YYYY/MM/DD",calendar:persian,locale:persian_fa})
        : "";
      control=<DatePicker calendar={persian} locale={persian_fa} format="YYYY/MM/DD" value={pickerValue} onChange={date=>{
        if(!date)return;
        setValue(field.key,date.format("YYYY/MM/DD"));
      }} inputClass="report-jalali-date" calendarPosition="bottom-right"/>;
    } else {
      control=<input type="text" value={filters[field.key]??""} placeholder={field.placeholder??"مقدار را وارد کنید"} onChange={e=>setValue(field.key,e.target.value)}/>;
    }
    return <div className="report-filter-field" key={field.key}><span>{field.label}</span>{control}</div>;
  };

  return <section className={`report-workspace ${resultTab?"report-result-only":""}`} dir="rtl">
    {resultTab?<>
      <header className="report-result-title"><h2><FileText size={21}/>{title}</h2><button type="button" className="area-secondary report-export-button" onClick={()=>void exportExcel()} disabled={exporting||busy||rows.length===0}><Download size={17}/>{exporting?"در حال آماده‌سازی اکسل...":"دریافت اکسل"}</button></header>
      {error&&<div className="area-alert error">{error}</div>}
      {busy&&<div className="area-loading">در حال دریافت اطلاعات گزارش...</div>}
      {rows.length>0?<div className="report-workspace-grid report-result-grid"><AgGridReact ref={gridRef} rowData={displayRows} columnDefs={columns} defaultColDef={{sortable:true,filter:true,resizable:true,floatingFilter:true}} theme={themeQuartz} enableRtl={true} animateRows={true} pagination={pageSize!==-1} paginationPageSize={pageSize===-1?Math.max(rows.length,1):pageSize} paginationPageSizeSelector={false} getRowClass={event=>{const classes:string[]=[];if(event.rowIndex!==null)classes.push(event.rowIndex%2===0?"report-row-cream":"report-row-gray");if(event.data?.IsSumRow===true||event.data?.isSumRow===true)classes.push("report-sum-row");return classes.join(" ");}} onGridReady={e=>{gridApi.current=e.api;}} onFirstDataRendered={e=>e.api.sizeColumnsToFit()}/></div>:!busy&&!error?<div className="area-empty report-result-empty">رکوردی برای نمایش وجود ندارد.</div>:null}
    </>:<>
      <header className="report-workspace-head">
        <button className="area-secondary" onClick={onBack}><ArrowRight size={16}/> بازگشت به فهرست گزارش‌ها</button>
        <div className="report-workspace-brand"><img className="report-brand-logo" src="/assets/qasem-watermark.webp" alt="نشان قاسم ایران"/><span>محیط اجرای گزارش</span><h2><FileText size={22}/>{title}</h2><small dir="ltr">{reportName}</small></div>
        <button className="area-secondary" onClick={()=>{setFilters({});setRows([]);setTotal(0);setError("");}}><RefreshCw size={15}/> پاک‌کردن فیلترها</button>
      </header>
      <section className="area-panel report-filter-panel">
        <div className="report-section-heading"><b>پارامترها و فیلترهای گزارش</b><span>فیلترها مطابق فرم گزارش در سامانه قبلی</span></div>
        {loadingLookups?<div className="area-loading">در حال دریافت فهرست‌های انتخابی...</div>:fields.length===0?<div className="area-empty">این گزارش پارامتر ورودی ندارد.</div>:<div className="report-filter-grid">{fields.map(renderField)}</div>}
        {lookupErrors.length>0&&<div className="area-alert error">برخی فهرست‌های انتخابی بارگذاری نشدند: {lookupErrors.join(" ")}</div>}
        {productLoading&&<div className="area-loading">در حال دریافت فهرست کالاها...</div>}
        <div className="report-actions"><div className="report-action-buttons"><button className="area-primary" disabled={busy||loadingLookups||productLoading} onClick={()=>void run()}><Play size={16}/>{busy?"در حال اجرا...":"اجرای گزارش در تب جدید"}</button><button type="button" className="area-secondary report-direct-export" disabled={exporting||loadingLookups||productLoading} onClick={()=>void exportExcel()}><Download size={16}/>{exporting?"در حال تهیه اکسل...":"دریافت اکسل مستقیم"}</button></div><span>می‌توانید فقط فایل اکسل را دریافت کنید، بدون باز کردن صفحه گزارش.</span></div>
      </section>
    </>}
  </section>;
}
