import base64
import os
from pathlib import Path
from typing import Literal
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    raise RuntimeError("GEMINI_API_KEY missing in .env")

client = genai.Client(api_key=api_key)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

ALLOWED_MODELS = {
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
}


class ChatMessage(BaseModel):
    role: Literal["user", "model"]
    text: str


class Attachment(BaseModel):
    name: str
    mime_type: str
    data_base64: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []
    attachments: list[Attachment] = []
    model: str = "gemini-3.5-flash-lite"
    google_search: bool = False


class ImageRequest(BaseModel):
    prompt: str


@app.get("/")
def home():
    return {"status": "My ChatGPT Backend is running!"}


@app.post("/chat")
def chat(req: ChatRequest):
    user_msg = req.message.strip()
    if not user_msg and not req.attachments:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    contents = [
        types.Content(
            role=item.role,
            parts=[types.Part.from_text(text=item.text)],
        )
        for item in req.history
    ]

    user_parts = [
        types.Part.from_text(text=user_msg or "Please analyze the attached file(s).")
    ]

    for att in req.attachments:
        try:
            raw_bytes = base64.b64decode(att.data_base64, validate=True)
        except Exception:
            raise HTTPException(status_code=400, detail=f"Invalid file encoding: {att.name}")

        mime = att.mime_type or "application/octet-stream"
        if mime.startswith(("text/", "application/json", "application/pdf", "image/")):
            user_parts.append(types.Part.from_bytes(data=raw_bytes, mime_type=mime))
        else:
            preview = raw_bytes.decode("utf-8", errors="ignore")[:8000]
            user_parts.append(
                types.Part.from_text(text=f"[File: {att.name}]\n{preview}")
            )

    contents.append(types.Content(role="user", parts=user_parts))

    selected_model = req.model if req.model in ALLOWED_MODELS else "gemini-3.5-flash-lite"
    config = None
    if req.google_search:
        config = types.GenerateContentConfig(
            tools=[types.Tool(google_search=types.GoogleSearch())]
        )

    try:
        response = client.models.generate_content(
            model=selected_model,
            contents=contents,
            config=config,
        )
        return {"reply": response.text or "No reply received."}
    except Exception as e:
        print("GEMINI ERROR:", repr(e))
        raise HTTPException(status_code=500, detail="Failed to get response from Gemini.")


@app.post("/generate-image")
def generate_image(req: ImageRequest):
    prompt = req.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt cannot be empty.")

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash-image",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"],
            ),
        )

        image_bytes = None
        mime_type = "image/png"
        candidates = getattr(response, "candidates", None) or []
        if candidates and candidates[0].content and candidates[0].content.parts:
            for part in candidates[0].content.parts:
                inline_data = getattr(part, "inline_data", None)
                if inline_data and inline_data.data:
                    image_bytes = inline_data.data
                    mime_type = inline_data.mime_type or "image/png"
                    break

        if not image_bytes:
            raise HTTPException(status_code=500, detail="No image returned by Gemini.")

        if isinstance(image_bytes, str):
            b64_data = image_bytes
        else:
            b64_data = base64.b64encode(image_bytes).decode("utf-8")

        return {"image_url": f"data:{mime_type};base64,{b64_data}"}
    except HTTPException:
        raise
    except Exception as e:
        msg = str(e)
        print("IMAGE ERROR:", repr(e))
        if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
            raise HTTPException(
                status_code=429,
                detail="Free tier par image generation quota 0 hai. AI Studio/Cloud billing enable karein.",
            )
        raise HTTPException(
            status_code=500,
            detail=f"Image generation failed: {e}",
        )