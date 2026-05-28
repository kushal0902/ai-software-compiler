from compiler.utils import call_gemini_api
from compiler.validator import validate_app_schema

def repair_layer_schema(full_schema: dict, layer_name: str, errors: list[dict], original_intent: str, api_key: str = None) -> dict:
    """
    Invokes LLM to repair a specific layer's schema based on compiler diagnostic errors.
    Returns the corrected sub-schema for that layer.
    """
    # 1. Isolate the faulty sub-schema
    layer_key = f"{layer_name}_schema"
    if layer_name == "app_info":
        layer_key = "app_info"
        
    sub_schema = full_schema.get(layer_key, {})
    
    # 2. Format error messages
    error_bullets = []
    for err in errors:
        error_bullets.append(f"- [{err['code']}] {err['message']} (Layer: {err['layer']})")
    error_text = "\n".join(error_bullets)

    # 3. Create a targeted repair prompt
    system_instruction = (
        f"You are a Compiler Self-Correction and Repair Engine. Your job is to resolve linker and "
        f"logical consistency errors in the '{layer_key}' sub-schema of a software configuration.\n"
        f"You must fix the errors detailed below while keeping the rest of the sub-schema completely intact. "
        f"Do not introduce new fields not present in the original structure, and ensure all cross-references "
        f"(API endpoints, database tables, auth roles) are aligned with the rest of the application.\n"
        f"Return ONLY the updated and corrected '{layer_key}' JSON object."
    )

    prompt = (
        f"{system_instruction}\n\n"
        f"--- ORIGINAL PRODUCT INTENT ---\n"
        f"\"{original_intent}\"\n\n"
        f"--- CURRENT OTHER SCHEMAS (For Reference and Alignment) ---\n"
        f"Database Tables: {[t.get('name') for t in full_schema.get('db_schema', {}).get('tables', [])]}\n"
        f"API Endpoints: {[{'path': e.get('path'), 'method': e.get('method')} for e in full_schema.get('api_schema', {}).get('endpoints', [])]}\n"
        f"Auth Roles: {full_schema.get('auth_schema', {}).get('roles', [])}\n\n"
        f"--- FAULTY '{layer_key}' SUB-SCHEMA ---\n"
        f"{sub_schema}\n\n"
        f"--- COMPILER DIAGNOSTIC ERROR LOGS ---\n"
        f"{error_text}\n\n"
        f"Please repair this sub-schema to fix all compiler errors. Return the updated JSON for '{layer_key}' directly."
    )

    # Match response schema of the layer to be repaired to ensure strict type safety!
    from compiler.schema_generator import SCHEMA_GEN_RESPONSE_SCHEMA
    layer_response_schema = SCHEMA_GEN_RESPONSE_SCHEMA["properties"][layer_key]

    repaired_sub, metrics = call_gemini_api(prompt, response_schema=layer_response_schema, api_key=api_key)
    return repaired_sub, metrics

def execute_repair_loop(draft_schema: dict, original_intent: str, api_key: str = None, max_rounds: int = 3) -> tuple[dict, list[dict], list[dict]]:
    """
    Orchestrates the multi-stage validation and repair loop.
    Iteratively repairs specific layers until validation passes or max rounds is hit.
    Returns (final_schema, final_errors, repair_logs).
    """
    repair_logs = []
    current_schema = json.loads(json.dumps(draft_schema)) # Deep copy

    for round_idx in range(1, max_rounds + 1):
        # Validate current schema state
        errors = validate_app_schema(current_schema)
        if not errors:
            repair_logs.append({
                "round": round_idx,
                "action": "validation_passed",
                "message": "Application compiled successfully! 0 errors found."
            })
            break

        # Group errors by layer for targeted repair
        layer_errors = {}
        for err in errors:
            layer = err["layer"]
            # Map structural layer to their specific block schema name
            if layer in ["db", "api", "ui", "auth", "app_info"]:
                layer_errors.setdefault(layer, []).append(err)
            else:
                # Structure/generic errors are repaired globally
                layer_errors.setdefault("global", []).append(err)

        round_log = {
            "round": round_idx,
            "action": "repair_attempt",
            "errors_found": len(errors),
            "layers_affected": list(layer_errors.keys()),
            "details": []
        }

        # Perform targeted repair layer-by-layer
        for layer, errs in layer_errors.items():
            if layer == "global":
                # For structural errors, we cannot easily repair a single layer. Fail or log.
                round_log["details"].append(f"Skipping direct layer repair for global error: {errs[0]['message']}")
                continue

            try:
                # Execute repair
                repaired_sub, metrics = repair_layer_schema(
                    current_schema, layer, errs, original_intent, api_key=api_key
                )
                
                # Apply repaired layer back to full schema
                layer_key = f"{layer}_schema"
                if layer == "app_info":
                    layer_key = "app_info"
                
                current_schema[layer_key] = repaired_sub
                
                round_log["details"].append({
                    "layer": layer,
                    "status": "repaired",
                    "latency": metrics["latency"],
                    "cost": metrics["cost"],
                    "message": f"Successfully patched {layer_key} sub-schema."
                })
            except Exception as e:
                round_log["details"].append({
                    "layer": layer,
                    "status": "failed",
                    "message": f"Error during layer repair: {str(e)}"
                })

        repair_logs.append(round_log)

    # Final verification check
    final_errors = validate_app_schema(current_schema)
    return current_schema, final_errors, repair_logs
