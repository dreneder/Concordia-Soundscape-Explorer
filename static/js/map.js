var map = L.map('map').setView([45.496414, -73.578192], 17);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    minZoom: 17,
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

var buildingIcon = L.Icon.extend({
    options: {
        iconSize:     [90, 90], // size of the icon
        iconAnchor:   [22, 94], // point of the icon which will correspond to marker's location
        popupAnchor:  [22, -85] // point from which the popup should open relative to the iconAnchor

    }
});

var HALLicon = new buildingIcon({iconUrl: '../static/images/buildingIconHALL.png'}),
    LIBRARYicon = new buildingIcon({iconUrl: '../static/images/buildingIconLibrary.png'}),
    EVicon = new buildingIcon({iconUrl: '../static/images/buildingIconEV.png'}),
    JMSBicon = new buildingIcon({iconUrl: '../static/images/buildingIconJMSB.png'});

var streetIcon = L.icon({
    iconUrl: '../static/images/streetIcon.png',

    iconSize:     [40, 40], // size of the icon
    iconAnchor:   [22, 94], // point of the icon which will correspond to marker's location
    popupAnchor:  [-3, -76] // point from which the popup should open relative to the iconAnchor
});

var HALLmarker = L.marker([45.496993, -73.578593], {icon: HALLicon}).addTo(map);
var LIBRARYmarker = L.marker([45.496609, -73.577699], {icon: LIBRARYicon}).addTo(map);
var EVmarker = L.marker([45.495479, -73.577998], {icon: EVicon}).addTo(map);
var JMSBmarker = L.marker([45.49505, -73.578817], {icon: JMSBicon}).addTo(map);

var MackayXMaisonneuvemarker = L.marker([45.49612, -73.578617], {icon:streetIcon}).addTo(map);
var GuyXSainteCatherine = L.marker([45.49452, -73.577417], {icon:streetIcon}).addTo(map);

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