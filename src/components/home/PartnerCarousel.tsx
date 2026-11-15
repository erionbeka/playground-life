import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";

type Lang = "en" | "sq";
const partners = [
  { id: "qmh", name: "QMH", description: { en: "Multidisciplinary healthcare and therapeutic services.", sq: "Shërbime shëndetësore dhe terapeutike multidisiplinare." }, href: "https://qt-heimerer.eu/", logo: "https://qm-heimerer.eu/wp-content/uploads/2026/02/Logo_Pa-tekst-e1772631961929.png", logoAlt: "QMH symbol" },
  { id: "insteap", name: "INSTEAP", description: { en: "Technology, software development and IT services.", sq: "Teknologji, zhvillim softueri dhe shërbime të IT-së." }, href: "https://insteap.com/", logo: "https://insteap.com/wp-content/uploads/2024/06/insteap-logo-1024x293.png", logoAlt: "Insteap logo" },
  { id: "heimerer", name: "Kolegji Heimerer", description: { en: "Higher education in health sciences and wellbeing.", sq: "Arsim i lartë në shkencat shëndetësore dhe mirëqenie." }, href: "https://kolegji-heimerer.eu/", logo: "https://kolegji-heimerer.eu/wp-content/uploads/2023/08/kh_dark.png", logoAlt: "Kolegji Heimerer logo" },
  { id: "icr", name: "ICR Lab", description: { en: "Applied research and technology for future care.", sq: "Hulumtim i aplikuar dhe teknologji për kujdesin shëndetësor të së ardhmes." }, href: "https://icr-lab.eu/", logo: null, logoAlt: "ICR Lab" },
];

export default function PartnerCarousel({ lang = "en" }: { lang?: Lang }) {
  const reducedMotion = useReducedMotion();
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: "start", loop: true, slidesToScroll: 1 });
  useEffect(() => {
    if (!emblaApi || reducedMotion) return;
    const root = emblaApi.rootNode();
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => { if (timer) clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === "visible") emblaApi.scrollNext(); }, 4800); };
    const stop = () => { if (timer) clearInterval(timer); timer = undefined; };
    root.addEventListener("mouseenter", stop); root.addEventListener("mouseleave", start);
    root.addEventListener("focusin", stop); root.addEventListener("focusout", start);
    start();
    return () => { stop(); root.removeEventListener("mouseenter", stop); root.removeEventListener("mouseleave", start); root.removeEventListener("focusin", stop); root.removeEventListener("focusout", start); };
  }, [emblaApi, reducedMotion]);
  const copy = lang === "sq"
    ? { heading: "Partnerët tanë", subheading: "Bashkëpunimi mes shëndetësisë, arsimit, kërkimit dhe teknologjisë krijon mundësi më të mira për fëmijët dhe familjet." }
    : { heading: "Our partners", subheading: "Connecting healthcare, education, research and technology to create better support for children and families." };
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }} className="mt-16" aria-labelledby="partners-heading" aria-roledescription="carousel">
      <div className="mb-7 text-center sm:text-left">
        <h2 id="partners-heading" className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">{copy.heading}</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:mx-0 sm:text-base">{copy.subheading}</p>
      </div>
      <div className="overflow-hidden" ref={emblaRef}><div className="-ml-4 flex touch-pan-y">
        {partners.map((partner) => (
          <div key={partner.id} className="min-w-0 flex-[0_0_88%] pl-4 sm:flex-[0_0_50%]">
            <a href={partner.href} target="_blank" rel="noopener noreferrer" className="group flex h-full min-h-[250px] flex-col rounded-3xl border border-white/60 bg-card/90 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md sm:p-6" aria-label={`${partner.name} — ${lang === "sq" ? "hap faqen" : "open website"}`}>
              <div className="flex h-[150px] w-full items-center justify-center overflow-hidden rounded-2xl bg-white/90 p-5 sm:p-6">
                {partner.logo ? <img src={partner.logo} alt={partner.logoAlt} loading="lazy" decoding="async" className="h-full max-h-[110px] w-full max-w-full object-contain" /> : <div className="flex h-full w-full flex-col items-center justify-center text-center" aria-label="ICR Lab wordmark"><span className="font-display text-5xl font-black tracking-[0.16em] text-primary">ICR</span><span className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground">Future Care Lab</span></div>}
              </div>
              <div className="mt-5 flex flex-1 items-start justify-between gap-3"><div><h3 className="font-display text-lg font-extrabold text-foreground">{partner.name}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{partner.description[lang]}</p></div><span aria-hidden="true" className="mt-1 shrink-0 text-lg text-muted-foreground transition group-hover:text-primary">↗</span></div>
            </a>
          </div>
        ))}
      </div></div>
    </motion.section>
  );
}