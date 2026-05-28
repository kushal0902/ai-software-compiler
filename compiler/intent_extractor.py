from compiler.utils import call_gemini_api

INTENT_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "name": {"type": "STRING", "description": "The suggested name of the application."},
        "description": {"type": "STRING", "description": "A high-level summary of the application and its purpose."},
        "features": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "Core features identified from the user's prompt."
        },
        "entities": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "name": {"type": "STRING", "description": "Name of the entity (e.g. contact, booking)."},
                    "description": {"type": "STRING", "description": "What this entity represents."},
                    "properties": {
                        "type": "ARRAY",
                        "items": {"type": "STRING"},
                        "description": "Key fields/attributes identified for this entity."
                    }
                },
                "required": ["name", "description"]
            },
            "description": "Data entities and models described or implied."
        },
        "roles": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "User roles (e.g., Admin, Customer, Staff)."
        },
        "business_rules": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "Rules, gates, payments, and workflow constraints."
        },
        "assumptions": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "Any assumptions made due to vague or incomplete prompts to ensure a working system is designed."
        }
    },
    "required": ["name", "description", "features", "entities", "roles", "business_rules", "assumptions"]
}

def extract_intent(prompt: str, api_key: str = None) -> tuple[dict, dict]:
    """
    Parses open-ended text to structured intermediate form (Stage 1).
    """
    system_instruction = (
        "You are an expert systems analyst. Analyze the user's request for a web application and "
        "extract the core intent into a structured schema.\n"
        "If the user's prompt is extremely vague, conflicting, or incomplete, do not fail. "
        "Instead, make sensible, professional assumptions (e.g., if they ask for a 'cool website', "
        "assume a landing page + service listing + contact form database app) and document these "
        "assumptions fully in the 'assumptions' field.\n"
        "Always ensure you identify at least one role (like 'User' or 'Admin')."
    )

    full_prompt = (
        f"{system_instruction}\n\n"
        f"User Prompt: \"{prompt}\"\n\n"
        "Extract the intent in JSON format according to the requested response schema."
    )

    return call_gemini_api(full_prompt, response_schema=INTENT_RESPONSE_SCHEMA, api_key=api_key)
