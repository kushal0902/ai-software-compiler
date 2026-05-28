import time
from compiler.intent_extractor import extract_intent
from compiler.system_designer import design_system
from compiler.schema_generator import generate_schema
from compiler.repair import execute_repair_loop
from compiler.validator import validate_app_schema

def compile_application(prompt: str, api_key: str = None) -> dict:
    """
    Main Compiler Entrypoint. Performs Stage-by-Stage compilation,
    semantic validation, and self-healing repair.
    """
    compilation_start = time.time()
    stages_log = []
    total_cost = 0.0
    total_tokens = 0
    
    # --- STAGE 1: INTENT EXTRACTION ---
    stage1_start = time.time()
    try:
        intent_json, metrics = extract_intent(prompt, api_key=api_key)
        stages_log.append({
            "stage": "intent_extraction",
            "status": "success",
            "latency": metrics["latency"],
            "cost": metrics["cost"],
            "tokens": metrics["total_tokens"],
            "output": intent_json
        })
        total_cost += metrics["cost"]
        total_tokens += metrics["total_tokens"]
    except Exception as e:
        return {
            "success": False,
            "error_stage": "intent_extraction",
            "message": f"Compilation failed at Stage 1 (Intent Extraction): {str(e)}",
            "stages": stages_log,
            "metrics": {"latency": round(time.time() - stage1_start, 2), "cost": total_cost, "tokens": total_tokens}
        }

    # --- STAGE 2: SYSTEM DESIGN LAYER ---
    stage2_start = time.time()
    try:
        arch_json, metrics = design_system(intent_json, api_key=api_key)
        stages_log.append({
            "stage": "system_design",
            "status": "success",
            "latency": metrics["latency"],
            "cost": metrics["cost"],
            "tokens": metrics["total_tokens"],
            "output": arch_json
        })
        total_cost += metrics["cost"]
        total_tokens += metrics["total_tokens"]
    except Exception as e:
        return {
            "success": False,
            "error_stage": "system_design",
            "message": f"Compilation failed at Stage 2 (System Design): {str(e)}",
            "stages": stages_log,
            "metrics": {"latency": round(time.time() - stage2_start, 2), "cost": total_cost, "tokens": total_tokens}
        }

    # --- STAGE 3: SCHEMA GENERATION ---
    stage3_start = time.time()
    try:
        draft_schema, metrics = generate_schema(arch_json, api_key=api_key)
        stages_log.append({
            "stage": "schema_generation",
            "status": "success",
            "latency": metrics["latency"],
            "cost": metrics["cost"],
            "tokens": metrics["total_tokens"],
            "output": draft_schema
        })
        total_cost += metrics["cost"]
        total_tokens += metrics["total_tokens"]
    except Exception as e:
        return {
            "success": False,
            "error_stage": "schema_generation",
            "message": f"Compilation failed at Stage 3 (Schema Generation): {str(e)}",
            "stages": stages_log,
            "metrics": {"latency": round(time.time() - stage3_start, 2), "cost": total_cost, "tokens": total_tokens}
        }

    # --- STAGES 4 & 5: VALIDATION & SELF-HEALING REPAIR LOOP ---
    stage4_start = time.time()
    try:
        final_schema, final_errors, repair_logs = execute_repair_loop(
            draft_schema, prompt, api_key=api_key, max_rounds=3
        )
        
        # Calculate total repair costs from the logs
        repair_cost = 0.0
        for log in repair_logs:
            if "details" in log:
                for item in log["details"]:
                    if isinstance(item, dict):
                        repair_cost += item.get("cost", 0.0)
                        
        total_cost += repair_cost
        
        stages_log.append({
            "stage": "refinement_and_repair",
            "status": "success" if not final_errors else "failed",
            "latency": round(time.time() - stage4_start, 2),
            "repair_rounds": len(repair_logs),
            "repair_logs": repair_logs,
            "errors": final_errors,
            "output": final_schema
        })
    except Exception as e:
        return {
            "success": False,
            "error_stage": "refinement_and_repair",
            "message": f"Compilation failed at Stage 4 (Refinement & Repair): {str(e)}",
            "stages": stages_log,
            "metrics": {"latency": round(time.time() - compilation_start, 2), "cost": total_cost, "tokens": total_tokens}
        }

    compilation_latency = time.time() - compilation_start

    return {
        "success": len(final_errors) == 0,
        "message": "Compilation completed successfully!" if len(final_errors) == 0 else "Compilation succeeded with remaining semantic errors.",
        "app_schema": final_schema,
        "stages": stages_log,
        "errors": final_errors,
        "metrics": {
            "latency": round(compilation_latency, 2),
            "cost": round(total_cost, 6),
            "tokens": total_tokens,
            "repair_passes": len(repair_logs) - 1 if repair_logs and repair_logs[-1]["action"] == "validation_passed" else len(repair_logs)
        }
    }
