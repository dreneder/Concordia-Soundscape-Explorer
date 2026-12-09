# The Concordia Soundscape Explorer

URL for the live website: <Paste URL here>

### Introduction
&emsp;The Concordia Soundscape Explorer is a project initiated and supervised by Dr. Florian Grond, and developed by André Neder, Daniel Muñoz, Hugo Waterfall, Jeboy Compuesto, and William Nguyen-Luu for CART 470.

### Overview
&emsp;The purpose of this website is to provide an immersive audio-visual simulation of the Concordia campus that allows users to experience select locations remotely. Once users land on the website, they are prompted with a tutorial that explains what the website is and how to use it. Then, they are free to browse the available locations using either the map or a list view tailored for users with visual impairments. When they select the spot they wish to experience, they can enter the Explore page, allowing them to use their cursor to navigate the 360-degree camera and listen to the ambisonics audio recordings - a special type of spatial audio that records sounds from almost every direction from a singular point in a scene. 

### Features
&emsp;As mentioned above, a tutorial is displayed automatically to users on their first visit to the website. It briefly explains what the project is, then guides users on how to select markers on the map and enter the Explore page, as well as how to switch to the list view and navigate locations using the arrow keys. This tutorial is easily accessible whenever a user needs to reference it again manually. It can be completed using either the cursor or arrow keys. The About page provides additional context on the project’s background and goals.

&emsp;Once the tutorial is completed, users are immediately presented with the map. The map functionality is provided by Leaflet and uses the OpenStreetMap map image. Using Leaflet’s map marker mechanism, each point of interest is labelled on the map with a title and a link to that location’s Explore page. These markers are accessed by clicking on them, which may not be friendly to users with visual impairments, which is why users can choose the list view alternative.

&emsp;The list view is an easy-to-use alternative to the map. Once a user reaches the List page, they can see an array of all the same locations on the map. This list immediately receives focus, allowing them to traverse these locations using the 'Up' and 'Down' arrow keys, then using the ‘Return’ key to select a specific spot.

&emsp;The locations and all the data associated with them (recordings, description, images, etc.) are sourced from a JSON database. Once this database is updated with more locations, it will update both the map and list view simultaneously. 

### Technologies used
&emsp;Backend: Python, Flask

&emsp;Frontend: HTML, CSS, JavaScript

&emsp;Mapping: Leaflet

&emsp;3D / panorama rendering: Three.js

&emsp;Spatial audio: Omnitone / Web Audio API

&emsp;Data source: local JSON file

&emsp;Hosting: Vercel
