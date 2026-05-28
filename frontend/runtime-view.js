/* ==========================================================================
   AI SOFTWARE COMPILER — EXECUTABLE APPS SANDBOX RUNTIME INTERPRETER
   Implements virtual relational DBs, dynamic UI renders, RBAC gate checks,
   Stripe paywall portals, and active database inspectors.
   ========================================================================== */

const Runtime = {
    currentRoute: '/',
    activeRole: 'Guest',
    schema: null,
    
    // Stripe paywall properties
    pendingRoleUpgrade: null,
    
    // UI elements
    viewport: document.getElementById('sandbox-viewport'),
    dbSelect: document.getElementById('db-inspector-table-select'),
    dbTable: document.getElementById('db-inspector-table'),
    roleSelect: document.getElementById('runtime-role-select')
};

// 1. Instantiate the dynamic sandbox application
function instantiateSandboxRuntime(schema) {
    Runtime.schema = schema;
    
    // Make DB inspector and role switcher visible
    document.getElementById('db-inspector-container').style.display = 'block';
    document.getElementById('role-selector-container').style.display = 'block';

    // 1. Initialise the Virtual Database Structure
    AppState.virtualDB = {};
    const tables = schema.db_schema.tables;
    
    tables.forEach(table => {
        AppState.virtualDB[table.name] = [];
    });

    // 2. Pre-populate rich mock records for stunning first-impressions
    seedMockRecords();

    // 3. Configure Active Role dropdown
    Runtime.roleSelect.innerHTML = '';
    schema.auth_schema.roles.forEach(role => {
        const opt = document.createElement('option');
        opt.value = role;
        opt.innerText = role;
        Runtime.roleSelect.appendChild(opt);
    });

    // Set first available role as default active role (often 'Admin' or 'User' or 'Guest')
    const rolesList = schema.auth_schema.roles;
    Runtime.activeRole = rolesList.includes('Guest') ? 'Guest' : (rolesList.includes('User') ? 'User' : rolesList[0]);
    Runtime.roleSelect.value = Runtime.activeRole;
    AppState.activeRole = Runtime.activeRole;

    // Hook listener for role changes
    Runtime.roleSelect.onchange = (e) => {
        Runtime.activeRole = e.target.value;
        AppState.activeRole = e.target.value;
        Logger.log('system', `Virtual role changed to: [${Runtime.activeRole}]. Re-evaluating UI access gates.`);
        
        // Validate if new role can view current page, if not redirect to first accessible page
        verifyRouteAccess();
        renderSandboxPage();
        updateDBInspector();
    };

    // 4. Set default route based on compiled pages
    const pages = schema.ui_schema.pages;
    const defaultPage = pages.find(p => p.route === '/' || p.route === '/dashboard') || pages[0];
    Runtime.currentRoute = defaultPage.route;

    // 5. Build Database Inspector Selector
    Runtime.dbSelect.innerHTML = '';
    tables.forEach((table, idx) => {
        const opt = document.createElement('option');
        opt.value = table.name;
        opt.innerText = `Table: ${table.name}`;
        if (idx === 0) opt.selected = true;
        Runtime.dbSelect.appendChild(opt);
    });

    Runtime.dbSelect.onchange = () => {
        updateDBInspector();
    };

    // 6. Draw page view canvas!
    renderSandboxPage();
    updateDBInspector();
    
    // Register payment listeners
    setupStripeListeners();
}

// 2. Mock records seeding
function seedMockRecords() {
    if (!AppState.virtualDB) return;

    // CRM / Contacts CRM mock data
    if ('contact' in AppState.virtualDB) {
        AppState.virtualDB['contact'].push(
            { id: 1, name: "Alice Vance", email: "alice@vance.io", phone: "555-0199", company: "Aero Corp", stage: "Lead", created_by: "Admin" },
            { id: 2, name: "Marcus Brody", email: "marcus@brody.com", phone: "555-0241", company: "Museum Int", stage: "Contacted", created_by: "Admin" },
            { id: 3, name: "Elena Rostova", email: "elena@rostov.ru", phone: "555-0312", company: "Siberia Dev", stage: "Closed-Won", created_by: "Member" }
        );
    }
    if ('interaction' in AppState.virtualDB) {
        AppState.virtualDB['interaction'].push(
            { id: 1, contact_id: 1, type: "Email", notes: "Introductory email sent about cloud license.", date: "2026-05-20" },
            { id: 2, contact_id: 2, type: "Call", notes: "Negotiated enterprise CRM pricing plan.", date: "2026-05-24" }
        );
    }

    // Trello Board / Tasks mock data
    if ('task' in AppState.virtualDB) {
        AppState.virtualDB['task'].push(
            { id: 1, title: "Configure Stripe SDK Gateway", desc: "Integrate the client side billing buttons and logic.", status: "Doing", priority: "High" },
            { id: 2, title: "Resolve circular relational foreign keys", desc: "Add linking database constraints inside validator checks.", status: "Done", priority: "Medium" },
            { id: 3, title: "Generate responsive glassmorphism styles", desc: "Craft custom beautiful CSS tags for visual wow factor.", status: "Todo", priority: "Low" }
        );
    }
    if ('comment' in AppState.virtualDB) {
        AppState.virtualDB['comment'].push(
            { id: 1, task_id: 2, text: "Excellent job. All linker dependencies compiled cleanly.", author: "Alice Vance" }
        );
    }

    // Finance mock data
    if ('expense' in AppState.virtualDB) {
        AppState.virtualDB['expense'].push(
            { id: 1, amount: 150.00, category: "SaaS Tools", desc: "GitHub Copilot team subscription", date: "2026-05-15" },
            { id: 2, amount: 12.50, category: "Meals", desc: "Coffee and donuts for team compile", date: "2026-05-22" },
            { id: 3, amount: 800.00, category: "Marketing", desc: "Google ads campaign budget", date: "2026-05-26" }
        );
    }
    if ('income' in AppState.virtualDB) {
        AppState.virtualDB['income'].push(
            { id: 1, amount: 2400.00, category: "Subscriptions", source: "Stripe payout", date: "2026-05-25" }
        );
    }

    // Table bookings
    if ('booking' in AppState.virtualDB) {
        AppState.virtualDB['booking'].push(
            { id: 1, customer_name: "Bruce Wayne", table_no: 4, guests: 2, time: "19:30", status: "Confirmed" },
            { id: 2, customer_name: "Selina Kyle", table_no: 8, guests: 1, time: "20:00", status: "Pending" }
        );
    }

    // Generic fallback tables
    Object.keys(AppState.virtualDB).forEach(key => {
        if (AppState.virtualDB[key].length === 0) {
            AppState.virtualDB[key].push(
                { id: 1, name: "Sample record 1", category: "Standard", date: "2026-05-28" },
                { id: 2, name: "Sample record 2", category: "Secondary", date: "2026-05-28" }
            );
        }
    });
}

// 3. Dynamic Page View Builder
function renderSandboxPage() {
    if (!Runtime.schema) return;

    const pages = Runtime.schema.ui_schema.pages;
    const page = pages.find(p => p.route === Runtime.currentRoute);

    if (!page) {
        Runtime.viewport.innerHTML = `<div class="sandbox-fallback"><p>View Route ${Runtime.currentRoute} not found.</p></div>`;
        return;
    }

    // Update Virtual Browser URL address bar
    document.getElementById('browser-url').innerText = `http://localhost:3000${page.route}`;

    // Verify Access Gate
    if (!page.allowed_roles.includes(Runtime.activeRole)) {
        renderAccessDeniedView(page);
        return;
    }

    // Dynamic UI structure
    const isSidebarLayout = page.layout === 'sidebar';
    
    // Inject Theme Variables dynamically!
    const theme = Runtime.schema.app_info.theme || { primary: '#6366f1', secondary: '#06b6d4', background: '#0b0f19' };
    Runtime.viewport.style.setProperty('--theme-primary', theme.primary);
    Runtime.viewport.style.setProperty('--theme-secondary', theme.secondary);
    
    let htmlContent = '';

    if (isSidebarLayout) {
        htmlContent += `<div class="app-sandbox-layout">
            <aside class="sandbox-navbar">`;
            
        // Populate navigation sidebar links based on page allowed roles
        pages.forEach(p => {
            if (p.allowed_roles.includes(Runtime.activeRole)) {
                const icon = p.title.toLowerCase().includes('dashboard') ? 'fa-table-columns' : (p.title.toLowerCase().includes('contact') ? 'fa-address-book' : 'fa-list-check');
                const activeClass = p.route === Runtime.currentRoute ? 'active' : '';
                htmlContent += `<button class="sandbox-nav-btn ${activeClass}" onclick="Runtime.navigate('${p.route}')">
                    <i class="fa-solid ${icon}"></i> <span>${p.title}</span>
                </button>`;
            }
        });
            
        htmlContent += `</aside>
            <main class="sandbox-body">
                <div class="sandbox-page-header">
                    <h2>${page.title}</h2>
                    <p>${Runtime.schema.app_info.description}</p>
                </div>
                <div class="sandbox-grid-components" id="sandbox-component-grid"></div>
            </main>
        </div>`;
        
        Runtime.viewport.innerHTML = htmlContent;
    } else {
        // Full width layout
        htmlContent += `<div class="sandbox-body">
            <div class="sandbox-page-header">
                <h2>${page.title}</h2>
                <p>${Runtime.schema.app_info.description}</p>
            </div>
            <div class="sandbox-grid-components" id="sandbox-component-grid"></div>
        </div>`;
        Runtime.viewport.innerHTML = htmlContent;
    }

    // Render components inside grid
    renderPageComponents(page.components);
}

// Render dynamic elements
function renderPageComponents(components) {
    const grid = document.getElementById('sandbox-component-grid');
    if (!grid) return;

    components.forEach(comp => {
        const wrapper = document.createElement('div');
        wrapper.className = 'sandbox-component-item';
        
        // CSS Grid dynamic spans
        if (comp.type === 'table' || comp.type === 'chart') {
            wrapper.style.gridColumn = '1 / -1';
        }
        
        let compHtml = '';
        
        if (comp.type === 'navbar') {
            compHtml = `<div class="sandbox-card" style="background:var(--theme-primary); color:white; padding:12px 24px; border-radius:8px; margin-bottom:12px;">
                <h3>${comp.props.title || 'App Nav'}</h3>
            </div>`;
            wrapper.innerHTML = compHtml;
            grid.appendChild(wrapper);
            
        } else if (comp.type === 'card') {
            // Metrics Cards Component
            compHtml = `<div class="sandbox-grid-3">`;
            const metrics = comp.props.metrics || [];
            
            metrics.forEach(metric => {
                const val = calculateMetricValue(metric);
                compHtml += `<div class="sandbox-card">
                    <div style="font-size:12px; color:var(--text-muted); font-weight:600; text-transform:uppercase;">${metric.label}</div>
                    <div class="metric-stat">${val}</div>
                </div>`;
            });
            compHtml += `</div>`;
            wrapper.innerHTML = compHtml;
            grid.appendChild(wrapper);
            
        } else if (comp.type === 'table') {
            // Data Tables Component
            const tblName = comp.props.data_source ? comp.props.data_source.split('/').pop() : '';
            const cols = comp.props.columns || [];
            const records = AppState.virtualDB[tblName] || [];
            
            compHtml = `<div class="sandbox-table-wrapper card">
                <div style="padding:14px 20px; font-weight:700; border-bottom:1px solid var(--border-color);">${comp.props.title || 'Records Table'}</div>
                <table class="sandbox-table">
                    <thead>
                        <tr>`;
            cols.forEach(col => {
                compHtml += `<th>${col.label}</th>`;
            });
            compHtml += `        </tr>
                    </thead>
                    <tbody>`;
            
            if (records.length === 0) {
                compHtml += `<tr><td colspan="${cols.length}" style="text-align:center; color:var(--text-muted);">No database records found</td></tr>`;
            } else {
                records.forEach(rec => {
                    compHtml += `<tr>`;
                    cols.forEach(col => {
                        let cellVal = rec[col.key] !== undefined ? rec[col.key] : '-';
                        // Relational symbol lookup! If column has contact_id, join with contact table!
                        if (col.key === 'contact_id' && AppState.virtualDB['contact']) {
                            const c = AppState.virtualDB['contact'].find(x => x.id == rec[col.key]);
                            if (c) cellVal = c.name;
                        }
                        compHtml += `<td>${cellVal}</td>`;
                    });
                    compHtml += `</tr>`;
                });
            }
            compHtml += `    </tbody>
                </table>
            </div>`;
            
            wrapper.innerHTML = compHtml;
            grid.appendChild(wrapper);
            
        } else if (comp.type === 'form') {
            // Input Forms Component
            const formId = comp.id;
            compHtml = `<form class="sandbox-form" id="form-${formId}">
                <div class="form-title">${comp.props.title || 'Submit Data'}</div>`;
            
            const fields = comp.props.fields || [];
            fields.forEach(f => {
                compHtml += `<div class="sandbox-form-group">
                    <label for="${formId}-${f.name}">${f.label}</label>`;
                
                if (f.type === 'select') {
                    compHtml += `<select id="${formId}-${f.name}">`;
                    if (f.name === 'contact_id' && AppState.virtualDB['contact']) {
                        // Relational dropdown seeding!
                        AppState.virtualDB['contact'].forEach(c => {
                            compHtml += `<option value="${c.id}">${c.name} (${c.company})</option>`;
                        });
                    } else if (f.options) {
                        f.options.forEach(opt => {
                            compHtml += `<option value="${opt}">${opt}</option>`;
                        });
                    }
                    compHtml += `</select>`;
                } else {
                    const inputType = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : (f.type === 'email' ? 'email' : 'text'));
                    compHtml += `<input type="${inputType}" id="${formId}-${f.name}" placeholder="Enter ${f.label.toLowerCase()}..." required>`;
                }
                compHtml += `</div>`;
            });

            // Action triggers
            const submitAction = comp.actions ? comp.actions.find(a => a.trigger === 'submit') : null;
            const submitText = submitAction ? (submitAction.action_type === 'stripe_checkout' ? 'Upgrade Plan' : 'Submit') : 'Submit';
            
            compHtml += `<button type="submit" class="sandbox-submit-btn"><i class="fa-solid fa-cloud-arrow-up"></i> <span>${submitText}</span></button>
            </form>`;
            
            wrapper.innerHTML = compHtml;
            grid.appendChild(wrapper);
            
            // Register form onSubmit callback
            const formEl = document.getElementById(`form-${formId}`);
            if (formEl) {
                formEl.onsubmit = (e) => {
                    e.preventDefault();
                    handleFormSubmission(comp, submitAction);
                };
            }

        } else if (comp.type === 'chart') {
            // Visual Charts Dashboard Renderer in pure SVG bars
            const tblName = comp.props.data_source ? comp.props.data_source.split('/').pop() : 'expense';
            const records = AppState.virtualDB[tblName] || [];
            
            compHtml = `<div class="sandbox-card">
                <div style="font-weight:700; margin-bottom:12px;"><i class="fa-solid fa-chart-simple text-primary"></i> ${comp.props.title || 'Analytics Dashboard'}</div>
                <div style="display:flex; justify-content:center; align-items:flex-end; height:180px; gap:20px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px; margin-top:20px;">`;
            
            if (records.length === 0) {
                compHtml += `<div style="margin-bottom:60px; font-size:12px; color:var(--text-muted);">Database empty - No chart data</div>`;
            } else {
                // Group aggregates
                const grouped = {};
                let maxVal = 1;
                
                records.forEach(rec => {
                    const label = rec.category || rec.stage || rec.status || 'Other';
                    const amount = Number(rec.amount || 1);
                    grouped[label] = (grouped[label] || 0) + amount;
                    if (grouped[label] > maxVal) maxVal = grouped[label];
                });
                
                Object.keys(grouped).forEach(k => {
                    const heightPercent = Math.max(10, Math.min(100, (grouped[k] / maxVal) * 100));
                    compHtml += `<div style="display:flex; flex-direction:column; align-items:center; flex:1; max-width:80px;">
                        <div style="font-size:10px; font-weight:700; color:white; margin-bottom:6px;">$${grouped[k]}</div>
                        <div style="height:${heightPercent}px; width:100%; background:linear-gradient(to top, var(--theme-primary), var(--theme-secondary)); border-radius:4px 4px 0 0; box-shadow: 0 0 10px rgba(99,102,241,0.25);"></div>
                        <div style="font-size:10px; color:var(--text-muted); margin-top:6px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:60px;">${k}</div>
                    </div>`;
                });
            }
            
            compHtml += `</div>
            </div>`;
            wrapper.innerHTML = compHtml;
            grid.appendChild(wrapper);
        }
    });
}

// 4. In-Memory Database SQL Aggregator
function calculateMetricValue(metric) {
    const tbl = AppState.virtualDB[metric.target_table];
    if (!tbl) return 0;
    
    if (metric.stat_type === 'count') {
        return tbl.length;
    } else if (metric.stat_type === 'sum') {
        const col = metric.target_column;
        const total = tbl.reduce((acc, curr) => acc + (Number(curr[col]) || 0), 0);
        return `$${total.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}`;
    }
    return 0;
}

// 5. Interactive Form Handlers
function handleFormSubmission(comp, action) {
    if (!action) return;

    if (action.action_type === 'stripe_checkout') {
        // Upgrade premium flow triggered!
        Runtime.pendingRoleUpgrade = action.success_role || 'Premium';
        document.getElementById('stripe-modal').classList.add('open');
        Logger.log('stage', `Virtual transaction initiated. Launching Stripe Sandbox overlay for role upgrade: ${Runtime.pendingRoleUpgrade}.`);
        return;
    }

    if (action.action_type === 'api_call') {
        const endpointPath = action.target_endpoint;
        const endpointMethod = action.target_method || 'POST';
        
        // Find endpoint constraints in API schema
        const endpoint = Runtime.schema.api_schema.endpoints.find(e => 
            e.path === endpointPath && e.method.toUpperCase() === endpointMethod.toUpperCase()
        );

        if (!endpoint) {
            Logger.log('error', `Form submission aborted: API endpoint ${endpointMethod} ${endpointPath} not defined in API schema.`);
            alert('Virtual API error: Endpoint not resolved.');
            return;
        }

        // Gate Role Verification
        if (!endpoint.allowed_roles.includes(Runtime.activeRole)) {
            Logger.log('error', `Security Breach Blocked: Role [${Runtime.activeRole}] is unauthorized to call API [${endpointMethod} ${endpointPath}].`);
            alert(`Unauthorized: Your active role [${Runtime.activeRole}] does not have permission to execute this operation.`);
            return;
        }

        // Gather form fields dynamically
        const record = {};
        const fields = comp.props.fields || [];
        
        fields.forEach(f => {
            const el = document.getElementById(`${comp.id}-${f.name}`);
            if (el) {
                record[f.name] = f.type === 'number' ? Number(el.value) : el.value;
            }
        });

        // Execute dynamic writes depending on API schema rules
        const dbOps = endpoint.db_operations || [];
        dbOps.forEach(op => {
            if (op.op === 'INSERT') {
                const targetTbl = op.table;
                const tblStore = AppState.virtualDB[targetTbl];
                
                if (tblStore) {
                    record.id = tblStore.length > 0 ? Math.max(...tblStore.map(r => r.id)) + 1 : 1;
                    tblStore.push(record);
                    
                    Logger.log('success', `API Gateway: Successfully executed INSERT in table '${targetTbl}' with ID: ${record.id}`);
                }
            }
        });

        // Trigger dynamic page re-render and DB inspector syncs!
        updateDBInspector();
        
        if (action.success_navigate) {
            Logger.log('system', `Redirecting client to view: ${action.success_navigate}`);
            Runtime.navigate(action.success_navigate);
        } else {
            renderSandboxPage();
        }
    }
}

// 6. Navigation Routes Transitions
Runtime.navigate = function(route) {
    Runtime.currentRoute = route;
    verifyRouteAccess();
    renderSandboxPage();
};

function verifyRouteAccess() {
    const page = Runtime.schema.ui_schema.pages.find(p => p.route === Runtime.currentRoute);
    if (page && !page.allowed_roles.includes(Runtime.activeRole)) {
        // Find first accessible page
        const fallbackPage = Runtime.schema.ui_schema.pages.find(p => p.allowed_roles.includes(Runtime.activeRole));
        if (fallbackPage) {
            Logger.log('system', `Page ${Runtime.currentRoute} gated for [${Runtime.activeRole}]. Swerving to first accessible view: ${fallbackPage.route}`);
            Runtime.currentRoute = fallbackPage.route;
        }
    }
}

// 7. Security Gates Refusal Screen
function renderAccessDeniedView(page) {
    Runtime.viewport.innerHTML = `<div class="sandbox-fallback text-warning">
        <div class="fallback-icon"><i class="fa-solid fa-lock text-warning"></i></div>
        <h3>Access Gated</h3>
        <p>Your current active role [<strong>${Runtime.activeRole}</strong>] is restricted from viewing page <strong>${page.route}</strong>.</p>
        <p style="font-size:12px; color:var(--text-muted); margin-top:8px;">Switch your role above to <strong>${page.allowed_roles.join('</strong> or <strong>')}</strong> in the workspace header to unlock this page context.</p>
    </div>`;
}

// 8. Relational DB Live Inspector Syncs
function updateDBInspector() {
    if (!AppState.virtualDB || !Runtime.schema) return;
    
    const tblName = Runtime.dbSelect.value;
    if (!tblName) return;

    const records = AppState.virtualDB[tblName] || [];
    
    // Find column definition in DB Schema
    const tableDef = Runtime.schema.db_schema.tables.find(t => t.name === tblName);
    if (!tableDef) return;

    const cols = tableDef.columns || [];

    let headerHtml = '<tr>';
    cols.forEach(col => {
        headerHtml += `<th>${col.name} ${col.primary_key ? '(PK)' : ''}</th>`;
    });
    headerHtml += '</tr>';

    let bodyHtml = '';
    if (records.length === 0) {
        bodyHtml += `<tr><td colspan="${cols.length}" style="text-align:center; color:var(--text-muted); font-style:italic;">Empty Table</td></tr>`;
    } else {
        records.forEach(rec => {
            bodyHtml += '<tr>';
            cols.forEach(col => {
                bodyHtml += `<td>${rec[col.name] !== undefined ? rec[col.name] : 'null'}</td>`;
            });
            bodyHtml += '</tr>';
        });
    }

    Runtime.dbTable.querySelector('thead').innerHTML = headerHtml;
    Runtime.dbTable.querySelector('tbody').innerHTML = bodyHtml;
}

// 9. Stripe Simulation event hook listeners
function setupStripeListeners() {
    const modal = document.getElementById('stripe-modal');
    const closeBtn = document.getElementById('btn-stripe-close');
    const payBtn = document.getElementById('btn-stripe-pay');

    closeBtn.onclick = () => {
        modal.classList.remove('open');
        Logger.log('system', 'Virtual checkout dismissed. No billing changes applied.');
    };

    payBtn.onclick = () => {
        modal.classList.remove('open');
        if (Runtime.pendingRoleUpgrade) {
            const oldRole = Runtime.activeRole;
            Runtime.activeRole = Runtime.pendingRoleUpgrade;
            AppState.activeRole = Runtime.pendingRoleUpgrade;
            
            // Sync workspace header selects
            Runtime.roleSelect.value = Runtime.activeRole;
            
            Logger.log('success', `Stripe checkout succeeded! Upgraded billing role from [${oldRole}] to [${Runtime.activeRole}] live.`);
            
            alert(`Virtual payment complete! Upgraded role to: ${Runtime.activeRole}`);
            
            // Redirect to first page to let them view updated permissions
            const pages = Runtime.schema.ui_schema.pages;
            const defaultPage = pages.find(p => p.route === '/' || p.route === '/dashboard') || pages[0];
            Runtime.currentRoute = defaultPage.route;
            
            renderSandboxPage();
            updateDBInspector();
        }
    };
}
