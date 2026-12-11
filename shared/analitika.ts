// Periodi za filter na analitici, zajednički za frontend i backend (isti princip kao shared/narudzba.ts).
// Period se računa unazad od zadnjeg datuma u podacima ("danas"), isto kao narudžbe koje stoje.
export const PERIODI = ["30d", "3m", "12m", "sve"] as const;
export type Period = (typeof PERIODI)[number];

// Kako period piše na dugmetu.
export const PERIOD_NAZIV: Record<Period, string> = {
    "30d": "30 dana",
    "3m": "3 mjeseca",
    "12m": "12 mjeseci",
    sve: "Sve",
};

// Period kao interval u SQL-u (npr. "3 months"). null = bez ograničenja, svi podaci.
export const PERIOD_INTERVAL: Record<Period, string | null> = {
    "30d": "30 days",
    "3m": "3 months",
    "12m": "12 months",
    sve: null,
};