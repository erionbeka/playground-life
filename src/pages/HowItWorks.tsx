import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";

const sections = {
  en: [
    { icon: "🔄", title: "The loop that helps kids grow", body: ["Children play games. Every tap is measured quietly in the background.", "The platform turns those taps into signals: independence, speed, prompts needed, side preferences and pauses.", "You review the signals, adjust support, and shape the next session around the child."] },
    { icon: "📊", title: "What we collect (and why)", body: ["Each trial records what was shown, the response, response time and whether a prompt helped.", "Independence rate is the percentage of correct answers completed without help. It is one signal to review alongside the full picture.", "Regulation signals include calm-mode use, breathing breaks, early exits and pre-game feelings check-ins.", "Patterns such as side preference and long pauses are highlighted so they are not hidden by averages."] },
    { icon: "🎚️", title: "Tailoring a game", body: ["Choose games for home or clinic sessions, then use a game's settings to adjust options such as board size, pace, number range and pattern length.", "Games without manual adjustments can adapt using the child's support profile and activity performance."] },
    { icon: "🗓️", title: "Suggested session plans", body: ["Assignment screens can suggest a Warm-up → Core → Stretch plan using goals, check-ins, recent performance and activity variety.", "Add the suggested plan or choose individual games."] },
    { icon: "🗂️", title: "Caseload management", body: ["Clinic administrators assign each child to a therapist from the Caseloads area, with workload counts and an audit trail.", "Therapists can see their assigned children, and assignment changes are recorded."] },
    { icon: "🧘", title: "Sensory-safe by default", body: ["Calm mode reduces timers and visual effects. Sound and spoken voice have separate controls, and preferences are saved on the device.", "Activities are designed to encourage participation: a wrong answer is an opportunity for gentle support, not a failure."] },
    { icon: "💬", title: "Communication is built in (AAC-enabled)", body: ["A persistent communication bar lets a child request, choose, comment or respond using core words, including when spoken language is still emerging.", "Activities support different ways to respond, including speech, pointing, symbols, switches, dwell and touch.", "Playground Life supports AAC but does not replace a full AAC system, a speech-language assessment or therapy. Communication support should be individualised with a qualified professional."] },
    { icon: "🧩", title: "Where the games come from", body: ["Activities draw on approaches such as errorless learning, discrete-trial practice, generalisation and Froebel's play theory.", "Game engines use a consistent trial format so activity data can be reviewed in a shared way."] },
  ],
  sq: [
    { icon: "🔄", title: "Si e mbështet loja zhvillimin e fëmijës", body: ["Fëmijët luajnë aktivitete. Ndërveprimet regjistrohen në prapavijë, pa e penguar lojën.", "Platforma i përmbledh këto ndërveprime në tregues si pavarësia, koha e përgjigjes, ndihma e nevojshme, preferenca për pozicion dhe pauzat.", "Ekipi i shqyrton treguesit, përshtat mbështetjen dhe planifikon seancën e ardhshme duke e marrë parasysh fëmijën."] },
    { icon: "📊", title: "Çfarë regjistrojmë dhe pse", body: ["Për secilën provë regjistrohet çfarë u shfaq, përgjigjja, koha e reagimit dhe nëse ndihma ishte e dobishme.", "Shkalla e pavarësisë tregon përqindjen e përgjigjeve të sakta pa ndihmë. Është vetëm një tregues që shqyrtohet bashkë me të dhënat e tjera.", "Treguesit e vetërregullimit përfshijnë përdorimin e modalitetit të qetë, pushimet e frymëmarrjes, daljet e hershme dhe kontrollin e ndjenjave para lojës.", "Modelet si preferenca për njërën anë dhe pauzat e gjata veçohen që të mos humbin brenda mesatareve."] },
    { icon: "🎚️", title: "Përshtatja e lojës", body: ["Zgjedh lojërat për në shtëpi ose klinikë dhe përdor cilësimet për të përshtatur tabelën, ritmin, numrat dhe gjatësinë e modelit.", "Lojërat që nuk përshtaten manualisht mund të përshtaten sipas profilit të mbështetjes dhe performancës gjatë aktivitetit."] },
    { icon: "🗓️", title: "Planet e sugjeruara për seancë", body: ["Ekrani i caktimit mund të propozojë planin Ngrohje → Pjesa kryesore → Sfidë, duke u bazuar në qëllimet, kontrollet e gjendjes, rezultatet e fundit dhe larminë e aktiviteteve.", "Mund ta shtosh planin e plotë ose t’i zgjedhësh lojërat veç e veç."] },
    { icon: "🗂️", title: "Menaxhimi i rasteve", body: ["Administrata e klinikës ia cakton secilin fëmijë një terapisti te seksioni i rasteve, me numërim të ngarkesës dhe historik të veprimeve.", "Terapistët i shohin fëmijët që u janë caktuar, ndërsa ndryshimet regjistrohen."] },
    { icon: "🧘", title: "Përvojë e përshtatshme për ndjeshmëri shqisore", body: ["Modaliteti i qetë i zvogëlon kohëmatësit dhe efektet vizuale. Zëri dhe udhëzimet e folura kanë kontrolle të ndara, ndërsa preferencat ruhen në pajisje.", "Aktivitetet synojnë pjesëmarrjen: përgjigjja e pasaktë është mundësi për mbështetje të butë, jo dështim."] },
    { icon: "💬", title: "Komunikimi është pjesë e lojës (me AAC)", body: ["Shiriti i komunikimit është gjithmonë i qasshëm dhe i mundëson fëmijës të kërkojë, të zgjedhë, të komentojë ose të përgjigjet me fjalë bazë, edhe kur të folurit është ende në zhvillim.", "Aktivitetet pranojnë mënyra të ndryshme përgjigjeje: të folur, tregim me gisht, simbole, ndërprerës, qëndrim mbi element dhe prekje.", "Playground Life e mbështet AAC-në, por nuk e zëvendëson një sistem të plotë AAC, vlerësimin logopedik apo terapinë. Mbështetja në komunikim duhet të përshtatet me profesionistin përkatës."] },
    { icon: "🧩", title: "Si krijohen lojërat", body: ["Aktivitetet mbështeten në qasje si të nxënit pa gabime, provat e strukturuara, përgjithësimi i aftësive dhe teoria e lojës e Froebel-it.", "Motorët e lojërave përdorin format të njëjtë të provave, që të dhënat të shqyrtohen në mënyrë të përbashkët."] },
  ],
};

export default function HowItWorks() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const copy = lang === "sq" ? {
    back: "Mbrapa", title: "Si funksionon Playground Life",
    intro: "Një lexim pesëminutësh për terapistët dhe familjet. Shkurt: fëmijët luajnë, platforma regjistron treguesit e rëndësishëm dhe ekipi e përshtat mbështetjen.",
    dashboard: "Hape panelin e terapistit",
  } : {
    back: "Back", title: "How Playground Life works",
    intro: "A five-minute read for therapists and families. The short version: children play, the platform records useful signals, and the team adjusts support.",
    dashboard: "Open the therapist dashboard",
  };
  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-8">
      <button onClick={() => navigate(-1)} className="touch-target mb-6 text-sm text-muted-foreground hover:text-foreground">← {copy.back}</button>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-display text-3xl font-extrabold text-foreground">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
      </motion.div>
      <div className="mt-8 space-y-4">
        {sections[lang].map((section, index) => (
          <motion.section key={section.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * index }} className="rounded-2xl border border-border bg-card/85 p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground"><span aria-hidden="true">{section.icon}</span>{section.title}</h2>
            <div className="mt-2 space-y-1.5">{section.body.map((line) => <p key={line} className="text-sm leading-6 text-muted-foreground">{line}</p>)}</div>
          </motion.section>
        ))}
      </div>
      <button onClick={() => navigate("/therapist")} className="touch-target mt-8 w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-lg transition hover:brightness-105">{copy.dashboard}</button>
    </div>
  );
}
