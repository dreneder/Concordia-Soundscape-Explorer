import os

from dotenv import load_dotenv
from flask import Flask, render_template
from flask_pymongo import PyMongo

load_dotenv()  # Load variables from .env and .flaskenv

db_user = os.getenv("MONGODB_USER")
db_pass = os.getenv("DATABASE_PASSWORD")
db_name = os.getenv("DATABASE_NAME")

app = Flask(__name__)

mongo_uri = (
    f"mongodb+srv://{db_user}:{db_pass}@cluster0.6ifd1w5.mongodb.net/"
    f"{db_name}?retryWrites=true&w=majority"
)
app.config["MONGO_URI"] = mongo_uri
mongo = PyMongo(app)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/map")
def map_page():
    return render_template("map.html")


@app.route("/exploration")
def exploration():
    return render_template("exploration.html")


if __name__ == "__main__":
    app.run(debug=True)
