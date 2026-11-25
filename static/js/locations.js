(function () {
    var defaultExplorationPath = '/exploration';

    var locations = [
        {
            id: 'hall',
            slug: 'hall',
            name: 'Henry F. Hall Building',
            shortName: 'Hall',
            description: 'The Henry F. Hall Building is one of Concordia\'s main downtown academic buildings and a central meeting point for students.',
            coordinates: [45.497293, -73.578993],
            markerType: 'building',
            previewImage: null,
            panorama: null,
            audio: null
        },
        {
            id: 'library',
            slug: 'library',
            name: 'Webster Library',
            shortName: 'Library',
            description: 'Webster Library supports study, research, and collaborative work in the downtown campus core.',
            coordinates: [45.496809, -73.578009],
            markerType: 'building',
            previewImage: null,
            panorama: null,
            audio: null
        },
        {
            id: 'ev',
            slug: 'ev',
            name: 'EV Building',
            shortName: 'EV',
            description: 'The Engineering, Computer Science and Visual Arts Integrated Complex is a major hub for classes, labs, and student activity.',
            coordinates: [45.495679, -73.577998],
            markerType: 'building',
            previewImage: null,
            panorama: null,
            audio: null
        },
        {
            id: 'jsmb',
            slug: 'jsmb',
            name: 'John Molson School of Business',
            shortName: 'JSMB',
            description: 'The John Molson School of Business building brings together classrooms, study areas, and student services in one downtown location.',
            coordinates: [45.49525, -73.579117],
            markerType: 'building',
            previewImage: null,
            panorama: null,
            audio: null
        },
        {
            id: 'mackayxmaisonneuve',
            slug: 'mackayxmaisonneuve',
            name: 'Mackay - Maisonneuve Intersection',
            shortName: 'Mackay x Maisonneuve',
            description: 'This busy downtown intersection sits alongside the Concordia campus and captures a distinctive urban streetscape.',
            coordinates: [45.49666, -73.578767],
            markerType: 'street',
            previewImage: null,
            panorama: null,
            audio: null
        },
        {
            id: 'guyxsaintcatherine',
            slug: 'guyxsaintcatherine',
            name: 'Guy - Sainte Catherine Intersection',
            shortName: 'Guy x Sainte-Catherine',
            description: 'The Guy and Sainte-Catherine intersection is a lively pedestrian and transit corridor beside Concordia\'s downtown campus.',
            coordinates: [45.49504, -73.577817],
            markerType: 'street',
            previewImage: null,
            panorama: null,
            audio: null
        }
    ];

    function cloneLocation(location) {
        return {
            id: location.id,
            slug: location.slug,
            name: location.name,
            shortName: location.shortName,
            description: location.description,
            coordinates: location.coordinates.slice(),
            markerType: location.markerType,
            previewImage: location.previewImage,
            panorama: location.panorama,
            audio: location.audio
        };
    }

    function buildExplorationUrl(baseUrl, location) {
        var safeBaseUrl = baseUrl || defaultExplorationPath;
        var separator = safeBaseUrl.indexOf('?') === -1 ? '?' : '&';
        return safeBaseUrl + separator + 'location=' + encodeURIComponent(location.slug);
    }

    function defaultLocationLoader() {
        return Promise.resolve(locations.map(cloneLocation));
    }

    var locationLoader = defaultLocationLoader;

    window.locationStore = {
        getAllLocations: function () {
            return locations.map(cloneLocation);
        },

        loadLocations: function () {
            return locationLoader();
        },

        setLocationLoader: function (nextLoader) {
            locationLoader = typeof nextLoader === 'function' ? nextLoader : defaultLocationLoader;
        },

        getLocationBySlug: function (slug) {
            var match = locations.find(function (location) {
                return location.slug === slug;
            });

            return match ? cloneLocation(match) : null;
        },

        buildExplorationUrl: buildExplorationUrl
    };
})();
