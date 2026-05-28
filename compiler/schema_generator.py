from compiler.utils import call_gemini_api

SCHEMA_GEN_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "app_info": {
            "type": "OBJECT",
            "properties": {
                "name": {"type": "STRING"},
                "description": {"type": "STRING"},
                "theme": {
                    "type": "OBJECT",
                    "properties": {
                        "primary": {"type": "STRING", "description": "HEX code e.g. #4f46e5"},
                        "secondary": {"type": "STRING", "description": "HEX code e.g. #06b6d4"},
                        "background": {"type": "STRING", "description": "HEX code e.g. #0b0f19"},
                        "card_bg": {"type": "STRING", "description": "HEX code e.g. #111827"}
                    },
                    "required": ["primary", "secondary", "background", "card_bg"]
                }
            },
            "required": ["name", "description", "theme"]
        },
        "db_schema": {
            "type": "OBJECT",
            "properties": {
                "tables": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "name": {"type": "STRING", "description": "Snake case singular name, e.g. task, contact"},
                            "columns": {
                                "type": "ARRAY",
                                "items": {
                                    "type": "OBJECT",
                                    "properties": {
                                        "name": {"type": "STRING"},
                                        "type": {"type": "STRING", "description": "INTEGER, VARCHAR, DECIMAL, BOOLEAN, TIMESTAMP"},
                                        "primary_key": {"type": "BOOLEAN"},
                                        "foreign_key": {"type": "STRING", "description": "Format: other_table.id or null"},
                                        "nullable": {"type": "BOOLEAN"},
                                        "unique": {"type": "BOOLEAN"}
                                    },
                                    "required": ["name", "type", "primary_key", "nullable"]
                                }
                            }
                        },
                        "required": ["name", "columns"]
                    }
                }
            },
            "required": ["tables"]
        },
        "auth_schema": {
            "type": "OBJECT",
            "properties": {
                "roles": {
                    "type": "ARRAY",
                    "items": {"type": "STRING"}
                },
                "role_permissions": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "role": {"type": "STRING"},
                            "table": {"type": "STRING"},
                            "can_create": {"type": "BOOLEAN"},
                            "can_read": {"type": "BOOLEAN"},
                            "can_update": {"type": "BOOLEAN"},
                            "can_delete": {"type": "BOOLEAN"},
                            "conditions": {"type": "STRING", "description": "e.g., 'all', 'only owned records', 'only if premium'"}
                        },
                        "required": ["role", "table", "can_create", "can_read", "can_update", "can_delete"]
                    }
                }
            },
            "required": ["roles", "role_permissions"]
        },
        "api_schema": {
            "type": "OBJECT",
            "properties": {
                "endpoints": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "path": {"type": "STRING", "description": "API URL, e.g. /api/tasks"},
                            "method": {"type": "STRING", "description": "GET, POST, PUT, DELETE"},
                            "allowed_roles": {
                                "type": "ARRAY",
                                "items": {"type": "STRING"}
                            },
                            "request_body": {
                                "type": "ARRAY",
                                "items": {
                                    "type": "OBJECT",
                                    "properties": {
                                        "field_name": {"type": "STRING"},
                                        "field_type": {"type": "STRING", "description": "string, number, boolean, date"},
                                        "required": {"type": "BOOLEAN"},
                                        "validation": {"type": "STRING", "description": "e.g. email, positive, length>3, or empty"}
                                    },
                                    "required": ["field_name", "field_type", "required"]
                                },
                                "description": "Fields expected in JSON body for POST/PUT"
                            },
                            "db_operations": {
                                "type": "ARRAY",
                                "items": {
                                    "type": "OBJECT",
                                    "properties": {
                                        "table": {"type": "STRING"},
                                        "op": {"type": "STRING", "description": "SELECT, INSERT, UPDATE, DELETE"},
                                        "filter": {"type": "STRING", "description": "Optional SQL-like filter rule, e.g. id = :id"}
                                    },
                                    "required": ["table", "op"]
                                }
                            }
                        },
                        "required": ["path", "method", "allowed_roles", "db_operations"]
                    }
                }
            },
            "required": ["endpoints"]
        },
        "ui_schema": {
            "type": "OBJECT",
            "properties": {
                "pages": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "route": {"type": "STRING", "description": "Virtual route path, e.g. /dashboard"},
                            "title": {"type": "STRING"},
                            "allowed_roles": {
                                "type": "ARRAY",
                                "items": {"type": "STRING"}
                            },
                            "layout": {"type": "STRING", "description": "sidebar, landing, full_width"},
                            "components": {
                                "type": "ARRAY",
                                "items": {
                                    "type": "OBJECT",
                                    "properties": {
                                        "id": {"type": "STRING", "description": "Unique component ID, e.g. comp_1"},
                                        "type": {"type": "STRING", "description": "navbar, sidebar, card, table, form, chart, button"},
                                        "props": {
                                            "type": "OBJECT",
                                            "properties": {
                                                "title": {"type": "STRING"},
                                                "subtitle": {"type": "STRING"},
                                                "data_source": {"type": "STRING", "description": "e.g. /api/tasks"},
                                                "fields": {
                                                    "type": "ARRAY",
                                                    "items": {
                                                        "type": "OBJECT",
                                                        "properties": {
                                                            "name": {"type": "STRING"},
                                                            "label": {"type": "STRING"},
                                                            "type": {"type": "STRING", "description": "text, number, select, date, email"},
                                                            "options": {
                                                                "type": "ARRAY",
                                                                "items": {"type": "STRING"},
                                                                "description": "Used if type is select"
                                                            }
                                                        },
                                                        "required": ["name", "label", "type"]
                                                    },
                                                    "description": "Used for forms"
                                                },
                                                "columns": {
                                                    "type": "ARRAY",
                                                    "items": {
                                                        "type": "OBJECT",
                                                        "properties": {
                                                            "key": {"type": "STRING"},
                                                            "label": {"type": "STRING"}
                                                        },
                                                        "required": ["key", "label"]
                                                    },
                                                    "description": "Used for tables"
                                                },
                                                "metrics": {
                                                    "type": "ARRAY",
                                                    "items": {
                                                        "type": "OBJECT",
                                                        "properties": {
                                                            "label": {"type": "STRING"},
                                                            "stat_type": {"type": "STRING", "description": "count, sum"},
                                                            "target_table": {"type": "STRING"},
                                                            "target_column": {"type": "STRING", "description": "Optional column for sum"}
                                                        },
                                                        "required": ["label", "stat_type", "target_table"]
                                                    },
                                                    "description": "Used for metrics cards"
                                                }
                                            }
                                        },
                                        "actions": {
                                            "type": "ARRAY",
                                            "items": {
                                                "type": "OBJECT",
                                                "properties": {
                                                    "trigger": {"type": "STRING", "description": "submit, click"},
                                                    "action_type": {"type": "STRING", "description": "api_call, navigate, stripe_checkout"},
                                                    "target_endpoint": {"type": "STRING", "description": "e.g. /api/tasks or null"},
                                                    "target_method": {"type": "STRING", "description": "POST, GET, etc. or null"},
                                                    "success_navigate": {"type": "STRING", "description": "Target page to redirect to"},
                                                    "success_role": {"type": "STRING", "description": "Role given after payment e.g. Premium"}
                                                },
                                                "required": ["trigger", "action_type"]
                                            }
                                        }
                                    },
                                    "required": ["id", "type", "props"]
                                }
                            }
                        },
                        "required": ["route", "title", "allowed_roles", "layout", "components"]
                    }
                }
            },
            "required": ["pages"]
        }
    },
    "required": ["app_info", "db_schema", "auth_schema", "api_schema", "ui_schema"]
}

def generate_schema(architecture_json: dict, api_key: str = None) -> tuple[dict, dict]:
    """
    Translates architectural blueprint into rigid complete JSON schemas (Stage 3).
    """
    system_instruction = (
        "You are a Senior Compiler Schema Architect. Take the system design architecture blueprint "
        "and generate a fully complete, strictly compliant schema that matches the output schema. "
        "Every single detail must be generated - do not leave any placeholder comments. "
        "Ensure all of the following rules are strictly enforced:\n"
        "1. Every single database table operation in api_schema.endpoints[i].db_operations must point to an actual table in db_schema.tables.\n"
        "2. Every UI component with a 'data_source' referencing an API path (like /api/contacts) must have a corresponding endpoint defined in api_schema.\n"
        "3. Every form submission action (trigger='submit', action_type='api_call') must map to an endpoint in api_schema with a matching path and method (e.g. POST).\n"
        "4. Every role used in ui_schema.pages[i].allowed_roles and api_schema.endpoints[i].allowed_roles must be defined in auth_schema.roles.\n"
        "5. Include a Stripe-like checkout trigger for premium feature elements (action_type='stripe_checkout', success_role='Premium')."
    )

    full_prompt = (
        f"{system_instruction}\n\n"
        f"Input System Design Architecture:\n{architecture_json}\n\n"
        "Generate the complete execution schemas in JSON matching the response schema contract."
    )

    return call_gemini_api(full_prompt, response_schema=SCHEMA_GEN_RESPONSE_SCHEMA, api_key=api_key)
