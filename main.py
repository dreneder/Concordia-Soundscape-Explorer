import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import URLError
from urllib.parse import quote, quote_plus
from urllib.request import urlopen

from bson.json_util import RELAXED_JSON_OPTIONS, loads
from dotenv import load_dotenv
from flask import Flask, Response, abort, jsonify, render_template, request, url_for
from flask_pymongo import PyMongo
from pymongo.errors import PyMongoError

load_dotenv()
load_dotenv(Path.home() / ".config" / "soundscape-explorer" / ".env")

db_user = os.getenv("MONGODB_USER")
db_pass = os.getenv("DATABASE_PASSWORD")
db_name = os.getenv("DATABASE_NAME", "Soundscape_Explorer")

app = Flask(__name__)

# Leave one location data source uncommented.
app.config["LOCATION_DATA_SOURCE"] = "mongo"
# app.config["LOCATION_DATA_SOURCE"] = "json"  # Read static/js/JSON/database.json.
DATABASE_JSON_PATH = Path(app.static_folder) / "js" / "JSON" / "database.json"

app.config["AUDIO_BASE_URL"] = os.getenv(
    "AUDIO_BASE_URL",
    "https://danielmunozcalderon.s3.us-east-1.amazonaws.com/Cart+470/static/ambisonics_audio",
).strip().rstrip("/")

# Stable photo IDs mapped to paths relative to the static folder.
PHOTOS_360 = {
    "b88a5f79": "360_photos/b88a5f79.jpg",
    "c298890b": "360_photos/c298890b.jpg",
}

mongo_uri = os.getenv("MONGODB_URI")
if not mongo_uri and db_user and db_pass:
    mongo_uri = (
        f"mongodb+srv://{quote_plus(db_user)}:{quote_plus(db_pass)}"
        "@cluster0.6ifd1w5.mongodb.net/?retryWrites=true&w=majority"
    )

mongo = PyMongo()
if mongo_uri and app.config["LOCATION_DATA_SOURCE"] == "mongo":
    app.config["MONGO_URI"] = mongo_uri
    mongo.init_app(app, tz_aware=True, serverSelectionTimeoutMS=5000)


def read_location_documents(fields, location_id=None):
    if app.config["LOCATION_DATA_SOURCE"] == "json":
        documents = loads(
            DATABASE_JSON_PATH.read_text(encoding="utf-8"),
            json_options=RELAXED_JSON_OPTIONS.with_options(tz_aware=True, tzinfo=timezone.utc),
        )
        if location_id is None:
            return documents
        return (document for document in documents if document["_id"] == location_id)

    if mongo.cx is None:
        raise PyMongoError("MongoDB is not configured.")

    query = {} if location_id is None else {"_id": location_id}
    documents = mongo.cx[db_name].locations.find(query, fields)
    return documents.sort("recordedAt", 1) if location_id is None else documents


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/about")
def about():
    return render_template("about.html")


@app.route("/contribute")
def contribute():
    return render_template("contribute.html")


@app.route("/map")
def map_page():
    return render_template("map.html")


@app.get("/api/locations")
def locations_api():
    if app.config["LOCATION_DATA_SOURCE"] == "mongo" and mongo.cx is None:
        return jsonify(error="MongoDB is not configured."), 503

    fields = {
        "name": 1,
        "shortName": 1,
        "description": 1,
        "markerType": 1,
        "recordedAt": 1,
        "location": 1,
        "media.photo": 1,
    }
    locations = []
    try:
        for record in read_location_documents(fields):
            gps = record.get("location") or {}
            latitude = gps.get("latitude")
            longitude = gps.get("longitude")
            if not (
                isinstance(latitude, (int, float))
                and -90 <= latitude <= 90
                and isinstance(longitude, (int, float))
                and -180 <= longitude <= 180
            ):
                continue

            location_id = str(record["_id"])
            recorded_at = record.get("recordedAt")
            if isinstance(recorded_at, datetime):
                recorded_at = recorded_at.isoformat().replace("+00:00", "Z")
            else:
                recorded_at = None

            photo = (record.get("media") or {}).get("photo")
            locations.append({
                "id": location_id,
                "slug": location_id,
                "name": record.get("name") or location_id,
                "shortName": record.get("shortName") or "",
                "description": record.get("description") or "",
                "markerType": record.get("markerType"),
                "recordedAt": recorded_at,
                "coordinates": [latitude, longitude],
                "accuracyMeters": gps.get("accuracyMeters"),
                "previewImage": url_for("static", filename=photo) if photo else None,
            })
    except (OSError, ValueError, PyMongoError) as error:
        app.logger.warning("Could not load locations (%s)", type(error).__name__)
        return jsonify(error="Locations are temporarily unavailable."), 503

    return jsonify(locations)


@app.route("/list")
def list_page():
    return render_template("list.html")


@app.route("/exploration")
def exploration():
    location_id = request.args.get("location")
    if not location_id:
        return render_template("exploration.html")

    record = get_recording(location_id)
    media = record.get("media") or {}
    photo = media.get("photo")
    audio_url = None
    if app.config["AUDIO_BASE_URL"] and media.get("audio"):
        audio_url = url_for("recording_audio", location_id=location_id)

    return render_template(
        "exploration.html",
        location_id=location_id,
        panorama_url=url_for("static", filename=photo) if photo else None,
        audio_url=audio_url,
    )


def get_recording(location_id):
    try:
        records = read_location_documents({"media": 1}, location_id=location_id)
        record = next(iter(records), None)
    except (OSError, ValueError, PyMongoError) as error:
        app.logger.warning("Could not load recording (%s)", type(error).__name__)
        abort(503, description="Recording locations are temporarily unavailable.")

    if record is None:
        abort(404, description="Recording location not found.")

    return record


@app.get("/recordings/<location_id>/audio")
def recording_audio(location_id):
    record = get_recording(location_id)
    filename = (record.get("media") or {}).get("audio")
    base_url = app.config["AUDIO_BASE_URL"]
    if not filename or not base_url:
        abort(404, description="Audio for this location is unavailable.")

    try:
        upstream = urlopen(f"{base_url}/{quote(filename, safe='')}", timeout=30)
    except (URLError, TimeoutError):
        abort(502, description="The recording could not be loaded.")

    def chunks():
        with upstream:
            for chunk in iter(lambda: upstream.read(256 * 1024), b""):
                yield chunk

    response = Response(chunks(), mimetype="audio/wav")
    response.call_on_close(upstream.close)
    if upstream.headers.get("Content-Length"):
        response.content_length = upstream.headers["Content-Length"]
    return response


if __name__ == "__main__":
    app.run(debug=True)
