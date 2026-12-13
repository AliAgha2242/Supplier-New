import { useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry, type ColDef, themeQuartz } from "ag-grid-community";
import { Download, Search } from "lucide-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
ModuleRegistry.registerModules([AllCommunityModule]);

type Props={rows:Record<string,unknown>[];columns:ColDef[];loading?:boolean};
const faText={page:"صفحه",more:"بیشتر",to:"تا",of:"از",next:"بعدی",last:"آخرین",first:"اولین",previous:"قبلی",loadingOoo:"در حال بارگذاری...",noRowsToShow:"داده‌ای برای نمایش وجود ندارد",filterOoo:"فیلتر...",equals:"برابر",notEqual:"نابرابر",contains:"شامل",notContains:"شامل نباشد",startsWith:"شروع شود با",endsWith:"پایان یابد با",blank:"خالی",notBlank:"خالی نباشد",applyFilter:"اعمال",resetFilter:"پاک کردن",clearFilter:"حذف فیلتر"};
export default function ReportGrid({rows,columns,loading=false}:Props){
  const api=useRef<any>(null);
  const [search,setSearch]=useState("");
  const columnDefs=useMemo(()=>columns.map(c=>({sortable:true,filter:true,resizable:true,minWidth:120,...c})),[columns]);
  return <section className="report-grid-shell" dir="rtl">
    <div className="report-grid-toolbar"><label><Search size={16}/><input value={search} onChange={e=>{setSearch(e.target.value);api.current?.setGridOption("quickFilterText",e.target.value);}} placeholder="جستجو در تمام ستون‌ها"/></label><button onClick={()=>api.current?.exportDataAsCsv({fileName:"supplier-report.csv"})}><Download size={16}/>خروجی CSV</button></div>
    <div className="report-grid-canvas" style={{height:560,width:"100%"}}><AgGridReact rowData={rows} columnDefs={columnDefs} theme={themeQuartz} pagination paginationPageSize={25} paginationPageSizeSelector={[10,25,50,100]} animateRows enableCellTextSelection loading={loading} localeText={faText} defaultColDef={{wrapHeaderText:true,autoHeaderHeight:true}} onGridReady={event=>{api.current=event.api;}} /></div>
  </section>;
}
