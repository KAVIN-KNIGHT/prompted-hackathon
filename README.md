# Nexora — Prompted Hackathon

An interactive learning workspace built for the challenge: **create an original teaching artefact using generative AI**.

## Features

- Learn through topic conversations and uploaded learning material.
- Revise using flashcards and understanding checks.
- Take assessments and review learning progress.
- Organize study plans, notes, and reading preferences.
- Review student activity in the teacher workspace.
- Switch between light and dark themes.

AI generation requires a working NVIDIA API key and an available model. Starting the app does not confirm that model requests work.

## Technology

React and Vite frontend; Python and FastAPI backend; SQLite and SQLAlchemy for persistence; FAISS and sentence transformers for retrieval; LangGraph for adaptive workflows.

## Setup

Install Python and Node.js with npm. Clone the repository and install dependencies:

```powershell
git clone https://github.com/KAVIN-KNIGHT/prompted-hackathon.git
cd prompted-hackathon
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd frontend
npm install
cd ..
Copy-Item .env.example .env
```

Fill in your own environment settings. The application uses `NVIDIA_API_KEY`, `NVIDIA_MODEL`, and `NVIDIA_FALLBACK_MODELS`. Choose models available to your provider account.

The template's `OPENROUTER_*` settings belong to the separate starter kit under `slice/`. Keep `.env` private. Restart the backend after changing its settings.

## Run locally

Open two terminals in the repository folder and keep both running.

### Terminal 1 — backend

```powershell
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000
```

Wait for `Application startup complete`. Initial library loading can take time.

### Terminal 2 — frontend

```powershell
cd frontend
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort
```

- Application: http://127.0.0.1:5173/
- API documentation: http://127.0.0.1:8000/docs

The frontend forwards API requests to port 8000. Press Ctrl+C in each terminal to stop the servers.

## Build the frontend

From the frontend folder:

```powershell
npm run build
```

This creates a frontend bundle; it does not start or deploy the backend.

## Adaptive strategy example

From the repository folder:

```powershell
.\.venv\Scripts\python.exe test_adaptive_strategy.py
```

This example attempts a live model request and checks the remediation cycle limit. It catches and prints provider errors, so a successful exit or pytest result alone does not confirm a successful AI response. Read the printed output.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Empty response or unexpected end of JSON | Ensure the backend completed startup and is reachable on port 8000. |
| Missing Python module | Install requirements using the project virtual environment. |
| Model request fails | Check connectivity, key validity, model availability, and account limits. |
| Port already in use | Use the existing server or stop it before starting another. |
| Frontend returns 404 | Run Vite from the frontend folder using the command above. |

## Structure

```text
frontend/          React interface
backend/           Agents, memory, and services
server.py          FastAPI entry point
requirements.txt   Python dependencies
prompts/           Teaching prompts
tests/             Automated checks
docs/              Project and starter-kit documentation
slice/             Original agentic starter-kit components
```

Some utilities and documentation retain the original Agentic Slice Kit material. Use the FastAPI and React entry points above to run Nexora.
