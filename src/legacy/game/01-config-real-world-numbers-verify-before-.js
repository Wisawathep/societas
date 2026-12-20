// ---------- config: real-world numbers (verify before trusting) ----------
const CFG=ENGINE.CFG;                // ตัวเลขจริงอยู่ที่ src/content/legacy/CFG.json (engine)
const bidBond=ENGINE.bidBond;
const cit=ENGINE.cit;
// SME tax rates for the latest closed year (review logic.md M5).
const smeY=()=>{const Y=(S.years||[]).slice(-1)[0];return ENGINE.smeFor(S,Y?Y.rev:S.fin.rev)};

