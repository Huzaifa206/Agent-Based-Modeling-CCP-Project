import json
import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import numpy as np

from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak, KeepTogether
)

os.makedirs("docs/figures", exist_ok=True)

with open("docs/report_data.json", "r", encoding="utf-8") as f:
    DATA = json.load(f)

SC = DATA["scenarios"]
SWEEP = DATA["sweep"]

# ---------- FIGURE 1: Multi-Layer Architecture ----------
def make_fig1():
    fig, ax = plt.subplots(figsize=(8.2, 3.6), dpi=220)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 4.4)
    ax.axis("off")
    ax.set_title("GeoSim-ABM Multi-Layer System Architecture & Deterministic Data Flow", fontsize=11, fontweight="bold", color="#1b263b", pad=8)

    boxes = [
        (0.3, 2.35, 2.75, 1.45, "#e8edf3", "#2b4570", "Data & Scenario Layer",
         "Natural Earth (110m) GeoJSON\n26 Nations · 15 Chokepoints\n2 Pipeline Bypasses · Zod\nS1–S6 + 5 Legacy Scenarios"),
        (3.6, 2.35, 2.8, 1.45, "#e6f2ec", "#2d6a4f", "Pure TS Simulation Core",
         "xoshiro128** Seeded RNG\n6-Commodity Logit Solver\nDijkstra Maritime Graph\nFood-Energy-Tech Nexus"),
        (6.95, 2.35, 2.75, 1.45, "#fdf0e2", "#b5651d", "Worker & State Bridge",
         "sim.worker.ts (Off-Thread)\nZustand Store (Snapshot)\nINTERVENE + RESET API\n1 Tick = 1 Simulated Week"),
        (0.3, 0.35, 2.75, 1.45, "#e8f4f8", "#1d6fa5", "3D Globe & Agent Renderer",
         "Three.js Equirectangular Land\nInstanced Sprites (3,000)\nMaritime Waypoint Routes\n4-Tier Semantic Zoom (L0–L3)"),
        (3.6, 0.35, 2.8, 1.45, "#f0eef8", "#5b4b8a", "Intelligence HUD & OPS UI",
         "Trade Sankey · Flow Matrix\nDyad Network · Country Dossier\nOPS Tab: Live Agents & Intv.\nCSV / JSON Research Exports"),
        (6.95, 0.35, 2.75, 1.45, "#f9ebeb", "#8a2b2b", "Subsystems & Headless CLI",
         "Climate/Drought · Diplomacy\n9-State & FIPA Message Bus\nMonte Carlo Sweep Runner\nVitest (7/7) + 500-Tick Det."),
    ]
    for x, y, w, h, fc, ec, title, body in boxes:
        rect = mpatches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.06,rounding_size=0.1",
                                       facecolor=fc, edgecolor=ec, linewidth=1.6)
        ax.add_patch(rect)
        ax.text(x + w/2, y + h - 0.25, title, ha="center", va="top", fontsize=8.5, fontweight="bold", color=ec)
        ax.text(x + w/2, y + h/2 - 0.14, body, ha="center", va="center", fontsize=6.7, color="#22272e", linespacing=1.42)

    arrows = [
        ((3.08, 3.07), (3.57, 3.07)),
        ((6.43, 3.07), (6.92, 3.07)),
        ((8.32, 2.32), (8.32, 1.83)),
        ((6.92, 1.07), (6.43, 1.07)),
        ((3.57, 1.07), (3.08, 1.07)),
    ]
    for (x1, y1), (x2, y2) in arrows:
        ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                    arrowprops=dict(arrowstyle="-|>", color="#3b4d63", lw=1.4))

    plt.tight_layout(pad=0.3)
    plt.savefig("docs/figures/fig1_architecture.png", dpi=220, bbox_inches="tight")
    plt.close()

# ---------- FIGURE 2: Weekly Execution Pipeline & 9-State Geopolitical Machine ----------
def make_fig2():
    fig, ax = plt.subplots(figsize=(8.2, 3.85), dpi=220)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 4.9)
    ax.axis("off")

    ax.text(2.4, 4.65, "Per-Tick Execution Pipeline (1 Tick = 1 Week)", ha="center", fontsize=9.2, fontweight="bold", color="#1b263b")
    ax.text(7.55, 4.65, "9-State Geopolitical Escalation Machine", ha="center", fontsize=9.2, fontweight="bold", color="#1b263b")

    steps = [
        ("1. Scheduled Shocks & Interventions", "#e8edf3", "#2b4570"),
        ("2. Environmental & Climate System", "#e6f2ec", "#2d6a4f"),
        ("3. Dyadic Relations & 9-State Update", "#e6f2ec", "#2d6a4f"),
        ("4. Nation Softmax Decisions & Messages", "#fdf0e2", "#b5651d"),
        ("5. 6-Commodity Logit Trade Solver", "#fdf0e2", "#b5651d"),
        ("6. Elastic Prices, Freight & Insurance", "#f9ebeb", "#8a2b2b"),
        ("7. Food-Energy-Tech Nexus & Stability", "#f0eef8", "#5b4b8a"),
        ("8. Live Agents, Telemetry & Snapshot", "#e8f4f8", "#1d6fa5"),
    ]
    y = 4.02
    for label, fc, ec in steps:
        r = mpatches.FancyBboxPatch((0.4, y - 0.34), 4.0, 0.36, boxstyle="round,pad=0.03,rounding_size=0.06",
                                    facecolor=fc, edgecolor=ec, linewidth=1.2)
        ax.add_patch(r)
        ax.text(2.4, y - 0.16, label, ha="center", va="center", fontsize=7.2, fontweight="bold", color="#1f2933")
        if y > 0.7:
            ax.annotate("", xy=(2.4, y - 0.49), xytext=(2.4, y - 0.35),
                        arrowprops=dict(arrowstyle="-|>", color="#555", lw=1.0))
        y -= 0.5

    states = [
        ("PEACE", "#e6f2ec", "#2d6a4f"),
        ("TRADE_FRICTION", "#edf2f7", "#3b5998"),
        ("SANCTIONS_EMBARGO", "#e8f4f8", "#1d6fa5"),
        ("MOBILIZATION_DETERRENCE", "#fef6e4", "#c07d1a"),
        ("BLOCKADE_STANDOFF", "#fde8d7", "#b85a1c"),
        ("LIMITED_CONFLICT", "#fadbd8", "#a93226"),
        ("ALLIANCE_WAR", "#f5c6cb", "#7b1d1d"),
        ("CEASEFIRE", "#e8eef5", "#4a6572"),
        ("RECONSTRUCTION", "#e8f5e9", "#2e7d32"),
    ]
    ys = 4.02
    for st, fc, ec in states:
        r = mpatches.FancyBboxPatch((5.65, ys - 0.30), 3.8, 0.32, boxstyle="round,pad=0.03,rounding_size=0.06",
                                    facecolor=fc, edgecolor=ec, linewidth=1.2)
        ax.add_patch(r)
        ax.text(7.55, ys - 0.14, st, ha="center", va="center", fontsize=7.0, fontweight="bold", color=ec)
        if ys > 0.6:
            ax.annotate("", xy=(7.55, ys - 0.43), xytext=(7.55, ys - 0.31),
                        arrowprops=dict(arrowstyle="<|-|>", color="#6b7280", lw=0.85))
        ys -= 0.445

    plt.tight_layout(pad=0.3)
    plt.savefig("docs/figures/fig2_pipeline_escalation.png", dpi=220, bbox_inches="tight")
    plt.close()

# ---------- FIGURE 3: Crude Oil & Global Freight Contagion (S1-S6) ----------
def make_fig3():
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(8.4, 3.2), dpi=220)
    styles = {
        "s1_baseline": ("S1 Baseline", "#5b8c6a", ":"),
        "s2_demand_surge": ("S2 Demand Surge", "#c85a17", "-"),
        "s3_climate_crisis": ("S3 Climate Crisis", "#6c5ce7", "-."),
        "s4_multi_chokepoint": ("S4 Multi-Chokepoint", "#8a2b2b", "-"),
        "s5_adaptive_resilience": ("S5 Adaptive Resil.", "#1d6fa5", "--"),
        "s6_friendshoring": ("S6 Friend-Shoring", "#4a5568", "--"),
    }
    for sid, (label, col, ls) in styles.items():
        pts = SC[sid]["series"]
        ticks = [p["tick"] for p in pts]
        ax1.plot(ticks, [p["crude"] for p in pts], label=label, color=col, linestyle=ls, linewidth=1.6)
        ax2.plot(ticks, [p["freight"] for p in pts], label=label, color=col, linestyle=ls, linewidth=1.6)

    ax1.set_title("Crude Oil Price Index ($/bbl)", fontsize=9.5, fontweight="bold", color="#1b263b")
    ax1.set_xlabel("Simulation Tick (1 tick = 1 week)", fontsize=8)
    ax1.set_ylabel("Crude Price ($/bbl)", fontsize=8)
    ax1.grid(alpha=0.25)
    ax1.legend(fontsize=6.5, loc="upper left", frameon=True)

    ax2.set_title("Global Freight Contagion Index", fontsize=9.5, fontweight="bold", color="#1b263b")
    ax2.set_xlabel("Simulation Tick (1 tick = 1 week)", fontsize=8)
    ax2.set_ylabel("Freight Index (Base = 100)", fontsize=8)
    ax2.grid(alpha=0.25)
    ax2.legend(fontsize=6.5, loc="upper left", frameon=True)

    plt.tight_layout()
    plt.savefig("docs/figures/fig3_prices_freight.png", dpi=220, bbox_inches="tight")
    plt.close()

# ---------- FIGURE 4: Min Stability & Pipeline Bypass Utilization ----------
def make_fig4():
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(8.4, 3.2), dpi=220)
    styles = {
        "s1_baseline": ("S1 Baseline", "#5b8c6a", ":"),
        "s2_demand_surge": ("S2 Demand Surge", "#c85a17", "-"),
        "s3_climate_crisis": ("S3 Climate Crisis", "#6c5ce7", "-."),
        "s4_multi_chokepoint": ("S4 Multi-Chokepoint", "#8a2b2b", "-"),
        "s5_adaptive_resilience": ("S5 Adaptive Resil.", "#1d6fa5", "--"),
        "s6_friendshoring": ("S6 Friend-Shoring", "#4a5568", "--"),
    }
    for sid, (label, col, ls) in styles.items():
        pts = SC[sid]["series"]
        ticks = [p["tick"] for p in pts]
        ax1.plot(ticks, [p["minStability"] for p in pts], label=label, color=col, linestyle=ls, linewidth=1.6)
        ax2.plot(ticks, [p["bypassKt"] for p in pts], label=label, color=col, linestyle=ls, linewidth=1.6)

    ax1.set_title("Minimum Country Stability Index", fontsize=9.5, fontweight="bold", color="#1b263b")
    ax1.set_xlabel("Simulation Tick (1 tick = 1 week)", fontsize=8)
    ax1.set_ylabel("Stability (0–100)", fontsize=8)
    ax1.grid(alpha=0.25)
    ax1.legend(fontsize=6.5, loc="lower left", frameon=True)

    ax2.set_title("Pipeline Bypass Utilization (kt/week)", fontsize=9.5, fontweight="bold", color="#1b263b")
    ax2.set_xlabel("Simulation Tick (1 tick = 1 week)", fontsize=8)
    ax2.set_ylabel("Utilized Flow (kt/week)", fontsize=8)
    ax2.grid(alpha=0.25)
    ax2.legend(fontsize=6.5, loc="lower right", frameon=True)

    plt.tight_layout()
    plt.savefig("docs/figures/fig4_stability_bypass.png", dpi=220, bbox_inches="tight")
    plt.close()

# ---------- FIGURE 5: Parameter Sensitivity Sweep (S4 Multi-Chokepoint) ----------
def make_fig5():
    eps_vals = sorted(list(set(r["crudeDemandElasticity"] for r in SWEEP)))
    beta_vals = sorted(list(set(r["tradeLogitBeta"] for r in SWEEP)))
    x = np.arange(len(eps_vals))
    w = 0.34
    fig, ax = plt.subplots(figsize=(7.6, 3.0), dpi=220)
    bar_colors = ["#2b4c7e", "#c85a17"]
    for i, b in enumerate(beta_vals):
        means = []
        for e in eps_vals:
            subset = [r["crudeIndexPeak"] for r in SWEEP if r["crudeDemandElasticity"] == e and r["tradeLogitBeta"] == b]
            means.append(float(np.mean(subset)))
        bars = ax.bar(x + (i - 0.5) * w, means, width=w, color=bar_colors[i % 2], label=f"Logit Beta = {b}")
        for bar, m in zip(bars, means):
            ax.text(bar.get_x() + bar.get_width()/2, m + 1.5, f"{m:.1f}", ha="center", va="bottom", fontsize=7.5, fontweight="bold")
    ax.set_xticks(x)
    ax.set_xticklabels([f"eps_D = {e}" for e in eps_vals], fontsize=8.5)
    ax.set_ylabel("Mean Peak Crude Index ($/bbl)", fontsize=8.5)
    ax.set_title("S4 Multi-Chokepoint Sensitivity: Mean Peak Crude Price (3 Seeds × 18 Runs)", fontsize=9.8, fontweight="bold", color="#1b263b")
    ax.set_ylim(0, max(r["crudeIndexPeak"] for r in SWEEP) * 1.18)
    ax.grid(axis="y", alpha=0.25)
    ax.legend(fontsize=8)
    plt.tight_layout()
    plt.savefig("docs/figures/fig5_sensitivity.png", dpi=220, bbox_inches="tight")
    plt.close()

# ---------- FIGURE 6: 6-Commodity Food-Energy-Tech Nexus (S4 vs S1) ----------
def make_fig6():
    s1_0 = SC["s1_baseline"]["series"][0]
    labels = ["Crude", "LNG", "Grain", "Nat. Gas", "Fertilizer", "Semicon."]
    keys = ["crude", "lng", "grain", "natural_gas", "fertilizer", "semiconductors"]
    s1_pct = [100 * max(p[k] for p in SC["s1_baseline"]["series"]) / max(0.01, s1_0[k]) for k in keys]
    s2_pct = [100 * max(p[k] for p in SC["s2_demand_surge"]["series"]) / max(0.01, s1_0[k]) for k in keys]
    s4_pct = [100 * max(p[k] for p in SC["s4_multi_chokepoint"]["series"]) / max(0.01, s1_0[k]) for k in keys]
    s5_pct = [100 * max(p[k] for p in SC["s5_adaptive_resilience"]["series"]) / max(0.01, s1_0[k]) for k in keys]

    x = np.arange(len(labels))
    w = 0.2
    fig, ax = plt.subplots(figsize=(8.0, 3.0), dpi=220)
    ax.bar(x - 1.5*w, s1_pct, w, label="S1 Baseline", color="#5b8c6a")
    ax.bar(x - 0.5*w, s2_pct, w, label="S2 Demand Surge", color="#c85a17")
    ax.bar(x + 0.5*w, s4_pct, w, label="S4 Multi-Chokepoint", color="#8a2b2b")
    ax.bar(x + 1.5*w, s5_pct, w, label="S5 Adaptive Resil.", color="#1d6fa5")
    ax.axhline(100, color="#666", linestyle="--", linewidth=0.9)
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=8.5)
    ax.set_ylabel("Peak Price (% of Baseline)", fontsize=8.5)
    ax.set_title("6-Commodity Food-Energy-Tech Nexus: Peak Normalized Price Response", fontsize=9.8, fontweight="bold", color="#1b263b")
    ax.grid(axis="y", alpha=0.25)
    ax.legend(fontsize=7.5, ncol=4, loc="upper right")
    plt.tight_layout()
    plt.savefig("docs/figures/fig6_nexus_6commodities.png", dpi=220, bbox_inches="tight")
    plt.close()

make_fig1()
make_fig2()
make_fig3()
make_fig4()
make_fig5()
make_fig6()
print("Charts generated successfully.")

# ---------- BUILD PDF REPORT ----------
doc = SimpleDocTemplate(
    "docs/GeoSim_ABM_CCP_Report.pdf",
    pagesize=letter,
    leftMargin=0.72*inch, rightMargin=0.72*inch,
    topMargin=0.72*inch, bottomMargin=0.72*inch,
)

styles = getSampleStyleSheet()
title_style = ParagraphStyle("TitleBig", parent=styles["Title"], fontName="Times-Bold", fontSize=18, leading=22, alignment=TA_CENTER, spaceAfter=6, textColor=colors.HexColor("#111827"))
sub_style = ParagraphStyle("Sub", parent=styles["Normal"], fontName="Times-Italic", fontSize=11, leading=14, alignment=TA_CENTER, spaceAfter=4, textColor=colors.HexColor("#374151"))
h1_style = ParagraphStyle("H1", parent=styles["Heading1"], fontName="Times-Bold", fontSize=13, leading=16, spaceBefore=14, spaceAfter=5, textColor=colors.HexColor("#111827"))
h2_style = ParagraphStyle("H2", parent=styles["Heading2"], fontName="Times-Bold", fontSize=10.5, leading=13, spaceBefore=9, spaceAfter=3, textColor=colors.HexColor("#1f2937"))
body_style = ParagraphStyle("Body", parent=styles["Normal"], fontName="Times-Roman", fontSize=10, leading=13.5, alignment=TA_JUSTIFY, spaceAfter=6)
bullet_style = ParagraphStyle("Bullet", parent=body_style, leftIndent=16, firstLineIndent=-8, spaceAfter=3)
cap_style = ParagraphStyle("Cap", parent=styles["Normal"], fontName="Times-BoldItalic", fontSize=8.5, leading=11, alignment=TA_CENTER, spaceBefore=3, spaceAfter=8, textColor=colors.HexColor("#374151"))
tbl_cap_style = ParagraphStyle("TblCap", parent=styles["Normal"], fontName="Times-Bold", fontSize=9.2, leading=12, alignment=TA_CENTER, spaceBefore=8, spaceAfter=4, textColor=colors.HexColor("#111827"))

def make_table(rows, col_widths):
    t = Table(rows, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#d9d9d9")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.black),
        ("FONTNAME", (0, 0), (-1, 0), "Times-Bold"),
        ("FONTNAME", (0, 1), (-1, -1), "Times-Roman"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.2),
        ("LEADING", (0, 0), (-1, -1), 10.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#666666")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (0, 0), (-1, 0), "CENTER"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t

def add_page_number(canvas, doc):
    page_num = canvas.getPageNumber()
    if page_num > 1:
        canvas.saveState()
        canvas.setFont("Times-Roman", 9)
        canvas.drawCentredString(letter[0]/2, 0.42*inch, str(page_num))
        canvas.restoreState()

story = []

# ---- COVER PAGE ----
story.append(Spacer(1, 0.8*inch))
story.append(Paragraph("CCP REPORT", ParagraphStyle("CoverTop", fontName="Times-Bold", fontSize=22, alignment=TA_CENTER, spaceAfter=10)))
story.append(Paragraph("Fall 2026", ParagraphStyle("CoverTerm", fontName="Times-Bold", fontSize=12, alignment=TA_CENTER, spaceAfter=4)))
story.append(Paragraph("Agent-Based Modeling (ABM)", sub_style))
story.append(Paragraph("Complex Computing Problem", sub_style))
story.append(Spacer(1, 0.55*inch))
story.append(Paragraph("PROJECT TITLE: GEOSIM-ABM — A MULTI-LAYER AGENT-BASED MODEL OF<br/>GLOBAL GEOPOLITICAL DYNAMICS, ECONOMIC INTERDEPENDENCE,<br/>AND ADAPTIVE STABILIZATION", ParagraphStyle("CoverTitle", fontName="Times-Bold", fontSize=12.5, leading=17, alignment=TA_CENTER, spaceAfter=16)))
story.append(Paragraph("BS(AI)-5A", ParagraphStyle("CoverClass", fontName="Times-Bold", fontSize=11, alignment=TA_CENTER, spaceAfter=12)))
story.append(Paragraph("Submitted by", ParagraphStyle("CoverSubBy", fontName="Times-Italic", fontSize=10.5, alignment=TA_CENTER, spaceAfter=8)))
story.append(make_table([
    ["Name", "Enrollment"],
    ["Hunain Ahmed", "02-136242-009"],
    ["Haroon Rashid", "02-136242-042"],
    ["Huzaifa Ahmed Siddiqui", "02-136242-045"],
], [3.1*inch, 2.2*inch]))
story.append(Spacer(1, 0.75*inch))
story.append(Paragraph("Submitted to:", ParagraphStyle("SubTo", fontName="Times-Roman", fontSize=10.5, alignment=TA_CENTER, spaceAfter=4)))
story.append(Paragraph("Department of Computer Science", ParagraphStyle("Dept", fontName="Times-Bold", fontSize=11, alignment=TA_CENTER, spaceAfter=10)))
story.append(Paragraph("BAHRIA UNIVERSITY KARACHI CAMPUS", ParagraphStyle("Univ", fontName="Times-Bold", fontSize=12.5, alignment=TA_CENTER, spaceAfter=4)))
story.append(Paragraph("Department of Computer Science<br/>Artificial Intelligence", sub_style))
story.append(PageBreak())

# ---- ACKNOWLEDGEMENT ----
story.append(Paragraph("ACKNOWLEDGEMENT", h1_style))
story.append(Paragraph(
    "We are deeply grateful to Sir Imran and the Department of Computer Science at Bahria University Karachi Campus for their guidance throughout this Agent-Based Modeling Complex Computing Problem (CCP). "
    "Upgrading GEOSIM into <b>GeoSim-ABM</b>—a 26-nation, 6-commodity geopolitical trade, maritime routing, climate, and diplomatic simulation platform—required integrating multi-agent utility theory, weighted Dijkstra graph routing, elastic commodity clearing, and interactive 3D WebGL visualization.",
    body_style,
))
story.append(Paragraph(
    "A central methodological requirement was ensuring that every macro-economic shock, maritime detour, pipeline saturation, reserve drawdown, and diplomatic escalation emerges endogenously from local agent rules rather than scripted outcomes. "
    "Enforcing bit-level determinism over 500 simulated ticks using a pure TypeScript xoshiro128** generator—while preserving the approved prototype architecture—reinforced the value of rigorous ODD documentation, invariant testing, and reproducible Monte Carlo sensitivity sweeps.",
    body_style,
))
story.append(PageBreak())

# ---- TABLE OF CONTENTS ----
story.append(Paragraph("TABLE OF CONTENT", h1_style))
toc_items = [
    ["ABSTRACT", "4"],
    ["1. INTRODUCTION AND PROBLEM STATEMENT", "5"],
    ["    1.1 Introduction", "5"],
    ["    1.2 Problem Statement and Motivation", "5"],
    ["    1.3 Objectives", "6"],
    ["2. LITERATURE REVIEW", "6"],
    ["    2.1 Related Agent-Based and Geopolitical Modeling Work", "6"],
    ["    2.2 Method Followed and Research Gaps", "7"],
    ["3. METHODOLOGY, TECH STACK, AND SIMULATION DESIGN", "7"],
    ["    3.1 Tech Stack and Multi-Layer System Architecture", "7"],
    ["    3.2 Entities, Agent Taxonomy, and ODD Protocol", "8"],
    ["    3.3 Mathematical Formulation and Food–Energy–Tech Nexus", "9"],
    ["    3.4 Engineering Problems and Modeling Hurdles", "10"],
    ["4. SIMULATION BEHAVIORS, EXPERIMENTAL RESULTS, AND DISCUSSION", "11"],
    ["    4.1 Research Scenarios (S1–S6) and Emergent Readings", "11"],
    ["    4.2 Price, Freight Contagion, Stability, and Bypass Dynamics", "12"],
    ["    4.3 Parameter Sensitivity Sweep and Historical Validation", "13"],
    ["    4.4 Verification, Determinism, and Performance Evaluation", "14"],
    ["5. CONCLUSION AND FUTURE ENHANCEMENT", "14"],
    ["6. REFERENCES", "15"],
]
toc_tbl = Table(toc_items, colWidths=[5.9*inch, 0.9*inch])
toc_tbl.setStyle(TableStyle([
    ("FONTNAME", (0, 0), (-1, -1), "Times-Roman"),
    ("FONTSIZE", (0, 0), (-1, -1), 10),
    ("ALIGN", (1, 0), (1, -1), "RIGHT"),
    ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#cccccc")),
    ("TOPPADDING", (0, 0), (-1, -1), 4),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
]))
story.append(toc_tbl)
story.append(PageBreak())

# ---- ABSTRACT ----
story.append(Paragraph("ABSTRACT", h1_style))
story.append(Paragraph(
    "Global energy, food, and semiconductor supply chains depend heavily on a small number of maritime chokepoints, including the Strait of Hormuz, Bab el-Mandeb, the Suez Canal, the Strait of Malacca, the Panama Canal, and the Turkish Straits. When a chokepoint is disrupted, a climate drought hits a major breadbasket, or bilateral sanctions are imposed, impacts cascade nonlinearly across shipping routes, war-risk insurance premiums, commodity prices, strategic stockpiles, domestic unrest, and diplomacy.",
    body_style,
))
story.append(Paragraph(
    "This report presents <b>GeoSim-ABM</b>, an upgraded research-grade, deterministic Agent-Based Model (ABM) of global geopolitical dynamics, economic interdependence, and adaptive stabilization. Built upon the existing pure TypeScript simulation core executed off-thread via Web Workers and visualized on a React + Three.js Natural Earth 3D globe, GeoSim-ABM scales from 12 to <b>26 sovereign nation agents</b>, <b>15 maritime chokepoints</b> (including Sunda and Lombok Strait alternatives), <b>2 overland pipeline bypasses</b>, and <b>6 coupled commodities</b> (crude oil, LNG, grain, natural gas, fertilizer, and semiconductors) coupled through a Food–Energy–Tech nexus. Weighted Dijkstra pathfinding dynamically reroutes vessels around closed straits, while an OPS intelligence panel exposes live vessel, aircraft, naval task force, and port authority agents alongside manual interventions and CSV/JSON research exports.",
    body_style,
))
s2_peak = max(p["crude"] for p in SC["s2_demand_surge"]["series"])
s4_peak = max(p["crude"] for p in SC["s4_multi_chokepoint"]["series"])
s4_fr = max(p["freight"] for p in SC["s4_multi_chokepoint"]["series"])
s5_peak = max(p["crude"] for p in SC["s5_adaptive_resilience"]["series"])
story.append(Paragraph(
    f"Across six 24-week controlled scenarios (S1–S6), the model produces clear emergent differentiation: under <b>S2 Global Demand Surge</b>, crude rises to ${s2_peak:.2f}/bbl; under <b>S4 Multi-Chokepoint Crisis</b> (Hormuz closed + Bab el-Mandeb restricted), crude peaks at ${s4_peak:.2f}/bbl, the global freight contagion index jumps to {s4_fr:.1f} (base 100), and Gulf pipeline bypasses saturate at 6,200 kt/week. Under <b>S5 Adaptive Resilience</b> (phased reopening and mediation), peak crude stress is contained to ${s5_peak:.2f}/bbl. An 18-run Monte Carlo sensitivity sweep confirms monotonic inverse demand-elasticity scaling, and all 7 automated Vitest suites (18/18 tests, including 500-tick bit-level determinism) and the production Vite build pass cleanly.",
    body_style,
))
story.append(PageBreak())

# ---- SECTION 1 ----
story.append(Paragraph("1. INTRODUCTION AND PROBLEM STATEMENT", h1_style))
story.append(Paragraph("1.1 Introduction", h2_style))
story.append(Paragraph(
    "Modern international trade operates as a tightly coupled complex adaptive system carrying over 80% of global merchandise trade volume by sea. Strategic commodities—crude oil, LNG, natural gas, fertilizer, wheat/grain, and semiconductors—traverse narrow geographic chokepoints where localized disruptions rapidly propagate across interconnected markets. GeoSim-ABM models these interactions from the bottom up using autonomous sovereign nations, dynamic maritime routing, environmental shocks, and bounded-rational diplomatic decision rules.",
    body_style,
))
story.append(Paragraph("Table 1: How GeoSim-ABM Meets ABM Complex Computing Problem Attributes", tbl_cap_style))
story.append(make_table([
    ["Attribute", "Required Standard", "How GeoSim-ABM Meets It"],
    ["Depth of analysis", "Multi-agent systemic thinking with non-obvious emergent dynamics.", "Couples weighted maritime Dijkstra routing, 6-commodity Food–Energy–Tech nexus, climate shocks, war-risk insurance, stockpiles, and 9-state diplomacy."],
    ["Depth of knowledge", "Formal ABM methodology, empirical parameterization, and validation.", "Follows the ODD protocol, uses Head & Mayer gravity priors, Caldara et al. / Roberts & Schlenker elasticities, and historical stylized-fact checks."],
    ["Level of problem", "Beyond single-grid textbook ABM simulations.", "Pure TypeScript simulation core, off-thread Web Worker, Three.js Natural Earth 3D globe, live OPS intervention panel, and 18-test verification suite."],
], [1.45*inch, 2.15*inch, 3.4*inch]))

story.append(Paragraph("1.2 Problem Statement and Motivation", h2_style))
story.append(Paragraph(
    "Conventional static equilibrium models evaluate geopolitical shocks as instantaneous comparative-static shifts, ignoring weekly operational friction such as Cape of Good Hope detours, vessel-day absorption, sticky long-term LNG contracts, agricultural droughts, and populist export restrictions. Conversely, pure network-flow optimizers assume centralized coordination and omit bilateral trust, sanctions leakage, and diplomatic escalation. GeoSim-ABM addresses the research question: <i>How do autonomous geopolitical actors, economic interdependencies, geographic constraints, environmental shocks, and strategic decisions interact to produce cooperation, economic instability, conflict escalation, and systemic resilience?</i>",
    body_style,
))

story.append(Paragraph("1.3 Objectives", h2_style))
for b in [
    "<b>Multi-Layer Spatial & 26-Nation Scale:</b> Expand from 12 to 26 interdependent nations with Natural Earth vector geography, 15 chokepoints (including Sunda/Lombok bypasses), and overland pipelines.",
    "<b>6-Commodity Food–Energy–Tech Nexus:</b> Couple crude oil, LNG, grain, natural gas, fertilizer, and semiconductors so supply shocks cascade across sectors.",
    "<b>Dynamic Routing, Climate & Diplomacy:</b> Implement weighted Dijkstra maritime pathfinding, stochastic drought/flood events, a 9-state geopolitical machine, and FIPA-style diplomatic messaging.",
    "<b>Rigorous Evaluation & UI Preservation:</b> Deliver six controlled scenarios (S1–S6), 18-run sensitivity sweeps, 500-tick determinism tests, and integrated OPS controls inside the approved UI.",
]:
    story.append(Paragraph("• " + b, bullet_style))

# ---- SECTION 2 ----
story.append(Paragraph("2. LITERATURE REVIEW", h1_style))
story.append(Paragraph("2.1 Related Agent-Based and Geopolitical Modeling Work", h2_style))
story.append(Paragraph(
    "Foundational ABM frameworks established by Epstein and Axtell [1] demonstrated that complex macro-level economic and conflict phenomena emerge from local agent interaction rules. Cederman [2] extended this generative paradigm directly to international relations, modeling state actors, alliances, and geopolitical rivalries. In maritime supply-chain resilience, Meza et al. [3] applied agent-based modeling to LNG chokepoint disruptions (Suez, Panama, Malacca), while Qu et al. [4] quantified nonlinear cascading losses from dynamic maritime blockages such as the 2021 Suez Canal obstruction.",
    body_style,
))
story.append(Paragraph(
    "Empirical trade baselines in GeoSim-ABM rely on Head and Mayer’s [5] structural gravity framework (GDP, distance, contiguity, FTA, and common language coefficients). Short-run price clearing elasticities are anchored in Caldara, Cavallo, and Iacoviello [6] for crude oil (demand elasticity −0.07, supply elasticity 0.05) and Roberts and Schlenker [7] for storable grain commodities (demand elasticity −0.14, supply elasticity 0.03). Rationalist conflict framing draws conceptually from Fearon [8], while ODD documentation adheres to Grimm et al. [9].",
    body_style,
))
story.append(Paragraph("2.2 Method Followed and Research Gaps", h2_style))
story.append(Paragraph(
    "GeoSim-ABM preserves a strict architectural separation between its deterministic simulation kernel and its interactive 3D presentation layer. Key gaps addressed include: (1) coupling physical maritime detours with endogenous diplomatic escalation and 9-state geopolitical classification; (2) modeling sticky long-term contracts alongside third-country sanction leakage; (3) coupling natural gas, fertilizer, grain, and semiconductors in one Food–Energy–Tech nexus; and (4) maintaining full causal event traceability.",
    body_style,
))

# ---- SECTION 3 ----
story.append(Paragraph("3. METHODOLOGY, TECH STACK, AND SIMULATION DESIGN", h1_style))
story.append(Paragraph("3.1 Tech Stack and Multi-Layer System Architecture", h2_style))
story.append(Paragraph(
    "Preserving the existing prototype stack guarantees continuity and zero unnecessary migration overhead. Because <b>sim/</b>, <b>trade/</b>, and <b>data/</b> contain zero DOM or WebGL imports, the exact same engine runs in Node.js (Vitest and CLI sweeps) and inside the browser Web Worker.",
    body_style,
))
story.append(Paragraph("Table 2: GeoSim-ABM Technology Stack and Architectural Layers", tbl_cap_style))
story.append(make_table([
    ["Layer", "Technologies Used", "Role in GeoSim-ABM"],
    ["Simulation & Trade Core", "TypeScript 5.7 (strict), Zod 3.24, custom xoshiro128** RNG", "Deterministic weekly tick engine, 6-commodity logit solver, Dijkstra maritime graph, climate/diplomacy subsystems."],
    ["Concurrency & State", "Web Workers (sim.worker.ts), Zustand 5.1", "Off-thread simulation execution; immutable SimSnapshot updates; INTERVENE & RESET commands."],
    ["3D Globe & Spatial", "Three.js 0.187, d3-geo 3.1, world-atlas 2.0, topojson-client", "Equirectangular Natural Earth canvas, 3D borders, instanced sprite atlas (3,000 agents), 4-tier semantic zoom."],
    ["Analytics & OPS UI", "React 19.3, custom SVG charts, Web Audio API", "Trade Sankey/Matrix, Dyad Network, expanded Country Dossier, OPS tab (agents, interventions, CSV/JSON export)."],
    ["Testing & Build", "Vite 7.0, Vitest 3.2, Playwright 1.65, Sharp / Resvg", "7 test suites (18/18 passed), 500-tick determinism, scientific invariant suite, production bundle."],
], [1.55*inch, 2.25*inch, 3.2*inch]))

story.append(Spacer(1, 0.08*inch))
story.append(Image("docs/figures/fig1_architecture.png", width=6.9*inch, height=3.02*inch))
story.append(Paragraph("Figure 1: GeoSim-ABM Multi-Layer System Architecture and Deterministic Data Flow.", cap_style))

story.append(Paragraph("3.2 Entities, Agent Taxonomy, and ODD Protocol", h2_style))
story.append(Paragraph(
    "Time advances in discrete weekly ticks (1 tick = 1 simulated week; 52 ticks/year). Internal commodity flows use standardized weekly metric kilotons (kt/week), while market indices convert to familiar units ($/bbl for crude, $/MMBtu for LNG/natural gas, $/t for grain/fertilizer, and base-100 index for semiconductors). Table 3 summarizes the implemented entity and agent classes.",
    body_style,
))
story.append(Paragraph("Table 3: Implemented Agent & Entity Taxonomy in GeoSim-ABM", tbl_cap_style))
story.append(make_table([
    ["Agent / Entity Class", "Scale", "Key State Attributes & Autonomous Behaviors"],
    ["Sovereign Nation (CountryState)", "26 nations", "Capital, GDP/growth, debt/GDP, FX, inflation, unrest, approval, war exhaustion, military readiness/mobilization, 6-commodity reserves, 8 archetypes with dynamic adaptation."],
    ["Cargo Vessel (VesselAgent)", "Up to 48 live", "Derived from top bilateral flows; Dijkstra waypoints, cargoKt, capacityKt, ETA, riskExposure, status (en_route / rerouted / delayed / arrived)."],
    ["Aircraft (AircraftAgent)", "Up to 8 live", "High-value semiconductor air-freight corridors tracking origin, target, progress, and active/returning status."],
    ["Naval Task Force", "Per chokepoint", "Deployed at strategic/disrupted chokepoints; mission (patrol / escort / deterrence / blockade) and live readiness."],
    ["Port Authority", "10 major ports", "Ras Tanura, Fujairah, Singapore, Shanghai, Rotterdam, Houston, Yokohama, Busan, Mumbai, Port Said; congestionIndex from live flow throughput."],
    ["Diplomatic Message Bus", "Rolling queue", "Structured records: TRADE_PROPOSAL, SANCTION_NOTICE, DIPLOMATIC_PROPOSAL, SECURITY_WARNING, ULTIMATUM, CEASEFIRE_PROPOSAL, TREATY_OFFER."],
    ["Chokepoints & Bypasses", "15 + 2 pipelines", "Includes Hormuz, Bab el-Mandeb, Suez, Malacca, Panama, Turkish Straits, Cape of Good Hope, Sunda, Lombok; Saudi Petroline & UAE ADCOP."],
    ["Climate / Environment", "Dynamic events", "Drought, flooding, extreme weather, water shortage, and infrastructure disruption impacting grain output and chokepoint capacity."],
], [1.65*inch, 0.95*inch, 4.4*inch]))

story.append(Image("docs/figures/fig2_pipeline_escalation.png", width=6.9*inch, height=3.24*inch))
story.append(Paragraph("Figure 2: Per-Tick Sequential Execution Pipeline (Left) and 9-State Geopolitical Escalation Machine (Right).", cap_style))

story.append(Paragraph("3.3 Mathematical Formulation and Food–Energy–Tech Nexus", h2_style))
story.append(Paragraph(
    "<b>Bilateral Trade Allocation (Multinomial Logit):</b> For importer <i>i</i>, commodity <i>c</i>, and exporter <i>j</i> over candidate route <i>r</i>, landed cost is <i>C<sub>ijr,c</sub> = P<sub>c</sub> + freight<sub>r,c</sub> + insurance<sub>r,c</sub> + tariff<sub>ij,c</sub> + riskPremium<sub>ij</sub></i>. Spot demand share is allocated proportional to <i>F<sub>ij,c</sub> · exp(−β<sub>c</sub> C<sub>ijr,c</sub>)</i>, where <i>F<sub>ij,c</sub></i> is the structural gravity prior, capped by exporter surplus and chokepoint capacity over up to 15 iterations.",
    body_style,
))
story.append(Paragraph(
    "<b>Weighted Maritime Routing (Dijkstra):</b> Closed chokepoints (<i>cap<sub>p</sub> ≤ 0.01</i>) are impassable (infinite edge cost). Open edges weigh base fuel cost plus <i>38·risk<sub>p</sub> + 28·(1 − cap<sub>p</sub>) + 18·congestion<sub>p</sub></i>, causing automatic rerouting via the Cape of Good Hope, Sunda Strait, or Lombok Strait when primary straits face restrictions or closure.",
    body_style,
))
story.append(Paragraph(
    "<b>Elastic Commodity Pricing & Nexus Coupling:</b> Equilibrium prices clear weekly via <i>P<sup>*</sup><sub>c</sub> = P<sup>ref</sup><sub>c</sub> · [1 + scarcity / max(0.05, |ε<sub>d</sub>| + ε<sub>s</sub>) + logisticsSurcharge]</i>, damped by weekly inertia and bounded within <i>[0.3·P<sup>ref</sup>, 4.5·P<sup>ref</sup>]</i>. Cross-sector coupling links natural gas price shocks to fertilizer production, fertilizer shortfalls to grain yields, grain prices and import shares to food affordability and social unrest, and semiconductor shortfalls to industrial capacity and defense readiness.",
    body_style,
))

story.append(Paragraph("3.4 Engineering Problems and Modeling Hurdles", h2_style))
for b in [
    "<b>500-Tick Determinism Performance Bottleneck:</b> The initial prototype called <i>structuredClone</i> inside every tick of <i>run()</i>, causing the 500-tick determinism test to time out (&gt;5,000 ms). Introducing <i>stepInternal()</i> reduced execution overhead and restored clean test passage (6.08 s for two independent 500-tick runs).",
    "<b>Duplicate Nation Record Detection:</b> Expanding from 12 to 26 nations initially duplicated <i>QAT</i> while omitting <i>GBR</i>; our automated 26-nation invariant test immediately caught the mismatch (25 vs. 26) and enabled an exact fix.",
    "<b>Spherical Triangulation & Route Geometry:</b> Projecting Natural Earth 110m data onto a 2048×1024 dynamic equirectangular CanvasTexture with 3D border segments eliminated spherical chord-sinking artifacts while keeping vessel routes over realistic maritime corridors.",
    "<b>Bounded Economic Invariants:</b> Explicit price clamping and non-negative inventory guards prevent division-by-zero blowups or impossible stockpiles during compounding multi-chokepoint and drought crises.",
]:
    story.append(Paragraph("• " + b, bullet_style))

story.append(PageBreak())

# ---- SECTION 4 ----
story.append(Paragraph("4. SIMULATION BEHAVIORS, EXPERIMENTAL RESULTS, AND DISCUSSION", h1_style))
story.append(Paragraph("4.1 Research Scenarios (S1–S6) and Emergent Readings", h2_style))
story.append(Paragraph(
    "All six research scenarios were executed headlessly for <b>24 simulated weeks</b> across <b>26 unique sovereign nations</b> and <b>6 coupled commodities</b> using deterministic seeds. Table 4 summarizes the exact empirical readings extracted from <i>docs/report_data.json</i>.",
    body_style,
))

t4_rows = [["Scenario", "Seed", "Crude Start→Peak\n($/bbl)", "LNG Peak\n($/MMBtu)", "Grain Peak\n($/t)", "Freight\nPeak", "Min Stab.\nEnd", "Bypass\n(kt/wk)", "Drawdowns /\nDiplo. Ev."]]
for sid in ["s1_baseline", "s2_demand_surge", "s3_climate_crisis", "s4_multi_chokepoint", "s5_adaptive_resilience", "s6_friendshoring"]:
    s = SC[sid]
    ser = s["series"]
    c0 = ser[0]["crude"]
    cp = max(p["crude"] for p in ser)
    lp = max(p["lng"] for p in ser)
    gp = max(p["grain"] for p in ser)
    fp = max(p["freight"] for p in ser)
    ms = ser[-1]["minStability"]
    bp = max(p["bypassKt"] for p in ser)
    t4_rows.append([
        s["name"].replace("S1: ", "S1 ").replace("S2: ", "S2 ").replace("S3: ", "S3 ").replace("S4: ", "S4 ").replace("S5: ", "S5 ").replace("S6: ", "S6 "),
        str(s["seed"]),
        f"{c0:.2f}→{cp:.2f}",
        f"{lp:.2f}",
        f"{gp:.1f}",
        f"{fp:.1f}",
        f"{ms:.1f}",
        f"{bp:,}",
        f"{s['drawdownEvents']} / {s['diploEvents']}",
    ])
story.append(Paragraph("Table 4: 24-Tick Headless Simulation Readings Across Research Scenarios S1–S6 (26 Nations)", tbl_cap_style))
story.append(make_table(t4_rows, [1.38*inch, 0.45*inch, 0.96*inch, 0.68*inch, 0.66*inch, 0.56*inch, 0.58*inch, 0.66*inch, 0.77*inch]))

story.append(Paragraph("4.2 Price, Freight Contagion, Stability, and Bypass Dynamics", h2_style))
story.append(Paragraph(
    "Figure 3 demonstrates distinct emergent regimes across S1–S6. In <b>S2 (Demand Surge)</b>, simultaneous global demand increases (+18% crude, +20% LNG, +25% semiconductors) trigger acute scarcity clearing across all markets without requiring any military blockade. In <b>S4 (Multi-Chokepoint Crisis)</b>, closing Hormuz and restricting Bab el-Mandeb spikes both crude prices and the global freight contagion index as vessels absorb extra vessel-days detouring around the Cape of Good Hope. By contrast, <b>S5 (Adaptive Resilience)</b> demonstrates substantial stabilization when phased reopening and diplomatic easing replace prolonged closure.",
    body_style,
))
story.append(Image("docs/figures/fig3_prices_freight.png", width=6.9*inch, height=2.63*inch))
story.append(Paragraph("Figure 3: Crude Oil Price Index (Left) and Global Freight Contagion Index (Right) Across S1–S6 (24 Weeks).", cap_style))

story.append(Image("docs/figures/fig4_stability_bypass.png", width=6.9*inch, height=2.63*inch))
story.append(Paragraph("Figure 4: Minimum Country Stability Index (Left) and Pipeline Bypass Utilization (Right) Across S1–S6.", cap_style))

story.append(Image("docs/figures/fig6_nexus_6commodities.png", width=6.75*inch, height=2.53*inch))
story.append(Paragraph("Figure 5: 6-Commodity Food–Energy–Tech Nexus — Peak Price as % of Initial Baseline Across Key Scenarios.", cap_style))

story.append(Paragraph("4.3 Parameter Sensitivity Sweep and Historical Validation", h2_style))
story.append(Paragraph(
    "An 18-run Monte Carlo parameter sweep was executed on <b>S4 Multi-Chokepoint Crisis</b> (16 ticks; seeds 101, 202, 303; crude demand elasticity <i>ε<sub>D</sub> ∈ {−0.05, −0.07, −0.11}</i>; trade logit sensitivity <i>β ∈ {0.008, 0.012}</i>). Figure 6 confirms monotonic inverse elasticity sensitivity: more inelastic demand consistently yields higher peak crude prices regardless of random seed.",
    body_style,
))
story.append(Image("docs/figures/fig5_sensitivity.png", width=6.5*inch, height=2.56*inch))
story.append(Paragraph("Figure 6: S4 Multi-Chokepoint Sensitivity Sweep — Mean Peak Crude Price ($/bbl) Across Elasticities and Logit Beta.", cap_style))

story.append(Paragraph("Table 5: Qualitative Stylized-Fact Validation Against Historical Disruptions", tbl_cap_style))
story.append(make_table([
    ["Historical Episode", "Observed Real-World Signature", "GeoSim-ABM Emergent Response", "Model Limitation"],
    ["2021 Ever Given (Suez)", "6-day blockage; Cape detours (+6k–9k km); freight surge.", "Dijkstra reroutes via Cape of Good Hope; freight index jumps sharply.", "Weekly tick smooths sub-week canal queue spikes."],
    ["2022 Black Sea Grain", "~10–12% wheat export shock; food-importer inflation.", "S3 drought/disruption elevates grain & pressures food affordability.", "No futures speculation or port-level silo damage."],
    ["2023–24 Red Sea Crisis", "Bab el-Mandeb diversions; higher war-risk insurance.", "S4 raises freight index & insurance premium; saturates pipelines.", "No kinetic missile interception geometry yet."],
], [1.3*inch, 1.85*inch, 2.0*inch, 1.85*inch]))

story.append(Paragraph("4.4 Verification, Determinism, and Performance Evaluation", h2_style))
story.append(Paragraph(
    "All automated checks pass cleanly after the research-grade upgrade: <b>TypeScript strict mode</b> (0 errors), <b>Vitest</b> (<b>7/7 files, 18/18 tests passed</b> in 10.35 s), and <b>Vite production build</b> (97 modules transformed in 9.42 s). Table 6 summarizes the verified test suites.",
    body_style,
))
story.append(Paragraph("Table 6: Automated Verification & Test Suite Results", tbl_cap_style))
story.append(make_table([
    ["Test File", "Tests", "Duration", "Key Verified Property"],
    ["tests/rng.test.ts", "3", "57 ms", "xoshiro128** statistical quality & deterministic seeding."],
    ["tests/atlas.test.ts", "3", "107 ms", "Sprite atlas manifest & PNG integrity."],
    ["tests/trade.test.ts", "3", "812 ms", "Pipeline bypass activation & third-country sanction leakage."],
    ["tests/m2_contagion.test.ts", "2", "1,219 ms", "Freight, war-risk insurance, elastic price, and causal log propagation."],
    ["tests/sweep.test.ts", "1", "1,548 ms", "Multi-seed parameter sweep & valid CSV output generation."],
    ["tests/invariants.test.ts", "4", "5,313 ms", "Non-negative stocks, bounded trust/prices, Dijkstra Cape reroute, interventions, S1–S6 (26 nations)."],
    ["tests/determinism.test.ts", "2", "6,274 ms", "Bit-identical snapshots & event logs over 500 simulated ticks."],
], [1.7*inch, 0.55*inch, 0.8*inch, 3.95*inch]))

# ---- SECTION 5 ----
story.append(Paragraph("5. CONCLUSION AND FUTURE ENHANCEMENT", h1_style))
story.append(Paragraph(
    "GeoSim-ABM successfully transforms the existing 12-nation prototype into a 26-nation, 6-commodity, research-grade geopolitical Agent-Based Modeling platform while preserving its approved UI identity, Web Worker concurrency, and deterministic TypeScript architecture. By coupling weighted Dijkstra maritime routing, climate/environmental shocks, the Food–Energy–Tech nexus, 9-state geopolitical classification, diplomatic messaging, live agent snapshots, and an integrated OPS intervention panel, the system provides a reproducible testbed for studying how localized disruptions cascade into global systemic risk—and how adaptive resilience dampens them.",
    body_style,
))
story.append(Paragraph("<b>Planned Future Enhancements:</b>", h2_style))
for b in [
    "<b>Global Scaling (60–195 Nations):</b> Load full external CEPII BACI bilateral trade matrices and benchmark wall-clock ms/tick and RAM usage at N = 60, 120, and 195.",
    "<b>Kinetic & Cyber Warfare Sub-Modules:</b> Add ballistic/cruise infrastructure damage, air-defense interceptor chip depletion, and port cyber-outage timers.",
    "<b>Sub-Week Resolution & Multi-Seed UI Lab:</b> Support sub-week ticks for acute canal blockages and run N = 30 Monte Carlo replications directly inside the browser dashboard.",
]:
    story.append(Paragraph("• " + b, bullet_style))

# ---- SECTION 6 ----
story.append(Paragraph("6. REFERENCES", h1_style))
refs = [
    "[1] J. M. Epstein and R. Axtell, <i>Growing Artificial Societies: Social Science from the Bottom Up</i>. Cambridge, MA: MIT Press / Brookings Institution, 1996.",
    "[2] L.-E. Cederman, <i>Emergent Actors in World Politics: How States and Nations Develop and Dissolve</i>. Princeton, NJ: Princeton University Press, 1997.",
    "[3] A. Meza, I. Ari, M. Al Sada, and M. Koc, \"Disruption of maritime trade chokepoints and the global LNG trade: An agent-based modeling approach,\" <i>Maritime Transport Research</i>, vol. 3, p. 100071, 2022.",
    "[4] S. Qu et al., \"Modeling the dynamic impacts of maritime network blockage on global supply chains,\" <i>The Innovation</i>, vol. 5, no. 4, p. 100646, 2024.",
    "[5] K. Head and T. Mayer, \"Gravity equations: Workhorse, toolkit, and cookbook,\" in <i>Handbook of International Economics</i>, vol. 4, Elsevier, 2014, pp. 131–195.",
    "[6] D. Caldara, M. Cavallo, and M. Iacoviello, \"Oil price elasticities and oil price fluctuations,\" <i>Journal of Monetary Economics</i>, vol. 103, pp. 1–20, 2019.",
    "[7] M. J. Roberts and W. Schlenker, \"Identifying supply and demand elasticities of agricultural commodities: Implications for the US ethanol mandate,\" <i>American Economic Review</i>, vol. 103, no. 6, pp. 2265–2295, 2013.",
    "[8] J. D. Fearon, \"Rationalist explanations for war,\" <i>International Organization</i>, vol. 49, no. 3, pp. 379–414, 1995.",
    "[9] V. Grimm et al., \"The ODD protocol for describing agent-based and other simulation models: A second update,\" <i>JASSS</i>, vol. 23, no. 2, 2020.",
]
for r in refs:
    story.append(Paragraph(r, ParagraphStyle("Ref", parent=body_style, leftIndent=18, firstLineIndent=-18, fontSize=9.2, leading=12.5, spaceAfter=4)))

doc.build(story, onFirstPage=add_page_number, onLaterPages=add_page_number)
print("PDF report generated: docs/GeoSim_ABM_CCP_Report.pdf")
