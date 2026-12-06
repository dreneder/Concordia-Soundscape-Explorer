var listRoot = document.getElementById('locationListView');
var listElement = document.getElementById('locationList');
var emptyStateElement = document.getElementById('locationEmptyState');
var detailTitleElement = document.getElementById('locationDetailTitle');
var detailDescriptionElement = document.getElementById('locationDetailDescription');
var detailImageElement = document.getElementById('locationDetailImage');
var detailImageWrapperElement = document.getElementById('locationDetailImageWrapper');
var detailExploreLinkElement = document.getElementById('locationDetailExploreLink');
var searchInput = document.getElementById('locationSearch');

var locations = [];
var allLocations = [];
var selectedIndex = -1;

function showEmptyState(title, description) {
    listElement.hidden = true;
    emptyStateElement.hidden = false;
    emptyStateElement.textContent = title;
    detailTitleElement.textContent = title;
    detailDescriptionElement.textContent = description;
    detailImageWrapperElement.hidden = true;
    detailExploreLinkElement.hidden = true;
}

function updateDetailPanel(location) {
    detailTitleElement.textContent = location.name;
    detailDescriptionElement.textContent = location.description;
    detailExploreLinkElement.href = window.locationStore.buildExplorationUrl(
        listRoot.dataset.explorationUrl,
        location
    ) + '&view=list';
    detailExploreLinkElement.hidden = false;

    if (location.previewImage) {
        detailImageElement.src = location.previewImage;
        detailImageElement.alt = location.name + ' preview';
        detailImageWrapperElement.hidden = false;
    } else {
        detailImageElement.removeAttribute('src');
        detailImageElement.alt = '';
        detailImageWrapperElement.hidden = true;
    }
}

function updateSelection(nextIndex, shouldFocus) {
    if (nextIndex < 0 || nextIndex >= locations.length) {
        return;
    }

    selectedIndex = nextIndex;

    Array.from(listElement.querySelectorAll('.location-list-item')).forEach(function (item, index) {
        var isSelected = index === selectedIndex;
        item.classList.toggle('is-selected', isSelected);
        item.setAttribute('aria-selected', String(isSelected));
        item.tabIndex = isSelected ? 0 : -1;

        if (isSelected) {
            item.scrollIntoView({ block: 'nearest' });

            if (shouldFocus) {
                item.focus();
            }
        }
    });

    updateDetailPanel(locations[selectedIndex]);
}

function handleListKeydown(event) {
    if (locations.length === 0) {
        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        detailExploreLinkElement.click();
    }

    if (event.key === 'ArrowDown') {
        event.preventDefault();
        updateSelection(Math.min(selectedIndex + 1, locations.length - 1), true);
    }

    if (event.key === 'ArrowUp') {
        event.preventDefault();
        updateSelection(Math.max(selectedIndex - 1, 0), true);
    }

    if (event.key === 'Home') {
        event.preventDefault();
        updateSelection(0, true);
    }

    if (event.key === 'End') {
        event.preventDefault();
        updateSelection(locations.length - 1, true);
    }
}

function buildListItem(location, index) {
    var item = document.createElement('button');
    item.type = 'button';
    item.className = 'location-list-item';
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', 'false');

    var name = document.createElement('span');
    name.className = 'location-list-item-name';
    name.textContent = location.name;

    var meta = document.createElement('span');
    meta.className = 'location-list-item-meta';
    meta.textContent = location.shortName;

    item.appendChild(name);
    item.appendChild(meta);

    item.addEventListener('click', function () {
        updateSelection(index, true);
    });

    item.addEventListener('focus', function () {
        updateSelection(index, false);
    });

    return item;
}

function renderLocationList(loadedLocations, shouldFocus = true) {
    locations = loadedLocations;

    if (locations.length === 0) {
        showEmptyState(
            allLocations.length ? 'No matching recordings' : 'No locations available',
            allLocations.length ? 'Try a different search term.' : 'When locations are added, they will appear here automatically.'
        );
        return;
    }

    selectedIndex = 0;
    listElement.hidden = false;
    emptyStateElement.hidden = true;
    listElement.replaceChildren();

    locations.forEach(function (location, index) {
        listElement.appendChild(buildListItem(location, index));
    });

    updateSelection(selectedIndex, shouldFocus);
}

listElement.addEventListener('keydown', handleListKeydown);
searchInput?.addEventListener('input', function () {
    var query = searchInput.value.trim().toLowerCase();
    renderLocationList(allLocations.filter(function (location) {
        return [location.name, location.shortName, location.description, location.recordedAt]
            .filter(Boolean).join(' ').toLowerCase().includes(query);
    }), false);
});

window.locationStore
    .loadLocations()
    .then(function (loadedLocations) {
        allLocations = loadedLocations;
        renderLocationList(loadedLocations);
    })
    .catch(function () {
        showEmptyState(
            'Locations unavailable',
            'There was a problem loading location data. Please try again later.'
        );
    });
