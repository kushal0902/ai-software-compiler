import os
import uvicorn
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from compiler.engine import compile_application
from evaluator.runner import load_eval_results, run_prompt_evaluation
from evaluator.dataset import PROMPTS

# Initialize FastAPI app
app = FastAPI(
    title="AI Software Compiler Engine",
    description="Natural Language to Structurally Validated Executable Applications Pipeline",
    version="1.0.0"
)

# Request schemas
class CompileRequest(BaseModel):
    prompt: str

class EvalRequest(BaseModel):
    prompt_id: str

# 1. API Endpoints
@app.post("/api/compile")
async def api_compile(request: CompileRequest, x_gemini_api_key: str = Header(None)):
    """
    Main Compiler API. Compiles a natural language prompt into strict application configurations
    and heals any semantic errors with the Repair Loop.
    """
    if not request.prompt or not request.prompt.strip():
        raise HTTPException(status_code=400, detail="User prompt cannot be empty.")
        
    try:
        result = compile_application(request.prompt, api_key=x_gemini_api_key)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Compilation pipeline error: {str(e)}")

@app.get("/api/dataset")
async def api_dataset():
    """
    Returns the preloaded 20 evaluation prompts.
    """
    return PROMPTS

@app.get("/api/evaluate")
async def api_evaluate():
    """
    Gets the currently cached evaluation metrics and details.
    """
    try:
        return load_eval_results()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load evaluation metrics: {str(e)}")

@app.post("/api/evaluate/run")
async def api_evaluate_run(request: EvalRequest, x_gemini_api_key: str = Header(None)):
    """
    Triggers compilation of a specific prompt in the evaluation dataset
    and updates the performance metrics cache.
    """
    if not request.prompt_id:
        raise HTTPException(status_code=400, detail="Missing target Prompt ID.")
        
    try:
        result = run_prompt_evaluation(request.prompt_id, api_key=x_gemini_api_key)
        return result
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Evaluation failed: {str(e)}")

# 2. Serves static files for the frontend dashboard
FRONTEND_DIR = os.path.join(os.path.dirname(__file__), "frontend")

if os.path.exists(FRONTEND_DIR):
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

@app.get("/")
async def serve_index():
    index_path = os.path.join(FRONTEND_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Frontend files not found. Please create e:/software-compiler/frontend/index.html"}

@app.get("/{catchall:path}")
async def serve_frontend(catchall: str):
    # Support client-side routes fallback to index.html
    index_path = os.path.join(FRONTEND_DIR, "index.html")
    file_path = os.path.join(FRONTEND_DIR, catchall)
    
    if os.path.exists(file_path) and os.path.isfile(file_path):
        return FileResponse(file_path)
    elif os.path.exists(index_path):
        return FileResponse(index_path)
        
    return {"message": "Frontend static asset not found."}

if __name__ == "__main__":
    print("Starting AI Software Compiler Server on http://localhost:8000 ...")
    uvicorn.run(app, host="127.0.0.1", port=8000)
