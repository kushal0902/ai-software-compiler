# AI Software Compiler Engine 🤖
> **Natural Language → Strict JSON blue-prints → Linker Validated → Executable Application (Interpretation Sandbox Runtime)**

This is a production-engineered compiler system that parses open-ended natural language descriptions into complete, structurally verified, cross-layer consistent configurations, and executes them live within an interactive browser-based runtime sandbox.

---

## 🚀 Key Architectural Advantages

### 1. Multi-Stage Compiler Pipeline (SFT)
Instead of relying on single-prompt code-generation tricks (which suffer from prompt drift and high error rates), this compiler separates software construction into 4 distinct modular passes:
*   **Stage 1: Intent Extraction (`intent_extractor.py`)** — Compiles unstructured text into explicit requirement sets, target schemas, access roles, and documented assumptions for vague inputs.
*   **Stage 2: System Design (`system_designer.py`)** — Formulates the database tables, expected REST APIs, routing schemas, and authorization policies.
*   **Stage 3: Schema Generation (`schema_generator.py`)** — Emits the strict final schema contract (`app_info`, `db_schema`, `auth_schema`, `api_schema`, `ui_schema`).
*   **Stage 4: Refinement, Validation & Repair (`validator.py` & `repair.py`)** — Performs static semantic analysis and engages targeted correction loops.

---

### 2. Strict Compiler Semantic Validation & Linking
Like a native language compiler linking libraries and resolving symbols, `compiler/validator.py` statically inspects the configuration to guarantee strict structural and relational integrity:
1.  **UI-to-API Binding Checker** — Verifies every UI element calling an API route maps to an endpoint in `api_schema` with matching methods (e.g. GET/POST).
2.  **API-to-DB CRUD Checker** — Guarantees every API database operation maps to a physical table and exists in `db_schema`.
3.  **Auth Role Scopes Linker** — Prevents security loopholes by ensuring every role listed in UI route gates or API headers matches roles in the `auth_schema`.
4.  **Relational Database Integrity Checker** — Resolves symbol references in foreign keys, making sure they target actual primary key columns.

---

### 3. Intelligent Self-Healing Targeted Repair Engine
When validation errors are caught (e.g., a UI submit action calls an undefined API endpoint, or an endpoint attempts to insert into a non-existent database table), the **Repair Engine (`compiler/repair.py`)** heals the schema:
*   It **isolates** the failing layer sub-schema (e.g. `ui_schema`).
*   It creates a **Compiler Diagnostics Log** detailing the exact errors and references.
*   It calls the LLM with a highly targeted **repair payload** including the error log and the surrounding valid schemas for alignment.
*   It **patches** the specific layer and re-validates, running up to 3 correction rounds.
*   *Advantage:* Minimizes token cost, reduces latency, and avoids context-loss associated with full retry loops.

---

### 4. Execution-Aware Dynamic Sandbox Runtime
To prove the compiled outputs are 100% executable and correct, the browser dashboard hosts a **Virtual Interpretation Sandbox (`frontend/runtime-view.js`)** which simulates a fully functional OS environment:
*   **In-Memory Relational DB** — Dynamic mock SQL-like DB engine that creates tables, checks columns, enforces schemas, and executes CRUD queries in memory.
*   **Pre-populated Mock Seed** — Automatically populates appropriate records (CRM contacts, bookings, financial logs, tasks) based on application types, showing a beautiful loaded UI immediately upon compilation.
*   **Dynamic Component Renderer** — Renders forms, grids, nav sidebars, data-bound tables, stats aggregates, and SVG chart dashboards directly from the JSON.
*   **Live RBAC Role Switcher** — Toggles user roles from a dropdown, instantly locking/unlocking views, buttons, and triggering access-denied gates.
*   **Stripe Mock Paywall Gateway** — Intercepts premium gates, triggers a payment form, and upgrades active user permissions to unlock components.
*   **Relational Database Inspector** — Exposes live database tables, letting evaluators fill out forms in the virtual browser and watch records write to the database in real-time below!

---

### 5. 20-Prompt Evaluation Framework
Pre-loads 20 rigorous test prompts in `evaluator/dataset.py`:
*   **10 Standard Products:** SaaS Task Board (Trello), Expense Tracker, CRM, Event booking, Gym slots, Restaurant systems, Feedback board (Canny), ticketing queues, and inventory panels.
*   **10 Edge Cases:** Vague prompts ("Make me a cool website"), circular database tables, malicious code injection blocks, extreme scope tasks, incomplete definitions, and authorization loops.
*   *Telemetry Dash:* Visualizes aggregate success ratios, compilation latencies, repair frequencies, and exact token cost estimates. Enables re-running any prompt live, or clicking a button to load its compiled schema instantly into the workspace!

---

## 🛠️ Installation & Execution

### 1. Requirements
Ensure **Python 3.12+** is installed.

### 2. Installation
Clone or navigate to the project directory, and install requirements:
```bash
python -m pip install -r requirements.txt
```

### 3. Configure API Key
Configure your Gemini API key in one of two secure ways:
*   **Server-Side Environment Variable:** Create a `.env` file in the root or run in terminal:
    ```bash
    $env:GEMINI_API_KEY="AIzaSyYourKeyHere"
    ```
*   **Client-Side UI Drawer:** Open the local web server, click **Settings & API Key** in the sidebar, paste your key, and click **Save Configurations** (saved securely in your browser's local storage).

### 4. Launch Compiler Web Server
Start the local FastAPI compiler host:
```bash
python server.py
```
Open your browser and navigate to:
👉 **[http://localhost:8000](http://localhost:8000)**

---

## 📊 File Structure & Separations
```text
e:/software-compiler/
├── server.py                   # FastAPI web server, exposes compile and evaluation endpoints
├── requirements.txt            # Project dependencies (fastapi, uvicorn, google-generativeai)
├── README.md                   # Comprehensive system architectural documentation
├── compiler/
│   ├── __init__.py
│   ├── utils.py                # Direct HTTP wrapper for Gemini API (handles JSON outputs & tokens)
│   ├── intent_extractor.py     # Stage 1: NL parsing to Structured Intent Blueprints
│   ├── system_designer.py      # Stage 2: Entity mapping and system design configurations
│   ├── schema_generator.py     # Stage 3: Compiling strict final sub-schemas
│   ├── validator.py            # Stage 4: Semantic Validator (relational and UI-to-API linking)
│   ├── repair.py               # Stage 5: Targeted healing and self-correction loop
│   └── engine.py               # Compiler Coordinator tracking telemetry metrics
├── evaluator/
│   ├── __init__.py
│   ├── dataset.py              # Telemetry benchmark dataset of 20 prompts (10 SaaS, 10 Edges)
│   ├── runner.py               # Runs live benchmark prompts and maintains metrics cache
│   └── eval_results.json       # Preloaded benchmark metrics database cache
└── frontend/
    ├── index.html              # Modern workspace SPA layout
    ├── style.css               # Luxury Dark glassmorphism stylesheet (Outfit & Fira Code fonts)
    ├── app.js                  # Main controller, localStorage API Key state, sidebar toggles
    ├── compiler-view.js        # Compiler prompt trigger, visual progress timelines, JSON view
    ├── runtime-view.js         # The sandbox runtime (Virtual SQL DB, UI components binder, RBAC)
    └── eval-view.js            # Telemetry metrics dashboard and evaluation runner
```
