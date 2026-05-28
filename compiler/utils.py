import os
import json
import time
import requests
from dotenv import load_dotenv

load_dotenv()

def call_gemini_api(prompt: str, response_schema: dict = None, api_key: str = None, model: str = "gemini-1.5-flash") -> tuple[dict, dict]:
    """
    Calls the Google Gemini API using a direct HTTP request.
    Returns a tuple of (response_json_dict, performance_metrics).
    """
    # 1. Resolve API key
    resolved_key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not resolved_key:
        raise ValueError(
            "Gemini API Key is missing. Please set the GEMINI_API_KEY environment variable "
            "or enter it in the Settings panel in the frontend UI."
        )
    
    # Sanitize key from whitespace or accidental quotes
    resolved_key = resolved_key.strip().strip("'").strip('"')

    # 2. Build URL & headers
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={resolved_key}"
    headers = {"Content-Type": "application/json"}

    # 3. Configure generation
    generation_config = {
        "responseMimeType": "application/json",
        "temperature": 0.2,
    }
    
    if response_schema:
        generation_config["responseSchema"] = response_schema

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ],
        "generationConfig": generation_config
    }

    # 4. Execute request with timer
    start_time = time.time()
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=45)
        latency = time.time() - start_time
        
        if response.status_code != 200:
            error_msg = f"Gemini API returned error code {response.status_code}: {response.text}"
            try:
                error_json = response.json()
                if "error" in error_json:
                    error_msg = error_json["error"].get("message", error_msg)
            except Exception:
                pass
            raise Exception(error_msg)

        res_json = response.json()
        
        # 5. Extract text content
        candidates = res_json.get("candidates", [])
        if not candidates:
            raise Exception("Gemini API returned an empty response (no candidates).")
            
        content_parts = candidates[0].get("content", {}).get("parts", [])
        if not content_parts:
            raise Exception("Gemini API returned no response text.")
            
        raw_text = content_parts[0].get("text", "").strip()
        
        # 6. Parse output as JSON
        try:
            parsed_data = json.loads(raw_text)
        except json.JSONDecodeError as je:
            # Simple clean-up attempt for markdown code blocks
            clean_text = raw_text
            if clean_text.startswith("```json"):
                clean_text = clean_text[7:]
            if clean_text.endswith("```"):
                clean_text = clean_text[:-3]
            try:
                parsed_data = json.loads(clean_text.strip())
            except Exception:
                raise Exception(f"Failed to parse model output as JSON: {raw_text[:200]}...") from je

        # 7. Collect token usage if available
        usage_metadata = res_json.get("usageMetadata", {})
        prompt_tokens = usage_metadata.get("promptTokenCount", 0)
        candidates_tokens = usage_metadata.get("candidatesTokenCount", 0)
        total_tokens = usage_metadata.get("totalTokenCount", 0)

        # Estimate cost ($0.075 / 1M input, $0.30 / 1M output for 1.5-flash)
        cost = (prompt_tokens * 0.075 / 1_000_000) + (candidates_tokens * 0.30 / 1_000_000)

        metrics = {
            "latency": round(latency, 2),
            "prompt_tokens": prompt_tokens,
            "completion_tokens": candidates_tokens,
            "total_tokens": total_tokens,
            "cost": round(cost, 6),
            "model": model
        }

        return parsed_data, metrics

    except requests.exceptions.Timeout:
        raise Exception("Gemini API request timed out (limit: 45 seconds).")
    except Exception as e:
        raise Exception(f"Error calling Gemini API: {str(e)}")
