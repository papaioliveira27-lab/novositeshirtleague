import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import catalogRaw from "@/data/catalog.json";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Logos das ligas: ficheiros servidos a partir de /public/logos
const shirtLeagueLogo = { url: "/logos/shirtleague-logo.png" };
const laligaLogo = { url: "/logos/laliga.png" };
const ligue1Logo = { url: "/logos/ligue1.png" };
const serieaLogo = { url: "/logos/seriea.jpg" };
const ligaportugalLogo = { url: "/logos/ligaportugal.png" };
const bundesligaLogo = { url: "/logos/bundesliga.png" };
const premierLogo = { url: "/logos/premier.jpg" };
const brasileiraoLogo = { url: "/logos/brasileirao.png" };
const fifaLogo = { url: "/logos/fifa.jpg" };
const ligamxLogo = { url: "/logos/ligamx.png" };
const mlsLogo = { url: "/logos/mls.jpg" };

type Album = {
  id: string;
  title: string;
  img: string;
  year?: string | null;
  retro?: boolean;
  kids?: boolean;
  women?: boolean;
  longSleeves?: boolean;
  goalkeeper?: boolean;
  colors?: string[];
};
type Team = { id: string; name: string; league: string; kind: "club" | "nation"; albums: Album[] };
type League = { id: string; name: string; teams: Team[] };

const catalog = catalogRaw as League[];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Catálogo ShirtLeague Camisolas" },
      { name: "description", content: "Catálogo de camisolas de futebol organizado por liga e seleção. ShirtLeague Camisolas." },
      { property: "og:title", content: "Catálogo ShirtLeague Camisolas" },
      { property: "og:description", content: "Camisolas de futebol organizadas por liga e seleção." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: CatalogPage,
});

const LEAGUE_LOGOS: Record<string, string> = {
  "Premier League": premierLogo.url,
  "La Liga": laligaLogo.url,
  "Serie A": serieaLogo.url,
  Bundesliga: bundesligaLogo.url,
  "Ligue 1": ligue1Logo.url,
  "Liga Portugal": ligaportugalLogo.url,
  Brasileirão: brasileiraoLogo.url,
  "Liga MX": ligamxLogo.url,
  MLS: mlsLogo.url,
  Seleções: fifaLogo.url,
};
const LEAGUE_EMOJI: Record<string, string> = {
  Eredivisie: "🇳🇱",
  "Liga Chile": "🇨🇱",
};

const IG_URL = "https://www.instagram.com/shirtleague_camisolas/";
const WA_1 = "351926712373";
const WA_2 = "351939926977";

const proxyImg = (url: string) => `/api/img?u=${encodeURIComponent(url)}`;

const TEAMS_PER_PAGE = 24;
const ALL_COLORS = ["Preto", "Branco", "Vermelho", "Azul", "Verde", "Amarelo", "Cor-de-rosa", "Roxo", "Laranja", "Cinzento"];
const ALL_SIZES = ["S", "M", "L", "XL", "XXL", "3XL", "4XL", "Kids"];
const ALL_YEARS = ["2026/27", "2025/26", "2024/25", "Retro"];

type Filters = {
  q: string;
  kind: "all" | "club" | "nation";
  year: string; // "all" | one of ALL_YEARS
  colors: string[];
  sizes: string[];
  retro: "all" | "yes" | "no";
};

const initialFilters: Filters = {
  q: "",
  kind: "all",
  year: "all",
  colors: [],
  sizes: [],
  retro: "all",
};

function albumMatchesYear(a: Album, year: string) {
  if (year === "all") return true;
  if (year === "Retro") return !!a.retro;
  const t = a.title.toLowerCase();
  if (year === "2026/27") return /26[\s\-/]?27|2627/.test(t) || /\b2026\b/.test(t);
  if (year === "2025/26") return /25[\s\-/]?26|2526/.test(t);
  if (year === "2024/25") return /24[\s\-/]?25|2425/.test(t);
  return true;
}
function albumMatchesSize(a: Album, sizes: string[]) {
  if (!sizes.length) return true;
  const t = a.title.toLowerCase();
  return sizes.some((s) => {
    if (s === "Kids") return a.kids || /kids?|youth|16[\s\-]+28|18[\s\-]+30/.test(t);
    // match "S-4XL", "S-XXL", etc — treat as range presence of that size
    const size = s.toLowerCase();
    if (size === "s") return /\bs\b/.test(t);
    if (size === "m") return /\bm\b/.test(t);
    if (size === "l") return /\bl\b/.test(t);
    if (size === "xl") return /\bxl\b/.test(t) || /s[\s\-]?[-–][\s\-]?xl/.test(t);
    if (size === "xxl") return /xxl|s[\s\-]?[-–][\s\-]?xxl/.test(t);
    if (size === "3xl") return /3xl|xxxl|s[\s\-]?[-–][\s\-]?3xl/.test(t);
    if (size === "4xl") return /4xl|s[\s\-]?[-–][\s\-]?4xl/.test(t);
    return false;
  });
}
function albumMatchesColor(a: Album, colors: string[]) {
  if (!colors.length) return true;
  return colors.some((c) => a.colors?.includes(c));
}
function albumMatchesRetro(a: Album, r: Filters["retro"]) {
  if (r === "all") return true;
  return r === "yes" ? !!a.retro : !a.retro;
}

function CatalogPage() {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [openTeam, setOpenTeam] = useState<Team | null>(null);
  const [activeLeague, setActiveLeague] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  // Filter teams: keep teams that have at least one album matching all criteria
  const filteredLeagues = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return catalog
      .filter((l) => (activeLeague ? l.id === activeLeague : true))
      .map((l) => {
        const teams = l.teams
          .filter((t) => (filters.kind === "all" ? true : t.kind === filters.kind))
          .filter((t) => {
            if (!q) return true;
            return t.name.toLowerCase().includes(q) || l.name.toLowerCase().includes(q);
          })
          .filter((t) => {
            // check at least one album passes all album filters
            return t.albums.some(
              (a) =>
                albumMatchesYear(a, filters.year) &&
                albumMatchesSize(a, filters.sizes) &&
                albumMatchesColor(a, filters.colors) &&
                albumMatchesRetro(a, filters.retro),
            );
          });
        return { ...l, teams };
      })
      .filter((l) => l.teams.length > 0);
  }, [filters, activeLeague]);

  const allTeams = useMemo(() => filteredLeagues.flatMap((l) => l.teams), [filteredLeagues]);
  const totalPages = Math.max(1, Math.ceil(allTeams.length / TEAMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pagedTeams = allTeams.slice((currentPage - 1) * TEAMS_PER_PAGE, currentPage * TEAMS_PER_PAGE);

  // group paged teams by league for section display
  const pagedByLeague = useMemo(() => {
    const map = new Map<string, { league: League; teams: Team[] }>();
    for (const t of pagedTeams) {
      const lg = catalog.find((l) => l.name === t.league) ?? catalog[0];
      if (!map.has(lg.id)) map.set(lg.id, { league: lg, teams: [] });
      map.get(lg.id)!.teams.push(t);
    }
    return Array.from(map.values());
  }, [pagedTeams]);

  const resetFilters = () => {
    setFilters(initialFilters);
    setPage(1);
  };

  const updateFilter = <K extends keyof Filters>(key: K, val: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: val }));
    setPage(1);
  };

  const toggleInList = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  const totalJerseys = catalog.reduce(
    (a, l) => a + l.teams.reduce((b, t) => b + t.albums.length, 0),
    0,
  );

  const hasActiveFilters =
    filters.q ||
    filters.kind !== "all" ||
    filters.year !== "all" ||
    filters.colors.length ||
    filters.sizes.length ||
    filters.retro !== "all";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-3 sm:px-6 sm:py-4">
          <button
            onClick={() => { setActiveLeague(null); resetFilters(); scrollTop(); }}
            className="flex items-center gap-2 text-left sm:gap-3"
          >
            <img src={shirtLeagueLogo.url} alt="ShirtLeague" className="h-10 w-10 rounded-full ring-2 ring-primary/20 sm:h-12 sm:w-12" />
            <div className="flex flex-col leading-tight">
              <span className="font-display text-base font-black tracking-tight text-primary sm:text-xl">
                Shirt<span className="text-accent-2">League</span>
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:text-[10px]">
                Camisolas
              </span>
            </div>
          </button>
          <nav className="hidden items-center gap-2 md:flex">
            <a href={`https://wa.me/${WA_1}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-whatsapp px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110">
              <WhatsAppIcon /> 926 712 373
            </a>
            <a href={`https://wa.me/${WA_2}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-whatsapp px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110">
              <WhatsAppIcon /> 939 926 977
            </a>
            <a href={IG_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110">
              <InstagramIcon /> Instagram
            </a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 -z-10 bg-hero-glow opacity-90" />
        <div className="absolute inset-0 -z-10 bg-grid opacity-[0.15]" />
        <div className="mx-auto max-w-7xl px-4 py-10 text-center sm:px-6 sm:py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> ShirtLeague Camisolas
          </span>
          <h1 className="mt-4 font-display text-3xl font-black leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            Catálogo <span className="bg-gradient-to-r from-primary via-accent-2 to-primary bg-clip-text text-transparent">ShirtLeague</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
            Pesquisa abaixo as tuas equipas ou seleções favoritas.
          </p>

          {/* Search */}
          <div className="mx-auto mt-6 flex max-w-xl items-center gap-2 rounded-2xl border border-border bg-card/70 p-2 shadow-sm shadow-primary/5 backdrop-blur">
            <SearchIcon />
            <Input
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder="Pesquisa aqui a tua equipa ou Seleção"
              className="h-11 border-0 bg-transparent text-base placeholder:text-muted-foreground/70 focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>

          {/* Mobile contact */}
          <div className="mt-5 flex flex-wrap justify-center gap-2 md:hidden">
            <a href={`https://wa.me/${WA_1}`} className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp px-3 py-1.5 text-xs font-semibold text-white">
              <WhatsAppIcon /> 926 712 373
            </a>
            <a href={`https://wa.me/${WA_2}`} className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp px-3 py-1.5 text-xs font-semibold text-white">
              <WhatsAppIcon /> 939 926 977
            </a>
            <a href={IG_URL} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] px-3 py-1.5 text-xs font-semibold text-white">
              <InstagramIcon /> Instagram
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
            <Stat label="Ligas" value={String(catalog.length)} />
            <Stat label="Equipas" value={String(catalog.reduce((a, l) => a + l.teams.length, 0))} />
            <Stat label="Camisolas" value={String(totalJerseys)} />
          </div>
        </div>
      </section>

      {/* Active league breadcrumb */}
      {activeLeague && (
        <div className="border-b border-border/60 bg-primary/5">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="text-sm text-muted-foreground">
              <span className="text-foreground/60">A ver:</span>{" "}
              <span className="font-display font-black uppercase text-primary">
                {catalog.find((l) => l.id === activeLeague)?.name}
              </span>
            </div>
            <button
              onClick={() => { setActiveLeague(null); setPage(1); }}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary"
            >
              ← Ver todas as ligas
            </button>
          </div>
        </div>
      )}

      {/* Body */}
      <main className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Filters — mobile toggle */}
          <div className="lg:hidden">
            <button
              onClick={() => setShowFilters((s) => !s)}
              className="flex w-full items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold shadow-sm"
            >
              <span className="flex items-center gap-2">
                <FilterIcon /> Filtros{hasActiveFilters ? " (ativos)" : ""}
              </span>
              <span className="text-muted-foreground">{showFilters ? "−" : "+"}</span>
            </button>
          </div>

          <aside className={`${showFilters ? "block" : "hidden"} lg:sticky lg:top-24 lg:block lg:h-fit`}>
            <FiltersPanel
              filters={filters}
              updateFilter={updateFilter}
              toggle={toggleInList}
              onReset={resetFilters}
              hasActive={!!hasActiveFilters}
            />
          </aside>

          <section>
            {/* Results header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-muted-foreground">
                <span className="font-display text-lg font-black text-foreground">{allTeams.length}</span> equipas encontradas
                {totalPages > 1 && (
                  <>
                    {" "}· pág. <span className="font-semibold text-foreground">{currentPage}</span> de {totalPages}
                  </>
                )}
              </div>
            </div>

            {allTeams.length === 0 && (
              <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
                Nenhuma equipa encontrada. Tenta ajustar os filtros.
              </div>
            )}

            {/* Teams grouped by league */}
            <div className="space-y-10">
              {pagedByLeague.map(({ league, teams }) => (
                <section key={league.id}>
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b-2 border-primary/20 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-white text-2xl">
                        {LEAGUE_LOGOS[league.name] ? (
                          <img src={LEAGUE_LOGOS[league.name]} alt={league.name} className="h-full w-full object-contain p-1" />
                        ) : (
                          <span>{LEAGUE_EMOJI[league.name] ?? "⚽"}</span>
                        )}
                      </div>
                      <div>
                        <h2 className="font-display text-xl font-black uppercase tracking-tight sm:text-2xl">
                          {league.name}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{teams.length} equipas nesta página</span>
                          <span className="h-1 w-1 rounded-full bg-muted-foreground/50" />
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent-2/10 px-2 py-0.5 font-semibold text-accent-2">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-2" />
                            Catálogo em atualização
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {teams.map((team) => (
                      <TeamCard key={team.id + team.league} team={team} onOpen={setOpenTeam} />
                    ))}
                  </div>
                </section>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <Pagination
                total={totalPages}
                current={currentPage}
                onChange={(p) => { setPage(p); scrollTop(); }}
              />
            )}
          </section>
        </div>
      </main>

      {/* Footer with league selector */}
      <footer className="mt-12 border-t-4 border-primary bg-gradient-to-b from-card to-secondary">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="text-center">
            <h3 className="font-display text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
              Escolhe a tua <span className="text-primary">Liga</span>
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Seleciona uma liga para veres as equipas disponíveis
            </p>
          </div>

          <ul className="mx-auto mt-6 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {catalog.map((l) => {
              const active = activeLeague === l.id;
              return (
                <li key={l.id}>
                  <button
                    onClick={() => { setActiveLeague(l.id); setPage(1); scrollTop(); }}
                    className={`flex w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left text-xs font-semibold transition ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card hover:-translate-y-0.5 hover:border-primary hover:text-primary"
                    }`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
                      {LEAGUE_LOGOS[l.name] ? (
                        <img src={LEAGUE_LOGOS[l.name]} alt="" className="h-full w-full object-contain p-1" />
                      ) : (
                        <span className="text-base">{LEAGUE_EMOJI[l.name] ?? "⚽"}</span>
                      )}
                    </span>
                    <span className="min-w-0 truncate">{l.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-3">
              <img src={shirtLeagueLogo.url} alt="ShirtLeague" className="h-10 w-10 rounded-full ring-2 ring-primary/30" />
              <div>
                <div className="font-display text-base font-black text-primary">
                  Shirt<span className="text-accent-2">League</span> Camisolas
                </div>
                <div className="text-xs text-muted-foreground">Fonte: ShirtLeague Camisolas</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <a href={`https://wa.me/${WA_1}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp px-3 py-1.5 text-xs font-semibold text-white">
                <WhatsAppIcon /> 926 712 373
              </a>
              <a href={`https://wa.me/${WA_2}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp px-3 py-1.5 text-xs font-semibold text-white">
                <WhatsAppIcon /> 939 926 977
              </a>
              <a href={IG_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] px-3 py-1.5 text-xs font-semibold text-white">
                <InstagramIcon /> Instagram
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Team dialog */}
      <Dialog open={!!openTeam} onOpenChange={(o) => !o && setOpenTeam(null)}>
        <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-black uppercase tracking-tight">
              {openTeam?.name}
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              {openTeam?.league} · {openTeam?.albums.length} camisolas · Catálogo em atualização
            </p>
          </DialogHeader>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {openTeam?.albums.map((a) => (
              <figure key={a.id} className="group overflow-hidden rounded-xl border border-border bg-muted">
                <div className="aspect-square overflow-hidden bg-card">
                  <img
                    src={proxyImg(a.img)}
                    alt={a.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <figcaption className="px-2 py-2 text-[11px] leading-tight text-foreground/90">
                  {a.title}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t border-border pt-4">
            <span className="w-full text-center text-xs text-muted-foreground">
              Gostaste? Encomenda por WhatsApp ou Instagram:
            </span>
            <a href={`https://wa.me/${WA_1}?text=${encodeURIComponent(`Olá! Tenho interesse em: ${openTeam?.name}`)}`} target="_blank" rel="noopener noreferrer">
              <Button className="bg-whatsapp text-white hover:brightness-110"><WhatsAppIcon /> 926 712 373</Button>
            </a>
            <a href={`https://wa.me/${WA_2}?text=${encodeURIComponent(`Olá! Tenho interesse em: ${openTeam?.name}`)}`} target="_blank" rel="noopener noreferrer">
              <Button className="bg-whatsapp text-white hover:brightness-110"><WhatsAppIcon /> 939 926 977</Button>
            </a>
            <a href={IG_URL} target="_blank" rel="noopener noreferrer">
              <Button className="bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white hover:brightness-110"><InstagramIcon /> Instagram</Button>
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FiltersPanel({
  filters, updateFilter, toggle, onReset, hasActive,
}: {
  filters: Filters;
  updateFilter: <K extends keyof Filters>(k: K, v: Filters[K]) => void;
  toggle: (list: string[], v: string) => string[];
  onReset: () => void;
  hasActive: boolean;
}) {
  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h4 className="font-display text-sm font-black uppercase tracking-widest text-primary">Filtros</h4>
        {hasActive && (
          <button onClick={onReset} className="text-[11px] font-semibold text-muted-foreground hover:text-primary">
            Limpar
          </button>
        )}
      </div>

      <div>
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tipo</label>
        <div className="grid grid-cols-3 gap-1.5">
          {(["all", "club", "nation"] as const).map((k) => (
            <button
              key={k}
              onClick={() => updateFilter("kind", k)}
              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                filters.kind === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"
              }`}
            >
              {k === "all" ? "Todos" : k === "club" ? "Clubes" : "Seleções"}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ano / Temporada</label>
        <select
          value={filters.year}
          onChange={(e) => updateFilter("year", e.target.value)}
          className="w-full rounded-lg border border-border bg-background px-2 py-2 text-sm font-medium focus:border-primary focus:outline-none"
        >
          <option value="all">Todas</option>
          {ALL_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Retro</label>
        <div className="grid grid-cols-3 gap-1.5">
          {(["all", "yes", "no"] as const).map((r) => (
            <button
              key={r}
              onClick={() => updateFilter("retro", r)}
              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                filters.retro === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"
              }`}
            >
              {r === "all" ? "Todas" : r === "yes" ? "Só Retro" : "Atuais"}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tamanho</label>
        <div className="flex flex-wrap gap-1.5">
          {ALL_SIZES.map((s) => {
            const on = filters.sizes.includes(s);
            return (
              <button
                key={s}
                onClick={() => updateFilter("sizes", toggle(filters.sizes, s))}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Cor dominante</label>
        <div className="grid grid-cols-2 gap-1.5">
          {ALL_COLORS.map((c) => {
            const on = filters.colors.includes(c);
            return (
              <button
                key={c}
                onClick={() => updateFilter("colors", toggle(filters.colors, c))}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                  on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"
                }`}
              >
                <span className={`h-3 w-3 rounded-full border ${on ? "border-white" : "border-border"}`} style={{ backgroundColor: colorHex(c) }} />
                <span className="truncate">{c}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function colorHex(c: string) {
  return {
    Preto: "#111",
    Branco: "#fff",
    Vermelho: "#dc2626",
    Azul: "#2563eb",
    Verde: "#16a34a",
    Amarelo: "#eab308",
    "Cor-de-rosa": "#ec4899",
    Roxo: "#7c3aed",
    Laranja: "#f97316",
    Cinzento: "#6b7280",
  }[c] ?? "#999";
}

function Pagination({ total, current, onChange }: { total: number; current: number; onChange: (p: number) => void }) {
  // build window of pages
  const pages: (number | "…")[] = [];
  const push = (v: number | "…") => pages.push(v);
  const near = 1;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - near && i <= current + near)) push(i);
    else if (pages[pages.length - 1] !== "…") push("…");
  }

  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      <button
        onClick={() => onChange(Math.max(1, current - 1))}
        disabled={current === 1}
        className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:border-primary hover:text-primary"
      >
        ← Anterior
      </button>
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`e${i}`} className="px-2 text-sm text-muted-foreground">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`min-w-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              p === current
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary hover:text-primary"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button
        onClick={() => onChange(Math.min(total, current + 1))}
        disabled={current === total}
        className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:border-primary hover:text-primary"
      >
        Seguinte →
      </button>
    </nav>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="font-display text-lg font-black text-foreground">{value}</span>
      <span className="text-[11px] uppercase tracking-widest">{label}</span>
    </div>
  );
}

function TeamCard({ team, onOpen }: { team: Team; onOpen: (t: Team) => void }) {
  const cover = team.albums[0]?.img ? proxyImg(team.albums[0].img) : undefined;
  return (
    <button
      onClick={() => onOpen(team)}
      className="group relative overflow-hidden rounded-2xl border border-border bg-card text-left transition hover:-translate-y-0.5 hover:border-primary/50"
    >
      <div className="aspect-[4/5] overflow-hidden bg-muted">
        {cover && (
          <img
            src={cover}
            alt={team.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/85 via-background/10 to-transparent" />
      </div>
      <div className="absolute inset-x-0 bottom-0 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-black uppercase tracking-tight">{team.name}</div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              {team.albums.length} {team.albums.length === 1 ? "modelo" : "modelos"}
            </div>
          </div>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs text-primary-foreground transition group-hover:scale-110">
            →
          </span>
        </div>
      </div>
    </button>
  );
}

function SearchIcon() {
  return (
    <svg className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
function FilterIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  );
}
function WhatsAppIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.5 14.4c-.3-.1-1.8-.9-2-1s-.5-.1-.7.2c-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.4.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5s-.7-1.7-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2C6.5 2 2 6.5 2 12c0 1.9.5 3.6 1.4 5.1L2 22l5-1.3c1.5.8 3.2 1.3 5 1.3 5.5 0 10-4.5 10-10S17.5 2 12 2z" />
    </svg>
  );
}
function InstagramIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
