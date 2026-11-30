import { useEffect, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { speak } from "@/lib/speech";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { COUNT_EMOJI, COUNT_LABEL } from "./countingData";
interface Props { game: GameConfig; onInteraction: () => void; onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void; }
const SCENES=[{en:"Fill the picnic basket",sq:"Mbush shportën e piknikut",icon:"🧺"},{en:"Set out the picnic treats",sq:"Përgatit ushqimet për piknik",icon:"🍓"},{en:"Pack a little snack box",sq:"Përgatit kutinë e ushqimeve",icon:"🍱"}];
export default function CountingEngine({game,onInteraction,onComplete}:Props) {
 const {difficulty,supportLevel}=getAdaptiveGameConfig(game);
 const theme=String(game.config.theme||"default").toLowerCase(), maxCount=Math.max(2,Math.min(8,Number(game.config.max||5)));
 const emoji=COUNT_EMOJI[theme]||COUNT_EMOJI.default, itemName=COUNT_LABEL[theme]||COUNT_LABEL.default;
 const locale=String(game.config.language||game.config.locale||"en").toLowerCase().startsWith("sq")?"sq":"en";
 const rounds=useMemo(()=>{const targets=supportLevel==="high"?[2,2,3]:supportLevel==="light"?[3,4,5]:difficulty==="hard"?[4,5,6]:[2,3,4];return targets.map(value=>Math.min(maxCount,value));},[difficulty,maxCount,supportLevel]);
 const [roundIndex,setRoundIndex]=useState(0), [placed,setPlaced]=useState<string[][]>([[],[],[]]), [feedback,setFeedback]=useState("");
 const completedRef=useRef(false), rec=useMemo(()=>createSessionRecorder(game.id),[game.id]);
 const target=rounds[roundIndex], currentItems=placed[roundIndex]||[], ready=currentItems.length===target, itemLabel=locale==="sq"?itemName.sqPlural:itemName.enPlural;
 useEffect(()=>{rec.event("counting_picnic_started","Three-part picnic activity started with one-at-a-time item placement.",{theme,targets:rounds,supportLevel,difficulty});},[rec,theme,rounds,supportLevel,difficulty]);
 const hearPrompt=()=>{rec.event("instruction_audio_requested","The child requested the current activity instruction in audio.",{round:roundIndex+1});speak(locale==="sq"?`Vendos ${target} ${itemLabel} për piknikun.`:`Add ${target} ${itemLabel} for our picnic.`);};
 const addItem=()=>{if(completedRef.current||ready)return;onInteraction();const nextCount=currentItems.length+1;setPlaced(previous=>previous.map((items,index)=>index===roundIndex?[...items,emoji]:items));setFeedback(locale==="sq"?`U shtua! ${nextCount} nga ${target}.`:`Added! ${nextCount} of ${target}.`);rec.event("counting_picnic_item_added","One item was added to the current picnic container.",{round:roundIndex+1,itemNumber:nextCount,target,theme});if(nextCount===target)rec.event("counting_picnic_scene_ready","The requested number of items is now in the container.",{round:roundIndex+1,target,theme});};
 const undoItem=()=>{if(completedRef.current||currentItems.length===0)return;onInteraction();const removedNumber=currentItems.length;setPlaced(previous=>previous.map((items,index)=>index===roundIndex?items.slice(0,-1):items));setFeedback(locale==="sq"?"U hoq një send. Mund ta provosh përsëri.":"Removed one. You can change your mind.");rec.event("counting_picnic_item_removed","The most recently added item was removed.",{round:roundIndex+1,itemNumber:removedNumber,target,theme});};
 const continueScene=()=>{if(!ready||completedRef.current)return;rec.event("counting_picnic_scene_continued","The child chose to continue after preparing this container.",{round:roundIndex+1,target});if(roundIndex+1<rounds.length){setRoundIndex(index=>index+1);setFeedback("");return;}completedRef.current=true;rec.event("counting_picnic_completed","All picnic containers were prepared through one-at-a-time item placement.",{rounds:rounds.length,targets:rounds});const metrics=withTrace(rec,{completedSuccessfully:true,trials:0,correctTrials:0,errors:0,accuracy:0,observations:[`Prepared ${rounds.length} picnic containers by adding ${rounds.join(", ")} items one at a time.`,"The trace records item additions, removals, and child-controlled scene transitions.","The app did not verify counting aloud, one-to-one correspondence, or independent real-world counting; this activity is recorded as exploratory participation, not a scored assessment."]});onComplete(0,undefined,metrics);};
 return <div className="mx-auto max-w-lg text-center">
  <p className="mb-2 text-sm text-muted-foreground">{locale==="sq"?"Përgatitim një piknik, hap pas hapi":"Let's get a picnic ready, one item at a time"}</p>
  <div className="mb-4 flex items-center gap-2" aria-label={locale==="sq"?`Hapi ${roundIndex+1} nga ${rounds.length}`:`Step ${roundIndex+1} of ${rounds.length}`}>{SCENES.slice(0,rounds.length).map((scene,index)=><span key={scene.en} aria-hidden="true" className={`h-2 flex-1 rounded-full ${index<=roundIndex?"bg-primary":"bg-muted"}`}/>)}</div>
  <div className="mb-4 rounded-2xl border border-border bg-muted p-4">
   <div className="mb-3 flex items-center justify-center gap-2 text-sm font-semibold"><span className="text-3xl" aria-hidden="true">{SCENES[roundIndex].icon}</span>{SCENES[roundIndex][locale]}</div>
   <div className="mb-4 flex min-h-16 flex-wrap items-center justify-center gap-3 rounded-xl bg-card p-3" aria-label={locale==="sq"?"Pikniku po mbushet":"Picnic progress"}><span className="text-3xl" aria-hidden="true">🧺</span>{placed.slice(0,roundIndex).map((items,index)=><span key={index} aria-label={SCENES[index][locale]} title={SCENES[index][locale]} className="flex flex-wrap items-center gap-0.5">{items.map((item,itemIndex)=><span key={itemIndex} aria-hidden="true">{item}</span>)}</span>)}<span className="text-xs text-muted-foreground">{roundIndex}/{rounds.length} {locale==="sq"?"hapa gati":"containers ready"}</span></div>
   <button type="button" onClick={hearPrompt} aria-label={locale==="sq"?"Dëgjo udhëzimin":"Hear counting instructions"} className="touch-target mb-4 rounded-full border-2 border-primary/40 bg-primary/5 px-4 py-2 text-sm font-bold text-primary">🔊 {locale==="sq"?"Dëgjo udhëzimin":"Hear instructions"}</button>
   <p className="mb-3 text-sm font-semibold text-foreground">{locale==="sq"?`Vendos ${target} ${itemLabel} në shportë.`:`Let's add ${target} ${itemLabel}.`}</p>
   <div role="group" aria-label={locale==="sq"?`${currentItems.length} nga ${target} ${itemLabel}`:`${currentItems.length} of ${target} ${itemLabel}`} className="mb-5 flex min-h-28 flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-card p-4" data-testid="counting-basket">
    {currentItems.map((item,index)=><span key={index} data-testid="counting-item" aria-label={locale==="sq"?`Sendi ${index+1}`:`Item ${index+1}`} className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted text-4xl"><span aria-hidden="true">{item}</span></span>)}
    {currentItems.length===0?<span className="text-sm text-muted-foreground">{locale==="sq"?"Shporta është bosh":"The basket is waiting for its first item"}</span>:null}
   </div>
   <div className="grid grid-cols-2 gap-3">
    <button type="button" onClick={undoItem} disabled={currentItems.length===0} className="touch-target rounded-xl border-2 border-border bg-card p-4 font-bold text-foreground disabled:opacity-40">{locale==="sq"?"Hiq të fundit":`Undo last ${itemName.en}`}</button>
    <button type="button" onClick={addItem} disabled={ready} className="touch-target rounded-xl bg-primary p-4 font-bold text-primary-foreground disabled:opacity-40">{locale==="sq"?`Shto një ${itemName.sq}`:`Add one ${itemName.en}`}</button>
   </div>
   {ready?<button type="button" onClick={continueScene} className="touch-target mt-3 w-full rounded-xl border-2 border-primary bg-primary/10 p-4 font-bold text-primary">{roundIndex+1===rounds.length?(locale==="sq"?"Përfundo piknikun":"Finish picnic"):(locale==="sq"?"Vazhdo":"Continue to next part")}</button>:null}
   <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold text-muted-foreground">{feedback||(locale==="sq"?"Merre kohën tënde.":"Take your time. You can add or remove items.")}</p>
  </div>
 </div>;
}
