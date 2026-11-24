var map = L.map('map').setView([45.496414, -73.578192], 17);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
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

function getMarkerIcon(location) {
    return location.markerType === 'street' ? streetIcon : buildingIcon;
}

function buildPopupContent(location, explorationUrl) {
    var content = document.createElement('div');
    var heading = document.createElement('strong');
    heading.textContent = location.name;

    var description = document.createElement('p');
    description.textContent = location.description;

    var exploreLink = document.createElement('a');
    exploreLink.href = window.locationStore.buildExplorationUrl(explorationUrl, location);
    exploreLink.textContent = 'Explore';

    content.appendChild(heading);
    content.appendChild(document.createElement('br'));
    content.appendChild(description);
    content.appendChild(exploreLink);

    return content;
}

function renderMapLocations(locations) {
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
    return null;
});
