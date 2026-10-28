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

HALLmarker.bindPopup("<b>Henry F. Hall Building</b>").openPopup();
LIBRARYmarker.bindPopup("<b>Webster Library</b>");
EVmarker.bindPopup("<b>EV Building</b>");
JMSBmarker.bindPopup("<b>John Molson School of Business</b>");
MackayXMaisonneuvemarker.bindPopup("<b>Mackay - Maisonneuve Intersection</b>");
GuyXSainteCatherine.bindPopup("<b>Guy - Sainte Catherine Intersection</b>");

function onMarkerClick(e) {
    window.open('exploration');
}

HALLmarker.on('click', onMarkerClick);
LIBRARYmarker.on('click', onMarkerClick);
EVmarker.on('click', onMarkerClick);
JMSBmarker.on('click', onMarkerClick);
MackayXMaisonneuvemarker.on('click', onMarkerClick);
GuyXSainteCatherine.on('click', onMarkerClick);