import json
import os
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import urlopen

from dotenv import load_dotenv
from flask import Flask, Response, abort, jsonify, redirect, render_template, request, url_for

load_dotenv()
load_dotenv(Path.home() / ".config" / "soundscape-explorer" / ".env")

app = Flask(__name__)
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

LOCAL_TIMEZONE = ZoneInfo("America/Toronto")


def display_name(record):
    """Use a factual recording label until a place name is verified."""
    location_id = str(record["_id"])
    name = str(record.get("name") or "").strip()
    if name and name != location_id:
        return name

    recorded_at = record.get("recordedAt")
    if isinstance(recorded_at, datetime):
        local_time = recorded_at.astimezone(LOCAL_TIMEZONE)
        time_label = local_time.strftime("%I:%M %p").lstrip("0")
        return f"Campus recording · {local_time:%b} {local_time.day}, {time_label}"
    return "Campus recording · name pending verification"


def has_verified_name(record):
    name = str(record.get("name") or "").strip()
    return bool(name and name != str(record["_id"]))


def read_location_documents():
    with DATABASE_JSON_PATH.open(encoding="utf-8") as database:
        records = json.load(database)
    if not isinstance(records, list) or any(
        not isinstance(record, dict) or "_id" not in record for record in records
    ):
        raise ValueError("The database must contain a list of location records with IDs.")

    for record in records:
        recorded_at = record.get("recordedAt")
        if isinstance(recorded_at, dict):
            recorded_at = recorded_at.get("$date")
        if isinstance(recorded_at, str):
            timestamp = datetime.fromisoformat(recorded_at.replace("Z", "+00:00"))
            if timestamp.tzinfo is None:
                timestamp = timestamp.replace(tzinfo=timezone.utc)
            record["recordedAt"] = timestamp.astimezone(timezone.utc)
        else:
            record["recordedAt"] = None
    return records


@app.route("/")
def index():
    return redirect(url_for("map_page"))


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
    locations = []
    try:
        records = read_location_documents()
        earliest = datetime.min.replace(tzinfo=timezone.utc)
        records.sort(key=lambda record: record["recordedAt"] or earliest)
        for record in records:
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
                "name": display_name(record),
                "shortName": record.get("shortName") or ("Campus location" if has_verified_name(record) else "Place name being verified"),
                "description": record.get("description") or ("Explore this location's panorama and recording." if has_verified_name(record) else "The exact place name is being verified. You can still explore its panorama and recording."),
                "markerType": record.get("markerType"),
                "recordedAt": recorded_at,
                "coordinates": [latitude, longitude],
                "accuracyMeters": gps.get("accuracyMeters"),
                "previewImage": url_for("static", filename=photo) if photo else None,
                "hasAudio": bool((record.get("media") or {}).get("audio")),
            })
    except (OSError, ValueError) as error:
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
        location_name=display_name(record),
        location_description=record.get("description") or ("Explore the panorama and listen to the recording from this campus location." if has_verified_name(record) else "The exact place name is being verified. You can still explore the panorama and recording."),
        name_verified=has_verified_name(record),
        back_url=url_for("list_page") if request.args.get("view") == "list" else url_for("map_page"),
        panorama_url=url_for("static", filename=photo) if photo else None,
        audio_url=audio_url,
    )


def get_recording(location_id):
    try:
        records = read_location_documents()
        record = next((record for record in records if str(record["_id"]) == location_id), None)
    except (OSError, ValueError) as error:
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
