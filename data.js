// ============================================================
//  REINSURANCE PROFESSIONAL DASHBOARD — CURATED CONTENT
//  30-day learning curriculum + knowledge base + regulatory library
//  All content authored for a reinsurance MGA professional working
//  toward a COO role on a global / cross-border basis.
// ============================================================

window.RE_DATA = (function () {
  "use strict";

  // ----------------------------------------------------------
  // 30-DAY LEARNING CURRICULUM
  // One tidbit per day, rotating by day-of-year so it changes daily.
  // Designed so 1 month of regular reading builds genuine fluency.
  // ----------------------------------------------------------
  const CURRICULUM = [
    {
      title: "How to read a treaty statement",
      domain: "Treaty",
      body: "A treaty statement (bordereaux or periodic statement) reconciles premiums, losses and commissions for a treaty period. Read it in this order: (1) written premiums vs. premiums booked; (2) losses paid + outstanding reserves + IBNR; (3) loss ratio = incurred losses / earned premium; (4) commission (fixed + sliding/profit commission); (5) profit/loss carried to the next period orsettled. A profitable treaty shows a stable loss ratio within the sliding-scale corridor and adequate reserves. Watch for deteriorating loss ratios period-on-period and reserves creeping without cash settlement.",
    },
    {
      title: "Proportional vs non-proportional treaties",
      domain: "Treaty",
      body: "In proportional (quota share / surplus) reinsurance, the reinsurer takes a fixed percentage of every risk — premium and losses in the same proportion — and pays a ceding commission to the cedent for acquisition costs. In non-proportional (excess-of-loss / XoL) reinsurance, the reinsurer only pays losses above a retention/attachment point up to a limit, in exchange for a premium that is not proportional to individual risks. XoL protects against severity and accumulation; proportional frees capacity and stabilizes results. Most MGAs use proportional treaties for capacity and XoL for catastrophe protection.",
    },
    {
      title: "Quota share vs surplus reinsurance",
      domain: "Treaty",
      body: "Quota share: the reinsurer takes a fixed percentage of every policy in the book, regardless of size — simple, automatic, but inefficient for small risks where you don't need cover. Surplus: the reinsurer takes a variable line (e.g. lines of 250,000) only when a risk exceeds the cedent's retention — economically efficient because cover scales with risk. Surplus treaty statements show 'line' and 'capacity in lines'. MGAs writing property often use surplus treaties; quota share suits homogeneous portfolios like motor.",
    },
    {
      title: "Excess-of-loss (XoL) layers and reinstatements",
      domain: "Treaty",
      body: "An XoL treaty attaches above a retention and pays up to a limit. Layers stack: e.g. 10m xs 5m, then 20m xs 15m. 'Reinstatements' top up the limit after a loss — most cat XoL treaties offer 1-3 reinstatements, often at an additional (pro-rata) premium. The aggregate limit is (1 + number of reinstatements) × the limit. Track reinstatement premiums and how many have been consumed; exhaustion of reinstatements means you're running bare for the rest of the period.",
    },
    {
      title: "Sliding-scale commission explained",
      domain: "Treaty",
      body: "Proportional treaties often pay a sliding-scale commission: a fixed base commission plus a contingent commission that rises as the loss ratio falls (and vice versa), within a corridor defined by a minimum and maximum. The formula typically: commission = base + (1 − loss ratio) × sliding factor, capped. A profitable book rewards the cedent; a loss-making one claws back. When negotiating, scrutinise the corridor width, the sliding factor, and whether IBNR is included in the loss ratio (it usually is).",
    },
    {
      title: "Loss ratio, expense ratio, combined ratio",
      domain: "Accounting",
      body: "Loss ratio = incurred losses / earned premium. Expense ratio = acquisition + admin costs / written premium. Combined ratio = loss ratio + expense ratio. Under 100% = underwriting profit. A 'combined operating ratio' includes investment income offsets. For MGAs, watch the cedent/underwriter's combined ratio versus the market; consistently >100% signals the book is being underpriced or mis-reserved. Reinsurers live by the combined ratio.",
    },
    {
      title: "IBNR and loss development triangles",
      domain: "Accounting",
      body: "IBNR (Incurred But Not Reported) reserves cover claims that have happened but aren't yet reported or settled. Actuaries estimate IBNR using loss-development triangles: accident year × development year, showing how losses for a cohort mature over time. The 'tail' (how long losses develop) drives reserving adequacy. Long-tail lines (casualty, professional) develop over many years; short-tail (property catastrophe) settles fast. Always check whether the treaty statement includes IBNR or only paid + case reserves.",
    },
    {
      title: "Bordereaux — what to check",
      domain: "Operations",
      body: "A bordereaux is the periodic schedule of individual risks/premiums/claims ceded to a reinsurer. Check: (1) totals reconcile to the treaty statement; (2) premiums net of commission; (3) no risks exceeding treaty limits or outside the underwriting guidelines; (4) claims reported within notification periods; (5) late items flagged. Inaccurate bordereaux breach treaty conditions and can void cover. Timely, accurate bordereaux are the MGA's core operational obligation to the reinsurer.",
    },
    {
      title: "Earned vs written premium",
      domain: "Accounting",
      body: "Written premium is the total premium charged for policies incepting in a period. Earned premium is the portion earned over time as cover is provided (pro-rata or 'in proportion to exposure'). Reinsurers earn premium over the risk period; unearned premium is a reserve (UPR). Profitability is measured on earned premium, not written. An MGA growing fast shows written >> earned, which can mask loss-ratio deterioration — always compare on an earned basis.",
    },
    {
      title: "Unearned premium reserve (UPR) and portfolio transfers",
      domain: "Accounting",
      body: "UPR is the liability for premium not yet earned. On treaty commutation or cancellation, the unearned portion is often transferred back (portfolio entry/exit) at an agreed percentage. 'Portfolio transfers' move the liability (and corresponding asset) between reinsurers — common at year-end renewals. Understand whether your treaty allows portfolio transfer and at what terms; it materially affects the run-off result.",
    },
    {
      title: "Ceding commission — fixed vs profit",
      domain: "Accounting",
      body: "The ceding commission reimburses the cedent/MGA for acquisition and admin costs, expressed as a % of ceded premium. Fixed commission is a flat percentage; profit (contingent) commission varies with the loss ratio. MGAs rely on ceding commission as their revenue model — negotiate for a structure that rewards disciplined underwriting, but ensure the base covers your cost of acquisition. Beware reinsurers offering unsustainably high commissions to win business — it signals future rate-cutting or treaty withdrawal.",
    },
    {
      title: "Cat modelling basics (RMS/FLEX/AIR)",
      domain: "Cat",
      body: "Catastrophe models (Risk Management Solutions, Verisk/AIR, FLEX, Moody's RMS) estimate potential losses from natural perils by simulating events against a portfolio's exposure data. Outputs: AAL (average annual loss), OEP (occurrence exceedance probability, e.g. 1-in-100/250-year), AEP (aggregate EP), and tail metrics. Reinsurers price cat XoL against these. As an MGA, ensure your exposure data (location, construction, occupancy, TIV) is model-quality — garbage in, garbage out. Understand your treaty's OEP attachment and how it maps to modelled return periods.",
    },
    {
      title: "Occurrence vs aggregate limits",
      domain: "Cat",
      body: "Occurrence limit caps payment per single event (with hours-clauses defining the event window — e.g. 168 hours for a windstorm). Aggregate limit caps total losses in a period regardless of events. Cat XoL is usually occurrence-based with reinstatements; aggregate covers protect against frequency (multiple events). Know your treaty's event definition and hours clause — it determines whether two close storms are one or two losses, hugely affecting recoveries.",
    },
    {
      title: "Return periods and PML",
      domain: "Cat",
      body: "A '1-in-100-year' loss has a 1% probability of being exceeded in any given year — not once a century. PML (Probable Maximum Loss) is the expected loss at a given return period. Reinsurers think in return periods (OEP). Solvency II / regulatory capital often uses 1-in-200. A 'cat bond' typically attaches at 1-in-30 to 1-in-50+ return periods. Frame your risk appetite in return periods, not absolute numbers — it's the industry's common language.",
    },
    {
      title: "Parametric insurance explained",
      domain: "Innovation",
      body: "Parametric covers pay a pre-agreed amount when a measurable trigger is breached (e.g. earthquake magnitude, wind speed, rainfall) — not on proof of loss. Payouts are fast and certain but basis risk (mismatch between trigger and actual loss) is the key downside. Parametric suits hard-to-model or fast-cash-need scenarios (business interruption, humanitarian, infrastructure). As reinsurer, price the trigger carefully and disclose basis risk clearly to the insured.",
    },
    {
      title: "Catastrophe bonds (cat bonds) & ILS",
      domain: "Innovation",
      body: "Cat bonds transfer cat risk to capital markets: investors take risk via a special-purpose vehicle (SPV); if a trigger fires, principal is written down to pay the sponsor. They provide fully-collateralised reinsurance capacity (no counterparty credit risk to the sponsor). Artemis.bm tracks this market. ILS (Insurance-Linked Securities) funds invest in cat bonds and collateralised reinsurance. Cat bonds typically attach at higher return periods than traditional XoL and diversify a reinsurer's capital base.",
    },
    {
      title: "Warranty-linked / embedded insurance",
      domain: "Innovation",
      body: "Warranty-linked insurance embeds cover within a product sale (e.g. appliance, phone, vehicle warranty), often underwritten by a (re)insurer behind a brand. The 'insurer behind the brand' model means the reinsurer bears the underwriting risk while the brand handles distribution. Watch for data quality, claims leakage, and regulatory treatment (it can look like insurance or a service contract depending on jurisdiction). This is a growth area for MGAs with distribution.",
    },
    {
      title: "Fronting — when and why",
      domain: "Cross-border",
      body: "Fronting is where a locally-licensed 'fronting' insurer issues policies to comply with local regulation, then cedes the risk (often 90-100%) to a reinsurer (you, as international reinsurer). You need fronting when local law requires risks to be insured by a domestic licensed insurer and doesn't allow direct cross-border reinsurance of local insureds. The fronting insurer earns a fee; you hold the risk. Choose fronting partners with strong licences and clean claims handling — they are your regulatory face in-country.",
    },
    {
      title: "Sanctions screening in reinsurance",
      domain: "Compliance",
      body: "International reinsurers must screen cedents, insureds and beneficiaries against sanctions lists (UN, EU, UK OFSI, US OFAC). Writing risk with a sanctioned party is illegal and voids recoveries; even indirect exposure (via broker) creates liability. Screening must happen at bind and at claim. Maintain an auditable sanctions log. As an MGA, build screening into the underwriting workflow — not a manual afterthought — and document decisions.",
    },
    {
      title: "Bribery / ABAC and anti-fraud",
      domain: "Compliance",
      body: "Anti-bribery & anti-corruption (ABAC) regimes — UK Bribery Act, US FCPA, French Sapin II — criminalise paying/accepting bribes anywhere, including via brokers or intermediaries. Reinsurers must conduct due diligence on brokers and cedents and have a 'adequate procedures' framework. Premiums routed via opaque vehicles or unusually high commissions to intermediaries are red flags. Document your broker onboarding due diligence — it's your defence if a partner is later found corrupt.",
    },
    {
      title: "Data protection / cross-border data",
      domain: "Compliance",
      body: "Cross-border reinsurance means moving personal and exposure data across jurisdictions. UK GDPR / EU GDPR govern personal data; many countries (incl. India DPDP Act, China PIPL) restrict data export. Ensure contracts include data-processing terms, lawful transfer mechanisms, and that exposure data sent to cat models is permitted. As COO, standardise a data-classification and transfer-mapping policy across all offices before, not after, an incident.",
    },
    {
      title: "Solvency II & capital basics",
      domain: "Regulation",
      body: "Solvency II is the EU/UK prudential regime for insurers/reinsurers: requires capital to cover a 1-in-200-year (99.5%) shock over one year (SCR). Pillar 1 = quantitative capital, Pillar 2 = governance/supervision (ORSA), Pillar 3 = disclosure. Reinsurers must be Solvency II-authorised (or equivalent) to write EU/UK business from third countries (with equivalence or a branch). Understanding SCR drivers helps you price capacity and explain why reinsurers are capital-constrained after large losses.",
    },
    {
      title: "Lloyd's of London market structure",
      domain: "Market",
      body: "Lloyd's is not an insurer but a market of syndicates, each backed by 'capital providers' (Names and corporate) managed by a managing agent. Business flows: broker → underwriter (syndicate) → syndicate accounts → Lloyd's central fund (mutual security). Lloyd's sets standards via the Lloyd's Market Association (LMA) and PRA/FCA regulate. To write at Lloyd's, a cover-holder needs accreditation; MGAs often act as Lloyd's cover-holders. Lloyd's results, central fund, and syndicate ratings are key market signals.",
    },
    {
      title: "Berkshire Hathaway Reinsurance",
      domain: "Market",
      body: "Berkshire Hathaway's reinsurance operations (led historically by Ajit Jain) are among the world's largest, writing huge limits and long-tail/asymmetric risks others won't — often on very large, low-frequency events. They are uniquely capital-flexible. Watch Berkshire's reinsurance results in quarterly/annual filings as a bellwether for capacity availability and pricing in the large-risk / long-tail segment. When Berkshire tightens, the market often hardens.",
    },
    {
      title: "The big reinsurers (Munich Re, Swiss Re, Hannover, SCOR)",
      domain: "Market",
      body: "The global reinsurance market is concentrated: Munich Re and Swiss Re are the largest, followed by Hannover Re, SCOR, and a strong tier of Lloyd's, Bermudian (RenaissanceRe, Arch, Everest), and alternative-capital players. Each publishes quarterly results and renewal outlooks (especially ahead of 1.1 January renewals). Track their combined ratios, rate-on-line commentary, and cat loadings as leading indicators of your own renewal terms.",
    },
    {
      title: "Renewal seasons: 1.1, 1.4, 1.6, 1.7",
      domain: "Market",
      body: "Reinsurance renewals cluster: 1 January (the biggest, global), 1 April (Japan), 1 June (Florida), 1 July (US/Lloyd's). Capacity and pricing set at 1.1 ripple through the year. Plan treaty renewals months ahead; gather your bordereaux, loss runs and exposure data early; and benchmark your cedent's results against market renewal commentary (Howden, Aon, Gallagher Re, Guy Carpenter publish renewal reports). A COO should know the renewal calendar cold.",
    },
    {
      title: "Reinsurance brokers and their role",
      domain: "Brokers",
      body: "Reinsurance brokers (Guy Carpenter, Aon Reinsurance Solutions, Gallagher Re, Howden/HTW, BMS, JLT/Willis) place treaty and facultative business between cedents and reinsurers. They advise on structure, pricing and capacity, and earn brokerage (typically a % of premium). For an MGA, the broker is often your route to capacity providers. Manage broker relationships proactively: share clean data, meet renewal deadlines, and give them a clear underwriting narrative — they will place your book faster and at better terms.",
    },
    {
      title: "Capacity providers and how to evaluate them",
      domain: "Brokers",
      body: "A 'capacity provider' is any entity putting up risk capital: traditional reinsurers, Lloyd's syndicates, ILS funds, cat bonds, or collateralised reinsurers. Evaluate each on: (1) financial strength (rating, capital); (2) appetite match to your book; (3) speed and reliability at renewal; (4) claims-paying behaviour; (5) security/collateral form (trust fund, LOC, funds-withheld). Diversify capacity so no single withdrawal breaks your programme. As COO, maintain a live capacity map by class of business.",
    },
    {
      title: "Security: trust funds, LOC, funds-withheld",
      domain: "Operations",
      body: "Reinsurance 'security' is how the cedent is protected against reinsurer non-payment. Forms: (1) funds-withheld — cedent holds premium, pays claims from it; (2) trust fund — assets held in trust for the cedent; (3) Letters of Credit (LOC) from a bank; (4) offshore collateral. Lower-rated reinsurers must post more security. As an MGA, understand what security your treaties require and ensure your capacity providers comply — non-compliant security can breach your own regulatory position.",
    },
    {
      title: "Claims handling and notification clauses",
      domain: "Operations",
      body: "Treaty 'claims cooperation' / notification clauses set time limits (often 'as soon as practicable' or a fixed days) to notify reinsurers of material claims, and outline cash-loss and large-loss notification thresholds. Late notification can let the reinsurer deny recovery. Maintain a claims log with notification timestamps, track open reserves, and reconcile claims between bordereaux and your own records monthly. Timely, documented claims handling is the difference between recovery and dispute.",
    },
    {
      title: "Building a COO operating rhythm",
      domain: "Leadership",
      body: "A multi-location reinsurance COO runs on rhythm: daily (cash position, premium/claims intake, sanctions/AML alerts), weekly (bordereaux reconciliation, loss-ratio tracking, broker follow-up), monthly (management accounts, reserving review, capacity utilisation), quarterly (board reporting, ORSA/ risk register, treaty performance), annually (renewals, audit, regulatory returns). Standardise reporting templates across offices so one dashboard reflects all locations — exactly what this tool is built for.",
    },
  ];

  // ----------------------------------------------------------
  // KNOWLEDGE BASE for the Q&A box
  // Each entry: keywords (for matching) + answer (markdown-ish text)
  // ----------------------------------------------------------
  const KNOWLEDGE = [
    {
      keywords: ["fronting", "fronting company", "local insurer", "cross border direct"],
      q: "When do I need a fronting company?",
      a: "You need a fronting insurer when local law requires risks to be insured by a domestically-licensed insurer and prohibits direct cross-border insurance/reinsurance of local insureds. The fronting insurer issues the local policy (for a fee) and cedes the risk — often 90-100% — to you as the international reinsurer. Fronting is common in jurisdictions that require 'domestication' of cover (e.g. parts of Latin America, Middle East, some Asian markets). Choose a fronting partner with a clean licence, good claims service, and a compatible regulatory regime. The fronting fee and ceding structure determine your economics.",
    },
    {
      keywords: ["sanction", "ofac", "ofsi", "sanctions list", "restricted party"],
      q: "How do sanctions affect reinsurance?",
      a: "Sanctions (UN, EU, UK OFSI, US OFAC) prohibit dealing with designated persons/entities and regions. Writing risk with a sanctioned party is a criminal offence, voids the contract, and can expose the reinsurer to penalties — even where exposure is indirect (via broker or sub-contract). You must screen cedents, insureds, beneficiaries and payment routes at bind and at claim, and keep an auditable record. Sanctions screening should be automated into the underwriting workflow, not manual. Reinsurance contracts include 'sanctions limitation and exclusion' clauses so cover doesn't apply to sanctioned exposure.",
    },
    {
      keywords: ["lloyd", "lloyds", "syndicate", "coverholder", "managing agent"],
      q: "How does Lloyd's of London work?",
      a: "Lloyd's is a market, not a single insurer. Syndicates (each run by a managing agent) underwrite business; capital is provided by Names and corporate members; Lloyd's central fund provides mutual security behind all syndicates. Business flows broker → underwriter → syndicate. To place business through Lloyd's as an MGA you typically become an accredited Lloyd's cover-holder (or use one). Lloyd's is regulated by the PRA and FCA. Watch Lloyd's annual results, central solvency, and the syndicate ratings (S&P) as market signals.",
    },
    {
      keywords: ["cayman", "cima", "captive", "cat bond spv", "special purpose vehicle"],
      q: "Cayman Islands reinsurance regulation (CIMA)",
      a: "The Cayman Islands Monetary Authority (CIMA) licenses reinsurers and captive insurers; Cayman is a leading domicile for captives and cat-bond SPVs (insurance special purpose vehicles). Cat-bond SPVs are regulated under the Special Purposes (Insurance) Vehicle framework — light-touch, ring-fenced, bankruptcy-remote. A Cayman reinsurer can write cross-border business but needs to satisfy local capital and conduct standards; the domicile is on the NAIC 'reciprocal' list for many US purposes. If you place cat bonds or set up SPVs, expect CIMA as the regulator. Verify current rules at cima.ky.",
    },
    {
      keywords: ["guernsey", "gfsc", "captive guernsey", "ilc"],
      q: "Guernsey reinsurance regulation (GFSC)",
      a: "The Guernsey Financial Services Commission (GFSC) regulates insurers/reinsurers and captives in Guernsey, a leading captive and PCC/ICC (protected/ incorporated cell company) domicile. Guernsey created the PCC structure, widely used to segregate reinsurer cells. Cell companies let a single licensed vehicle host multiple reinsurer 'cells' with legally ring-fenced assets. GFSC applies proportionate capital and governance rules. Useful for setting up segregated-portfolio reinsurance efficiently. Verify current rules at gfsc.gg.",
    },
    {
      keywords: ["fca", "uk fca", "conduct", "reporting uk", "prudential pra"],
      q: "UK regulation: FCA and PRA",
      a: "In the UK, insurers/reinsurers are dual-regulated: the PRA (Prudential Regulation Authority, part of the Bank of England) sets capital/solvency (Solvency UK); the FCA (Financial Conduct Authority) sets conduct, market integrity and consumer-protection rules. Firms must be PRA-authorised to write (re)insurance; MGAs operating as 'cover-holders' or intermediaries fall under FCA conduct rules and must register. Reporting: SMCR (Senior Managers & Certification Regime) applies; firms submit regulatory returns and report material events. Check current requirements at bankofengland.co.uk/prudential-regulation and fca.org.uk.",
    },
    {
      keywords: ["dubai", "difc", "dfsa", "uae reinsurance", "adgm"],
      q: "Dubai / UAE reinsurance regulation (DFSA / ADGM)",
      a: "Reinsurance in the UAE is regulated in two financial free zones and onshore: (1) DIFC — regulated by the DFSA (Dubai Financial Services Authority); (2) ADGM — regulated by the FSRA; (3) onshore — regulated by the UAE Insurance Authority/ Central Bank. A reinsurer established in DIFC or ADGM can write cross-border business into the region but must meet capital, governance and conduct standards; onshore insurers must use locally-admitted reinsurers for some compulsory lines. If you want a regional reinsurance hub, DIFC and ADGM are the common domiciles. Verify current rules at dfsa.ae and adgm.com.",
    },
    {
      keywords: ["proportional", "quota share", "surplus treaty", "cession"],
      q: "Proportional reinsurance types",
      a: "Proportional reinsurance shares premium and losses in agreed proportions. Quota share: a fixed % of every policy. Surplus: a variable %, only on risks exceeding the cedent's retention, expressed in 'lines' of capacity. Both pay a ceding commission. Proportional cover frees the cedent's capacity and stabilises results, and is the natural structure for an MGA placing a book of homogeneous business with a capacity provider.",
    },
    {
      keywords: ["non proportional", "excess of loss", "xol", "attachment", "retention", "layer"],
      q: "Non-proportional / excess-of-loss reinsurance",
      a: "In non-proportional (excess-of-loss, XoL) reinsurance the reinsurer pays losses above a retention (attachment point) up to a limit. Layers stack above each other. Reinstatements top up the limit after a loss (often for additional premium). XoL protects severity/accumulation — typical for catastrophe and clash cover. Price is a rate-on-line (% of the limit) reflecting expected loss + loadings. Track attachment vs your modelled return periods and reinstatement consumption.",
    },
    {
      keywords: ["treaty statement", "read treaty", "loss ratio", "profitable treaty", "bordereaux"],
      q: "How to tell if a treaty is profitable",
      a: "A profitable treaty shows: (1) a loss ratio comfortably within the sliding-scale corridor (so the cedent earns full commission without clawback); (2) stable or improving loss ratio period-on-period; (3) adequate reserves with IBNR not creeping up unexplained; (4) written premium roughly matching earned (no unsustainable growth); (5) the cedent meeting underwriting guidelines (no out-of-appetite risks). Deteriorating loss ratios, rising IBNR, or constant reinstatement use are red flags. Reconcile the treaty statement against bordereaux every period.",
    },
    {
      keywords: ["parametric", "trigger", "basis risk"],
      q: "Parametric insurance",
      a: "Parametric insurance pays a pre-agreed amount when an objective trigger (e.g. magnitude, wind speed, rainfall) is breached, rather than indemnifying actual loss. Advantages: fast, certain payouts, low claims-handling cost. Disadvantage: basis risk — the trigger may not match the actual loss suffered. Best for fast-cash-need and hard-to-indemnify exposures. Disclose basis risk clearly and set triggers at meaningful thresholds relative to the insured's exposure.",
    },
    {
      keywords: ["cat bond", "ils", "insurance linked securities", "collateralised"],
      q: "Catastrophe bonds & ILS",
      a: "Cat bonds transfer reinsurance risk to capital-market investors via a bankruptcy-remote SPV; if a trigger fires, investor principal is written down to pay the sponsor. Benefits: fully-collateralised (no credit risk to sponsor), diversifies capital. ILS funds invest in cat bonds and collateralised reinsurance. Cat bonds typically attach at higher return periods (1-in-30 to 1-in-50+) than traditional XoL. Artemis.bm is the standard market intelligence source.",
    },
    {
      keywords: ["ibnr", "reserve", "triangle", "run off", "tail"],
      q: "IBNR and reserving",
      a: "IBNR (Incurred But Not Reported) covers claims that have occurred but are not yet reported or settled. Actuaries estimate IBNR from loss-development triangles (accident year × development year). Long-tail lines (casualty, professional) develop over many years and need larger IBNR; short-tail (property cat) settles quickly. Always check whether your treaty statement reserves include IBNR or only paid + case reserves — under-reserving is the classic way a 'profitable' treaty turns into a loss years later.",
    },
    {
      keywords: ["combined ratio", "loss ratio", "expense ratio", "underwriting profit"],
      q: "Combined ratio and underwriting profit",
      a: "Loss ratio = incurred losses / earned premium. Expense ratio = acquisition + admin cost / written premium. Combined ratio = loss + expense ratio; below 100% is an underwriting profit. A combined ratio above ~100% sustained means the book is underpriced or mis-reserved. Investment income can offset a marginal combined ratio (the 'combined operating ratio'). Reinsurers manage hard to the combined ratio.",
    },
    {
      keywords: ["capacity provider", "evaluate reinsurer", "rating", "security"],
      q: "How to evaluate a capacity provider",
      a: "Evaluate each capacity provider on: (1) financial strength (S&P/A.M. Best rating, capitalisation); (2) appetite fit to your book (class, geography, attachment); (3) reliability and speed at renewal; (4) claims-paying record and behaviour; (5) security/collateral form (funds-withheld, trust fund, LOC). Diversify so the withdrawal of one provider doesn't break your programme. Keep a live 'capacity map' by class of business and renew it ahead of each season.",
    },
    {
      keywords: ["broker", "reinsurance broker", "relationship", "placement"],
      q: "Managing reinsurance broker relationships",
      a: "Reinsurance brokers (Guy Carpenter, Aon Reinsurance Solutions, Gallagher Re, Howden, BMS) place your treaty/facultative business with capacity providers. To get the best placements: provide clean, timely data (bordereaux, loss runs, exposure); meet renewal deadlines; give brokers a crisp underwriting narrative and differentiated risk story; and benchmark their placements. Treat brokers as partners, not vendors — a well-briefed broker places your book faster and on better terms. Avoid relying on a single broker for all capacity.",
    },
    {
      keywords: ["renewal", "1.1", "january renewal", "season", "renewal calendar"],
      q: "Reinsurance renewal seasons",
      a: "Renewals cluster: 1 January (global, largest), 1 April (Japan), 1 June (Florida/US wind), 1 July (US/Lloyd's). Capacity and pricing set at 1.1 ripple through the year. Prepare months ahead: assemble bordereaux, loss runs and exposure data; review loss ratios vs market; and set renewal strategy with your broker. Major brokers publish renewal reports (rates, capacity, cat loadings) — read them as leading indicators for your own terms.",
    },
    {
      keywords: ["reinstatement", "aggregate limit", "exhaust"],
      q: "Reinstatements and aggregate limits",
      a: "An XoL limit is topped up by reinstatements after a loss (often for additional pro-rata premium). Total aggregate cover = (1 + reinstatements) × limit. Once reinstatements are exhausted, the treaty pays no more that period — you're running bare. Track reinstatement consumption through the year and factor remaining capacity into your underwriting of peak-season (e.g. hurricane) exposure.",
    },
    {
      keywords: ["currency", "fx", "exchange", "usd gbp", "euro"],
      q: "Currency risk in cross-border reinsurance",
      a: "Cross-border reinsurance creates FX exposure: premiums and claims may be in different currencies to your accounting currency. Match assets and liabilities by currency where possible (currency 'matching'); use FX forwards or natural hedging to manage mismatch. A long-tail book in a depreciating currency can erode reserves. As a global reinsurer, set a currency policy: which currencies you'll write, how you hedge, and tolerance limits for net open positions.",
    },
    {
      keywords: ["interest rate", "bond", "investment income", "yield"],
      q: "Why interest rates matter to reinsurers",
      a: "Reinsurers are large investors; investment income is a major component of total return and offsets a marginal underwriting combined ratio. Rising rates boost new-money yields but mark down existing bond portfolios. Long-tail reinsurers (casualty) benefit more from higher rates because reserves invest longer. Watch central-bank rates (BoE, ECB, Fed) and government-bond yields — they drive both your investment income and the discounting of long-tail reserves under Solvency II.",
    },
    {
      keywords: ["cat", "natural catastrophe", "earthquake", "hurricane", "event"],
      q: "Natural catastrophe exposure",
      a: "Cat exposure drives the largest single losses in reinsurance. Track active perils (Atlantic hurricane season Jun-Nov; European windstorm Oct-Mar; typhoon season; earthquake anywhere). Use your treaty's event definition and hours clause to know how multiple events aggregate. Monitor live cat feeds (this dashboard's Catastrophes tab pulls USGS earthquakes and GDACS alerts) and reconcile against your in-force exposure by zone. After a major event, immediately estimate potential recoveries and notify capacity providers.",
    },
    {
      keywords: ["warranty", "embedded", "service contract", "brand"],
      q: "Warranty-linked / embedded insurance",
      a: "Warranty-linked insurance embeds cover within a product sale (appliance, electronics, vehicle), underwritten by a reinsurer behind a brand. The brand distributes; the (re)insurer carries underwriting risk. Watch data quality, claims leakage, and regulatory classification (insurance vs service contract varies by jurisdiction). It's a high-volume, low-severity model — manage it on portfolio analytics, not individual claims, and price for the loss ratio plus acquisition economics.",
    },
    {
      keywords: ["or sa", "operations", "single point of contact", "multi location", "coo", "reporting"],
      q: "Running multi-location operations as COO",
      a: "A multi-location reinsurance COO needs one source of truth: standardised reporting templates (cash, premium, claims, loss ratio, capacity, sanctions alerts) across every office, so a single dashboard reflects the whole group. Set a fixed operating rhythm (daily/weekly/monthly/quarterly/annual), centralise counterparty and regulatory data, and make every office report on the same definitions. The goal is that you, as single point of contact, can see all locations' positions without asking — which is exactly why this dashboard is built the way it is.",
    },
  ];

  // ----------------------------------------------------------
  // REGULATORY & MARKET REFERENCE (links verified as stable public sites)
  // ----------------------------------------------------------
  const REGULATORS = [
    { name: "UK — FCA (conduct)", role: "Financial Conduct Authority", url: "https://www.fca.org.uk/", note: "Conduct, SMCR, market integrity for firms and intermediaries." },
    { name: "UK — PRA / Bank of England", role: "Prudential Regulation Authority", url: "https://www.bankofengland.co.uk/prudential-regulation", note: "Solvency UK, capital and prudential supervision of reinsurers." },
    { name: "Cayman — CIMA", role: "Cayman Islands Monetary Authority", url: "https://www.cima.ky/", note: "Reinsurers, captives, cat-bond SPVs (special purpose vehicles)." },
    { name: "Guernsey — GFSC", role: "Guernsey Financial Services Commission", url: "https://www.gfsc.gg/", note: "Captives, PCC/ICC cell companies, reinsurers." },
    { name: "Dubai — DFSA (DIFC)", role: "Dubai Financial Services Authority", url: "https://www.dfsa.ae/", note: "Reinsurers in the DIFC free zone." },
    { name: "UAE — ADGM / FSRA", role: "Financial Services Regulatory Authority", url: "https://www.adgm.com/regulatory-authority", note: "Reinsurers in the ADGM free zone." },
    { name: "Bermuda — BMA", role: "Bermuda Monetary Authority", url: "https://www.bma.bm/", note: "Leading global reinsurance domicile; Solvency II equivalence." },
    { name: "EU — EIOPA", role: "European Insurance and Occupational Pensions Authority", url: "https://www.eiopa.europa.eu/", note: "Solvency II framework and equivalence." },
    { name: "US — NAIC", role: "National Association of Insurance Commissioners", url: "https://content.naic.org/", note: "US state insurance regulation, accredited reinsurers, trust funds." },
    { name: "Sanctions — UK OFSI", role: "Office of Financial Sanctions Implementation", url: "https://www.gov.uk/government/organisations/office-of-financial-sanctions-implementation", note: "UK sanctions lists and reporting obligations." },
    { name: "Sanctions — US OFAC", role: "Office of Foreign Assets Control", url: "https://ofac.treasury.gov/", note: "US sanctions lists (SDN) and compliance." },
    { name: "Sanctions — UN", role: "UN Security Council Consolidated List", url: "https://main.un.org/securitycouncil/en/unsc-consolidated-list", note: "UN-designated persons and entities." },
  ];

  const MARKET_WATCH = [
    { name: "Lloyd's of London", url: "https://www.lloyds.com/", note: "Market results, newsroom, central fund." },
    { name: "Berkshire Hathaway", url: "https://www.berkshirehathaway.com/", note: "Reinsurance results & shareholder letters." },
    { name: "Munich Re", url: "https://www.munichre.com/", note: "World's largest reinsurer; renewal outlooks." },
    { name: "Swiss Re", url: "https://www.swissre.com/", note: "Sigma research and quarterly results." },
    { name: "Hannover Re", url: "https://www.hannover-re.com/", note: "Major treaty reinsurer; renewal guidance." },
    { name: "SCOR", url: "https://www.scor.com/", note: "Large French reinsurer." },
    { name: "RenaissanceRe", url: "https://www.renre.com/", note: "Bermudian; cat and ILS leader." },
    { name: "Everest Group", url: "https://www.everestglobal.com/", note: "Global reinsurer and insurance." },
    { name: "Arch Capital", url: "https://www.archgroup.com/", note: "Bermudian; specialty and mortgage." },
    { name: "Artemis.bm", url: "https://www.artemis.bm/", note: "Cat bond / ILS market intelligence." },
    { name: "Reinsurance News", url: "https://www.reinsurancene.ws/", note: "Daily reinsurance market news." },
    { name: "Insurance Journal", url: "https://www.insurancejournal.com/", note: "Global P&C insurance news." },
  ];

  const RENEWAL_CALENDAR = [
    { date: "1 January", name: "Global renewals", note: "The largest reinsurance renewal; sets tone for the year." },
    { date: "1 April", name: "Japan renewals", note: "Japanese insurers renew treaties." },
    { date: "1 June", name: "Florida / US wind", note: "US coastal property renewals ahead of hurricane season." },
    { date: "1 July", name: "US / Lloyd's", note: "US treaty and Lloyd's business renewals." },
  ];

  function todayIndex() {
    // rotate tidbit by day-of-year so it changes daily
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - start) / 86400000);
    return dayOfYear % CURRICULUM.length;
  }

  return {
    CURRICULUM,
    KNOWLEDGE,
    REGULATORS,
    MARKET_WATCH,
    RENEWAL_CALENDAR,
    todayIndex,
  };
})();
