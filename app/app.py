import io
import json
import os
import re
import sqlite3
import uuid
import zipfile
from datetime import datetime

import pandas as pd
from flask import Flask, abort, jsonify, render_template, request, send_file, send_from_directory
from flask_cors import CORS
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_TEMPLATE_DIR = os.path.join(BASE_DIR, "uploads", "templates")
UPLOAD_DATA_DIR = os.path.join(BASE_DIR, "uploads", "data")
GENERATED_CERT_DIR = os.path.join(BASE_DIR, "generated", "certificates")
GENERATED_ZIP_DIR = os.path.join(BASE_DIR, "generated", "zips")
SAVED_TEMPLATES_DIR = os.path.join(BASE_DIR, "generated", "saved_templates")
DB_PATH = os.path.join(BASE_DIR, "database.db")
DIST_DIR = os.path.join(BASE_DIR, "static", "dist")
DIST_INDEX = os.path.join(DIST_DIR, "index.html")

ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg"}
ALLOWED_DATA_EXTENSIONS = {".csv", ".xlsx", ".xls"}

os.makedirs(UPLOAD_TEMPLATE_DIR, exist_ok=True)
os.makedirs(UPLOAD_DATA_DIR, exist_ok=True)
os.makedirs(GENERATED_CERT_DIR, exist_ok=True)
os.makedirs(GENERATED_ZIP_DIR, exist_ok=True)
os.makedirs(SAVED_TEMPLATES_DIR, exist_ok=True)

app = Flask(__name__, static_folder="static", template_folder="templates")

# Allow browser calls from Vercel (or any origin you list). Example:
# FLASK_CORS_ORIGINS=https://my-app.vercel.app,http://localhost:5173
_cors_origins = os.environ.get("FLASK_CORS_ORIGINS", "").strip()
if _cors_origins:
    CORS(
        app,
        resources={r"/*": {"origins": [o.strip() for o in _cors_origins.split(",") if o.strip()]}},
    )


def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS certificates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            certificate_id TEXT UNIQUE NOT NULL,
            name TEXT,
            event_name TEXT,
            event_date TEXT,
            college_name TEXT,
            participant_json TEXT,
            placeholders_json TEXT,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    cur.execute("PRAGMA table_info(certificates)")
    columns = {row[1] for row in cur.fetchall()}
    if "participant_json" not in columns:
        cur.execute("ALTER TABLE certificates ADD COLUMN participant_json TEXT")
    if "placeholders_json" not in columns:
        cur.execute("ALTER TABLE certificates ADD COLUMN placeholders_json TEXT")
    conn.commit()
    conn.close()


init_db()


def safe_filename(filename):
    ext = os.path.splitext(filename)[1].lower()
    return f"{uuid.uuid4().hex}{ext}"


def validate_template_file(filename):
    return os.path.splitext(filename)[1].lower() in ALLOWED_IMAGE_EXTENSIONS


def validate_data_file(filename):
    return os.path.splitext(filename)[1].lower() in ALLOWED_DATA_EXTENSIONS


def parse_tabular_file(path):
    ext = os.path.splitext(path)[1].lower()
    if ext == ".csv":
        return pd.read_csv(path)
    return pd.read_excel(path)


def load_font(size=36, bold=False, italic=False):
    # Fallback-safe font loading for Windows/Linux environments.
    candidates = []
    if bold and italic:
        candidates = ["arialbi.ttf", "timesbi.ttf"]
    elif bold:
        candidates = ["arialbd.ttf", "timesbd.ttf"]
    elif italic:
        candidates = ["ariali.ttf", "timesi.ttf"]
    else:
        candidates = ["arial.ttf", "times.ttf", "DejaVuSans.ttf"]

    for font_name in candidates:
        try:
            return ImageFont.truetype(font_name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def normalize_token(token):
    if token is None:
        return ""
    text = str(token).strip()
    match = re.match(r"^\{\{(.+?)\}\}$", text)
    if match:
        return match.group(1).strip().lower()
    return text.strip("{} ").lower()


def extract_placeholders_from_fields(fields):
    detected = []
    seen = set()
    for field in fields:
        key = normalize_token(field.get("placeholder", ""))
        if key and key not in seen:
            seen.add(key)
            detected.append(f"{{{{{key}}}}}")
    return detected


def draw_text_with_alignment(draw_obj, text, x, y, font, fill, align, letter_spacing=0):
    text = str(text) if text is not None else ""
    bbox = draw_obj.textbbox((0, 0), text, font=font)
    width = bbox[2] - bbox[0]
    height = bbox[3] - bbox[1]
    spacing = int(letter_spacing or 0)
    if spacing and len(text) > 1:
        width += spacing * (len(text) - 1)

    # Center-based coordinate system for pixel-perfect parity with editor.
    if align == "left":
        pos_x = x
    elif align == "right":
        pos_x = x - width
    else:
        pos_x = x - width // 2
    pos_y = y - height // 2

    if not spacing:
        draw_obj.text((pos_x, pos_y), text, fill=fill, font=font)
        return

    cursor = pos_x
    for ch in text:
        draw_obj.text((cursor, pos_y), ch, fill=fill, font=font)
        ch_box = draw_obj.textbbox((0, 0), ch, font=font)
        cursor += (ch_box[2] - ch_box[0]) + spacing


def generate_certificate_id(prefix, serial):
    return f"{prefix}-{serial:04d}"


def sanitize_row(row):
    clean = {}
    for key, value in row.items():
        k = str(key).strip().lower()
        clean[k] = "" if pd.isna(value) else str(value).strip()
    return clean


def design_to_fields(design):
    if isinstance(design, list):
        return design
    if isinstance(design, dict):
        fields = []
        for key, cfg in design.items():
            item = dict(cfg)
            item["placeholder"] = f"{{{{{key}}}}}"
            fields.append(item)
        return fields
    return []


def resolve_placeholder_value(placeholder_key, row_data, mapping, cert_id):
    if placeholder_key == "certificate_id":
        return cert_id
    mapped_col = normalize_token(mapping.get(placeholder_key, placeholder_key))
    return row_data.get(mapped_col, "")


def render_certificate_image(template_path, row_data, fields, mapping, cert_id):
    image = Image.open(template_path).convert("RGB")
    draw = ImageDraw.Draw(image)

    for cfg in fields:
        manual_text = str(cfg.get("text", "")).strip()
        placeholder_key = normalize_token(cfg.get("placeholder", ""))
        if manual_text:
            text = manual_text
        elif placeholder_key:
            text = resolve_placeholder_value(placeholder_key, row_data, mapping, cert_id)
        else:
            text = ""
        if not text:
            continue

        font = load_font(
            size=int(cfg.get("font_size", 36)),
            bold=bool(cfg.get("bold", False)),
            italic=bool(cfg.get("italic", False)),
        )
        color = cfg.get("color", "#000000")
        x = int(cfg.get("x", 50))
        y = int(cfg.get("y", 50))
        align = cfg.get("align", "left")
        letter_spacing = int(cfg.get("letter_spacing", 0))

        draw_text_with_alignment(draw, text, x, y, font, color, align, letter_spacing)

    return image


def _react_build_ready():
    return os.path.isfile(DIST_INDEX)


@app.route("/assets/<path:filename>")
def spa_asset(filename):
    if not _react_build_ready():
        abort(404)
    assets_dir = os.path.join(DIST_DIR, "assets")
    safe_dir = os.path.abspath(assets_dir)
    target = os.path.abspath(os.path.join(assets_dir, filename))
    if not target.startswith(safe_dir + os.sep) and target != safe_dir:
        abort(404)
    if not os.path.isfile(target):
        abort(404)
    return send_from_directory(assets_dir, filename)


@app.route("/")
def index():
    if _react_build_ready():
        return send_file(DIST_INDEX)
    return render_template("index.html")


@app.route("/verify")
def verify_page():
    return render_template("verify.html")


@app.route("/upload-template", methods=["POST"])
def upload_template():
    if "template" not in request.files:
        return jsonify({"error": "No template file received."}), 400

    file = request.files["template"]
    if not file.filename:
        return jsonify({"error": "Template filename is missing."}), 400
    if not validate_template_file(file.filename):
        return jsonify({"error": "Only PNG/JPG/JPEG templates are supported."}), 400

    filename = safe_filename(file.filename)
    path = os.path.join(UPLOAD_TEMPLATE_DIR, filename)
    file.save(path)
    with Image.open(path) as img:
        width, height = img.size
    return jsonify(
        {
            "message": "Template uploaded successfully.",
            "template_path": path,
            "original_width": width,
            "original_height": height,
        }
    )


@app.route("/upload-excel", methods=["POST"])
def upload_excel():
    if "sheet" not in request.files:
        return jsonify({"error": "No sheet file received."}), 400

    file = request.files["sheet"]
    if not file.filename:
        return jsonify({"error": "Sheet filename is missing."}), 400
    if not validate_data_file(file.filename):
        return jsonify({"error": "Only CSV/XLS/XLSX files are supported."}), 400

    filename = safe_filename(file.filename)
    path = os.path.join(UPLOAD_DATA_DIR, filename)
    file.save(path)

    try:
        df = parse_tabular_file(path)
    except Exception as exc:
        return jsonify({"error": f"Failed to parse sheet: {exc}"}), 400

    preview = df.fillna("").head(10).to_dict(orient="records")
    return jsonify(
        {
            "message": "Sheet uploaded successfully.",
            "sheet_path": path,
            "columns": list(df.columns),
            "rows_preview": preview,
            "rows_count": len(df),
        }
    )


@app.route("/detect-placeholders", methods=["POST"])
def detect_placeholders():
    data = request.get_json(force=True)
    fields = data.get("fields", [])
    detected = extract_placeholders_from_fields(fields)
    return jsonify({"placeholders": detected})


@app.route("/save-template", methods=["POST"])
def save_template():
    data = request.get_json(force=True)
    name = str(data.get("name", "")).strip() or f"template_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    template_path = data.get("template_path")
    fields = design_to_fields(data.get("fields", []))
    mapping = data.get("mapping", {})
    if not template_path or not os.path.exists(template_path):
        return jsonify({"error": "Invalid template path."}), 400

    payload = {
        "name": name,
        "template_path": template_path,
        "fields": fields,
        "mapping": mapping,
        "created_at": datetime.utcnow().isoformat(),
    }
    file_name = f"{safe_filename(name + '.json')}"
    out_path = os.path.join(SAVED_TEMPLATES_DIR, file_name)
    with open(out_path, "w", encoding="utf-8") as fp:
        json.dump(payload, fp, indent=2)
    return jsonify({"message": "Template saved.", "saved_file": file_name})


@app.route("/saved-templates", methods=["GET"])
def list_saved_templates():
    entries = []
    for file_name in os.listdir(SAVED_TEMPLATES_DIR):
        if not file_name.endswith(".json"):
            continue
        path = os.path.join(SAVED_TEMPLATES_DIR, file_name)
        try:
            with open(path, "r", encoding="utf-8") as fp:
                data = json.load(fp)
            entries.append(
                {
                    "file": file_name,
                    "name": data.get("name", file_name),
                    "template_path": data.get("template_path"),
                    "fields": data.get("fields", []),
                    "mapping": data.get("mapping", {}),
                    "created_at": data.get("created_at"),
                }
            )
        except (OSError, ValueError):
            continue
    entries.sort(key=lambda item: item.get("created_at", ""), reverse=True)
    return jsonify({"templates": entries})


@app.route("/preview-certificate", methods=["POST"])
def preview_certificate():
    data = request.get_json(force=True)
    template_path = data.get("template_path")
    fields = design_to_fields(data.get("fields", data.get("design", {})))
    mapping = {normalize_token(k): v for k, v in data.get("mapping", {}).items()}
    sample_data = data.get("sample_data", {})

    if not template_path or not os.path.exists(template_path):
        return jsonify({"error": "Invalid template path."}), 400

    row_data = sanitize_row(sample_data)
    cert_id = sample_data.get("certificate_id", "PREVIEW-0000")
    img = render_certificate_image(template_path, row_data, fields, mapping, cert_id)

    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    return send_file(buffer, mimetype="image/png")


@app.route("/generate-certificates", methods=["POST"])
def generate_certificates():
    data = request.get_json(force=True)
    template_path = data.get("template_path")
    sheet_path = data.get("sheet_path")
    fields = design_to_fields(data.get("fields", data.get("design", {})))
    mapping = {normalize_token(k): v for k, v in data.get("mapping", {}).items()}
    id_prefix = data.get("id_prefix", "EVT2026")
    output_format = data.get("output_format", "png").lower()

    if output_format not in {"png", "pdf"}:
        return jsonify({"error": "output_format must be 'png' or 'pdf'."}), 400
    if not template_path or not os.path.exists(template_path):
        return jsonify({"error": "Invalid template path."}), 400
    if not sheet_path or not os.path.exists(sheet_path):
        return jsonify({"error": "Invalid sheet path."}), 400

    try:
        df = parse_tabular_file(sheet_path)
    except Exception as exc:
        return jsonify({"error": f"Failed to parse sheet: {exc}"}), 400

    rename_map = {col: str(col).strip().lower() for col in df.columns}
    df = df.rename(columns=rename_map)

    batch_id = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    batch_dir = os.path.join(GENERATED_CERT_DIR, batch_id)
    os.makedirs(batch_dir, exist_ok=True)

    conn = get_db_connection()
    cur = conn.cursor()

    generated_files = []
    skipped_rows = 0
    for idx, row in enumerate(df.to_dict(orient="records"), start=1):
        clean_row = sanitize_row(row)
        cert_id = generate_certificate_id(id_prefix, idx)
        cert_img = render_certificate_image(template_path, clean_row, fields, mapping, cert_id)

        primary_name_col = normalize_token(mapping.get("name", "name"))
        primary_name = clean_row.get(primary_name_col, "").strip()
        if primary_name_col and "name" in mapping and not primary_name:
            skipped_rows += 1
            continue

        participant_name = primary_name or clean_row.get("name", "") or "participant"
        base_name = f"{cert_id}_{participant_name.replace(' ', '_')}"
        if output_format == "png":
            out_path = os.path.join(batch_dir, f"{base_name}.png")
            cert_img.save(out_path, format="PNG")
        else:
            out_path = os.path.join(batch_dir, f"{base_name}.pdf")
            pdf_canvas = canvas.Canvas(out_path)
            img_buffer = io.BytesIO()
            cert_img.save(img_buffer, format="PNG")
            img_buffer.seek(0)
            img_reader = ImageReader(img_buffer)
            width, height = cert_img.size
            pdf_canvas.setPageSize((width, height))
            pdf_canvas.drawImage(img_reader, 0, 0, width=width, height=height)
            pdf_canvas.save()

        generated_files.append(out_path)

        cur.execute(
            """
            INSERT OR REPLACE INTO certificates
            (certificate_id, name, event_name, event_date, college_name, participant_json, placeholders_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cert_id,
                participant_name,
                clean_row.get(normalize_token(mapping.get("event_name", "event_name")), ""),
                clean_row.get(normalize_token(mapping.get("date", "date")), ""),
                clean_row.get(normalize_token(mapping.get("college_name", "college_name")), ""),
                json.dumps(clean_row),
                json.dumps(
                    {
                        "fields": fields,
                        "mapping": mapping,
                    }
                ),
                datetime.utcnow().isoformat(),
            ),
        )

    conn.commit()
    conn.close()

    zip_name = f"certificates_{batch_id}.zip"
    zip_path = os.path.join(GENERATED_ZIP_DIR, zip_name)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for file_path in generated_files:
            zf.write(file_path, arcname=os.path.basename(file_path))

    return jsonify(
        {
            "message": "Certificates generated successfully.",
            "generated_count": len(generated_files),
            "skipped_rows": skipped_rows,
            "zip_name": zip_name,
            "download_url": f"/download-zip/{zip_name}",
        }
    )


@app.route("/download-zip/<zip_name>", methods=["GET"])
def download_zip(zip_name):
    path = os.path.join(GENERATED_ZIP_DIR, zip_name)
    if not os.path.exists(path):
        return jsonify({"error": "ZIP not found."}), 404
    return send_file(path, as_attachment=True)


@app.route("/download-zip", methods=["GET"])
def download_zip_query():
    zip_name = request.args.get("name", "")
    if not zip_name:
        return jsonify({"error": "Missing query parameter: name"}), 400
    return download_zip(zip_name)


@app.route("/verify/<certificate_id>", methods=["GET"])
def verify_certificate(certificate_id):
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(
        """
        SELECT certificate_id, name, event_name, event_date, college_name, participant_json, placeholders_json, created_at
        FROM certificates
        WHERE certificate_id = ?
        """,
        (certificate_id,),
    )
    row = cur.fetchone()
    conn.close()

    if not row:
        return jsonify({"status": "Invalid", "message": "Certificate not found."}), 404

    participant = {}
    try:
        participant = json.loads(row["participant_json"]) if row["participant_json"] else {}
    except (ValueError, TypeError):
        participant = {}

    return jsonify(
        {
            "status": "Valid",
            "certificate_id": row["certificate_id"],
            "name": row["name"],
            "event_name": row["event_name"],
            "date": row["event_date"],
            "college_name": row["college_name"],
            "participant": participant,
            "issued_at": row["created_at"],
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "").lower() in ("1", "true", "yes")
    app.run(host="0.0.0.0", port=port, debug=debug)
