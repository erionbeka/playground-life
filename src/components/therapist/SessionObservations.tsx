import {useCallback,useEffect,useState} from "react";
import {productionApi} from "@/lib/productionApi";
import {useLanguage} from "@/context/LanguageContext";
type Cat="imitation"|"visual_attention"|"repetitive_movement";
interface Item{id:string;category:Cat;offsetSeconds:number;observation:string;reviewStatus:"pending"|"confirmed"|"dismissed"}
export default function SessionObservations({assignmentId,resultId,durationSeconds}:{assignmentId:string;resultId?:string;durationSeconds:number}){
 const {lang}=useLanguage(),sq=lang==="sq";
 const [items,setItems]=useState<Item[]>([]),[category,setCategory]=useState<Cat>("imitation"),[offset,setOffset]=useState("0"),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const labels:Record<Cat,string>={imitation:sq?"Imitim":"Imitation",visual_attention:sq?"Vëmendja vizuale":"Visual attention",repetitive_movement:sq?"Lëvizje të përsëritura":"Repetitive movement"};
 const load=useCallback(async()=>{if(!resultId)return;try{const r=await productionApi.listSessionObservations(resultId);setItems(r.observations as Item[]);setError("");}catch{setError(sq?"Vëzhgimet nuk u ngarkuan.":"Could not load observations.");}},[resultId,sq]);
 useEffect(()=>{void load()},[load]);
 const add=async()=>{const n=Number(offset);if(!resultId||!note.trim())return;if(!Number.isInteger(n)||n<0||n>durationSeconds){setError(sq?"Koha duhet të jetë brenda kohëzgjatjes.":"Time must be within the session duration.");return;}setBusy(true);try{await productionApi.createSessionObservation({assignmentId,resultId,category,offsetSeconds:n,observation:note.trim()});setNote("");await load()}catch{setError(sq?"Vëzhgimi nuk u ruajt.":"Could not save observation.")}finally{setBusy(false)}};
 const review=async(id:string,decision:"confirmed"|"dismissed")=>{setBusy(true);try{await productionApi.reviewSessionObservation(id,decision);await load()}catch{setError(sq?"Vendimi nuk u ruajt.":"Could not save review.")}finally{setBusy(false)}};
 return <section className="mt-5 rounded-2xl border border-slate-200 bg-white/80 p-4">
 <div className="flex items-center justify-between"><h4 className="font-bold text-slate-900">{sq?"Vëzhgimet":"Observations"}</h4><span className="text-xs text-slate-500">{sq?"Shënime të terapistit":"Therapist-entered"}</span></div>
 {!resultId?<p className="mt-2 text-xs text-amber-700">{sq?"Rezultati i vjetër nuk ka ID për ruajtje.":"This legacy result cannot store observations."}</p>:<>
 <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px]"><select aria-label="Observation category" value={category} onChange={e=>setCategory(e.target.value as Cat)} className="min-h-10 rounded-lg border px-3 text-sm">{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><label className="text-xs">{sq?"Koha (sek.)":"Time (sec.)"}<input type="number" min="0" max={durationSeconds} value={offset} onChange={e=>setOffset(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border px-2"/></label></div>
 <textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} maxLength={1000} placeholder={sq?"Çfarë u vërejt?":"Describe what was observed, without conclusions..."} className="mt-2 w-full rounded-lg border p-3 text-sm"/>
 <button disabled={busy||!note.trim()} onClick={()=>void add()} className="mt-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sq?"Shto vëzhgim":"Add observation"}</button>
 <ul className="mt-3 space-y-2">{items.map(i=><li key={i.id} className="rounded-xl border p-3"><div className="flex justify-between text-xs font-semibold"><span>{Math.floor(i.offsetSeconds/60)}:{String(i.offsetSeconds%60).padStart(2,"0")} · {labels[i.category]}</span><span>{i.reviewStatus}</span></div><p className="mt-1 text-sm">{i.observation}</p>{i.reviewStatus==="pending"&&<div className="mt-2 flex gap-2"><button disabled={busy} onClick={()=>void review(i.id,"confirmed")} className="rounded border px-3 py-1 text-xs">{sq?"Konfirmo":"Confirm"}</button><button disabled={busy} onClick={()=>void review(i.id,"dismissed")} className="rounded border px-3 py-1 text-xs">{sq?"Hiq":"Dismiss"}</button></div>}</li>)}</ul>
 </>}
 {error&&<p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
 <p className="mt-3 text-[11px] text-slate-500">{sq?"Shënime vëzhgimi, jo analizë automatike apo vlerësim klinik. Nuk ndikojnë në profile ose rezultate.":"Observation notes only—not automated analysis or clinical assessment. They do not affect profiles or scores."}</p>
 </section>;
}