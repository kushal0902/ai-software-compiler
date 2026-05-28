/* ==========================================================================
   AI SOFTWARE COMPILER — EVALUATION DASHBOARD MODULE
   Binds performance telemetry, manages dataset tables, triggers benchmark runs,
   and links compiled apps directly back to the workspace sandbox.
   ========================================================================== */

const EvalView = {
    // Stat Counters DOM
    successRateEl: document.getElementById('metric-success-rate'),
    latencyEl: document.getElementById('metric-latency'),
    costEl: document.getElementById('metric-cost'),
    repairsEl: document.getElementById('metric-repairs'),
    
    // Dataset table
    tableBody: document.getElementById('dataset-table-body')
};

// 1. Initialise and load metrics cache
async function refreshEvalDashboard() {
    try {
        const response = await fetch('/api/evaluate');
        if (!response.ok) throw new Error('Failed to retrieve evaluation telemetry.');
        
        const data = await response.json();
        AppState.evalMetrics = data;

        // Render aggregated summaries
        const summary = data.summary;
        EvalView.successRateEl.innerText = `${summary.success_rate}%`;
        EvalView.latencyEl.innerText = `${summary.avg_latency}s`;
        EvalView.costEl.innerText = `$${summary.avg_cost.toFixed(5)}`;
        EvalView.repairsEl.innerText = summary.total_repairs;

        // Render dataset table rows
        renderDatasetTable(data.results);

    } catch (err) {
        Logger.log('error', `Failed to update evaluation console: ${err.message}`);
    }
}

// 2. Render dataset tables
function renderDatasetTable(results) {
    EvalView.tableBody.innerHTML = '';

    results.forEach(res => {
        const row = document.createElement('tr');
        
        // Custom badge styling based on prompt categories
        let badgeClass = 'standard';
        if (res.category.includes('Vague')) badgeClass = 'vague';
        else if (res.category.includes('Conflicting')) badgeClass = 'conflicting';
        else if (res.category.includes('Incomplete')) badgeClass = 'incomplete';
        else if (res.category.includes('Scope') || res.category.includes('Auth') || res.category.includes('DB') || res.category.includes('Input') || res.category.includes('Policy')) {
            badgeClass = 'conflicting';
        }

        const statusDot = res.status === 'success' ? 'text-success' : 'text-danger';
        const statusLabel = res.status === 'success' ? 'Success' : 'Failed';
        
        let actionsHtml = `<button class="play-row-btn" onclick="triggerSingleEvalRun('${res.id}', this)">
            <i class="fa-solid fa-play"></i> <span>Run Compiler</span>
        </button>`;

        // If it successfully compiled and we have the schema cached (or preloaded in presets), add a load button!
        const hasSchema = res.app_schema || (typeof PRESETS !== 'undefined' && PRESETS[res.id]);
        if (res.status === 'success' && hasSchema) {
            actionsHtml = `<div style="display:flex; gap:6px;">
                <button class="play-row-btn" style="background-color:rgba(16,185,129,0.12); border-color:rgba(16,185,129,0.25); color:var(--success);" onclick="triggerSingleEvalRun('${res.id}', this)">
                    <i class="fa-solid fa-arrow-rotate-right"></i> Re-Run
                </button>
                <button class="play-row-btn" style="background-color:rgba(139,92,246,0.12); border-color:rgba(139,92,246,0.25); color:var(--accent);" onclick="loadCompiledEvalApp('${res.id}')">
                    <i class="fa-solid fa-desktop"></i> Load Sandbox
                </button>
            </div>`;
        }

        row.innerHTML = `
            <td style="font-family:var(--font-mono); font-weight:600;">${res.id}</td>
            <td class="font-bold">${res.name}</td>
            <td><span class="dataset-badge ${badgeClass}">${res.category}</span></td>
            <td>
                <div style="display:flex; align-items:center; gap:8px;">
                    <i class="fa-solid fa-circle ${statusDot}" style="font-size:10px;"></i>
                    <span>${statusLabel}</span>
                </div>
            </td>
            <td style="font-family:var(--font-mono);">${res.latency}s</td>
            <td style="font-family:var(--font-mono); text-align:center;">${res.repair_passes}</td>
            <td style="font-family:var(--font-mono);">$${res.cost.toFixed(5)}</td>
            <td>${actionsHtml}</td>
        `;
        
        EvalView.tableBody.appendChild(row);
    });
}

// 3. Trigger single compilation run in background
async function triggerSingleEvalRun(promptId, btnElement) {
    // Find prompt in pre-cached lists
    const target = AppState.evalMetrics.results.find(r => r.id === promptId);
    if (!target) return;

    // Toggle button elements
    const originalHtml = btnElement.innerHTML;
    btnElement.disabled = true;
    btnElement.innerHTML = '<i class="fa-solid fa-spinner animate-spin"></i> <span>Compiling...</span>';
    
    Logger.log('stage', `Triggering live evaluation compiler for benchmark prompt: [${promptId}] "${target.name}".`);

    try {
        const headers = { 'Content-Type': 'application/json' };
        if (AppState.apiKey) {
            headers['X-Gemini-API-Key'] = AppState.apiKey;
        }

        const response = await fetch('/api/evaluate/run', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({ prompt_id: promptId })
        });

        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.detail || 'Evaluation run API execution failure.');
        }

        Logger.log('success', `Benchmark compiler run completed for ${promptId}! Latency: ${result.prompt_result.latency}s | Repairs: ${result.prompt_result.repair_passes} | Cost: $${result.prompt_result.cost}`);
        
        // Refresh dashboard tables live!
        await refreshEvalDashboard();
        
    } catch (err) {
        Logger.log('error', `Benchmark run failed for ${promptId}: ${err.message}`);
        alert(`Evaluation run crash: ${err.message}`);
        
        btnElement.disabled = false;
        btnElement.innerHTML = originalHtml;
    }
}

// 4. Load a compiled app directly from cache into active workspace sandbox
function loadCompiledEvalApp(promptId) {
    if (!AppState.evalMetrics) return;

    const result = AppState.evalMetrics.results.find(r => r.id === promptId);
    let schema = result ? result.app_schema : null;
    
    // Fallback to preloaded presets
    if (!schema && typeof PRESETS !== 'undefined' && PRESETS[promptId]) {
        schema = PRESETS[promptId];
    }

    if (!schema) {
        alert('Compiled application schema not cached. Please run the compiler on this prompt first.');
        return;
    }

    // Set AppState
    AppState.compiledSchema = schema;
    
    // Switch active navigation tab to Workspace
    document.getElementById('btn-workspace-tab').click();
    
    // Auto populate text prompt area with target prompt for visual clarity
    const datasetPrompt = PROMPTS.find(p => p.id === promptId);
    if (datasetPrompt) {
        document.getElementById('prompt-input').value = datasetPrompt.prompt;
    }

    // Renders output schemas tab
    renderSchemaSubtab();
    
    // Render and launch sandbox interpretation runtime
    instantiateSandboxRuntime(AppState.compiledSchema);
    
    Logger.log('success', `Successfully loaded benchmark app [${promptId}] "${result.name}" directly into active workspace preview sandbox! Try switching active roles in the header.`);
}

// Bootstrap Initialization
document.addEventListener('DOMContentLoaded', () => {
    refreshEvalDashboard();
});
