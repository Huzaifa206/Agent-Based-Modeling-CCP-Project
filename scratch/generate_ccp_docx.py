import json
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

with open("docs/report_data.json", "r", encoding="utf-8") as f:
    DATA = json.load(f)

SC = DATA["scenarios"]

doc = Document()

# Page setup (Letter, 0.72 in margins)
for section in doc.sections:
    section.page_width = Inches(8.5)
    section.page_height = Inches(11.0)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.72)
    section.left_margin = Inches(0.72)
    section.right_margin = Inches(0.72)
    section.different_first_page_header_footer = True

# Add centered page numbers to footer (pages 2+)
def add_page_number_to_run(run):
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls('w'))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls('w'))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls('w'))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls('w'))
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)
    run._r.append(fldChar3)

footer = doc.sections[0].footer
fp = footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
fr = fp.add_run()
fr.font.name = "Times New Roman"
fr.font.size = Pt(9)
add_page_number_to_run(fr)

# Base Normal style
normal = doc.styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(10.5)
normal.paragraph_format.line_spacing = 1.2
normal.paragraph_format.space_after = Pt(6)

def add_heading_1(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(5)
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = RGBColor(0x11, 0x18, 0x27)
    return p

def add_heading_2(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(9)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
    return p

def add_body(text, align=WD_ALIGN_PARAGRAPH.JUSTIFY):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.22
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(10)
    return p

def add_bullet(lead, text):
    p = doc.add_paragraph(style="List Bullet")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_after = Pt(3)
    r1 = p.add_run(lead)
    r1.font.name = "Times New Roman"
    r1.font.size = Pt(10)
    r1.font.bold = True
    r2 = p.add_run(text)
    r2.font.name = "Times New Roman"
    r2.font.size = Pt(10)
    return p

def add_caption(text, is_table=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(7 if is_table else 3)
    p.paragraph_format.space_after = Pt(3 if is_table else 8)
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(9 if is_table else 8.5)
    r.font.bold = True
    r.font.italic = not is_table
    return p

def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def add_styled_table(rows, col_widths_in):
    t = doc.add_table(rows=len(rows), cols=len(rows[0]))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.style = "Table Grid"
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            cell = t.cell(i, j)
            cell.width = Inches(col_widths_in[j])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if i == 0 else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            r = p.add_run(str(val))
            r.font.name = "Times New Roman"
            r.font.size = Pt(8.5)
            if i == 0:
                r.font.bold = True
                set_cell_shading(cell, "D9D9D9")
    return t

def add_figure(path, width_in, caption):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(path, width=Inches(width_in))
    add_caption(caption, is_table=False)

# ================= COVER PAGE =================
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(55)
p.paragraph_format.space_after = Pt(8)
r = p.add_run("CCP REPORT")
r.font.name = "Times New Roman"
r.font.size = Pt(22)
r.font.bold = True

for line, sz, bold, italic, sp in [
    ("Fall 2026", 12, True, False, 4),
    ("Agent-Based Modeling (ABM)", 11, False, True, 2),
    ("Complex Computing Problem", 11, False, True, 42),
    ("PROJECT TITLE: GEOSIM-ABM — A MULTI-LAYER AGENT-BASED MODEL OF\nGLOBAL GEOPOLITICAL DYNAMICS, ECONOMIC INTERDEPENDENCE,\nAND ADAPTIVE STABILIZATION", 12.5, True, False, 18),
    ("BS(AI)-5A", 11, True, False, 10),
    ("Submitted by", 10.5, False, True, 8),
]:
    cp = doc.add_paragraph()
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_after = Pt(sp)
    cr = cp.add_run(line)
    cr.font.name = "Times New Roman"
    cr.font.size = Pt(sz)
    cr.font.bold = bold
    cr.font.italic = italic

add_styled_table([
    ["Name", "Enrollment"],
    ["Hunain Ahmed", "02-136242-009"],
    ["Haroon Rashid", "02-136242-042"],
    ["Huzaifa Ahmed Siddiqui", "02-136242-045"],
], [3.1, 2.2])

sp_after = doc.add_paragraph()
sp_after.paragraph_format.space_before = Pt(65)
sp_after.alignment = WD_ALIGN_PARAGRAPH.CENTER
sr = sp_after.add_run("Submitted to:")
sr.font.name = "Times New Roman"
sr.font.size = Pt(10.5)

for line, sz, bold, italic, sp in [
    ("Department of Computer Science", 11, True, False, 10),
    ("BAHRIA UNIVERSITY KARACHI CAMPUS", 12.5, True, False, 4),
    ("Department of Computer Science\nArtificial Intelligence", 10.5, False, True, 4),
]:
    cp = doc.add_paragraph()
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_after = Pt(sp)
    cr = cp.add_run(line)
    cr.font.name = "Times New Roman"
    cr.font.size = Pt(sz)
    cr.font.bold = bold
    cr.font.italic = italic

doc.add_page_break()

# ================= ACKNOWLEDGEMENT =================
add_heading_1("ACKNOWLEDGEMENT")
add_body(
    "We are deeply grateful to Sir Imran and the Department of Computer Science at Bahria University Karachi Campus for their guidance throughout this Agent-Based Modeling Complex Computing Problem (CCP). "
    "Upgrading GEOSIM into GeoSim-ABM—a 26-nation, 6-commodity geopolitical trade, maritime routing, climate, and diplomatic simulation platform—required integrating multi-agent utility theory, weighted Dijkstra graph routing, elastic commodity clearing, and interactive 3D WebGL visualization."
)
add_body(
    "A central methodological requirement was ensuring that every macro-economic shock, maritime detour, pipeline saturation, reserve drawdown, and diplomatic escalation emerges endogenously from local agent rules rather than scripted outcomes. "
    "Enforcing bit-level determinism over 500 simulated ticks using a pure TypeScript xoshiro128** generator—while preserving the approved prototype architecture—reinforced the value of rigorous ODD documentation, invariant testing, and reproducible Monte Carlo sensitivity sweeps."
)
doc.add_page_break()

# ================= TABLE OF CONTENTS =================
add_heading_1("TABLE OF CONTENT")
toc_rows = [
    ("ABSTRACT", "4"),
    ("1. INTRODUCTION AND PROBLEM STATEMENT", "5"),
    ("    1.1 Introduction", "5"),
    ("    1.2 Problem Statement and Motivation", "5"),
    ("    1.3 Objectives", "6"),
    ("2. LITERATURE REVIEW", "6"),
    ("    2.1 Related Agent-Based and Geopolitical Modeling Work", "6"),
    ("    2.2 Method Followed and Research Gaps", "7"),
    ("3. METHODOLOGY, TECH STACK, AND SIMULATION DESIGN", "7"),
    ("    3.1 Tech Stack and Multi-Layer System Architecture", "7"),
    ("    3.2 Entities, Agent Taxonomy, and ODD Protocol", "8"),
    ("    3.3 Mathematical Formulation and Food–Energy–Tech Nexus", "9"),
    ("    3.4 Engineering Problems and Modeling Hurdles", "10"),
    ("4. SIMULATION BEHAVIORS, EXPERIMENTAL RESULTS, AND DISCUSSION", "11"),
    ("    4.1 Research Scenarios (S1–S6) and Emergent Readings", "11"),
    ("    4.2 Price, Freight Contagion, Stability, and Bypass Dynamics", "12"),
    ("    4.3 Parameter Sensitivity Sweep and Historical Validation", "13"),
    ("    4.4 Verification, Determinism, and Performance Evaluation", "14"),
    ("5. CONCLUSION AND FUTURE ENHANCEMENT", "14"),
    ("6. REFERENCES", "15"),
]
toc_t = doc.add_table(rows=len(toc_rows), cols=2)
toc_t.alignment = WD_TABLE_ALIGNMENT.CENTER
for i, (title, pg) in enumerate(toc_rows):
    c0, c1 = toc_t.cell(i, 0), toc_t.cell(i, 1)
    c0.width, c1.width = Inches(6.0), Inches(0.8)
    p0 = c0.paragraphs[0]
    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r0 = p0.add_run(title)
    r1 = p1.add_run(pg)
    for r in (r0, r1):
        r.font.name = "Times New Roman"
        r.font.size = Pt(10)
        if not title.startswith("    "):
            r.font.bold = True
doc.add_page_break()

# ================= ABSTRACT =================
add_heading_1("ABSTRACT")
add_body(
    "Global energy, food, and semiconductor supply chains depend heavily on a small number of maritime chokepoints, including the Strait of Hormuz, Bab el-Mandeb, the Suez Canal, the Strait of Malacca, the Panama Canal, and the Turkish Straits. When a chokepoint is disrupted, a climate drought hits a major breadbasket, or bilateral sanctions are imposed, impacts cascade nonlinearly across shipping routes, war-risk insurance premiums, commodity prices, strategic stockpiles, domestic unrest, and diplomacy."
)
add_body(
    "This report presents GeoSim-ABM, an upgraded research-grade, deterministic Agent-Based Model (ABM) of global geopolitical dynamics, economic interdependence, and adaptive stabilization. Built upon the existing pure TypeScript simulation core executed off-thread via Web Workers and visualized on a React + Three.js Natural Earth 3D globe, GeoSim-ABM scales from 12 to 26 sovereign nation agents, 15 maritime chokepoints (including Sunda and Lombok Strait alternatives), 2 overland pipeline bypasses, and 6 coupled commodities (crude oil, LNG, grain, natural gas, fertilizer, and semiconductors) coupled through a Food–Energy–Tech nexus. Weighted Dijkstra pathfinding dynamically reroutes vessels around closed straits, while an OPS intelligence panel exposes live vessel, aircraft, naval task force, and port authority agents alongside manual interventions and CSV/JSON research exports."
)
s2_peak = max(p["crude"] for p in SC["s2_demand_surge"]["series"])
s4_peak = max(p["crude"] for p in SC["s4_multi_chokepoint"]["series"])
s4_fr = max(p["freight"] for p in SC["s4_multi_chokepoint"]["series"])
s5_peak = max(p["crude"] for p in SC["s5_adaptive_resilience"]["series"])
add_body(
    f"Across six 24-week controlled scenarios (S1–S6), the model produces clear emergent differentiation: under S2 Global Demand Surge, crude rises to ${s2_peak:.2f}/bbl; under S4 Multi-Chokepoint Crisis (Hormuz closed + Bab el-Mandeb restricted), crude peaks at ${s4_peak:.2f}/bbl, the global freight contagion index jumps to {s4_fr:.1f} (base 100), and Gulf pipeline bypasses saturate at 6,200 kt/week. Under S5 Adaptive Resilience (phased reopening and mediation), peak crude stress is contained to ${s5_peak:.2f}/bbl. An 18-run Monte Carlo sensitivity sweep confirms monotonic inverse demand-elasticity scaling, and all 7 automated Vitest suites (18/18 tests, including 500-tick bit-level determinism) and the production Vite build pass cleanly."
)
doc.add_page_break()

# ================= SECTION 1 =================
add_heading_1("1. INTRODUCTION AND PROBLEM STATEMENT")
add_heading_2("1.1 Introduction")
add_body(
    "Modern international trade operates as a tightly coupled complex adaptive system carrying over 80% of global merchandise trade volume by sea. Strategic commodities—crude oil, LNG, natural gas, fertilizer, wheat/grain, and semiconductors—traverse narrow geographic chokepoints where localized disruptions rapidly propagate across interconnected markets. GeoSim-ABM models these interactions from the bottom up using autonomous sovereign nations, dynamic maritime routing, environmental shocks, and bounded-rational diplomatic decision rules."
)
add_caption("Table 1: How GeoSim-ABM Meets ABM Complex Computing Problem Attributes", is_table=True)
add_styled_table([
    ["Attribute", "Required Standard", "How GeoSim-ABM Meets It"],
    ["Depth of analysis", "Multi-agent systemic thinking with non-obvious emergent dynamics.", "Couples weighted maritime Dijkstra routing, 6-commodity Food–Energy–Tech nexus, climate shocks, war-risk insurance, stockpiles, and 9-state diplomacy."],
    ["Depth of knowledge", "Formal ABM methodology, empirical parameterization, and validation.", "Follows the ODD protocol, uses Head & Mayer gravity priors, Caldara et al. / Roberts & Schlenker elasticities, and historical stylized-fact checks."],
    ["Level of problem", "Beyond single-grid textbook ABM simulations.", "Pure TypeScript simulation core, off-thread Web Worker, Three.js Natural Earth 3D globe, live OPS intervention panel, and 18-test verification suite."],
], [1.45, 2.15, 3.4])

add_heading_2("1.2 Problem Statement and Motivation")
add_body(
    "Conventional static equilibrium models evaluate geopolitical shocks as instantaneous comparative-static shifts, ignoring weekly operational friction such as Cape of Good Hope detours, vessel-day absorption, sticky long-term LNG contracts, agricultural droughts, and populist export restrictions. Conversely, pure network-flow optimizers assume centralized coordination and omit bilateral trust, sanctions leakage, and diplomatic escalation. GeoSim-ABM addresses how autonomous geopolitical actors, economic interdependencies, geographic constraints, environmental shocks, and strategic decisions interact to produce cooperation, economic instability, conflict escalation, and systemic resilience."
)
add_heading_2("1.3 Objectives")
add_bullet("Multi-Layer Spatial & 26-Nation Scale: ", "Expand from 12 to 26 interdependent nations with Natural Earth vector geography, 15 chokepoints (including Sunda/Lombok bypasses), and overland pipelines.")
add_bullet("6-Commodity Food–Energy–Tech Nexus: ", "Couple crude oil, LNG, grain, natural gas, fertilizer, and semiconductors so supply shocks cascade across sectors.")
add_bullet("Dynamic Routing, Climate & Diplomacy: ", "Implement weighted Dijkstra maritime pathfinding, stochastic drought/flood events, a 9-state geopolitical machine, and FIPA-style diplomatic messaging.")
add_bullet("Rigorous Evaluation & UI Preservation: ", "Deliver six controlled scenarios (S1–S6), 18-run sensitivity sweeps, 500-tick determinism tests, and integrated OPS controls inside the approved UI.")

# ================= SECTION 2 =================
add_heading_1("2. LITERATURE REVIEW")
add_heading_2("2.1 Related Agent-Based and Geopolitical Modeling Work")
add_body(
    "Foundational ABM frameworks established by Epstein and Axtell [1] demonstrated that complex macro-level economic and conflict phenomena emerge from local agent interaction rules. Cederman [2] extended this generative paradigm directly to international relations, modeling state actors, alliances, and geopolitical rivalries. In maritime supply-chain resilience, Meza et al. [3] applied agent-based modeling to LNG chokepoint disruptions (Suez, Panama, Malacca), while Qu et al. [4] quantified nonlinear cascading losses from dynamic maritime blockages such as the 2021 Suez Canal obstruction."
)
add_body(
    "Empirical trade baselines in GeoSim-ABM rely on Head and Mayer’s [5] structural gravity framework (GDP, distance, contiguity, FTA, and common language coefficients). Short-run price clearing elasticities are anchored in Caldara, Cavallo, and Iacoviello [6] for crude oil (demand elasticity −0.07, supply elasticity 0.05) and Roberts and Schlenker [7] for storable grain commodities (demand elasticity −0.14, supply elasticity 0.03). Rationalist conflict framing draws conceptually from Fearon [8], while ODD documentation adheres to Grimm et al. [9]."
)
add_heading_2("2.2 Method Followed and Research Gaps")
add_body(
    "GeoSim-ABM preserves a strict architectural separation between its deterministic simulation kernel and its interactive 3D presentation layer. Key gaps addressed include: (1) coupling physical maritime detours with endogenous diplomatic escalation and 9-state geopolitical classification; (2) modeling sticky long-term contracts alongside third-country sanction leakage; (3) coupling natural gas, fertilizer, grain, and semiconductors in one Food–Energy–Tech nexus; and (4) maintaining full causal event traceability."
)

# ================= SECTION 3 =================
add_heading_1("3. METHODOLOGY, TECH STACK, AND SIMULATION DESIGN")
add_heading_2("3.1 Tech Stack and Multi-Layer System Architecture")
add_body(
    "Preserving the existing prototype stack guarantees continuity and zero unnecessary migration overhead. Because sim/, trade/, and data/ contain zero DOM or WebGL imports, the exact same engine runs in Node.js (Vitest and CLI sweeps) and inside the browser Web Worker."
)
add_caption("Table 2: GeoSim-ABM Technology Stack and Architectural Layers", is_table=True)
add_styled_table([
    ["Layer", "Technologies Used", "Role in GeoSim-ABM"],
    ["Simulation & Trade Core", "TypeScript 5.7 (strict), Zod 3.24, custom xoshiro128** RNG", "Deterministic weekly tick engine, 6-commodity logit solver, Dijkstra maritime graph, climate/diplomacy subsystems."],
    ["Concurrency & State", "Web Workers (sim.worker.ts), Zustand 5.1", "Off-thread simulation execution; immutable SimSnapshot updates; INTERVENE & RESET commands."],
    ["3D Globe & Spatial", "Three.js 0.187, d3-geo 3.1, world-atlas 2.0, topojson-client", "Equirectangular Natural Earth canvas, 3D borders, instanced sprite atlas (3,000 agents), 4-tier semantic zoom."],
    ["Analytics & OPS UI", "React 19.3, custom SVG charts, Web Audio API", "Trade Sankey/Matrix, Dyad Network, expanded Country Dossier, OPS tab (agents, interventions, CSV/JSON export)."],
    ["Testing & Build", "Vite 7.0, Vitest 3.2, Playwright 1.65, Sharp / Resvg", "7 test suites (18/18 passed), 500-tick determinism, scientific invariant suite, production bundle."],
], [1.55, 2.25, 3.2])

add_figure("docs/figures/fig1_architecture.png", 6.85, "Figure 1: GeoSim-ABM Multi-Layer System Architecture and Deterministic Data Flow.")

add_heading_2("3.2 Entities, Agent Taxonomy, and ODD Protocol")
add_body(
    "Time advances in discrete weekly ticks (1 tick = 1 simulated week; 52 ticks/year). Internal commodity flows use standardized weekly metric kilotons (kt/week), while market indices convert to familiar units ($/bbl for crude, $/MMBtu for LNG/natural gas, $/t for grain/fertilizer, and base-100 index for semiconductors). Table 3 summarizes the implemented entity and agent classes."
)
add_caption("Table 3: Implemented Agent & Entity Taxonomy in GeoSim-ABM", is_table=True)
add_styled_table([
    ["Agent / Entity Class", "Scale", "Key State Attributes & Autonomous Behaviors"],
    ["Sovereign Nation (CountryState)", "26 nations", "Capital, GDP/growth, debt/GDP, FX, inflation, unrest, approval, war exhaustion, military readiness/mobilization, 6-commodity reserves, 8 archetypes with dynamic adaptation."],
    ["Cargo Vessel (VesselAgent)", "Up to 48 live", "Derived from top bilateral flows; Dijkstra waypoints, cargoKt, capacityKt, ETA, riskExposure, status (en_route / rerouted / delayed / arrived)."],
    ["Aircraft (AircraftAgent)", "Up to 8 live", "High-value semiconductor air-freight corridors tracking origin, target, progress, and active/returning status."],
    ["Naval Task Force", "Per chokepoint", "Deployed at strategic/disrupted chokepoints; mission (patrol / escort / deterrence / blockade) and live readiness."],
    ["Port Authority", "10 major ports", "Ras Tanura, Fujairah, Singapore, Shanghai, Rotterdam, Houston, Yokohama, Busan, Mumbai, Port Said; congestionIndex from live flow throughput."],
    ["Diplomatic Message Bus", "Rolling queue", "Structured records: TRADE_PROPOSAL, SANCTION_NOTICE, DIPLOMATIC_PROPOSAL, SECURITY_WARNING, ULTIMATUM, CEASEFIRE_PROPOSAL, TREATY_OFFER."],
    ["Chokepoints & Bypasses", "15 + 2 pipelines", "Includes Hormuz, Bab el-Mandeb, Suez, Malacca, Panama, Turkish Straits, Cape of Good Hope, Sunda, Lombok; Saudi Petroline & UAE ADCOP."],
    ["Climate / Environment", "Dynamic events", "Drought, flooding, extreme weather, water shortage, and infrastructure disruption impacting grain output and chokepoint capacity."],
], [1.65, 0.95, 4.4])

add_figure("docs/figures/fig2_pipeline_escalation.png", 6.85, "Figure 2: Per-Tick Sequential Execution Pipeline (Left) and 9-State Geopolitical Escalation Machine (Right).")

add_heading_2("3.3 Mathematical Formulation and Food–Energy–Tech Nexus")
add_body(
    "Bilateral Trade Allocation (Multinomial Logit): For importer i, commodity c, and exporter j over candidate route r, landed cost is C_ijr,c = P_c + freight_r,c + insurance_r,c + tariff_ij,c + riskPremium_ij. Spot demand share is allocated proportional to F_ij,c · exp(−β_c C_ijr,c), where F_ij,c is the structural gravity prior, capped by exporter surplus and chokepoint capacity over up to 15 iterations."
)
add_body(
    "Weighted Maritime Routing (Dijkstra): Closed chokepoints (cap_p ≤ 0.01) are impassable (infinite edge cost). Open edges weigh base fuel cost plus 38·risk_p + 28·(1 − cap_p) + 18·congestion_p, causing automatic rerouting via the Cape of Good Hope, Sunda Strait, or Lombok Strait when primary straits face restrictions or closure."
)
add_body(
    "Elastic Commodity Pricing & Nexus Coupling: Equilibrium prices clear weekly via P*_c = P^ref_c · [1 + scarcity / max(0.05, |ε_d| + ε_s) + logisticsSurcharge], damped by weekly inertia and bounded within [0.3·P^ref, 4.5·P^ref]. Cross-sector coupling links natural gas price shocks to fertilizer production, fertilizer shortfalls to grain yields, grain prices and import shares to food affordability and social unrest, and semiconductor shortfalls to industrial capacity and defense readiness."
)

add_heading_2("3.4 Engineering Problems and Modeling Hurdles")
add_bullet("500-Tick Determinism Performance Bottleneck: ", "The initial prototype called structuredClone inside every tick of run(), causing the 500-tick determinism test to time out (>5,000 ms). Introducing stepInternal() reduced execution overhead and restored clean test passage (6.08 s for two independent 500-tick runs).")
add_bullet("Duplicate Nation Record Detection: ", "Expanding from 12 to 26 nations initially duplicated QAT while omitting GBR; our automated 26-nation invariant test immediately caught the mismatch (25 vs. 26) and enabled an exact fix.")
add_bullet("Spherical Triangulation & Route Geometry: ", "Projecting Natural Earth 110m data onto a 2048×1024 dynamic equirectangular CanvasTexture with 3D border segments eliminated spherical chord-sinking artifacts while keeping vessel routes over realistic maritime corridors.")
add_bullet("Bounded Economic Invariants: ", "Explicit price clamping and non-negative inventory guards prevent division-by-zero blowups or impossible stockpiles during compounding multi-chokepoint and drought crises.")

doc.add_page_break()

# ================= SECTION 4 =================
add_heading_1("4. SIMULATION BEHAVIORS, EXPERIMENTAL RESULTS, AND DISCUSSION")
add_heading_2("4.1 Research Scenarios (S1–S6) and Emergent Readings")
add_body(
    "All six research scenarios were executed headlessly for 24 simulated weeks across 26 unique sovereign nations and 6 coupled commodities using deterministic seeds. Table 4 summarizes the exact empirical readings extracted from docs/report_data.json."
)
t4_rows = [["Scenario", "Seed", "Crude Start→Peak ($/bbl)", "LNG Peak ($/MMBtu)", "Grain Peak ($/t)", "Freight Peak", "Min Stab. End", "Bypass (kt/wk)", "Drawdowns / Diplo."]]
for sid in ["s1_baseline", "s2_demand_surge", "s3_climate_crisis", "s4_multi_chokepoint", "s5_adaptive_resilience", "s6_friendshoring"]:
    s = SC[sid]
    ser = s["series"]
    t4_rows.append([
        s["name"],
        str(s["seed"]),
        f"{ser[0]['crude']:.2f}→{max(p['crude'] for p in ser):.2f}",
        f"{max(p['lng'] for p in ser):.2f}",
        f"{max(p['grain'] for p in ser):.1f}",
        f"{max(p['freight'] for p in ser):.1f}",
        f"{ser[-1]['minStability']:.1f}",
        f"{max(p['bypassKt'] for p in ser):,}",
        f"{s['drawdownEvents']} / {s['diploEvents']}",
    ])
add_caption("Table 4: 24-Tick Headless Simulation Readings Across Research Scenarios S1–S6 (26 Nations)", is_table=True)
add_styled_table(t4_rows, [1.38, 0.45, 0.96, 0.68, 0.66, 0.56, 0.58, 0.66, 0.77])

add_heading_2("4.2 Price, Freight Contagion, Stability, and Bypass Dynamics")
add_body(
    "Figure 3 demonstrates distinct emergent regimes across S1–S6. In S2 (Demand Surge), simultaneous global demand increases (+18% crude, +20% LNG, +25% semiconductors) trigger acute scarcity clearing across all markets without requiring any military blockade. In S4 (Multi-Chokepoint Crisis), closing Hormuz and restricting Bab el-Mandeb spikes both crude prices and the global freight contagion index as vessels absorb extra vessel-days detouring around the Cape of Good Hope. By contrast, S5 (Adaptive Resilience) demonstrates substantial stabilization when phased reopening and diplomatic easing replace prolonged closure."
)
add_figure("docs/figures/fig3_prices_freight.png", 6.85, "Figure 3: Crude Oil Price Index (Left) and Global Freight Contagion Index (Right) Across S1–S6 (24 Weeks).")
add_figure("docs/figures/fig4_stability_bypass.png", 6.85, "Figure 4: Minimum Country Stability Index (Left) and Pipeline Bypass Utilization (Right) Across S1–S6.")
add_figure("docs/figures/fig6_nexus_6commodities.png", 6.75, "Figure 5: 6-Commodity Food–Energy–Tech Nexus — Peak Price as % of Initial Baseline Across Key Scenarios.")

add_heading_2("4.3 Parameter Sensitivity Sweep and Historical Validation")
add_body(
    "An 18-run Monte Carlo parameter sweep was executed on S4 Multi-Chokepoint Crisis (16 ticks; seeds 101, 202, 303; crude demand elasticity eps_D ∈ {−0.05, −0.07, −0.11}; trade logit sensitivity β ∈ {0.008, 0.012}). Figure 6 confirms monotonic inverse elasticity sensitivity: more inelastic demand consistently yields higher peak crude prices regardless of random seed."
)
add_figure("docs/figures/fig5_sensitivity.png", 6.45, "Figure 6: S4 Multi-Chokepoint Sensitivity Sweep — Mean Peak Crude Price ($/bbl) Across Elasticities and Logit Beta.")

add_caption("Table 5: Qualitative Stylized-Fact Validation Against Historical Disruptions", is_table=True)
add_styled_table([
    ["Historical Episode", "Observed Real-World Signature", "GeoSim-ABM Emergent Response", "Model Limitation"],
    ["2021 Ever Given (Suez)", "6-day blockage; Cape detours (+6k–9k km); freight surge.", "Dijkstra reroutes via Cape of Good Hope; freight index jumps sharply.", "Weekly tick smooths sub-week canal queue spikes."],
    ["2022 Black Sea Grain", "~10–12% wheat export shock; food-importer inflation.", "S3 drought/disruption elevates grain & pressures food affordability.", "No futures speculation or port-level silo damage."],
    ["2023–24 Red Sea Crisis", "Bab el-Mandeb diversions; higher war-risk insurance.", "S4 raises freight index & insurance premium; saturates pipelines.", "No kinetic missile interception geometry yet."],
], [1.3, 1.85, 2.0, 1.85])

add_heading_2("4.4 Verification, Determinism, and Performance Evaluation")
add_body(
    "All automated checks pass cleanly after the research-grade upgrade: TypeScript strict mode (0 errors), Vitest (7/7 files, 18/18 tests passed in 10.35 s), and Vite production build (97 modules transformed in 9.42 s). Table 6 summarizes the verified test suites."
)
add_caption("Table 6: Automated Verification & Test Suite Results", is_table=True)
add_styled_table([
    ["Test File", "Tests", "Duration", "Key Verified Property"],
    ["tests/rng.test.ts", "3", "57 ms", "xoshiro128** statistical quality & deterministic seeding."],
    ["tests/atlas.test.ts", "3", "107 ms", "Sprite atlas manifest & PNG integrity."],
    ["tests/trade.test.ts", "3", "812 ms", "Pipeline bypass activation & third-country sanction leakage."],
    ["tests/m2_contagion.test.ts", "2", "1,219 ms", "Freight, war-risk insurance, elastic price, and causal log propagation."],
    ["tests/sweep.test.ts", "1", "1,548 ms", "Multi-seed parameter sweep & valid CSV output generation."],
    ["tests/invariants.test.ts", "4", "5,313 ms", "Non-negative stocks, bounded trust/prices, Dijkstra Cape reroute, interventions, S1–S6 (26 nations)."],
    ["tests/determinism.test.ts", "2", "6,274 ms", "Bit-identical snapshots & event logs over 500 simulated ticks."],
], [1.7, 0.55, 0.8, 3.95])

# ================= SECTION 5 =================
add_heading_1("5. CONCLUSION AND FUTURE ENHANCEMENT")
add_body(
    "GeoSim-ABM successfully transforms the existing 12-nation prototype into a 26-nation, 6-commodity, research-grade geopolitical Agent-Based Modeling platform while preserving its approved UI identity, Web Worker concurrency, and deterministic TypeScript architecture. By coupling weighted Dijkstra maritime routing, climate/environmental shocks, the Food–Energy–Tech nexus, 9-state geopolitical classification, diplomatic messaging, live agent snapshots, and an integrated OPS intervention panel, the system provides a reproducible testbed for studying how localized disruptions cascade into global systemic risk—and how adaptive resilience dampens them."
)
add_heading_2("Planned Future Enhancements")
add_bullet("Global Scaling (60–195 Nations): ", "Load full external CEPII BACI bilateral trade matrices and benchmark wall-clock ms/tick and RAM usage at N = 60, 120, and 195.")
add_bullet("Kinetic & Cyber Warfare Sub-Modules: ", "Add ballistic/cruise infrastructure damage, air-defense interceptor chip depletion, and port cyber-outage timers.")
add_bullet("Sub-Week Resolution & Multi-Seed UI Lab: ", "Support sub-week ticks for acute canal blockages and run N = 30 Monte Carlo replications directly inside the browser dashboard.")

# ================= SECTION 6 =================
add_heading_1("6. REFERENCES")
refs = [
    "[1] J. M. Epstein and R. Axtell, Growing Artificial Societies: Social Science from the Bottom Up. Cambridge, MA: MIT Press / Brookings Institution, 1996.",
    "[2] L.-E. Cederman, Emergent Actors in World Politics: How States and Nations Develop and Dissolve. Princeton, NJ: Princeton University Press, 1997.",
    "[3] A. Meza, I. Ari, M. Al Sada, and M. Koc, \"Disruption of maritime trade chokepoints and the global LNG trade: An agent-based modeling approach,\" Maritime Transport Research, vol. 3, p. 100071, 2022.",
    "[4] S. Qu et al., \"Modeling the dynamic impacts of maritime network blockage on global supply chains,\" The Innovation, vol. 5, no. 4, p. 100646, 2024.",
    "[5] K. Head and T. Mayer, \"Gravity equations: Workhorse, toolkit, and cookbook,\" in Handbook of International Economics, vol. 4, Elsevier, 2014, pp. 131–195.",
    "[6] D. Caldara, M. Cavallo, and M. Iacoviello, \"Oil price elasticities and oil price fluctuations,\" Journal of Monetary Economics, vol. 103, pp. 1–20, 2019.",
    "[7] M. J. Roberts and W. Schlenker, \"Identifying supply and demand elasticities of agricultural commodities: Implications for the US ethanol mandate,\" American Economic Review, vol. 103, no. 6, pp. 2265–2295, 2013.",
    "[8] J. D. Fearon, \"Rationalist explanations for war,\" International Organization, vol. 49, no. 3, pp. 379–414, 1995.",
    "[9] V. Grimm et al., \"The ODD protocol for describing agent-based and other simulation models: A second update,\" JASSS, vol. 23, no. 2, 2020.",
]
for ref in refs:
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.28)
    p.paragraph_format.first_line_indent = Inches(-0.28)
    p.paragraph_format.space_after = Pt(4)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run(ref)
    r.font.name = "Times New Roman"
    r.font.size = Pt(9.2)

doc.save("docs/GeoSim_ABM_CCP_Report.docx")
print("Word report generated: docs/GeoSim_ABM_CCP_Report.docx")
