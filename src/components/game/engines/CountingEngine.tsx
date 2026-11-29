import { useEffect, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { speak } from "@/lib/speech";
import { buildCompletionMetrics, GameCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

// eslint-disable-next-line react-refresh/only-export-components -- Shared content map is also used by catalog tests.
export const COUNT_EMOJI: Record<string, string> = {
  apples:"🍎",stars:"⭐",fish:"🐟",blocks:"🧱",fingers:"🖐️",coins:"🪙",birds:"🐦",flowers:"🌸",cars:"🚗",dots:"🔵",butterflies:"🦋",marbles:"🔵",penguins:"🐧",monkeys:"🐒",donuts:"🍩",cupcakes:"🧁",presents:"🎁",candles:"🕯️",bees:"🐝",starfish:"🌟",jellyfish:"🪼",default:"⭐",
};

// eslint-disable-next-line react-refresh/only-export-components -- Shared content map is also used by catalog tests.
export const COUNT_LABEL: Record<string,{en:string;sq:string}> = {
  apples:{en:"apples",sq:"mollë"},stars:{en:"stars",sq:"yje"},fish:{en:"fish",sq:"peshq"},blocks:{en:"blocks",sq:"blloqe"},fingers:{en:"fingers",sq:"gishta"},coins:{en:"coins",sq:"monedha"},birds:{en:"birds",sq:"zogj"},flowers:{en:"flowers",sq:"lule"},cars:{en:"cars",sq:"makina"},dots:{en:"dots",sq:"pika"},butterflies:{en:"butterflies",sq:"flutura"},marbles:{en:"marbles",sq:"rruaza"},penguins:{en:"penguins",sq:"pinguinë"},monkeys:{en:"monkeys",sq:"majmunë"},donuts:{en:"donuts",sq:"donatë"},cupcakes:{en:"cupcakes",sq:"kekë"},presents:{en:"presents",sq:"dhurata"},candles:{en:"candles",sq:"qirinj"},bees:{en:"bees",sq:"bletë"},starfish:{en:"starfish",sq:"yje deti"},jellyfish:{en:"jellyfish",sq:"meduza"},default:{en:"items",sq:"sende"},
};

const SCENES = [
  {en:"Fill the picnic basket",sq:"Mbush shportën e piknikut",icon:"🧺"},
  {en:"Set out the picnic treats",sq:"Përgatit ushqimet për piknik",icon:"🍓"},
  {en:"Pack a little snack box",sq:"Përgatit kutinë e ushqimeve",icon:"🍱"},
];

export default function CountingEngine({game,onInteraction,onComplete}:Props) {
  const {difficulty,supportLevel}=getAdaptiveGameConfig(game);
  const theme=String(game.config.theme||"default").toLowerCase();
  const maxCount=Math.max(2,Math.min(8,Number(game.config.max||5)));
  const emoji=COUNT_EMOJI[theme]||COUNT_EMOJI.default;
  const itemName=COUNT_LABEL[theme]||COUNT_LABEL.default;
  const locale=String(game.config.language||game.config.locale||"en").toLowerCase().startsWith("sq")?"sq":"en";
  const rounds=useMemo(()=>{
    const targets=supportLevel==="high"?[2,2,3]:supportLevel==="light"?[3,4,5]:difficulty==="hard"?[4,5,6]:[2,3,4];
    return targets.map(value=>Math.min(maxCount,value));
  },[difficulty,maxCount,supportLevel]);
  const [roundIndex,setRoundIndex]=useState(0);
  const [feedback,setFeedback]=useState("");
  const errorsRef=useRef(0);
  const completedRef=useRef(false);
  const promptedRef=useRef(false);
  const promptedCountRef=useRef(0);
  const rec=useMemo(()=>createSessionRecorder(game.id),[game.id]);
  const answer=rounds[roundIndex];
  const options=useMemo(()=>Array.from(new Set([answer-1,answer,answer+1].filter(value=>value>0&&value<=maxCount+1))),[answer,maxCount]);

  useEffect(()=>{
    rec.event("counting_picnic_started","Three-part picnic counting activity started",{theme,targets:rounds,supportLevel,difficulty});
  },[rec,theme,rounds,supportLevel,difficulty]);

  const hearPrompt=()=>{
    promptedRef.current=true;
    rec.event("instruction_audio_requested","The child requested the counting instruction in audio.",{round:roundIndex+1});
    speak(locale==="sq"?`Numëro ${itemName.sq} për piknikun.`:`Count the ${itemName.en} for our picnic.`);
  };

  const choose=(value:number)=>{
    if(completedRef.current)return;
    onInteraction();
    const correct=value===answer;
    const prompted=promptedRef.current;
    promptedRef.current=false;
    if(prompted)promptedCountRef.current+=1;
    rec.event("counting_picnic_quantity_selected","A quantity was selected for the current picnic task.",{round:roundIndex+1,quantity:answer,choice:value,accepted:correct,scene:SCENES[roundIndex]});
    rec.trial({stimulus:`picnic count ${theme} round ${roundIndex+1}`,correct,choiceCount:options.length,prompted,promptLevel:prompted?"model":"independent",options});
    if(!correct){
      errorsRef.current+=1;
      setFeedback(locale==="sq"?"Le t'i numërojmë edhe një herë. Mund të provosh përsëri.":"Let's count them once more. You can try another number.");
      return;
    }
    if(roundIndex+1===rounds.length){
      completedRef.current=true;
      const totalErrors=errorsRef.current;
      const metrics=buildCompletionMetrics({
        trials:rounds.length+totalErrors,correctTrials:rounds.length,errors:totalErrors,
        promptsNeeded:promptedCountRef.current,masteryThreshold:masteryForSupport(supportLevel),
        attemptsBySkill:{counting:rounds.length+totalErrors,quantityRecognition:rounds.length},
        observations:[`Completed ${rounds.length} picnic-preparation counting scenes using ${itemName[locale]}.`,`Made ${totalErrors} additional quantity-selection attempt(s).`,"Evidence describes in-game choices only; it does not establish independent real-world counting ability."],
      });
      rec.event("counting_picnic_completed","All picnic preparation scenes were completed.",{rounds:rounds.length,errors:totalErrors});
      onComplete(Math.round(rounds.length/(rounds.length+totalErrors)*100),undefined,withTrace(rec,metrics));
      return;
    }
    setFeedback(locale==="sq"?"Saktë! Pikniku po bëhet gati.":"That's it! Our picnic is coming together.");
    setRoundIndex(value=>value+1);
  };

  return <div className="max-w-lg mx-auto text-center">
    <p className="mb-2 text-sm text-muted-foreground">{locale==="sq"?"Përgatitim një piknik, hap pas hapi":"Let's get a picnic ready, one step at a time"}</p>
    <div className="mb-4 flex items-center gap-2" aria-label={locale==="sq"?`Hapi ${roundIndex+1} nga ${rounds.length}`:`Step ${roundIndex+1} of ${rounds.length}`}>
      {SCENES.map((scene,index)=><span key={scene.en} aria-hidden="true" className={`h-2 flex-1 rounded-full ${index<=roundIndex?"bg-primary":"bg-muted"}`}/>)}
    </div>
    <div className="mb-4 rounded-2xl border border-border bg-muted p-4">
      <div className="mb-3 flex items-center justify-center gap-2 text-sm font-semibold"><span className="text-3xl" aria-hidden="true">{SCENES[roundIndex].icon}</span>{SCENES[roundIndex][locale]}</div>
      <div className="mb-4 flex min-h-14 items-center justify-center gap-3 rounded-xl bg-card p-3" aria-label={locale==="sq"?"Pikniku po mbushet":"Picnic progress"}>
        <span className="text-3xl" aria-hidden="true">🧺</span>
        <span className="text-xs text-muted-foreground">{roundIndex}/{rounds.length} {locale==="sq"?"hapa gati":"steps ready"}</span>
        {SCENES.slice(0,roundIndex).map((scene,index)=><span key={scene.en} aria-label={scene[locale]} title={scene[locale]} className="flex flex-wrap items-center gap-0.5">{Array.from({length:rounds[index]},(_,itemIndex)=><span key={itemIndex} aria-hidden="true">{emoji}</span>)}</span>)}
      </div>
      <button type="button" onClick={hearPrompt} aria-label={locale==="sq"?"Dëgjo udhëzimin":"Hear counting instructions"} className="touch-target mb-4 rounded-full border-2 border-primary/40 bg-primary/5 px-4 py-2 text-sm font-bold text-primary">🔊 {locale==="sq"?"Dëgjo udhëzimin":"Hear instructions"}</button>
      <p className="mb-3 text-sm text-muted-foreground">{locale==="sq"?`Sa ${itemName.sq} duhen?`:`How many ${itemName.en} do we need?`}</p>
      <div role="group" aria-label={locale==="sq"?`${answer} ${itemName.sq}`:`${answer} ${itemName.en}`} className="mb-5 grid grid-cols-4 sm:grid-cols-5 gap-3">
        {Array.from({length:answer},(_,index)=><span key={index} data-testid="counting-item" aria-label={locale==="sq"?`${index+1} nga ${answer} ${itemName.sq}`:`${index+1} of ${answer} ${itemName.en}`} className="flex aspect-square items-center justify-center rounded-2xl border border-border bg-card text-4xl shadow-sm"><span aria-hidden="true">{emoji}</span></span>)}
      </div>
      <div className="grid grid-cols-2 gap-3">{options.map(value=><button key={value} type="button" onClick={()=>choose(value)} aria-label={locale==="sq"?String(value):`Count ${value}`} className="touch-target rounded-xl border-2 border-border bg-card p-4 font-bold text-foreground transition-colors hover:border-primary">{value}</button>)}</div>
      <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold text-muted-foreground">{feedback||(locale==="sq"?"Merre kohën tënde.":"Take your time.")}</p>
    </div>
  </div>;
}
