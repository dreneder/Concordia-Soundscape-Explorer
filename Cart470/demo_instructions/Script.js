const iGotItButton = document.getElementById('got-it-button');
const instructionsContainer = document.querySelector('.instructions-container');

if (iGotItButton && instructionsContainer) {
	iGotItButton.addEventListener('click', () => {
		instructionsContainer.style.display = 'none';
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