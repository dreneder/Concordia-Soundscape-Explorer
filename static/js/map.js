var map = L.map('map').setView([45.496414, -73.578192], 17);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

var buildingIcon = L.Icon.extend({
    options: {
        iconSize:     [50, 50], // size of the icon
        iconAnchor:   [25, 25],
        popupAnchor:  [0, -25]

    }
});

var HALLicon = new buildingIcon({iconUrl: '../static/images/buildingIcon.png'}),
    LIBRARYicon = new buildingIcon({iconUrl: '../static/images/buildingIcon.png'}),
    EVicon = new buildingIcon({iconUrl: '../static/images/buildingIcon.png'}),
    JMSBicon = new buildingIcon({iconUrl: '../static/images/buildingIcon.png'});

var streetIcon = L.icon({
    iconUrl: '../static/images/streetIcon.png',

    iconSize:     [40, 40],
    iconAnchor:   [20, 20],
    popupAnchor:  [0, -20]
});

var HALLmarker = L.marker([45.497293, -73.578993], {icon: HALLicon}).addTo(map);
var LIBRARYmarker = L.marker([45.496809, -73.578009], {icon: LIBRARYicon}).addTo(map);
var EVmarker = L.marker([45.495679, -73.577998], {icon: EVicon}).addTo(map);
var JMSBmarker = L.marker([45.49525, -73.579117], {icon: JMSBicon}).addTo(map);

var MackayXMaisonneuvemarker = L.marker([45.49666, -73.578767], {icon:streetIcon}).addTo(map);
var GuyXSainteCatherine = L.marker([45.49504, -73.577817], {icon:streetIcon}).addTo(map);

// Keep popup content together so more location information can be added here.
function bindLocationPopup(marker, title) {
    var content = document.createElement('div');
    var heading = document.createElement('strong');
    heading.textContent = title;

    var exploreLink = document.createElement('a');
    exploreLink.href = document.getElementById('map').dataset.explorationUrl;
    exploreLink.textContent = 'Explore';

    content.appendChild(heading);
    content.appendChild(document.createElement('br'));
    content.appendChild(document.createElement('br'));
    content.appendChild(exploreLink);
    marker.bindPopup(content);
}

bindLocationPopup(HALLmarker, 'Henry F. Hall Building');
bindLocationPopup(LIBRARYmarker, 'Webster Library');
bindLocationPopup(EVmarker, 'EV Building');
bindLocationPopup(JMSBmarker, 'John Molson School of Business');
bindLocationPopup(MackayXMaisonneuvemarker, 'Mackay - Maisonneuve Intersection');
bindLocationPopup(GuyXSainteCatherine, 'Guy - Sainte Catherine Intersection');
