# Mathematical Model — GeoSim-ABM

## 1. Bilateral Trade Allocation (Multinomial Logit)
For importer `i`, commodity `c`, and eligible exporter `j` over candidate route `r`, landed cost is:
$$C_{ijr,c} = P_c + \text{freight}_{r,c} + \text{insurance}_{r,c} + \text{tariff}_{ij,c} + \text{riskPremium}_{ij}$$
Spot demand share follows a bounded multinomial logit weighted by gravity prior $F_{ij,c}$:
$$s_{ij,c} = \frac{F_{ij,c} \exp(-\beta_c C_{ij,c})}{\sum_k F_{ik,c} \exp(-\beta_c C_{ik,c})}$$

## 2. Weighted Maritime Routing (Dijkstra)
Edge weight for maritime segment `e` traversing optional chokepoint `p`:
$$w(e) = \begin{cases} \infty & \text{if } p \text{ is closed or cap}_p \le 0.01 \\ f_{\text{base}}(e) + 38 \cdot \text{risk}_p + 28 \cdot (1 - \text{cap}_p) + 18 \cdot \text{congestion}_p & \text{otherwise} \end{cases}$$

## 3. Elastic Commodity Price Clearing (6 Commodities)
$$P^*_c = P^{\text{ref}}_c \left(1 + \frac{\text{unmetDemand}_c / \text{totalDemand}_c}{\max(0.05, |\varepsilon^d_c| + \varepsilon^s_c)} + \text{logisticsSurcharge}_c\right)$$
$$P_{c,t+1} = \text{clamp}\big(P_{c,t} + \lambda_c (P^*_c - P_{c,t}),\ 0.3 P^{\text{ref}}_c,\ 4.5 P^{\text{ref}}_c\big)$$

## 4. Food-Energy-Tech Nexus
- **Natural Gas → Fertilizer**: $\text{fertProd}_i \to \text{fertProd}^0_i \cdot \text{clamp}(1 - 0.14 \max(0, P_{\text{gas}}/P^{\text{ref}}_{\text{gas}} - 1), 0.65, 1.05)$
- **Fertilizer → Grain**: $\text{grainProd}_i \to \text{grainProd}^0_i \cdot \text{clamp}(1 - 0.22 \cdot d^{\text{fert}}_i \cdot \text{shortfall}^{\text{fert}}_i, 0.72, 1)$
- **Semiconductors → Industrial Capacity & Readiness**: $\text{indCap}_i \to \text{clamp}(1 - 0.35 \cdot d^{\text{chip}}_i \cdot \text{shortfall}^{\text{chip}}_i - 0.04 \max(0, P_{\text{chip}}/P^{\text{ref}}_{\text{chip}} - 1), 0.45, 1)$
- **Food Affordability & Social Unrest**: driven by import share, inflation, and grain price ratio.

## 5. Utility-Based Agent Decision Rule
$$U(a) = w_{\text{sec}} \cdot \text{sec} + w_{\text{econ}} \cdot \text{econ} - w_{\text{cost}} \cdot \text{loss} + w_{\text{stab}} \cdot \text{stab} + w_{\text{ally}} \cdot \text{ally} + \epsilon,\quad \epsilon \sim \mathcal{N}(0, \sigma^2)$$
