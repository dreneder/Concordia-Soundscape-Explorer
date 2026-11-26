const iGotItButton = document.getElementById('got-it-button');
const instructionsContainer = document.querySelector('.instructions-container');

if (iGotItButton && instructionsContainer) {
	iGotItButton.addEventListener('click', () => {
		instructionsContainer.hidden = true;
        document.querySelectorAll('[data-tutorial-inert]').forEach(el => { el.inert = false; el.removeAttribute('data-tutorial-inert'); });
        document.getElementById('tab-toggle')?.focus();
        if (typeof map !== 'undefined' && typeof map.invalidateSize === 'function') map.invalidateSize();
	});
}

            (function () {
                const tab = document.getElementById('instructions-tab');
                const toggle = document.getElementById('tab-toggle');
                const tabContent = document.getElementById('tab-content');

                toggle.addEventListener('click', function () {
                    const isExpanded = tab.classList.toggle('expanded');
                    tabContent.hidden = !isExpanded;
                    toggle.setAttribute('aria-expanded', String(isExpanded));
                });

                document.querySelectorAll('.submenu-toggle').forEach(function (button) {
                    button.addEventListener('click', function () {
                        const targetId = button.getAttribute('data-target');
                        const content = document.getElementById(targetId);
                        const open = content.hidden;
                        content.hidden = !open;
                        button.setAttribute('aria-expanded', String(open));
                    });
                });
            })();

          (function () {
            const carousel = document.getElementById('instructions-carousel');
            if (!carousel) return;

            const slides = Array.from(carousel.querySelectorAll('.tutorial-slide'));
            const prevButtons = Array.from(carousel.querySelectorAll('.carousel-prev'));
            const nextButtons = Array.from(carousel.querySelectorAll('.carousel-next'));
            const gotItBtn = document.getElementById('got-it-button');
            let currentIndex = 0;
            document.querySelectorAll('body > header, body > main, body > footer, body > .side-tab').forEach(el => { el.inert = true; el.setAttribute('data-tutorial-inert', ''); });

            function updateSlide() {
                slides.forEach((slide, index) => {
                    slide.hidden = index !== currentIndex;
                });

                const onLastSlide = currentIndex === slides.length - 1;

                if (gotItBtn) {
                    gotItBtn.disabled = !onLastSlide;
                    gotItBtn.setAttribute('aria-disabled', String(!onLastSlide));
                }

                carousel.setAttribute('data-slide-index', String(currentIndex));
                document.getElementById("tutorial-progress").textContent = `${currentIndex + 1} / ${slides.length}`;
            }

            nextButtons.forEach((button) => {
                button.addEventListener('click', function () {
                    if (currentIndex < slides.length - 1) {
                        currentIndex += 1;
                        updateSlide();
                        slides[currentIndex].querySelector(currentIndex === slides.length - 1 ? ".carousel-prev" : ".carousel-next")?.focus();
                    }
                });
            });

            prevButtons.forEach((button) => {
                button.addEventListener('click', function () {
                    if (currentIndex > 0) {
                        currentIndex -= 1;
                        updateSlide();
                        slides[currentIndex].querySelector(currentIndex === slides.length - 1 ? ".carousel-prev" : ".carousel-next")?.focus();
                    }
                });
            });

            updateSlide();
            slides[0].querySelector(".carousel-next")?.focus();
        })();    