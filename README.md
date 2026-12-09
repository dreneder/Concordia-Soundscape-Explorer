# The Concordia Soundscape Explorer

URL for the live website: https://soundscapeexplorer.vercel.app/ 

### Introduction
&emsp;The Concordia Soundscape Explorer is a project initiated and supervised by Dr. Florian Grond, and developed by André Neder, Daniel Muñoz, Hugo Waterfall, Jeboy Compuesto, and William Nguyen-Luu for CART 470.

### Overview
&emsp;The purpose of this website is to provide an immersive audio-visual simulation of the Concordia campus that allows users to experience select locations remotely. Once users land on the website, they are prompted with a tutorial that explains what the website is and how to use it. Then, they are free to browse the available locations using either the map or a list view tailored for users with visual impairments. When they select the spot they wish to experience, they can enter the Explore page, allowing them to use their cursor to navigate the 360-degree camera and listen to the ambisonics audio recordings - a special type of spatial audio that records sounds from almost every direction from a singular point in a scene. 

### Features
&emsp;As mentioned above, a tutorial is displayed automatically to users on their first visit to the website. It briefly explains what the project is, then guides users on how to select markers on the map and enter the Explore page, as well as how to switch to the list view and navigate locations using the arrow keys. This tutorial is easily accessible whenever a user needs to reference it again manually. It can be completed using either the cursor or arrow keys. The About page provides additional context on the project’s background and goals.

&emsp;Once the tutorial is completed, users are immediately presented with the map. The map functionality is provided by Leaflet and uses the OpenStreetMap map image. Using Leaflet’s map marker mechanism, each point of interest is labelled on the map with a title and a link to that location’s Explore page. These markers are accessed by clicking on them, which may not be friendly to users with visual impairments, which is why users can choose the list view alternative.

&emsp;The list view is an easy-to-use alternative to the map. Once a user reaches the List page, they can see an array of all the same locations on the map. This list immediately receives focus, allowing them to traverse these locations using the 'Up' and 'Down' arrow keys, then using the ‘Return’ key to select a specific spot.

&emsp;The locations and all the data associated with them (recordings, description, images, etc.) are sourced from a JSON database. Once this database is updated with more locations, it will update both the map and list view simultaneously. 

### Instructions
The instructions for this project are explained in the tutorial, but this is a more detailed summary of how to use the website. 

1) When landing on the website, you will be prompted with a tutorial. Please read through the instructions by clicking on the arrows or using the ‘Left’ and ‘Right’ arrow keys, then press ‘Got it!’.

2) On the map, click a burgundy marker to see the location name, a photo preview, and an ‘Explore’ link. You can zoom in and out by pinching the touchpad, scrolling the mouse wheel, or using the ‘+’ and ‘−’ buttons.

3) If you want to switch to a list view, press the button with the three horizontal lines on the right to open the sidebar menu. This will allow you to switch between the ‘Map View’ and the ‘Location List View’. You can also optionally reopen the tutorial by clicking on the link in the ‘Welcome tutorial’ subsection or read through the instructions again in the subsequent subsections.

4) In the list view, you will see a vertical array of location names. These locations can be selected by using the ‘Up’ and ‘Down’ arrow keys, or by clicking on them. Preview images of these locations will show up when selected. Either press ‘Return’ or click on the ‘Explore’ button to access that location’s Explore page.

5) On the Explore page, click and drag the 360-degree panorama to look around. The controls fade after a pause. Click the panorama to show them again. Once the recording has loaded, a click on the panorama also toggles playback. You can also use the ‘Play’ and ‘Pause’ button, drag the playback slider to seek, or use the arrow keys to adjust volume. Press ‘Spacebar’ to open the locations menu, use ‘Up’ and ‘Down’ to browse, and press ‘Enter’ to open the selected location. Press ‘Esc’ to close the menu or cancel a panorama drag.

### Technologies used
**Backend**: Python, Flask

**Frontend**: HTML, CSS, JavaScript

**Mapping**: Leaflet

**3D / panorama rendering**: Three.js

**Spatial audio**: Omnitone / Web Audio API

**Data source**: local JSON file

**Hosting**: Vercel
