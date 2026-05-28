/* ==========================================================================
   AI SOFTWARE COMPILER — MAIN FRONTEND APPLICATION CONTROLLER
   Orchestrates views, state drawers, global loggers, and local settings.
   ========================================================================== */

// 1. Global Application State Manager
const AppState = {
    activeTab: 'workspace',
    apiKey: localStorage.getItem('gemini_api_key') || '',
    modelChoice: localStorage.getItem('compiler_model') || 'gemini-1.5-flash',
    compiledSchema: null,
    evalMetrics: null,
    activeRole: 'Guest',
    
    // Virtual Database Memory Store
    virtualDB: {}
};

// 2. DOM Elements Reference
const DOM = {
    // Nav elements
    btnWorkspaceTab: document.getElementById('btn-workspace-tab'),
    btnEvaluationTab: document.getElementById('btn-evaluation-tab'),
    tabWorkspace: document.getElementById('tab-workspace'),
    tabEvaluation: document.getElementById('tab-evaluation'),
    
    // Settings Drawer
    btnSettingsToggle: document.getElementById('btn-settings-toggle'),
    btnSettingsClose: document.getElementById('btn-settings-close'),
    settingsDrawer: document.getElementById('settings-drawer'),
    inputApiKey: document.getElementById('input-api-key'),
    selectModelChoice: document.getElementById('select-model-choice'),
    btnSettingsSave: document.getElementById('btn-settings-save'),
    apiKeyStatus: document.getElementById('api-key-status'),
    
    // Global views refs
    compilerConsole: document.getElementById('compiler-console'),
    roleSelectorContainer: document.getElementById('role-selector-container'),
    runtimeRoleSelect: document.getElementById('runtime-role-select')
};

// 3. Logger Console Utility
const Logger = {
    log: function(type, message) {
        const time = new Date().toLocaleTimeString();
        let colorClass = 'system';
        let prefix = '[System]';
        
        if (type === 'stage') {
            colorClass = 'stage';
            prefix = '⚡ [Pipeline]';
        } else if (type === 'error') {
            colorClass = 'error';
            prefix = '❌ [Compiler Error]';
        } else if (type === 'success') {
            colorClass = 'success';
            prefix = '✔ [Success]';
        }
        
        const line = document.createElement('div');
        line.className = `console-line ${colorClass}`;
        line.innerText = `${time} ${prefix} ${message}`;
        
        DOM.compilerConsole.appendChild(line);
        DOM.compilerConsole.scrollTop = DOM.compilerConsole.scrollHeight;
    },
    clear: function() {
        DOM.compilerConsole.innerHTML = '';
    }
};

// 4. API Settings Controller
function initSettings() {
    // Populate keys if present
    if (AppState.apiKey) {
        DOM.inputApiKey.value = AppState.apiKey;
        updateApiKeyBadge(true);
    } else {
        updateApiKeyBadge(false);
    }
    DOM.selectModelChoice.value = AppState.modelChoice;

    // Toggle Drawer Open
    DOM.btnSettingsToggle.addEventListener('click', () => {
        DOM.settingsDrawer.classList.add('open');
    });

    // Close Drawer
    DOM.btnSettingsClose.addEventListener('click', () => {
        DOM.settingsDrawer.classList.remove('open');
    });

    // Save configurations
    DOM.btnSettingsSave.addEventListener('click', () => {
        const key = DOM.inputApiKey.value.trim();
        const model = DOM.selectModelChoice.value;
        
        AppState.apiKey = key;
        AppState.modelChoice = model;
        
        localStorage.setItem('gemini_api_key', key);
        localStorage.setItem('compiler_model', model);
        
        updateApiKeyBadge(!!key);
        Logger.log('success', `API Key and Model (${model}) saved successfully.`);
        DOM.settingsDrawer.classList.remove('open');
    });
}

function updateApiKeyBadge(isConfigured) {
    if (isConfigured) {
        DOM.apiKeyStatus.className = 'api-key-badge configured';
        DOM.apiKeyStatus.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>API Key Configured</span>';
    } else {
        DOM.apiKeyStatus.className = 'api-key-badge';
        DOM.apiKeyStatus.innerHTML = '<i class="fa-solid fa-circle-exclamation text-warning"></i><span>No API Key Configured</span>';
    }
}

// 5. Sidebar Tabs Navigation Toggler
function initNavigation() {
    const tabs = {
        'workspace': { btn: DOM.btnWorkspaceTab, content: DOM.tabWorkspace },
        'evaluation': { btn: DOM.btnEvaluationTab, content: DOM.tabEvaluation }
    };

    Object.keys(tabs).forEach(tabKey => {
        tabs[tabKey].btn.addEventListener('click', () => {
            // Remove active classes
            Object.values(tabs).forEach(t => {
                t.btn.classList.remove('active');
                t.content.classList.remove('active');
            });
            
            // Activate target
            tabs[tabKey].btn.classList.add('active');
            tabs[tabKey].content.classList.add('active');
            AppState.activeTab = tabKey;
            
            Logger.log('system', `Switched viewport context to: ${tabKey.toUpperCase()}`);
            
            // Refresh views if necessary
            if (tabKey === 'evaluation' && typeof refreshEvalDashboard === 'function') {
                refreshEvalDashboard();
            }
        });
    });
}

// 6. Bootstrap Initializations
document.addEventListener('DOMContentLoaded', () => {
    initSettings();
    initNavigation();
    Logger.log('system', 'Compiler Frontend Console ready. Input prompt and compile.');
});
