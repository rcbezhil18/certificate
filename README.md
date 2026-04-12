# Smart E-Certificate Generator & Verification System

A full-stack certificate platform with:

- Flask API + SQLite backend for upload, generation, ZIP export, verification
- React + Vite + Tailwind + Framer Motion + react-konva frontend for premium editor UX

## Features

- Upload certificate template (`PNG/JPG`)
- Drag-and-drop + manual coordinate editing for fields:
  - `name`
  - `event_name`
  - `date`
  - `college_name`
  - `certificate_id`
- Per-field style control (font family, size, color, bold, italic, alignment)
- Upload participant sheet (`CSV/XLS/XLSX`) with validation
- Auto-generated unique certificate IDs (`EVT2026-0001`, etc.)
- Bulk certificate generation in `PNG` or `PDF`
- ZIP download of all generated certificates
- Certificate verification page (`/verify`)
- SQLite storage for issued certificates

## Project Structure

```text
app/
  app.py
  templates/
    index.html
    verify.html
  static/
    css/styles.css
    js/app.js
  samples/
    participants_sample.csv
    certificate_template_sample.png
  uploads/
  generated/
frontend/
  src/
  package.json
  vite.config.js
requirements.txt
README.md
```

## Backend Setup

1. Create virtual environment:

```bash
python -m venv .venv
```

2. Activate:

- Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

3. Install dependencies:

```bash
pip install -r requirements.txt
```

4. Run app:

```bash
python app/app.py
```

Backend runs at:

- [http://127.0.0.1:5000](http://127.0.0.1:5000)

## Frontend Setup (Premium React UI)

1. In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

2. Open:

- [http://127.0.0.1:5173](http://127.0.0.1:5173)

`vite.config.js` proxies API calls to Flask on port `5000`.

## Usage

1. Upload template (PNG/JPG) in React UI.
2. Add dynamic text layers and drag them on canvas.
3. Configure styling and mapping (`{{placeholder}} -> excel_column`).
4. Upload CSV/XLS/XLSX and inspect sample preview.
5. Generate in bulk (PNG/PDF) and download ZIP.
6. Verify certificate IDs via backend route `/verify/<certificate_id>`.

## API Endpoints

- `POST /upload-template`
- `POST /upload-excel`
- `POST /preview-certificate`
- `POST /generate-certificates`
- `POST /save-template`
- `GET /saved-templates`
- `GET /download-zip/<zip_name>`
- `GET /verify/<certificate_id>`

## Notes

- Dynamic placeholders are supported (not fixed fields)
- Positioning is coordinate-accurate:
  - Canvas preview scales by `preview/original`
  - Export uses original absolute coordinates directly
- Generated files are stored under `app/generated/`
- Uploaded source files are stored under `app/uploads/`
