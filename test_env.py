import os
from dotenv import load_dotenv

load_dotenv()
print("Cloudflare account configured:", bool(os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()))
print("Cloudflare API token configured:", bool(os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()))
print("Cloudflare model:", os.environ.get("CLOUDFLARE_MODEL", "@cf/black-forest-labs/flux-2-klein-4b"))
print("Gemini API key configured:", bool(os.environ.get("GEMINI_API_KEY", "").strip()))
