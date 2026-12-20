# PHSL Simulators — Zero-Cold-Start Historical Strategy Portal

[![PHSL Portal](https://img.shields.io/badge/PHSL-Digital_Wind_Tunnel-1f4e5f.svg)](https://www.pystrategylab.com/freehistorysimulator)
[![Architecture](https://img.shields.io/badge/Architecture-Pure_Static_HTML%2FCSS%2FJS-245668.svg)](web/index.html)
[![Deploy](https://img.shields.io/badge/Cloudflare_Pages-Ready-F38020.svg)](#deploy-to-cloudflare-pages)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**Unified zero-cold-start web portal hosting the Python Historical Strategy Lab (PHSL) free interactive strategy simulators—built for instant client-side execution on Cloudflare Pages with zero server cost, zero container sleep, and 1:1 algorithmic fidelity to each repository's white-box Python source code.**

> *"Code is Inference. Bleed in the code, to survive in reality."*  
> — Python Historical Strategy Lab (PHSL)

---

## Included Simulators

| Route | Project | Historical Prototype | MBA / Business Isomorphism | Python Source Repo |
| :--- | :--- | :--- | :--- | :--- |
| `/p002/` | **P002: Sea Power** | 1914 Anglo-German Naval Rivalry | Platform Ecosystem vs. Vertical Integrator | [pystrategylab/seapower](https://github.com/pystrategylab/seapower) |
| `/p003/` | **P003: Land Power** | 1904 Trans-Siberian Railway | Heavy-Asset J-Curve & Corporate Middle Platform | [pystrategylab/landpower](https://github.com/pystrategylab/landpower) |
| `/p004/` | **P004: The Moat Trap** | 1940 Maginot Line & Ardennes | Static Moat Trap, OODA Agility & Gray-Zone Survival | [pystrategylab/P004-The-Moat-Trap](https://github.com/pystrategylab/P004-The-Moat-Trap) |
| `/p005/` | **P005: Fabianism** | Second Punic War (Fabius vs. Hannibal) | Asymmetric Attrition & Disruptive Innovation | [pystrategylab/Fabianism](https://github.com/pystrategylab/Fabianism) |
| `/p008/` | **P008: Late Ming Silver Crisis** | 1627–1644 Chongzhen Silver Deflation | Leveraged Liquidity Crunch & Deflation Death Spiral | [pystrategylab/P008-Ming-Silver-Crisis](https://github.com/pystrategylab/P008-Ming-Silver-Crisis) |

---

## Deploy to Cloudflare Pages (Zero Config, Free Forever)

1. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select **`pystrategylab/phsl-simulators`**.
3. Configure build settings:
   - **Production branch**: `main`
   - **Framework preset**: `None`
   - **Build command**: *(leave empty)*
   - **Build output directory**: `web`
4. Click **Save and Deploy**. Optionally attach a custom domain (e.g., `sim.pystrategylab.com`) under **Custom domains**.

Every simulator is immediately reachable at:
- Portal index: `/`
- Individual simulators: `/p002/`, `/p003/`, `/p004/`, `/p005/`, `/p008/`

---

## Run Locally

No build tools or runtime dependencies required:
```bash
git clone https://github.com/pystrategylab/phsl-simulators.git
cd phsl-simulators
python3 -m http.server 8080 --directory web
```
Open `http://localhost:8080` in your browser.

---

## Directory Structure

```text
phsl-simulators/
├── web/
│   ├── index.html          # Unified PHSL portal & category filter
│   ├── styles.css          # Shared archival editorial stylesheet
│   ├── p002/               # P002 Sea Power standalone build
│   ├── p003/               # P003 Land Power standalone build
│   ├── p004/               # P004 The Moat Trap standalone build
│   ├── p005/               # P005 Fabianism standalone build
│   └── p008/               # P008 Late Ming Silver Crisis standalone build
├── LICENSE                 # MIT License
└── README.md               # Documentation
```

---

## License

Released under the [MIT License](LICENSE).  
Built by **Python Historical Strategy Lab (PHSL)** — [pystrategylab.com](https://www.pystrategylab.com) · [research@pystrategylab.com](mailto:research@pystrategylab.com)
