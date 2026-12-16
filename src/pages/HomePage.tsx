import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { ChevronDown, Heart, HeartHandshake, Hospital, Stethoscope } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import BlobCritter from "@/components/home/BlobCritter";
import type { CritterMood, CritterShape } from "@/components/home/BlobCritter";
import TermsModal from "@/components/TermsModal";
import InstallAppHint from "@/components/InstallAppHint";
import BackToTop from "@/components/BackToTop";
import PartnerCarousel from "@/components/home/PartnerCarousel";

const EASE = [0.22, 1, 0.36, 1] as const;

const heroCritter = {
  shape: "cat" as CritterShape,
  color: "hsl(199 60% 52%)",
  blush: "hsl(10 70% 75%)",
};

const pals: { shape: CritterShape; color: string; blush: string; captionKey: string; subKey: string; mood: CritterMood }[] = [
  { shape: "cat", color: "hsl(199 60% 52%)", blush: "hsl(10 70% 75%)", captionKey: "palPlay", subKey: "palPlaySub", mood: "play" },
  { shape: "frog", color: "hsl(142 40% 58%)", blush: "hsl(10 70% 75%)", captionKey: "palGrow", subKey: "palGrowSub", mood: "grow" },
  { shape: "bunny", color: "hsl(260 40% 72%)", blush: "hsl(25 80% 70%)", captionKey: "palCommunicate", subKey: "palCommunicateSub", mood: "communicate" },
  { shape: "bear", color: "hsl(25 80% 65%)", blush: "hsl(10 70% 78%)", captionKey: "palConnect", subKey: "palConnectSub", mood: "connect" },
  { shape: "bird", color: "hsl(45 90% 62%)", blush: "hsl(10 70% 75%)", captionKey: "palSafe", subKey: "palSafeSub", mood: "safe" },
];

const audiences = [
  { icon: "stethoscope", titleKey: "audienceTherapists", bodyKey: "audienceTherapistsBody" },
  { icon: "family", titleKey: "audienceFamilies", bodyKey: "audienceFamiliesBody" },
  { icon: "clinic", titleKey: "audienceClinics", bodyKey: "audienceClinicsBody" },
];

const audienceIcons = {
  stethoscope: Stethoscope,
  family: HeartHandshake,
  clinic: Hospital,
} as const;

const stats = [
  { value: "192", labelKey: "statActivities" },
  { value: "↔", labelKey: "statConnection" },
  { value: "AAC", labelKey: "statAAC" },
];

const team = [
  { id: "erion", name: "Erion Beka", initials: "EB", color: "hsl(199 60% 45%)", roleKey: "teamRoleCeo", bioKey: "teamBioErion" },
  { id: "ilirjana", name: "Ilirjana Gjetaj", initials: "IG", color: "hsl(142 40% 40%)", roleKey: "teamRoleBusinessLead", bioKey: "teamBioIlirjana" },
];

type Lang = "en" | "sq";

const TEXTS: Record<Lang, Record<string, string>> = {
  en: {
    brand: "Playground Life",
    openApp: "Open the app",
    contactBtn: "Contact",
    about: "About us",
    heroHeadline: "Play Together, Grow Together",
    heroSub: "AAC-enabled guided play that connects children, families, and professionals across home and clinical settings.",
    statActivities: "structured activities",
    statConnection: "home and clinic, connected",
    statAAC: "communication supported",
    whatWeDo: "What we do",
    whatWeDoBody:
      "Playground Life connects structured play activities with the everyday work of therapists and families. Children engage with games selected around their abilities and support needs. The platform records interactions during play and presents the available results clearly, helping therapists review participation, identify where support may be useful, and plan next steps together with families.",
    pals: "Meet the play pals",
    palPlay: "Play", palPlaySub: "192 guided activities for matching, sequences, emotions and much more.",
    palGrow: "Grow", palGrowSub: "Activities adapt to each child’s abilities, pace and support needs.",
    palCommunicate: "Communicate", palCommunicateSub: "AAC-supported play: communicate through words, symbols, switches, pointing or touch.",
    palConnect: "Connect", palConnectSub: "Bringing therapy goals and everyday family play closer together.",
    palSafe: "Feel safe", palSafeSub: "A calmer experience, with no countdowns and no penalty for taking a break.",
    audienceTherapists: "Therapists", audienceTherapistsBody: "Assign activities, adapt support for each child, follow progress and review session results.",
    audienceFamilies: "Families", audienceFamiliesBody: "See assigned activities, play together at home and share the results with the care team.",
    audienceClinics: "Clinics", audienceClinicsBody: "Coordinate teams, family access and caseloads in one clinic workspace.",
    meetTeam: "Meet the team", showTeamProfiles: "View team profiles", hideTeamProfiles: "Hide team profiles", meetTeamSub: "The people building Playground Life and shaping how it supports children, families and professionals.",
    palsSub: "Each character represents a skill or idea children explore through play.",
    whoFor: "A shared approach, across settings",
    faqTitle: "Frequently asked questions",
    contact: "Contact us for a demonstration",
    contactBody: "Would you like to learn more about Playground Life? Contact our team to arrange a product demonstration.",
    emailLabel: "Demo requests & questions:",
    email: "bekaerion@gmail.com",
    ready: "Ready to play?",
    readyBody: "Open the app to continue to your workspace.",
    aboutUs: "About us",
    teamRoleCeo: "Founder · Product & Technology",
    teamRoleBusinessLead: "Co-founder · Business & Partnerships",
    teamBioErion:
      "Erion Beka is the founder of Playground Life and leads its technical direction, platform architecture, and product development. His work focuses on building a reliable, accessible system for structured activities across home and clinical settings.",
    teamBioIlirjana:
      "Ilirjana Gjetaj is a co-founder of Playground Life and contributes to the product’s direction and its practical use by families and clinical teams. Her work focuses on aligning the platform’s workflows and user experience with the needs of the people who use it.",
    footerCopy: "Play Together, Grow Together · AAC-enabled guided play",
    terms: "Terms & Conditions",
  },
  sq: {
    brand: "Playground Life",
    openApp: "Hap aplikacionin",
    contactBtn: "Kontakt",
    about: "Rreth nesh",
    heroHeadline: "Luajmë Së Bashku, Rritemi Së Bashku",
    heroSub: "Përmes lojës, familja dhe profesionistët që kujdesen për fëmijën bashkërendojnë mbështetjen dhe bëhen pjesë aktive e zhvillimit të tij, në shtëpi dhe në klinikë.",
    statActivities: "aktivitete të strukturuara",
    statConnection: "shtëpia dhe klinika, në bashkëpunim",
    statAAC: "komunikim i mbështetur",
    whatWeDo: "Çfarë bëjmë",
    whatWeDoBody:
      "Playground Life lidh aktivitetet e strukturuara përmes lojës me punën e përditshme të terapistëve dhe familjeve. Fëmijët angazhohen në lojëra të përzgjedhura sipas aftësive dhe nevojave të tyre për mbështetje. Platforma regjistron ndërveprimet gjatë lojës dhe i paraqet rezultatet në mënyrë të qartë, duke i ndihmuar terapistët të vlerësojnë pjesëmarrjen, të kuptojnë se ku nevojitet mbështetje dhe të planifikojnë hapat e ardhshëm së bashku me familjen.",
    pals: "Njihuni me personazhet e lojës",
    palPlay: "Luaj", palPlaySub: "192 aktivitete të udhëhequra për përputhje, renditje, emocione e shumë më tepër.",
    palGrow: "Zhvillohu", palGrowSub: "Aktivitetet përshtaten me aftësitë, ritmin dhe nevojat e secilit fëmijë.",
    palCommunicate: "Komuniko", palCommunicateSub: "Lojë me mbështetje AAC: komunikim me fjalë, simbole, ndërprerës, tregim ose prekje.",
    palConnect: "Lidhu", palConnectSub: "Afrojmë qëllimet e terapisë me lojën dhe përditshmërinë e familjes.",
    palSafe: "Ndihu i sigurt", palSafeSub: "Përvojë më e qetë, pa numërim mbrapsht dhe pa penalizim kur bëhet pushim.",
    audienceTherapists: "Terapistët", audienceTherapistsBody: "Caktojnë aktivitete, përshtatin mbështetjen për secilin fëmijë, përcjellin përparimin dhe shqyrtojnë rezultatet.",
    audienceFamilies: "Familjet", audienceFamiliesBody: "Shohin aktivitetet e caktuara, luajnë së bashku në shtëpi dhe ndajnë rezultatet me ekipin profesional.",
    audienceClinics: "Klinikat", audienceClinicsBody: "Koordinojnë ekipin, qasjen e familjeve dhe rastet klinike në një hapësirë të vetme pune.",
    meetTeam: "Njihuni me ekipin", showTeamProfiles: "Shihni profilet e ekipit", hideTeamProfiles: "Fshihni profilet e ekipit", meetTeamSub: "Njerëzit që po e zhvillojnë Playground Life dhe po kujdesen që platforma t’u shërbejë fëmijëve, familjeve dhe profesionistëve.",
    palsSub: "Secili personazh përfaqëson një aftësi ose koncept që fëmijët e zbulojnë përmes lojës.",
    whoFor: "Mbështetje e koordinuar, në çdo mjedis",
    faqTitle: "Pyetje të shpeshta",
    contact: "Na kontaktoni për prezantim",
    contactBody: "Dëshironi ta njihni më nga afër platformën? Na kontaktoni për të caktuar një prezantim.",
    emailLabel: "Kërkesa demo & pyetje:",
    email: "bekaerion@gmail.com",
    ready: "Gati për të luajtur?",
    readyBody: "Hapeni aplikacionin për të vazhduar në hapësirën tuaj të punës.",
    aboutUs: "Rreth nesh",
    teamRoleCeo: "Themelues · Produkt dhe teknologji",
    teamRoleBusinessLead: "Bashkëthemeluese · Biznes dhe partneritete",
    teamBioErion:
      "Erion Beka është themelues i Playground Life dhe udhëheq drejtimin teknik, arkitekturën dhe zhvillimin e platformës. Puna e tij përqendrohet në ndërtimin e një sistemi të qëndrueshëm dhe të qasshëm, që mbështet aktivitetet e strukturuara në shtëpi dhe në mjediset klinike.",
    teamBioIlirjana:
      "Ilirjana Gjetaj është bashkëthemeluese e Playground Life dhe kontribuon në drejtimin e produktit dhe përshtatjen e tij me nevojat e familjeve dhe ekipeve profesionale. Angazhimi i saj përqendrohet në zhvillimin e rrjedhave të punës dhe përvojës së përdorimit në praktikë.",
    footerCopy: "Luajmë Së Bashku, Rritemi Së Bashku · Lojë e udhëhequr me AAC",
    terms: "Termat e Përdorimit",
  },
};

const FAQ: Record<Lang, { q: string; a: string }[]> = {
  en: [
    {
      q: "What is Playground Life?",
      a: "A guided-play platform for children with communication and developmental support needs. Therapists assign games, children play them at home or in the clinic, and the results flow back to the care team.",
    },
    {
      q: "Who is it for?",
      a: "For children who use AAC or benefit from structured play support, alongside the therapists and family members involved in their everyday learning.",
    },
    {
      q: "Does it work at home and in the clinic?",
      a: "Yes — that's the whole idea. A therapist assigns homework or classwork, the child plays at home on the family device, and the therapist reviews the results in their caseload.",
    },
    {
      q: "Which devices does it support?",
      a: "Any modern phone, tablet, or computer browser. There's also an Android app on Google Play, and phones and tablets can install the app to the home screen.",
    },
    {
      q: "Is my child's data safe?",
      a: "Accounts are role-based and managed by the clinic, every action is audited, and families only see their own child's activities. Contact us for details on how data is stored.",
    },
    {
      q: "How do we get access?",
      a: "Playground Life is rolling out with pilot clinics and families. Email bekaerion@gmail.com for a demonstration or any questions, or open the app to continue to your workspace.",
    },
  ],
  sq: [
    {
      q: "Çfarë është Playground Life?",
      a: "Një platformë loje të udhëhequr për fëmijë me nevoja mbështetjeje në komunikim dhe zhvillim. Terapistët caktojnë lojëra, fëmijët i luajnë në shtëpi ose në klinikë, dhe rezultatet kthehen te ekipi i kujdesit.",
    },
    {
      q: "Për kë është?",
      a: "Për fëmijët që përdorin AAC ose përfitojnë nga loja e strukturuar, si dhe për terapistët dhe familjarët që marrin pjesë në procesin e tyre të përditshëm të të nxënit.",
    },
    {
      q: "A funksionon si në shtëpi ashtu edhe në klinikë?",
      a: "Po — pikërisht kjo është ideja. Terapisti cakton detyra shtëpie ose detyra klase, fëmija luan në shtëpi në pajisjen e familjes, dhe terapisti sheh rezultatet te lista e pacientëve.",
    },
    {
      q: "Çfarë pajisjesh mbështet?",
      a: "Çdo telefon, tablet ose kompjuter modern me shfletues. Ka gjithashtu një aplikacion Android në Google Play, dhe telefoni dhe tableti mund ta instalojnë aplikacionin në ekranin kryesor.",
    },
    {
      q: "A është e sigurt të dhënat e fëmijës tim?",
      a: "Llogaritë menaxhohen nga klinika sipas roleve, çdo veprim regjistrohet për auditim, dhe familjet shohin vetëm aktivitetet e fëmijës së tyre. Na kontaktoni për detaje se si ruhen të dhënat.",
    },
    {
      q: "Si të marrim akses?",
      a: "Playground Life po zgjerohet me klinika dhe familje pilote. Na shkruani në bekaerion@gmail.com për një prezantim ose për çdo pyetje, ose hapeni aplikacionin për të vazhduar në hapësirën tuaj të punës.",
    },
  ],
};

export default function HomePage() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const [showTeamProfiles, setShowTeamProfiles] = useState(false);

  const t = (key: string) => TEXTS[lang][key] || key;

  return (
    <div className="relative z-10 mx-auto min-h-screen max-w-5xl px-4 pb-12 pt-8 sm:px-6">
      <TermsModal lang={lang} />
      <InstallAppHint lang={lang} />
      <BackToTop />

      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE }}
        className="flex flex-col items-center gap-y-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4"
      >
        <span className="font-display text-lg font-extrabold text-foreground">Playground Life</span>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end sm:gap-3">
          <a
            href={`mailto:${t("email")}`}
            className="touch-target inline-flex items-center justify-center rounded-full border border-border px-3 py-1 text-xs font-bold transition hover:bg-accent/10"
          >
            {t("contactBtn")}
          </a>
          <a
            href="#about-us"
            className="touch-target inline-flex items-center justify-center rounded-full border border-border px-3 py-1 text-xs font-bold transition hover:bg-accent/10"
          >
            {t("about")}
          </a>
          <button
            onClick={() => navigate("/enter")}
            className="touch-target inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-[0_10px_30px_rgba(77,170,206,0.3)] transition-transform hover:scale-105 active:scale-95"
          >
            {t("openApp")}
          </button>
        </div>
      </motion.header>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
        className="mt-10 flex flex-col items-center gap-8 text-center sm:mt-16 sm:flex-row sm:gap-12 sm:text-left"
      >
        <div className="flex justify-center sm:order-2">
          <BlobCritter
            shape={heroCritter.shape}
            color={heroCritter.color}
            blush={heroCritter.blush}
            size={210}
            reach
            label="A friendly blue blob cat mascot with a left hand and a right hand that reaches for your cursor, grabbing with both hands when you move the pointer below it"
          />
        </div>
        <div className="sm:order-1">
          <h1 className="font-display text-4xl font-extrabold leading-tight text-foreground sm:text-5xl">
            {t("heroHeadline")}
          </h1>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            {t("heroSub")}
          </p>
          <button
            onClick={() => navigate("/enter")}
            className="touch-target mt-6 rounded-2xl bg-primary px-7 py-3.5 text-base font-bold text-primary-foreground shadow-[0_14px_40px_rgba(77,170,206,0.32)] transition-transform hover:scale-105 active:scale-95"
          >
            {t("openApp")} →
          </button>
        </div>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.2, ease: EASE }}
        className="mt-14 grid grid-cols-3 gap-3 sm:gap-4"
      >
        {stats.map((stat) => (
          <div
            key={stat.labelKey}
            className="rounded-2xl border border-white/50 bg-card/92 sm:bg-card/85 p-4 text-center shadow-sm sm:backdrop-blur-sm sm:p-5"
          >
            <div className="font-display text-2xl font-extrabold text-primary sm:text-3xl">{stat.value}</div>
            <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{t(stat.labelKey)}</div>
          </div>
        ))}
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.25, ease: EASE }}
        className="mt-14 rounded-3xl border border-white/50 bg-card/92 sm:bg-card/85 p-6 shadow-sm sm:backdrop-blur-sm sm:p-8"
      >
        <h2 className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">{t("whatWeDo")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("whatWeDoBody")}
        </p>
      </motion.section>

      <section className="mt-14" aria-labelledby="play-pals-heading">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease: EASE }}
          className="text-center"
        >
          <h2 id="play-pals-heading" className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
            {t("pals")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t("palsSub")}</p>
        </motion.div>
        <div className="mt-8 flex flex-wrap items-stretch justify-center gap-4 sm:gap-5">
          {pals.map((pal, index) => (
            <motion.div
              key={t(pal.captionKey)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.35 + index * 0.08, ease: EASE }}
              className="flex w-40 flex-col items-center rounded-2xl border border-white/50 bg-card/90 sm:bg-card/80 p-4 text-center shadow-sm sm:backdrop-blur-sm sm:w-44"
            >
              <BlobCritter
                shape={pal.shape}
                color={pal.color}
                blush={pal.blush}
                size={110}
                phase={index * 1.3}
                mood={pal.mood}
                label={`${t(pal.captionKey)} blob pal`}
              />
              <h3 className="mt-2 font-display text-base font-bold text-foreground">{t(pal.captionKey)}</h3>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">{t(pal.subKey)}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mt-14" aria-labelledby="who-heading">
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4, ease: EASE }}
          id="who-heading"
          className="text-center font-display text-2xl font-extrabold text-foreground sm:text-3xl"
        >
          {t("whoFor")}
        </motion.h2>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
          {audiences.map((audience, index) => (
            <motion.div
              key={t(audience.titleKey)}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.45 + index * 0.08, ease: EASE }}
              className="rounded-2xl border border-white/50 bg-card/92 sm:bg-card/85 p-5 shadow-sm sm:backdrop-blur-sm sm:p-6"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                {(() => {
                  const Icon = audienceIcons[audience.icon as keyof typeof audienceIcons];
                  return <Icon size={24} strokeWidth={2} aria-hidden="true" />;
                })()}
              </div>
              <h3 className="font-display text-lg font-bold text-foreground">{t(audience.titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(audience.bodyKey)}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mt-16" aria-labelledby="contact-heading">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.5, ease: EASE }}
          className="text-center"
        >
          <h2 id="contact-heading" className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
            {t("contact")}
          </h2>
        </motion.div>
        <div className="mt-8 rounded-3xl border border-white/50 bg-card/92 p-6 shadow-sm sm:bg-card/85 sm:p-10">
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <h3 className="font-display text-lg font-bold text-foreground sm:text-xl">{t("contactBody")}</h3>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t("emailLabel")}</p>
            <a href={`mailto:${t("email")}`} className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary/10 px-5 py-2 font-mono text-sm font-bold text-primary underline-offset-4 hover:underline">{t("email")}</a>
          </div>
        </div>
      </section>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.55, ease: EASE }}
        className="mt-14 rounded-3xl bg-primary/95 p-8 text-center shadow-[0_18px_50px_rgba(77,170,206,0.28)] sm:backdrop-blur-sm sm:p-10"
      >
        <div className="mb-4 flex justify-center">
          <BlobCritter shape="frog" color="hsl(142 40% 58%)" blush="hsl(10 70% 75%)" size={90} phase={2.7} label="Green blob frog cheering you on" />
        </div>
        <h2 className="font-display text-2xl font-extrabold text-primary-foreground sm:text-3xl">
          {t("ready")}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-primary-foreground/85 sm:text-base">
          {t("readyBody")}
        </p>
        <button
          onClick={() => navigate("/enter")}
          className="touch-target mt-6 rounded-2xl bg-white px-7 py-3.5 text-base font-bold text-primary shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          {t("openApp")} →
        </button>
      </motion.section>

      <section className="mt-16" aria-labelledby="faq-heading">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center"
        >
          <h2 id="faq-heading" className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
            {t("faqTitle")}
          </h2>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mt-8 rounded-3xl border border-white/50 bg-card/92 p-2 shadow-sm sm:bg-card/85 sm:backdrop-blur-sm sm:p-3"
        >
          {FAQ[lang].map((item) => (
            <details key={item.q} className="group border-b border-border/60 last:border-b-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-4 py-4 text-sm font-semibold text-foreground transition hover:bg-accent/10 sm:px-5 [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-180"
                />
              </summary>
              <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground sm:px-5">{item.a}</p>
            </details>
          ))}
        </motion.div>
      </section>

      <PartnerCarousel lang={lang} />

      <section className="mt-16" id="about-us" aria-labelledby="about-heading">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4, ease: EASE }}
          className="text-center"
        >
          <h2 id="about-heading" className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
            {t("meetTeam")}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{t("meetTeamSub")}</p>
          <button
            type="button"
            aria-expanded={showTeamProfiles}
            aria-controls="team-profiles"
            onClick={() => setShowTeamProfiles((visible) => !visible)}
            className="touch-target mt-5 inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            {showTeamProfiles ? t("hideTeamProfiles") : t("showTeamProfiles")}
          </button>
        </motion.div>
        {showTeamProfiles ? (
        <div id="team-profiles" className="mt-10 flex flex-wrap justify-center gap-5">
          {team.map((member, index) => (
            <motion.div
              key={member.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.55, delay: index * 0.06, ease: EASE }}
              className="flex w-full max-w-[440px] flex-col items-center rounded-2xl border border-white/50 bg-card/92 p-6 text-center shadow-sm sm:bg-card/85 sm:backdrop-blur-sm sm:p-7"
            >
              <div className="relative">
                <div
                  aria-hidden
                  className="absolute -inset-1.5 rounded-[46%_54%_58%_42%_/_52%_40%_60%_48%] opacity-40 blur-lg"
                  style={{ background: `linear-gradient(135deg, ${member.color}, hsl(10 70% 75%))` }}
                />
                <div
                  className="relative flex size-20 items-center justify-center overflow-hidden rounded-[46%_54%_58%_42%_/_52%_40%_60%_48%] border sm:size-24"
                  style={{ borderColor: `${member.color}59`, background: `${member.color}1a` }}
                >
                  <span className="font-display text-2xl font-extrabold sm:text-3xl" style={{ color: member.color }}>
                    {member.initials}
                  </span>
                </div>
              </div>
              <h3 className="mt-4 font-display text-sm font-bold text-foreground sm:text-base">{member.name}</h3>
              {member.roleKey ? (
                <p className="mt-0.5 text-[0.7rem] font-bold uppercase tracking-wide text-primary sm:text-xs">
                  {t(member.roleKey)}
                </p>
              ) : null}
              <p className="mt-2 text-xs leading-snug text-muted-foreground">{t(member.bioKey)}</p>
            </motion.div>
          ))}
        </div>
        ) : null}
      </section>

      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.6, ease: EASE }}
        className="mt-14 border-t border-border/60 pt-6 text-center"
      >
        <p className="font-display text-sm font-bold text-foreground">Playground Life</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("footerCopy")}</p>
        <p className="mt-3 text-xs text-muted-foreground">© 2026 Playground Life. All rights reserved.</p>
        <div className="mt-4 text-xs text-muted-foreground">
          <a href="/terms" className="text-primary underline hover:text-primary/80">{t("terms")}</a>
          &nbsp;·&nbsp;
          <a href={`mailto:${t("email")}`} className="text-primary underline hover:text-primary/80">{t("email")}</a>
        </div>
      </motion.footer>
    </div>
  );
}
