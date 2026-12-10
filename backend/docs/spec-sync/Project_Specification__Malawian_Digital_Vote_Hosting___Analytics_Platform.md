# **Project Specification: Malawian Digital Vote Hosting & Analytics Platform**

## **1\. Executive Summary & Vision**

### **1.1 Context & Problem Statement**

In Malawi, hosting organizational elections, church committee votings, university club ballots, and award shows traditionally relies on physical gatherings, paper ballots, or informal messaging channels. Physical voting incurs significant logistical costs (venue hires, printing, tallying delays) and leads to low voter turnout due to geographical and scheduling constraints.

### **1.2 Core Solution**

This platform is a multi-tenant, cloud-based web application tailored for the Malawian context. It enables hosts (churches, SACCOs, institutions, award bodies, and local SMEs) to create digital "Polling Stations," run timed voter registrations, execute secure voting windows, and view real-time analytics. This project builds directly upon an existing church voting web application, expanding its core architecture into a general-purpose SaaS platform.

## **2\. Target Audience & Local Use Cases**

> 1. **Churches & Faith-Based Organizations**  
   * *Use Case:* Guild elections, elder appointments, executive council voting.  
   * *Need:* Secure, restricted voting for registered members only.  
> 2. **SACCOs, Cooperatives & Associations**  
   * *Use Case:* AGM voting, board member selection, policy approvals.  
   * *Need:* Verifiable single-vote enforcement per member, strict registration caps.  
> 3. **Entertainment & Media Award Hosts**  
   * *Use Case:* Local music awards, fashion shows, university SRC awards.  
   * *Need:* High-capacity open voting across nominees in multiple categories.  
> 4. **Malawian SMEs & Market Researchers**  
   * *Use Case:* Product preference polls, consumer feedback surveys in urban centers (Blantyre, Lilongwe, Zomba, Mzuzu).  
   * *Need:* Fast, frictionless survey setups without login barriers.

## **3\. Technology Stack & Architectural Strategy**

### **3.1 Stack Breakdown**

| Layer | Recommended Technology | Justification |
| :---- | :---- | :---- |
| **Frontend Framework** | **Next.js** (App Router) | Server-Side Rendering (SSR) and React Server Components for optimal performance on low-bandwidth Malawian networks (3G/4G). |
| **Design System & Styling** | **Material Design 3 (M3)** \+ **TailwindCSS v4** | Adheres strictly to Material Design 3 principles (dynamic color system, surface tones, elevation, and layout grids) combined with TailwindCSS v4 for utility-first styling. |
| **Iconography** | **Material Icons** & **React Icons** | **Material Design Icons** for all system, navigation, and UI actions; **React Icons** exclusively reserved for brand icons (e.g., PayChangu, Airtel, TNM, social media logos). |
| **Repository Structure** | **Unified Codebase (Same Repo)** | Built directly within the existing repository created for the original church voting application, extending its codebase into a multi-tenant platform. |
| **Backend Framework** | **Node.js \+ Express.js** (TypeScript) | Explicit Object-Oriented Programming (OOP) design patterns (Controllers, Services, Repositories). |
| **Package Manager** | **pnpm** | Efficient monorepo / workspace handling for shared TypeScript interfaces between frontend and backend. |
| **Database** | **PostgreSQL** hosted on **Neon DB** (via Vercel) | Serverless Postgres with instant branching capabilities and autoscaling capabilities. |
| **Media Management** | **Cloudinary** | Direct browser-signed uploads for candidate/product images to minimize backend CPU overhead. |
| **Payment Gateway** | **PayChangu API** | Local Malawian payment aggregator supporting **Airtel Money**, **TNM Mpamba**, and Cards. |

### **3.2 UI Design System & Color Palette Tokens**

The user interface follows Material Design 3 surface and color role specifications using custom theme tokens configured in TailwindCSS v4:

| Color Token | Hex Code | Material Design 3 Role / Usage Specification |
| :---- | :---- | :---- |
| **Platinum** | \#F0F5F8 | Primary background, root canvas, and elevated card/container surface fills. |
| **Alabaster Grey** | \#DADFE1 | Inactive states, disabled button backgrounds, outline borders, and divider lines. |
| **Pacific Cyan / Fresh Sky** | \#2DAEEB | Primary accents, interactive buttons, active navigation indicators, progress bars, and focal points. |
| **Carbon Black** | \#1D2124 | Icon fills, primary typography, high-contrast headings, and body text. |
| **Red Ochre** | \#D62600 | Error alerts, destructive actions (e.g., delete candidate/station), and validation flags (paired with low-opacity background containers). |

### **3.3 System Architecture Overview**

* **Frontend Layer (Next.js \+ Material Design 3 \+ TailwindCSS v4):**  
  * Built within the same repository as the original church voting web application.  
  * Implements Material Design 3 UI component patterns (cards, floating action buttons, top/bottom navigation, modal dialogs) using the defined color palette tokens.  
  * Material Design Icons used for core UI interactions with \#1D2124 (Carbon Black) styling; react-icons strictly used for brand/provider badges.  
  * Client-side draft state persistence (Web Storage / IndexedDB) preserving uncommitted wizard progress across browser sessions.  
  * Direct Browser Uploads to Cloudinary CDN for candidate images.  
  * REST / JSON API communication with backend using shared TypeScript interfaces.  
* **Backend Layer (Express.js \- OOP Structure):**  
  * Interfaces with serverless PostgreSQL via Prisma or Drizzle ORM.  
  * Handles transaction verification and Webhook event listeners from the PayChangu API.

## **4\. Operational Modes & Voter Authorization Models**

The system supports two core operational modes configurable per Polling Station by the host:

### **4.1 Mode A: Restricted / In-Group Voting (High Security)**

Used for official elections (churches, SACCOs, executive boards).

* **Registration Phase:**  
  * Host defines a **Registration Time Window** (start & end timestamps) and an optional **Maximum Voter Cap** ![][image1].  
  * System generates a dedicated shareable Registration Link containing the polling\_station\_id.  
  * Users enter their **Email Address** and a custom/generated **4 or 6-character alphanumeric passkey**.  
* **Anti-Abuse & Rate Limiting:**  
  * IP Address tracking logs unique subnet hits to flag rapid multiple registrations from single endpoints.  
  * System auto-closes registration when the deadline arrives OR when ![][image2].  
* **Voting Phase:**  
  * Voting link opens only after registration is officially closed.  
  * Voter submits their registered Email \+ Passkey to unlock their digital ballot.  
  * System enforces **Strict 1-Vote per Category** rule per registered voter.

### **4.2 Mode B: Open / Unrestricted Voting (Low Friction)**

Used for public awards, community opinion polls, and SME market research.

* No pre-registration phase required.  
* Instant access via public polling station link.  
* Basic device fingerprinting / IP throttling to reduce voter spamming without blocking low-friction engagement.

### **4.3 Voter Ballot Interface & Interaction Mechanics**

Once voter registration closes and the voting session is activated, the system generates a unique **Voting Link**. Voters access the digital ballot using their temporary credentials, email \+ passkey, or token.  
`[ Unique Voting Link ]`  
         `│`  
         `▼`  
`[ Passkey / Credential Auth ]`  
         `│`  
         `▼`  
`[ Digital Ballot Page ]`  
 `├── Category Container 1 ──► 2-Column Grid [ Candidate A | Candidate B ]`  
 `├── Category Container 2 ──► 2-Column Grid [ Candidate C | Candidate D ]`  
 `└── Mandatory Submit Button (Disabled until ALL categories voted)`

#### 

#### 

#### 

#### **Ballot Layout & Selection UI**

> 1. **Category Separation:** Each position/category is rendered inside a distinct, elevated M3 card container with the position title displayed at the top header.  
> 2. **Two-Column Candidate Grid:** Candidates in each category are arranged in a responsive 2-column grid displaying the candidate's Cloudinary image, full name, and contesting position.  
> 3. **Interactive Visual Feedback:**  
   * Tapping a candidate card selects that candidate for the category.  
   * Upon selection, a checkmark icon (![][image3]) overlay appears on the candidate card image, and the image applies a subtle blur effect (backdrop-blur-sm).  
   * Exactly 1 candidate can be selected per position. Selecting a different candidate in the same category automatically unchecks and unblurs the previous candidate.  
> 4. **Validation & Submission Enforcement:**  
   * Voters are free to change their selected candidates across all categories prior to submission.  
   * **Mandatory Ballot Completion:** The "Submit Ballot" button remains strictly disabled until the voter has selected a candidate in **every single category**. Partial ballot submission is prohibited.

#### **Post-Submission Result Visibility Modes**

Configured by the host during station setup:

* **Option A (Immediate Live Results):** Upon submitting the ballot, the voter is immediately redirected to a live election progress dashboard displaying real-time vote distribution across all categories.  
* **Option B (Concealed Results):** Upon submission, the voter sees a completion confirmation page. Election results remain hidden until the voting duration window officially elapses.

## 

## 

## 

## **5\. Host Account Architecture & Authentication Lifecycle**

### **5.1 Host Onboarding & Signup Selection Flow**

Upon accessing the web application, hosts are presented with an M3-styled landing dialog prompting them to either **Sign In** or **Sign Up**. When initiating the **Sign Up** path, hosts must choose between two distinct account tier models designed to balance data retention needs with server resource management:

                     `[ Host Sign Up ]`  
                            `│`  
         `┌───────────────┴───────────────┐`  
         `▼                                    ▼`  
 `[ Temporary Account ]             [ Long-Term Account ]`  
          `│                                  │`  
 `┌───────┴───────┐               ┌───────┴───────┐`  
 `│ Account & Data│                  │ Permanent ID    │`  
 `│ Deleted 7 Days│                  │ Must Login      │`  
 `│ Post-Election │                  │Every 6 Months   │`  
 `└───────────────┘               └───────────────┘`

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### **1\. Temporary Account Model**

* **Purpose:** Built for single-use event organizers (e.g., annual church AGM, one-time community ballot).  
* **Data Retention Lifecycle:** The account credentials, polling station, voter registrations, candidates, and raw vote data are **automatically purged from the database 7 days after the election concludes**.  
* **Explanatory Modal Requirement:** Selecting "Temporary Account" triggers a Material Design 3 confirmation modal stating:*"Notice: Temporary Accounts and all associated polling data, candidate media, voter records, and election analytics will be permanently deleted 7 days after your election concludes. Please ensure you export all required reports prior to expiration."*

#### **2\. Long-Term (Permanent) Account Model**

* **Purpose:** Designed for recurring hosts (e.g., institutional event managers, media award bodies, ongoing SME survey runners).  
* **Data Retention Lifecycle:** The host profile and login credentials remain permanently active, subject to an **inactivity rule requiring login at least once every 6 months** to keep the account alive. Past election results are purged 7–14 days post-election unless the host subscribes to the **Premium Package**, which enables permanent historical result archiving.  
* **Explanatory Modal Requirement:** Selecting "Long-Term Account" triggers an M3 confirmation modal stating:*"Notice: Your account profile will remain active indefinitely, provided you log in at least once every 6 months. Historical election results require an active Premium Package subscription to be archived permanently. Free accounts must log in periodically to prevent inactivity purging."*

### **5.2 Host Credentials & Form UI/UX Standards**

#### **Credential Fields**

During account setup (for both Temporary and Long-Term options), hosts must supply:

> 1. **Username:** Unique alphanumeric display and login handle.  
> 2. **Password:** Strong password meeting security thresholds.  
> 3. **Email Address:** Used for automated lifecycle warnings (e.g., 6-month inactivity alerts for long-term accounts, 48-hour deletion warnings for temporary accounts).

#### **Material Design 3 Form Implementation Guidelines**

All login and signup forms must adhere strictly to M3 component design rules and web accessibility best practices:

* **Outlined Text Fields:** Utilizing \#DADFE1 (Alabaster Grey) for inactive borders, transitioning to \#2DAEEB (Pacific Cyan) upon active focus, with floating label animations.  
* **Password Visibility Toggle:** Include a trailing interactive Material Icon (visibility / visibility\_off) rendered in \#1D2124 (Carbon Black) allowing users to show/hide plaintext passwords.  
* **Browser Autofill Integration:** Form elements must include standard HTML attributes (autocomplete="username", autocomplete="current-password", autocomplete="new-password", autocomplete="email") to support native browser and credential manager autofill.  
* **Validation & Error Feedback:** Field validation messages use \#D62600 (Red Ochre) typography paired with low-opacity background container fills (\#D6260015).

### **5.3 Phased Email Verification Logic**

* **Closed Beta Phase (Launch):** To focus testing strictly on core voting mechanics and lower onboarding friction during initial trials, **email verification is completely bypassed**. Upon form submission, the host is immediately logged into their session.  
* **Main Production Release:** Email verification is strictly enforced. Upon registration, the system dispatches an automated verification link. The host must confirm their email before logging in for the first time.

## **6\. Host Dashboard Layout, Setup Wizard & Live Analytics Engine**

### **6.1 Dashboard Layout & Responsive Navigation Architecture**

Upon successful authentication, the host is navigated directly to the main **Dashboard**. The interface dynamically adapts across mobile and desktop viewports:

#### **Mobile Navigation Layout**

* **Menu Trigger:** A fixed, floating rounded menu button positioned at the top-left of the viewport.  
* **Navigation Modal Position:** Tapping the menu button toggles a Material Design 3 menu modal anchored at the top-left of the screen, maintaining a 2-unit margin (ms-2 / margin-left: 0.5rem) relative to the screen edge, mirroring the button's margin alignment.  
* **Backdrop Overlay:** The modal overlay uses \#1D2124 (Carbon Black) at 40% opacity with a backdrop blur effect (backdrop-blur-sm). Tapping anywhere on the overlay dismisses the modal menu.  
* **Modal Options:** Contains two action items: **Profile** and **Logout**.

#### **Desktop Navigation Layout**

* **Header Navbar:** Displays a top navigation bar containing the application branding along with direct link actions for **Profile** and **Logout**.

### **6.2 Dashboard Empty State vs. Active Session States**

> 1. **Empty State (No Voting Sessions Found):**  
   * Displays a prominent central vector graphic featuring a large, low-opacity empty-state icon rendered in \#DADFE1 (Alabaster Grey).  
   * Accompanied by descriptive guidance text: *"You have no voting sessions setup or completed voting sessions. Start one to begin."*  
   * Displays a primary action button labeled **"Create Voting Session"** styled in \#2DAEEB (Pacific Cyan).  
   * **Floating Action Button Rule:** The floating rounded \+ button at the bottom-right is **explicitly hidden** during the empty state to avoid redundant primary actions.  
> 2. **Populated State (Existing Sessions Found):**  
   * Displays a structured grid/list of active, scheduled, and past voting sessions.  
   * **Floating Action Button (FAB):** Activates a fixed, rounded floating action button at the bottom-right of the screen containing strictly a \+ Material Icon. Tapping the FAB initiates the Polling Station Setup Wizard.

### **6.3 Step-by-Step Polling Station Setup Wizard**

> 1. **Step 1: Position / Category Definition:** The host defines all categories/positions subject to voting.  
> 2. **Step 2: Nominee / Candidate Assignment:** Positions are rendered sequentially in rectangular list containers. Tapping the \+ icon on a category opens an M3 candidate modal (Candidate Name field \+ Cloudinary image upload). Candidates can be edited or removed prior to saving.  
> 3. **Step 3: Voter Registration Session Configuration:** Host sets voter cap (![][image1]) and registration duration window, generating a shareable registration link.  
> 4. **Step 4: Voting Window Activation & Constraints:** Once registration closes, host configures the voting window duration, strictly enforced by a system cap of no more than 24 hours (![][image4]).

### **6.4 Client-Side Draft State Persistence**

All wizard input states are saved in real-time to client browser storage (localStorage / IndexedDB). If the host closes the browser or loses connectivity, re-opening the application restores them directly to their last active wizard step.

### **6.5 Host Live Analytics Engine & UX Architecture**

Based on real-time operational dashboard UX best practices, the analytics interface minimizes cognitive load while delivering instant visibility into active voting sessions1.  
`┌───────────────────────────────────────────────────────────────────────┐`  
`│                       [ KPI Overview Cards ]                          │`  
`│  ┌────────────────┐  ┌────────────────┐  ┌─────────────────────────┐  │`  
`│  │ Total Turnout  │  │ Ballots Cast   │  │ Time Remaining          │  │`  
`│  │ 84.2% (Gauge)  │  │ 421 / 500      │  │ 03h 42m (Countdown)     │  │`  
`│  └────────────────┘  └────────────────┘  └─────────────────────────┘  │`  
`├───────────────────────────────────────────────────────────────────────┤`  
`│                     [ Live Category Breakdown ]                       │`  
`│  Position: Chairperson                                                │`  
`│  Candidate A: ██████████████████████░░░░ 68% (286 votes) [LEADER]     │`  
`│  Candidate B: █████████░░░░░░░░░░░░░░░░░ 32% (135 votes)              │`  
`├───────────────────────────────────────────────────────────────────────┤`  
`│                   [ Real-time Connection Status ]                      │`  
`│  ● Live WebSockets Connected | Data Freshness: Just now               │`  
`└───────────────────────────────────────────────────────────────────────┘`

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### **1\. Real-Time Data Synchronization**

* **Data Transmission:** Powered by WebSockets (or periodic low-overhead polling every 3–5 seconds on weak mobile data connections) to feed live vote totals without requiring page refreshes3.  
* **Freshness Indicator:** Displays an explicit status badge (● Live WebSockets Connected \| Last Updated: 2s ago) to establish user trust in data currency2.

#### **2\. High-Level KPI Summary Cards**

Positioned in the upper quadrant following natural visual scan patterns1:

* **Turnout Gauge:** Visual ring chart displaying percentage of registered voters who have successfully cast ballots (![][image5])2.  
* **Raw Ballot Counter:** Numeric display of total cast votes versus total eligible registered count2.  
* **Session Countdown Timer:** Active countdown clock showing remaining time before the 24-hour voting window closes.

#### **3\. Category Leaderboard Cards**

* Each position/category displays a horizontal stacked progress bar showing candidate vote distribution3.  
* Color semantics: \#2DAEEB (Pacific Cyan) highlights the current leading candidate in each category, while \#DADFE1 (Alabaster Grey) represents non-leading options1.  
* Real-time percentages and raw vote counts update dynamically with animated CSS micro-transitions3.

#### **4\. Progressive Disclosure Audit Log**

* Tapping a category card expands a detailed audit drawer showing timestamped voter check-in activity1.  
* **Ballot Secrecy Guarantee:** Audit logs confirm *that* a registered voter has cast their ballot without linking their identity to specific candidate selections, preserving election integrity while providing complete auditability3.  
* **Export Controls:** Includes one-touch buttons to download raw summary reports in PDF or CSV formats3.

## **7\. Business Model & Payment Integration Strategy**

### **7.1 Payment Gateway: PayChangu (Malawi)**

* PayChangu provides API integration for mobile money collection across **Airtel Money** and **TNM Mpamba**, alongside bank cards (VISA/Mastercard).

### **7.2 Tiered Pricing Structure**

> 1. **Pay-Per-Use Model (Single Election Pass):**  
   * Target: One-off church elections, annual student guild polls.  
   * Model: One-time fee via PayChangu per election cycle.  
   * Data Policy: Live election data available during the event; results & registered credentials remain accessible for **7–14 days post-election** before automatic purging.  
> 2. **Premium Subscription Tier (Institutional Plan):**  
   * Target: Larger organizations, recurring event managers, research agencies.  
   * Model: Monthly/Annual recurring subscription.  
   * Data Policy: Permanent archiving of past election records, candidate statistics, and historical voter demographics.

## **8\. Database Entity Relationship Overview (Conceptual)**

* **Users (Hosts):** Creates and manages multiple Polling Stations (Stores account\_type: TEMPORARY \| LONG\_TERM, last\_login\_at, email\_verified\_at).  
* **Polling Stations:** Contains multiple Categories/Positions and logs Registered Voters (Stores registration\_window\_ends, voting\_window\_ends, max 24h voting cap, results\_visibility: IMMEDIATE \| CONCEALED).  
* **Categories:** Holds multiple Candidates/Options.  
* **Registered Voters:** Linked to a Polling Station and casts Cast Votes.  
* **Cast Votes:** Stores category selection records tied to an authenticated voter.

## **9\. Development Lifecycle Summary**

> 1. Codebase extension setup within the existing church voting application repository.  
> 2. Backend setup using Express \+ TypeScript with OOP repository patterns.  
> 3. PostgreSQL schema setup on Neon DB via Vercel integration.  
> 4. Frontend UI build using **Next.js** App Router, adopting Material Design 3 guidelines, TailwindCSS v4, custom theme color tokens (Platinum, Alabaster Grey, Pacific Cyan, Carbon Black, Red Ochre), Material Icons for system UI, and react-icons for brand assets.  
> 5. Implementation of Host Dashboard, M3 forms, Setup Wizard, and Draft State Persistence.  
> 6. Implementation of Voter Ballot Interface (2-column candidate grid, checkmark overlay \+ image blur, single-vote per position, mandatory completion, and post-submission result visibility config).  
> 7. Integration of Host Live Analytics Dashboard (WebSocket real-time sync, KPI cards, category leaderboards, audit logs).  
> 8. Cloudinary client-side upload signature setup.  
> 9. PayChangu payment integration and webhooks (Post-Beta).

## **10\. Recommendations & Deep-Search Technical Guidelines**

### **10.1 PayChangu Payment Integration Best Practices**

> 1. **Integration Modality Selection:**  
   * Use **Hosted Standard Checkout** (POST /payment) for web-based host subscription payments and election fee settlements to delegate PCI-DSS compliance and payment form hosting directly to PayChangu.  
   * Utilize **Direct Mobile Money API** (POST /mobile-money/payments/initialize) if building native mobile applications or embedded checkout experiences requiring custom mobile UI overlays.  
> 2. **Mobile Money Operator Reference Mapping:**  
   * **Airtel Money Operator Reference ID:** 20be6c20-adeb-4b5b-a7ba-0769820df4fb.  
   * **TNM Mpamba Operator Reference ID:** 27494cb5-ba9e-437f-a114-4e7a7686bcca.  
   * **Changu Wallet Operator Reference ID:** 550c35a2-86aa-4590-9931-8f23e664cee9.  
> 3. **Server-Side Verification Protocol:**  
   * Never trust client-side browser redirects or success callbacks alone to mark payment as complete.  
   * Always verify transaction finality via server-to-server queries: GET https\://api.paychangu.com/verify-payment/{tx\_ref} for standard sessions, or GET https\://api.paychangu.com/mobile-money/payments/{chargeId}/verify for direct mobile charges.  
> 4. **Webhook Security & Signature Verification:**  
   * Implement a dedicated endpoint to process asynchronous PayChangu webhooks.  
   * Authenticate incoming webhooks by calculating an HMAC-SHA256 hash on the raw unparsed JSON payload using your API secret key, comparing it against the signature field using a constant-time equality check.  
   * Return an explicit HTTP 200 OK response to acknowledge receipt and prevent PayChangu's automated exponential backoff retries.  
> 5. **Idempotency & Four-Point Fulfillment Rules:**  
   * Assign unique, non-sequential transaction references (tx\_ref / charge\_id) per checkout attempt.  
   * Prior to enabling polling station features, validate:  
     1. Transaction reference matches local database record.  
     2. Status is strictly success or successful.  
     3. Currency matches expected currency (MWK or USD).  
     4. Amount paid is equal to or greater than the required fee.

### **10.2 Voting Platform Security & Architecture Best Practices**

> 1. **Credential Hashing & Voter Verification:**  
   * Passkeys (4/6-character alphanumeric codes) provided during registration must be salted and hashed using bcrypt or Argon2 in PostgreSQL before storage.  
   * Store credentials with explicit polling\_station\_id scoping to prevent passkey collisons across different elections.  
> 2. **Concurrency & Race Condition Prevention:**  
   * During vote execution, wrap ballot submission in PostgreSQL database transactions with row-level locks (SELECT FOR UPDATE) or strict unique index constraints on (polling\_station\_id, voter\_id, category\_id) to prevent double-voting via rapid parallel requests.  
> 3. **Abuse Mitigation & Low-Bandwidth Optimizations:**  
   * Implement IP rate-limiting per registration endpoint using Redis/Express-rate-limit to mitigate automated registration bots.  
   * Leverage TailwindCSS v4 and Next.js SSR to ship minimal CSS/JS bundles, accommodating 3G and weak mobile network conditions in rural and peri-urban Malawian settings.

### **10.3 Data Retention & Regulatory Compliance (Malawi Data Protection Act 2024\)**

> 1. **Regulatory Alignment:**  
   * Comply with the Malawi Data Protection Act (MDPA 2024\) overseen by MACRA regarding the collection, storage, and processing of personal data.  
> 2. **Data Minimization:**  
   * Limit voter input fields to essential operational identifiers (Email, 4/6-digit code, and optional phone number). Do not collect national identity numbers unless explicitly required for high-security institutional AGM votes.  
> 3. **Automated Data Retention Engine:**  
   * For **Temporary Accounts** and **Pay-Per-Use** hosts, schedule a background cleanup job (e.g., PostgreSQL cron process or scheduled Node.js worker) to purge raw voter registration records and temporary login credentials 7–14 days post-election, keeping only anonymized, aggregated vote tallies.  
   * For **Long-Term Accounts**, run a monthly automated cron task checking last\_login\_at. If last\_login\_at \> 5 months, trigger an automated email warning. If last\_login\_at \>= 6 months, mark account for automated deletion.

#### **Works cited**

> 1. UX Best Practices for Real-Time Performance Dashboard Design, [https\://www\.uxmatters.com/mt/archives/2025/08/from-data-to-decisions-ux-best-practices-for-real-time-performance-dashboard-design.php](https://www.uxmatters.com/mt/archives/2025/08/from-data-to-decisions-ux-best-practices-for-real-time-performance-dashboard-design.php)  
> 2. Effective Dashboard Design: Principles, Best Practices, and Examples, [https\://www\.datacamp.com/tutorial/dashboard-design-tutorial](https://www.datacamp.com/tutorial/dashboard-design-tutorial)  
> 3. Dashboard UI Best Practices for Insightful Data Visualization, [https\://refero.design/p/dashboard-ui-best-practices/](https://refero.design/p/dashboard-ui-best-practices/)  
> 4. Dashboard examples using Highcharts® Dashboards, [https\://www\.highcharts.com/blog/tutorials/dashboard-examples-using-highcharts-dashboards/](https://www.highcharts.com/blog/tutorials/dashboard-examples-using-highcharts-dashboards/)  
> 5. Designing Dashboard for ICP \- Medium, [https\://medium.com/@miyodanzel/designing-dashboard-for-icp-4fd17bf36554](https://medium.com/@miyodanzel/designing-dashboard-for-icp-4fd17bf36554)  
> 6. 12 Dashboard Design Principles For Better UX \- UX Pilot, [https\://uxpilot.ai/blogs/dashboard-design-principles](https://uxpilot.ai/blogs/dashboard-design-principles)

[image1]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAC4AAAAaCAYAAADIUm6MAAACD0lEQVR4Xu2WTYhOYRTH/wyaiZEFGSELiYVkRYOmYUFRsqAk5KNEytf4mESx8ZFIoigfCyJJVhpDNmyEIt9lYTZsRhRlI/E7c87be+/TlI2396r7q1+de86d6Txnnue5I5WUlPwXzMJ7+AF/46N8uY87+FNe/4QH8+X60o098uZm5Et97MBLabLeDMW3uEbe+K1c1TmN89JkvZmPp3CIqlOfnH0BHsvrheIYLom4Q964LaTCBLydeS4MT3F4xMPwM37DEZHbIN/jhWI0Pkhyh+RTt+kb13F6tVwMVuC+JNeCP/AjNuO7fLkYnJff5Sln5VO/HBaONzgoTcIUeePm2kze3j2Kd3EV7sabuBx3Yqd8642s/ABsxHN4Aq/g7MjPxWt4Fffi9qj/lYX4DAekheCGvPGxmdwCnIavcWvkluJ7HB/P91W9820rPpEv2K5T+312rhrwQryzUr7YZfg8cv0yR36TVCbag23ZF4JWfJHkxsmn+R0HR+4wHo/YGvyKk+L5Ja6L2A74q4gHqjqQk7g/4pqyCLsyz7ZtFkfcLl+sHepR8sFUFrFFfnbs8Gexj1t7xGntn2J7fE/ENvUv8kaNI/J9bvWJ2IuN8m1iH7H1eAanyrfXGPyFTfKmN6uG2D9kMyO2BrLfgV3yBq15Y7V8MQdwG17ETfJFPZQPwQ6k/SXshuvvoigpKSmpAX8AxmBkaYgPcAkAAAAASUVORK5CYII=>

[image2]: <data:image/png;base64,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>

[image3]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABEAAAAaCAYAAABRqrc5AAAAwklEQVR4XmNgGAVAoAvE7OiCxAJeIF4LxYxockQBCSA+B8SzgJgFTY4oIADEV4C4El2CWMABxIeBeA66BLGAiQHi/4NAzIYmRzQoAuKfQKyOLkEsAAXkJyBuQBPHC7SA2BSJPxGIXwExF5IYXuAExH+B+DwDJByEGSCuaEdWRAiIA/FnIP4PxIlAXM0AMVQWWRExIJMBYshLIH4MxLtQpYkDoGR8jAFiEAiDYoYsYMGAMASUycgGoMAMQxccBaOAUgAAVGAeW6Ncf5QAAAAASUVORK5CYII=>

[image4]: <data:image/png;base64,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>

[image5]: <data:image/png;base64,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>