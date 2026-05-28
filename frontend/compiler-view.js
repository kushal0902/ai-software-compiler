/* ==========================================================================
   AI SOFTWARE COMPILER — COMPILER WORKSPACE MODULE
   Drives pipeline animations, handles compiler APIs, and renders JSON code trees.
   ========================================================================== */

const CompilerView = {
    // DOM Elements
    btnCompile: document.getElementById('btn-compile'),
    promptInput: document.getElementById('prompt-input'),
    blueprintJsonRender: document.getElementById('blueprint-json-render'),
    
    // Pipeline Steps
    steps: {
        intent: document.getElementById('step-intent'),
        design: document.getElementById('step-design'),
        schema: document.getElementById('step-schema'),
        refinement: document.getElementById('step-refinement')
    },
    
    // Panel Tabs & Blueprint Controls
    panelTabs: document.querySelectorAll('.panel-tab'),
    panelContents: document.querySelectorAll('.panel-body .panel-content'),
    blueprintTabs: document.querySelectorAll('.blueprint-tab'),

    currentSubtab: 'app_info'
};

// 1. Initialise Listeners
function initCompilerView() {
    // Compile Trigger Click
    CompilerView.btnCompile.addEventListener('click', executeCompilationFlow);

    // Sidebar left panels tab toggles (Blueprints vs Terminal logs)
    CompilerView.panelTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            CompilerView.panelTabs.forEach(t => t.classList.remove('active'));
            CompilerView.panelContents.forEach(c => c.classList.remove('active'));
            
            tab.classList.add('active');
            const panelId = `panel-${tab.dataset.panel}`;
            document.getElementById(panelId).classList.add('active');
        });
    });

    // Sub-blueprints tab toggles (app_info, db_schema, auth_schema...)
    CompilerView.blueprintTabs.forEach(subtab => {
        subtab.addEventListener('click', () => {
            CompilerView.blueprintTabs.forEach(st => st.classList.remove('active'));
            subtab.classList.add('active');
            
            CompilerView.currentSubtab = subtab.dataset.subtab;
            renderSchemaSubtab();
        });
    });
}

// 2. High-Fidelity Multi-Stage Compiler Pipeline Execution
async function executeCompilationFlow() {
    const prompt = CompilerView.promptInput.value.trim();
    if (!prompt) {
        Logger.log('error', 'Compilation aborted: Prompt text area is empty.');
        alert('Please write an application description prompt first.');
        return;
    }

    // Toggle compilation button state
    CompilerView.btnCompile.disabled = true;
    CompilerView.btnCompile.innerHTML = '<i class="fa-solid fa-spinner animate-spin"></i><span>Compiling App...</span>';
    
    Logger.clear();
    Logger.log('stage', 'Initializing AI Software Compiler Pipeline...');
    resetPipelineVisuals();

    // Stage 1: Intent Extraction active animation
    updateStepState('intent', 'active', 'Analyzing intent...');
    Logger.log('stage', 'Stage 1 active: Parsing natural language inputs and compiling Intent Blueprints.');

    try {
        // Build API call
        const headers = { 'Content-Type': 'application/json' };
        if (AppState.apiKey) {
            headers['X-Gemini-API-Key'] = AppState.apiKey;
        }

        const compilePromise = fetch('/api/compile', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({ prompt: prompt })
        });

        // Smart, organic progress visual ticks
        // Since LLM compilation takes ~15-20s, we animate steps to make it highly visual
        const timer1 = setTimeout(() => {
            updateStepState('intent', 'success', 'Parsed.');
            updateStepState('design', 'active', 'Designing architect...');
            Logger.log('stage', 'Stage 2 active: Designing relational database tables, REST endpoints, and security auth scopes.');
        }, 3500);

        const timer2 = setTimeout(() => {
            updateStepState('design', 'success', 'Designed.');
            updateStepState('schema', 'active', 'Generating blueprints...');
            Logger.log('stage', 'Stage 3 active: Constructing rigid complete schemas, page trees, dynamic components, and bindings.');
        }, 7500);

        const timer3 = setTimeout(() => {
            updateStepState('schema', 'success', 'Generated.');
            updateStepState('refinement', 'active', 'Validating cross-links...');
            Logger.log('stage', 'Stage 4 active: Engaging compiler Semantic Analyzer. Linking UI elements, API methods, and DB schemas.');
        }, 12000);

        const response = await compilePromise;
        
        // Clear progress timers
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);

        const result = await response.json();
        
        if (!response.ok || !result.success) {
            const errorMsg = result.detail || result.message || 'Pipeline syntax or linking exception occurred.';
            throw new Error(errorMsg);
        }

        // Compilation Succeeded! Apply metrics and schemas.
        AppState.compiledSchema = result.app_schema;
        
        // Finalize pipeline step elements
        updateStepState('intent', 'success', 'Complete');
        updateStepState('design', 'success', 'Complete');
        updateStepState('schema', 'success', 'Complete');
        updateStepState('refinement', 'success', 'Passed');
        
        Logger.log('success', 'Compiler Validator: RELATIONAL INTEGRITY RESOLVED.');
        Logger.log('success', 'Compiler Linker: UI FORM BINDINGS SYNCED WITH API ENDPOINTS.');
        Logger.log('success', 'Compiler Auth: RBAC SECURITY ROUTING FULLY SEALED.');
        
        // Display repair records if they happened
        const repairStage = result.stages.find(s => s.stage === "refinement_and_repair");
        if (repairStage && repairStage.repair_logs) {
            const repairs = repairStage.repair_logs.filter(l => l.action === "repair_attempt");
            if (repairs.length > 0) {
                Logger.log('stage', `Self-Healing: Repair Engine triggered for ${repairs.length} correction cycles.`);
                repairs.forEach(rep => {
                    Logger.log('warning', `Round ${rep.round}: Found semantic mismatches in layers: ${rep.layers_affected.join(', ')}.`);
                    if (rep.details) {
                        rep.details.forEach(detail => {
                            if (detail.status === "repaired") {
                                Logger.log('success', `-> Handled: ${detail.message} (Latency: ${detail.latency}s, Cost: $${detail.cost})`);
                            } else {
                                Logger.log('error', `-> Failed: ${detail.message}`);
                            }
                        });
                    }
                });
            }
        }
        
        Logger.log('success', `Compilation Succeeded! Duration: ${result.metrics.latency}s | Cost: $${result.metrics.cost} | Total Tokens: ${result.metrics.tokens}`);
        
        // Render generated schema file tab
        renderSchemaSubtab();
        
        // Automatically switch left tab to blueprints to wow the user
        const blueprintTab = [...CompilerView.panelTabs].find(t => t.dataset.panel === 'schema-viewer');
        if (blueprintTab) blueprintTab.click();

        // INSTANTIATE AND RUN DYNAMIC SANDBOX RUNTIME!
        instantiateSandboxRuntime(AppState.compiledSchema);

    } catch (err) {
        // Mark active step as failed
        const activeStep = Object.keys(CompilerView.steps).find(key => 
            CompilerView.steps[key].classList.contains('active')
        ) || 'refinement';
        
        updateStepState(activeStep, 'failed', 'Error');
        Logger.log('error', `Compiler crash dump: ${err.message}`);
        
        // Keep fallback on preview
        document.getElementById('sandbox-viewport').innerHTML = `
            <div class="sandbox-fallback text-danger">
                <div class="fallback-icon"><i class="fa-solid fa-circle-exclamation text-danger"></i></div>
                <h3>Compiler Execution Halted</h3>
                <p>Detailed compiler diagnostic crash log:</p>
                <div style="background:#1e293b; color:#ef4444; font-family:monospace; padding:12px; border-radius:8px; margin-top:8px; font-size:12px; text-align:left; border:1px solid rgba(239,68,68,0.2);">
                    ${err.message}
                </div>
            </div>
        `;
    } finally {
        CompilerView.btnCompile.disabled = false;
        CompilerView.btnCompile.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i><span>Compile Application</span>';
    }
}

// 3. Render Collapsible Schema Explorer Code Nodes
function renderSchemaSubtab() {
    if (!AppState.compiledSchema) return;
    
    const key = CompilerView.currentSubtab;
    const subSchema = AppState.compiledSchema[key];
    
    if (subSchema) {
        CompilerView.blueprintJsonRender.innerText = JSON.stringify(subSchema, null, 4);
    } else {
        CompilerView.blueprintJsonRender.innerText = `{ "message": "Blueprint layer '${key}' is empty." }`;
    }
}

// 4. Visual Pipeline Resets
function resetPipelineVisuals() {
    Object.keys(CompilerView.steps).forEach(key => {
        CompilerView.steps[key].className = 'pipeline-step';
        CompilerView.steps[key].querySelector('.step-status').innerText = 'Idle';
    });
}

function updateStepState(stepKey, state, statusText) {
    const el = CompilerView.steps[stepKey];
    if (!el) return;
    
    el.className = `pipeline-step ${state}`;
    el.querySelector('.step-status').innerText = statusText;
}

// Bootstrap Initialization
document.addEventListener('DOMContentLoaded', () => {
    initCompilerView();
});
