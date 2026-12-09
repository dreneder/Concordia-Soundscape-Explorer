var campusCenter = L.latLng(45.496414, -73.578192);
// Approximate ground metres at campus. Positive values shift tiles east and north.
var basemapOffsetMetres = { east: -30, north: 30 };
var map = L.map('map').setView(campusCenter, 18);

// convert the offset to map pixels once, then scale it as we zoom
var crs = map.options.crs;
var mercatorScale = 1 / Math.cos(campusCenter.lat * Math.PI / 180);
var mercatorOffset = L.point(basemapOffsetMetres.east, basemapOffsetMetres.north).multiplyBy(mercatorScale);
var shiftedCenter = crs.unproject(crs.project(campusCenter).add(mercatorOffset));
var basemapOffsetAtZoomZero = map.project(shiftedCenter, 0).subtract(map.project(campusCenter, 0));

// Leaflet 1.9.4 uses separate hooks to position tiles and choose which tiles cover the viewport.
var OffsetTileLayer = L.TileLayer.extend({
    _getTilePos: function (coords) {
        var offset = basemapOffsetAtZoomZero.multiplyBy(this._map.getZoomScale(coords.z, 0));
        return L.TileLayer.prototype._getTilePos.call(this, coords).add(offset);
    },

    // move the area we request by the opposite amount so the viewport stays covered
    _getTiledPixelBounds: function (center) {
        var bounds = L.TileLayer.prototype._getTiledPixelBounds.call(this, center);
        var offset = basemapOffsetAtZoomZero.multiplyBy(this._map.getZoomScale(this._tileZoom, 0));
        return L.bounds(bounds.min.subtract(offset), bounds.max.subtract(offset));
    }
});

new OffsetTileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

var BuildingIcon = L.Icon.extend({
    options: {
        iconSize: [50, 50],
        iconAnchor: [25, 25],
        popupAnchor: [0, -25]
    }
});

var buildingIcon = new BuildingIcon({
    iconUrl: '../static/images/buildingIcon.png'
});

var streetIcon = L.icon({
    iconUrl: '../static/images/streetIcon.png',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20]
});

var defaultMarkerIcon = new L.Icon.Default({ className: 'location-pin' });
var mapElement = document.getElementById('map');
var mapLocationStatus = document.getElementById('mapLocationStatus');
// show recordings in Montreal time even when someone opens the map elsewhere
var recordingTimeFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'America/Toronto'
});

function getMarkerIcon(location) {
    if (location.markerType === 'street') {
        return streetIcon;
    }
    return location.markerType === 'building' ? buildingIcon : defaultMarkerIcon;
}

function buildPopupContent(location, explorationUrl) {
    var content = document.createElement('div');
    var heading = document.createElement('strong');
    heading.textContent = location.name;

    content.appendChild(heading);
    content.appendChild(document.createElement('br'));

    if (location.previewImage) {
        var previewFrame = document.createElement('div');
        previewFrame.className = 'location-popup-preview';
        var preview = document.createElement('img');
        preview.alt = location.name + ' preview';
        preview.decoding = 'async';
        preview.addEventListener('error', function () {
            preview.addEventListener('error', function () { previewFrame.remove(); }, { once: true });
            preview.src = location.previewImage;
        }, { once: true });
        preview.src = mapElement.dataset.thumbnailBase + encodeURIComponent(location.id) + '.jpg';
        previewFrame.appendChild(preview);
        content.appendChild(previewFrame);
    }

    if (location.description) {
        var description = document.createElement('p');
        description.textContent = location.description;
        content.appendChild(description);
    }

    if (location.recordedAt) {
        var time = document.createElement('time');
        time.dateTime = location.recordedAt;
        time.textContent = recordingTimeFormat.format(new Date(location.recordedAt));
        content.appendChild(time);
        content.appendChild(document.createElement('br'));
    }

    var exploreLink = document.createElement('a');
    exploreLink.className = 'location-popup-explore';
    exploreLink.href = window.locationStore.buildExplorationUrl(explorationUrl, location);
    exploreLink.textContent = 'Explore';

    content.appendChild(exploreLink);

    return content;
}

function renderMapLocations(locations) {
    if (locations.length === 0) {
        mapLocationStatus.textContent = 'No locations available.';
        mapLocationStatus.hidden = false;
    }

    var explorationUrl = mapElement.dataset.explorationUrl;

    // markers use the recording GPS coordinates. only the background tiles shift.
    locations.forEach(function (location) {
        var marker = L.marker(location.coordinates, {
            icon: getMarkerIcon(location),
            title: location.name,
            alt: location.name
        }).addTo(map);

        marker.bindPopup(function () {
            return buildPopupContent(location, explorationUrl);
        });
    });
}

window.locationStore.loadLocations().then(renderMapLocations).catch(function () {
    mapLocationStatus.textContent = 'Could not load locations. Please try again later.';
    mapLocationStatus.hidden = false;
});
