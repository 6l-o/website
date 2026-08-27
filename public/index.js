import { bootstrapGlobal } from './global.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Hero title typing animation. Set window.publicSettings.heroTexts before this
// script runs to provide custom phrases from a server-side settings payload.
function animateHeroTitleTyping() {
    const settings = window.publicSettings || {};
    const configuredTexts = Array.isArray(settings.heroTexts) ? settings.heroTexts : [];
    const cleanedTexts = configuredTexts.filter((text) => typeof text === 'string' && text.trim());
    const targetTexts = cleanedTexts.length
        ? cleanedTexts
        : ['Vice Store', 'Vice Admin Panel', 'By @6lou'];
    const elements = document.querySelectorAll('.hero-title .text-accent');

    elements.forEach((element, index) => {
        if (reduceMotion) {
            element.textContent = targetTexts[0] || 'Vice Store';
            return;
        }

        let textIndex = 0;
        let charIndex = 0;
        let deleting = false;

        const tick = () => {
            const currentText = targetTexts[textIndex] || '';

            if (!deleting) {
                if (charIndex < currentText.length) {
                    charIndex += 1;
                    element.textContent = currentText.slice(0, charIndex);
                    window.setTimeout(tick, 115 + Math.floor(Math.random() * 60));
                    return;
                }
                deleting = true;
                window.setTimeout(tick, 1200);
                return;
            }

            if (charIndex > 0) {
                charIndex -= 1;
                element.textContent = currentText.slice(0, charIndex);
                window.setTimeout(tick, 45 + Math.floor(Math.random() * 35));
                return;
            }

            deleting = false;
            textIndex = (textIndex + 1) % targetTexts.length;
            window.setTimeout(tick, 800);
        };

        window.setTimeout(tick, index * 400);
    });
}

function initHomeInteractions() {
    const nav = document.getElementById('homeNav');
    const menu = document.querySelector('.home-menu');
    const links = document.querySelector('.home-nav__links');

    const syncNav = () => nav?.classList.toggle('is-scrolled', window.scrollY > 24);
    syncNav();
    window.addEventListener('scroll', syncNav, { passive: true });

    menu?.addEventListener('click', () => {
        const open = links?.classList.toggle('is-open') ?? false;
        menu.setAttribute('aria-expanded', String(open));
    });
    links?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
        links.classList.remove('is-open');
        menu?.setAttribute('aria-expanded', 'false');
    }));

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (event) => {
            const target = document.querySelector(link.getAttribute('href'));
            if (!target) return;
            event.preventDefault();
            target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
            history.replaceState(null, '', link.getAttribute('href'));
        });
    });

    document.querySelectorAll('[data-current-year]').forEach((node) => {
        node.textContent = String(new Date().getFullYear());
    });

    if (!reduceMotion) {
        document.querySelectorAll('.tilt-card').forEach((card) => {
            const base = Number(card.dataset.tilt || 0);
            card.addEventListener('pointermove', (event) => {
                const rect = card.getBoundingClientRect();
                const x = (event.clientX - rect.left) / rect.width - 0.5;
                const y = (event.clientY - rect.top) / rect.height - 0.5;
                card.style.transform = `rotateX(${y * -5}deg) rotateY(${x * 7 + base}deg) translateZ(60px)`;
            });
            card.addEventListener('pointerleave', () => {
                card.style.transform = `rotate(${base}deg) translateZ(60px)`;
            });
        });
    }
}

initHomeInteractions();
bootstrapGlobal({ route: 'home' });
