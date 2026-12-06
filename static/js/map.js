var campusCenter = L.latLng(45.496414, -73.578192);
// Approximate ground metres at campus. Positive values shift tiles east and north.
var basemapOffsetMetres = { east: -30, north: 30 };
var map = L.map('map').setView(campusCenter, 17);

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

var defaultMarkerIcon = new L.Icon.Default();
var mapLocationStatus = document.getElementById('mapLocationStatus');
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
    exploreLink.href = window.locationStore.buildExplorationUrl(explorationUrl, location);
    exploreLink.textContent = 'Listen at this place';

    content.appendChild(exploreLink);

    return content;
}

var browseSearch = document.getElementById('browseSearch');
var browseLocationList = document.getElementById('browseLocationList');
var browseCount = document.getElementById('browseCount');

function renderBrowseList(locations) {
    if (!browseLocationList) return;
    var query = (browseSearch?.value || '').trim().toLowerCase();
    var matches = locations.filter(function (location) {
        var searchable = [location.name, location.shortName, location.description, location.recordedAt]
            .filter(Boolean).join(' ').toLowerCase();
        return searchable.includes(query);
    });

    browseCount.textContent = matches.length === 1 ? '1 recording' : matches.length + ' recordings';
    browseLocationList.replaceChildren();
    if (!matches.length) {
        var empty = document.createElement('p');
        empty.textContent = locations.length ? 'No recordings match your search.' : 'No recordings are available yet.';
        browseLocationList.appendChild(empty);
        return;
    }

    matches.forEach(function (location) {
        var link = document.createElement('a');
        link.className = 'browse-location-link';
        link.href = window.locationStore.buildExplorationUrl(document.getElementById('map').dataset.explorationUrl, location);

        var name = document.createElement('strong');
        name.textContent = location.name;
        var details = document.createElement('small');
        details.textContent = location.shortName || 'Campus recording';
        link.append(name, details);
        browseLocationList.appendChild(link);
    });
}

function renderMapLocations(locations) {
    renderBrowseList(locations);
    browseSearch?.addEventListener('input', function () { renderBrowseList(locations); });
    if (locations.length === 0) {
        mapLocationStatus.textContent = 'No locations available.';
        mapLocationStatus.hidden = false;
    }

    var mapElement = document.getElementById('map');
    var explorationUrl = mapElement.dataset.explorationUrl;

    locations.forEach(function (location) {
        var marker = L.marker(location.coordinates, {
            icon: getMarkerIcon(location)
        }).addTo(map);

        marker.bindPopup(buildPopupContent(location, explorationUrl));
    });
}

window.locationStore.loadLocations().then(renderMapLocations).catch(function () {
    mapLocationStatus.textContent = 'Could not load locations. Please try again later.';
    mapLocationStatus.hidden = false;
    if (browseCount) browseCount.textContent = 'Recordings unavailable';
    if (browseLocationList) browseLocationList.textContent = 'Please refresh the page to try again.';
});
