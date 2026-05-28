import json

def validate_app_schema(schema: dict) -> list[dict]:
    """
    Statically analyzes and validates the multi-layer application schema.
    Returns a list of compiler error/warning diagnostics.
    """
    errors = []

    # 1. Structural Check
    required_blocks = ["app_info", "db_schema", "auth_schema", "api_schema", "ui_schema"]
    for block in required_blocks:
        if block not in schema:
            errors.append({
                "code": "MISSING_SCHEMA_BLOCK",
                "layer": "structure",
                "message": f"Critical Error: High-level schema block '{block}' is missing.",
                "details": {"missing_block": block}
            })
    
    if errors:
        # If core blocks are missing, return immediately since other checks will fail
        return errors

    # Load entities/references for symbol table linking
    # 2. Database Symbol Resolution
    db_schema = schema["db_schema"]
    tables = {table["name"]: table for table in db_schema.get("tables", [])}
    
    if not tables:
        errors.append({
            "code": "EMPTY_DATABASE_SCHEMA",
            "layer": "db",
            "message": "Database schema does not define any tables.",
            "details": {}
        })

    for table_name, table in tables.items():
        columns = {col["name"]: col for col in table.get("columns", [])}
        for col in table.get("columns", []):
            fk = col.get("foreign_key")
            if fk:
                # Expected format: "other_table.column"
                if "." not in fk:
                    errors.append({
                        "code": "INVALID_FOREIGN_KEY_FORMAT",
                        "layer": "db",
                        "message": f"Foreign key format in table '{table_name}' column '{col['name']}' must be 'table.column' (found '{fk}').",
                        "details": {"table": table_name, "column": col["name"], "fk": fk}
                    })
                else:
                    ref_table, ref_col = fk.split(".", 1)
                    if ref_table not in tables:
                        errors.append({
                            "code": "FOREIGN_KEY_TABLE_MISSING",
                            "layer": "db",
                            "message": f"Foreign key in '{table_name}.{col['name']}' references non-existent table '{ref_table}'.",
                            "details": {"table": table_name, "column": col["name"], "target_table": ref_table}
                        })
                    else:
                        ref_cols = [c["name"] for c in tables[ref_table].get("columns", [])]
                        if ref_col not in ref_cols:
                            errors.append({
                                "code": "FOREIGN_KEY_COLUMN_MISSING",
                                "layer": "db",
                                "message": f"Foreign key in '{table_name}.{col['name']}' references non-existent column '{ref_col}' in table '{ref_table}'.",
                                "details": {"table": table_name, "column": col["name"], "target_table": ref_table, "target_column": ref_col}
                            })

    # 3. Auth Symbol Resolution
    auth_schema = schema["auth_schema"]
    roles = set(auth_schema.get("roles", []))
    
    if not roles:
        errors.append({
            "code": "NO_AUTH_ROLES_DEFINED",
            "layer": "auth",
            "message": "Auth schema must define at least one user role.",
            "details": {}
        })

    for perm in auth_schema.get("role_permissions", []):
        role = perm.get("role")
        table = perm.get("table")
        
        if role not in roles:
            errors.append({
                "code": "AUTH_PERMISSION_INVALID_ROLE",
                "layer": "auth",
                "message": f"Auth permission references undefined role '{role}'.",
                "details": {"role": role}
            })
            
        if table not in tables:
            errors.append({
                "code": "AUTH_PERMISSION_INVALID_TABLE",
                "layer": "auth",
                "message": f"Auth permission references undefined database table '{table}'.",
                "details": {"table": table}
            })

    # 4. API Endpoint Symbol Linking
    api_schema = schema["api_schema"]
    endpoints = api_schema.get("endpoints", [])
    endpoints_map = {} # Key: (path, method)

    for idx, ep in enumerate(endpoints):
        path = ep.get("path")
        method = ep.get("method", "GET").upper()
        endpoints_map[(path, method)] = ep

        # Validate roles
        for role in ep.get("allowed_roles", []):
            if role not in roles:
                errors.append({
                    "code": "API_ENDPOINT_INVALID_ROLE",
                    "layer": "api",
                    "message": f"API endpoint '{method} {path}' lists undefined role restriction '{role}'.",
                    "details": {"path": path, "method": method, "role": role}
                })

        # Validate db operations
        for op in ep.get("db_operations", []):
            tbl = op.get("table")
            operation = op.get("op", "").upper()
            
            if tbl not in tables:
                errors.append({
                    "code": "API_DB_OPERATION_TABLE_MISSING",
                    "layer": "api",
                    "message": f"API endpoint '{method} {path}' performs '{operation}' operation on undefined table '{tbl}'.",
                    "details": {"path": path, "method": method, "table": tbl, "op": operation}
                })
            
            if operation not in ["SELECT", "INSERT", "UPDATE", "DELETE"]:
                errors.append({
                    "code": "API_DB_OPERATION_INVALID_TYPE",
                    "layer": "api",
                    "message": f"API endpoint '{method} {path}' uses invalid database operation type '{operation}'.",
                    "details": {"path": path, "method": method, "op": operation}
                })

    # 5. UI Page & Dynamic Binding Linker
    ui_schema = schema["ui_schema"]
    pages = ui_schema.get("pages", [])
    page_routes = {page.get("route"): page for page in pages}

    if not pages:
        errors.append({
            "code": "UI_NO_PAGES_DEFINED",
            "layer": "ui",
            "message": "UI schema does not define any application views or pages.",
            "details": {}
        })

    for page in pages:
        route = page.get("route")
        title = page.get("title")
        
        # Verify page roles
        for role in page.get("allowed_roles", []):
            if role not in roles:
                errors.append({
                    "code": "UI_PAGE_INVALID_ROLE",
                    "layer": "ui",
                    "message": f"Page '{title}' ({route}) lists undefined role restriction '{role}'.",
                    "details": {"route": route, "title": title, "role": role}
                })

        # Verify component bindings
        for comp in page.get("components", []):
            comp_id = comp.get("id")
            comp_type = comp.get("type")
            props = comp.get("props", {})
            actions = comp.get("actions", [])

            # Dynamic source checks
            data_source = props.get("data_source")
            if data_source:
                # If there's a data source, it should match a GET endpoint in api_schema
                # Support exact match or matching with trailing path variables
                matched = False
                for (ep_path, ep_method), ep in endpoints_map.items():
                    if ep_method == "GET" and (ep_path == data_source or data_source.startswith(ep_path.split("/:")[0])):
                        matched = True
                        break
                if not matched:
                    errors.append({
                        "code": "UI_COMPONENT_DATA_SOURCE_MISMATCH",
                        "layer": "ui",
                        "message": f"UI component '{comp_id}' (type '{comp_type}') on page '{title}' expects data source '{data_source}', but no matching GET API endpoint exists.",
                        "details": {"page": title, "component": comp_id, "data_source": data_source}
                    })

            # Check stats counters metrics tables
            metrics = props.get("metrics", [])
            for metric in metrics:
                tgt_table = metric.get("target_table")
                if tgt_table not in tables:
                    errors.append({
                        "code": "UI_METRIC_TARGET_TABLE_MISSING",
                        "layer": "ui",
                        "message": f"Metrics Card in component '{comp_id}' on page '{title}' references non-existent database table '{tgt_table}'.",
                        "details": {"page": title, "component": comp_id, "table": tgt_table}
                    })

            # Actions checks
            for act in actions:
                act_type = act.get("action_type")
                
                if act_type == "api_call":
                    tgt_endpoint = act.get("target_endpoint")
                    tgt_method = act.get("target_method", "POST").upper()
                    
                    matched = False
                    for (ep_path, ep_method), ep in endpoints_map.items():
                        if ep_method == tgt_method and (ep_path == tgt_endpoint or tgt_endpoint.startswith(ep_path.split("/:")[0])):
                            matched = True
                            break
                    if not matched:
                        errors.append({
                            "code": "UI_ACTION_API_MISMATCH",
                            "layer": "ui",
                            "message": f"UI interaction in '{comp_id}' on page '{title}' references undefined API endpoint '{tgt_method} {tgt_endpoint}'.",
                            "details": {"page": title, "component": comp_id, "endpoint": tgt_endpoint, "method": tgt_method}
                        })
                        
                elif act_type == "navigate":
                    nav_route = act.get("success_navigate")
                    if nav_route and nav_route not in page_routes:
                        errors.append({
                            "code": "UI_ACTION_NAVIGATION_MISMATCH",
                            "layer": "ui",
                            "message": f"UI button/action on page '{title}' navigates to undefined view route '{nav_route}'.",
                            "details": {"page": title, "component": comp_id, "target_route": nav_route}
                        })
                        
                elif act_type == "stripe_checkout":
                    succ_role = act.get("success_role")
                    if succ_role not in roles:
                        errors.append({
                            "code": "UI_ACTION_STRIPE_ROLE_MISSING",
                            "layer": "ui",
                            "message": f"UI checkout premium upgrade action references undefined target role '{succ_role}'.",
                            "details": {"page": title, "component": comp_id, "role": succ_role}
                        })

    return errors
