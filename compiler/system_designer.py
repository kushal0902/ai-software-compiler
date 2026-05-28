from compiler.utils import call_gemini_api

SYSTEM_DESIGN_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "app_info": {
            "type": "OBJECT",
            "properties": {
                "name": {"type": "STRING"},
                "description": {"type": "STRING"},
                "suggested_colors": {
                    "type": "OBJECT",
                    "properties": {
                        "primary": {"type": "STRING", "description": "HEX code e.g. #3b82f6"},
                        "secondary": {"type": "STRING", "description": "HEX code e.g. #10b981"},
                        "background": {"type": "STRING", "description": "HEX code e.g. #0f172a (dark style preferred)"}
                    },
                    "required": ["primary", "secondary", "background"]
                }
            },
            "required": ["name", "description", "suggested_colors"]
        },
        "db_architecture": {
            "type": "OBJECT",
            "properties": {
                "tables": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "name": {"type": "STRING", "description": "Snake case singular name, e.g. contact, invoice."},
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
                            },
                            "description": {"type": "STRING"}
                        },
                        "required": ["name", "columns", "description"]
                    }
                }
            },
            "required": ["tables"]
        },
        "api_architecture": {
            "type": "OBJECT",
            "properties": {
                "endpoints": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "path": {"type": "STRING", "description": "e.g. /api/contacts or /api/contacts/:id"},
                            "method": {"type": "STRING", "description": "GET, POST, PUT, DELETE"},
                            "description": {"type": "STRING"},
                            "allowed_roles": {
                                "type": "ARRAY",
                                "items": {"type": "STRING"},
                                "description": "List of roles allowed to call this endpoint"
                            },
                            "db_operations": {
                                "type": "ARRAY",
                                "items": {
                                    "type": "OBJECT",
                                    "properties": {
                                        "table": {"type": "STRING"},
                                        "op": {"type": "STRING", "description": "SELECT, INSERT, UPDATE, DELETE"}
                                    },
                                    "required": ["table", "op"]
                                }
                            }
                        },
                        "required": ["path", "method", "description", "allowed_roles", "db_operations"]
                    }
                }
            },
            "required": ["endpoints"]
        },
        "auth_architecture": {
            "type": "OBJECT",
            "properties": {
                "roles": {
                    "type": "ARRAY",
                    "items": {"type": "STRING"}
                },
                "policies": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "role": {"type": "STRING"},
                            "resource": {"type": "STRING", "description": "Table name or API group"},
                            "actions": {
                                "type": "ARRAY",
                                "items": {"type": "STRING"},
                                "description": "create, read, update, delete"
                            },
                            "conditions": {"type": "STRING", "description": "e.g. 'only owned records', 'all'"}
                        },
                        "required": ["role", "resource", "actions", "conditions"]
                    }
                }
            },
            "required": ["roles", "policies"]
        },
        "ui_architecture": {
            "type": "OBJECT",
            "properties": {
                "pages": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "title": {"type": "STRING"},
                            "route": {"type": "STRING", "description": "e.g. /dashboard or /contacts"},
                            "allowed_roles": {
                                "type": "ARRAY",
                                "items": {"type": "STRING"}
                            },
                            "layout": {"type": "STRING", "description": "sidebar, full_width, landing"},
                            "component_keys": {
                                "type": "ARRAY",
                                "items": {"type": "STRING"},
                                "description": "Keys of components to be built on this page (e.g. contact_form, contact_table)"
                            }
                        },
                        "required": ["title", "route", "allowed_roles", "layout", "component_keys"]
                    }
                }
            },
            "required": ["pages"]
        }
    },
    "required": ["app_info", "db_architecture", "api_architecture", "auth_architecture", "ui_architecture"]
}

def design_system(intent_json: dict, api_key: str = None) -> tuple[dict, dict]:
    """
    Translates intent schema into logical application architecture (Stage 2).
    """
    system_instruction = (
        "You are a Principal Software Architect. Take the structured user intent and design "
        "a robust, production-grade application architecture.\n"
        "Your task is to define the relational database structure, API design, security policies, "
        "and user interface architecture.\n"
        "Ensure strict architectural linking:\n"
        "1. Every database operation in API endpoints must target an existing database table.\n"
        "2. All referenced user roles must exist in the auth roles array.\n"
        "3. Every page in UI architecture should list allowed user roles from the auth config.\n"
        "Design standard CRUD tables, auth-gated premium flows, and analytics dashboards as required."
    )

    full_prompt = (
        f"{system_instruction}\n\n"
        f"Input Intent Schema:\n{intent_json}\n\n"
        "Formulate the formal System Design in JSON according to the requested response schema."
    )

    return call_gemini_api(full_prompt, response_schema=SYSTEM_DESIGN_RESPONSE_SCHEMA, api_key=api_key)
