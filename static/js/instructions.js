const iGotItButton = document.getElementById('got-it-button');
const instructionsContainer = document.querySelector('.instructions-container');
// remember if this browser has already gone through the welcome slides
const tutorialStorageKey = 'soundscapeTutorialSeen';

function readTutorialSeen() {
    try {
        return window.localStorage.getItem(tutorialStorageKey) === 'true';
    } catch {
        return false;
    }
}

function writeTutorialSeen() {
    try {
        window.localStorage.setItem(tutorialStorageKey, 'true');
    } catch {
        // Ignore storage failures and keep the tutorial functional.
    }
}

// the sidebar link adds ?tutorial=1 to show the slides again
function shouldForceTutorialOpen() {
    const params = new URLSearchParams(window.location.search);
    return params.get('tutorial') === '1';
}

function clearTutorialQueryParam() {
    if (!shouldForceTutorialOpen()) {
        return;
    }

    const url = new URL(window.location.href);
    url.searchParams.delete('tutorial');
    window.history.replaceState({}, document.title, url.toString());
}

if (iGotItButton && instructionsContainer) {
    iGotItButton.addEventListener('click', () => {
        writeTutorialSeen();
        clearTutorialQueryParam();
        instructionsContainer.hidden = true;
        // give the page back its usual clicks and keyboard focus
        document.querySelectorAll('[data-tutorial-inert]').forEach((element) => {
            element.inert = false;
            element.removeAttribute('data-tutorial-inert');
        });
        document.getElementById('tab-toggle')?.focus();
        // ask Leaflet to measure the map again once the tutorial is closed
        if (typeof map !== 'undefined' && typeof map.invalidateSize === 'function') {
            map.invalidateSize();
        }
    });
}

(function () {
    // same Expand button logic for the instructions and Explore locations tabs
    const tab = document.getElementById('instructions-tab');
    const toggle = document.getElementById('tab-toggle');
    const tabContent = document.getElementById('tab-content');

    if (!tab || !toggle || !tabContent) {
        return;
    }

    toggle.addEventListener('click', function () {
        const isExpanded = tab.classList.toggle('expanded');
        tabContent.hidden = !isExpanded;
        toggle.setAttribute('aria-expanded', String(isExpanded));
    });

    document.querySelectorAll('.submenu-toggle').forEach(function (button) {
        button.addEventListener('click', function () {
            const targetId = button.getAttribute('data-target');
            const content = targetId ? document.getElementById(targetId) : null;
            if (!content) {
                return;
            }

            const open = content.hidden;
            content.hidden = !open;
            button.setAttribute('aria-expanded', String(open));
        });
    });
})();

(function () {
    const carousel = document.getElementById('instructions-carousel');
    if (!carousel) {
        return;
    }

    const forceTutorialOpen = shouldForceTutorialOpen();
    if (readTutorialSeen() && !forceTutorialOpen) {
        instructionsContainer.hidden = true;
        return;
    }

    const slides = Array.from(carousel.querySelectorAll('.tutorial-slide'));
    const prevButtons = Array.from(carousel.querySelectorAll('.carousel-prev'));
    const nextButtons = Array.from(carousel.querySelectorAll('.carousel-next'));
    const gotItBtn = document.getElementById('got-it-button');
    const progress = document.getElementById('tutorial-progress');
    let currentIndex = 0;

    function focusActiveSlideControl() {
        if (currentIndex === slides.length - 1 && gotItBtn && !gotItBtn.disabled) {
            gotItBtn.focus();
            return;
        }

        slides[currentIndex]
            ?.querySelector(currentIndex === slides.length - 1 ? '.carousel-prev' : '.carousel-next')
            ?.focus();
    }

    function moveSlide(step) {
        const nextIndex = Math.min(Math.max(currentIndex + step, 0), slides.length - 1);
        if (nextIndex === currentIndex) {
            return;
        }

        currentIndex = nextIndex;
        updateSlide();
        focusActiveSlideControl();
    }

    // keep clicks and tab focus inside the welcome dialog
    Array.from(document.body.children).forEach((element) => {
        if (element === carousel || element.contains(carousel)) {
            return;
        }

        element.inert = true;
        element.setAttribute('data-tutorial-inert', '');
    });

    function updateSlide() {
        slides.forEach((slide, index) => {
            slide.hidden = index !== currentIndex;
        });

        // Got it only becomes available after the last slide
        const onLastSlide = currentIndex === slides.length - 1;

        if (gotItBtn) {
            gotItBtn.disabled = !onLastSlide;
            gotItBtn.setAttribute('aria-disabled', String(!onLastSlide));
        }

        carousel.setAttribute('data-slide-index', String(currentIndex));
        if (progress) {
            progress.textContent = `${currentIndex + 1} / ${slides.length}`;
        }
    }

    nextButtons.forEach((button) => {
        button.addEventListener('click', function () {
            moveSlide(1);
        });
    });

    prevButtons.forEach((button) => {
        button.addEventListener('click', function () {
            moveSlide(-1);
        });
    });

    document.addEventListener('keydown', function (event) {
        if (instructionsContainer?.hidden) {
            return;
        }

        if (event.key === 'ArrowRight') {
            event.preventDefault();
            moveSlide(1);
        }

        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            moveSlide(-1);
        }
    });

    updateSlide();
    focusActiveSlideControl();
})();
