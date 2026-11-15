import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";

type Lang = "en" | "sq";

const partners = [
  {
    id: "qmh",
    name: "QMH",
    description: {
      en: "Multidisciplinary healthcare and therapeutic services.",
      sq: "Shërbime shëndetësore dhe terapeutike multidisiplinare.",
    },
    href: "https://qt-heimerer.eu/",
    logo: "https://icr-lab.eu/wp-content/uploads/2023/08/logo_Quendra_Terapeutike_Heimerer.png",
    logoAlt: "QMH symbol",
    logoClass: "h-24 w-24",
  },
  {
    id: "insteap",
    name: "INSTEAP",
    description: {
      en: "Technology, software development and IT services.",
      sq: "Teknologji, zhvillim softueri dhe shërbime të IT-së.",
    },
    href: "https://insteap.com/",
    logo: "https://insteap.com/wp-content/uploads/2024/06/insteap-logo-1024x293.png",
    logoAlt: "Insteap logo",
    logoClass: "h-20 w-full max-w-[260px]",
  },
  {
    id: "heimerer",
    name: "Kolegji Heimerer",
    description: {
      en: "Higher education in health sciences and wellbeing.",
      sq: "Arsim i lartë në shkencat shëndetësore dhe mirëqenie.",
    },
    href: "https://kolegji-heimerer.eu/",
    logo: "https://kolegji-heimerer.eu/wp-content/uploads/2023/08/kh_dark.png",
    logoAlt: "Kolegji Heimerer logo",
    logoClass: "h-20 w-full max-w-[290px]",
  },
  {
    id: "icr",
    name: "ICR Lab",
    description: {
      en: "Applied research and technology for future care.",
      sq: "Hulumtim i aplikuar dhe teknologji për kujdesin shëndetësor të së ardhmes.",
    },
    href: "https://icr-lab.eu/",
    logo: null,
    logoAlt: "ICR Lab",
    logoClass: "",
  },
];

export default function PartnerCarousel({ lang = "en" }: { lang?: Lang }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: true,
    slidesToScroll: 1,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [snapCount, setSnapCount] = useState(partners.length);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    setSnapCount(emblaApi.scrollSnapList().length);
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  const copy = lang === "sq"
    ? {
        heading: "Partnerët tanë",
        subheading: "Bashkëpunimi mes shëndetësisë, arsimit, kërkimit dhe teknologjisë krijon mundësi më të mira për fëmijët dhe familjet.",
        previous: "Partneri paraprak",
        next: "Partneri vijues",
        goTo: "Shko te partneri",
      }
    : {
        heading: "Our partners",
        subheading: "Connecting healthcare, education, research and technology to create better support for children and families.",
        previous: "Previous partner",
        next: "Next partner",
        goTo: "Go to partner",
      };

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="mt-16"
      aria-labelledby="partners-heading"
      aria-roledescription="carousel"
    >
      <div className="mb-7 flex flex-col gap-4 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
        <div>
          <h2 id="partners-heading" className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
            {copy.heading}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:mx-0 sm:text-base">
            {copy.subheading}
          </p>
        </div>
        <div className="flex shrink-0 justify-center gap-2 sm:justify-end">
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            aria-label={copy.previous}
            className="touch-target flex size-11 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-sm transition hover:bg-accent/20"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            aria-label={copy.next}
            className="touch-target flex size-11 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-sm transition hover:bg-accent/20"
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden" ref={emblaRef}>
        <div className="-ml-4 flex touch-pan-y">
          {partners.map((partner) => (
            <div
              key={partner.id}
              className="min-w-0 flex-[0_0_88%] pl-4 sm:flex-[0_0_56%] lg:flex-[0_0_38%]"
            >
              <a
                href={partner.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full min-h-[238px] flex-col rounded-3xl border border-white/60 bg-card/90 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md sm:p-6"
                aria-label={`${partner.name} — open website`}
              >
                <div className="flex min-h-[124px] items-center justify-center rounded-2xl bg-white/75 px-5 py-4">
                  {partner.logo ? (
                    <img
                      src={partner.logo}
                      alt={partner.logoAlt}
                      loading="lazy"
                      decoding="async"
                      className={`max-h-24 object-contain ${partner.logoClass}`}
                    />
                  ) : (
                    <div className="flex flex-col items-center text-center" aria-label="ICR Lab wordmark">
                      <span className="font-display text-5xl font-black tracking-[0.16em] text-primary">ICR</span>
                      <span className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground">Future Care Lab</span>
                    </div>
                  )}
                </div>
                <div className="mt-5 flex flex-1 items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-foreground">{partner.name}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{partner.description[lang]}</p>
                  </div>
                  <ExternalLink
                    size={17}
                    aria-hidden="true"
                    className="mt-1 shrink-0 text-muted-foreground transition group-hover:text-primary"
                  />
                </div>
              </a>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-2" aria-label="Choose a partner slide">
        {Array.from({ length: snapCount }).map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => emblaApi?.scrollTo(index)}
            aria-label={`${copy.goTo} ${index + 1}`}
            aria-current={selectedIndex === index ? "true" : undefined}
            className={`h-2.5 rounded-full transition-all ${selectedIndex === index ? "w-7 bg-primary" : "w-2.5 bg-primary/25 hover:bg-primary/45"}`}
          />
        ))}
      </div>
    </motion.section>
  );
}
