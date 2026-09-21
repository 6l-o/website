import { bootstrapGlobal } from './global.js';

const reduceMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function animateHeroTitleTyping() {
    const settings = window.publicSettings || {};
    const configuredTexts = Array.isArray(settings.heroTexts) ? settings.heroTexts : [];
    const targetTexts = configuredTexts.filter((text) => typeof text === 'string' && text.trim()).length
        ? configuredTexts.filter((text) => typeof text === 'string' && text.trim())
        : ['System','Ticket', 'Games', 'Music','Groups','Coins'];
    const elements = document.querySelectorAll('.hero-title .text-accent');

    elements.forEach((element) => {
        let textIndex = 0;
        element.textContent = targetTexts[0] || 'system';
        if (reduceMotionPreference || targetTexts.length < 2) return;

        const cycle = () => {
            textIndex = (textIndex + 1) % targetTexts.length;
            const nextText = targetTexts[textIndex] || 'system';
            const gsap = window.gsap;
            if (!gsap) {
                element.textContent = nextText;
                window.setTimeout(cycle, 3200);
                return;
            }

            gsap.timeline()
                .to(element, { autoAlpha: 0, y: 8, duration: 0.28, ease: 'power2.in' })
                .add(() => { element.textContent = nextText; })
                .to(element, { autoAlpha: 1, y: 0, duration: 0.46, ease: 'power3.out' })
                .call(cycle, [], '+=2.3');
        };

        window.setTimeout(cycle, 3200);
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
            target.scrollIntoView({ behavior: reduceMotionPreference ? 'auto' : 'smooth', block: 'start' });
            history.replaceState(null, '', link.getAttribute('href'));
        });
    });

    document.querySelectorAll('[data-current-year]').forEach((node) => {
        node.textContent = String(new Date().getFullYear());
    });
}

function initShowcaseLightbox() {
    const lightbox = document.querySelector('[data-showcase-lightbox]');
    const lightboxImage = lightbox?.querySelector('[data-showcase-lightbox-image]');
    const caption = lightbox?.querySelector('[data-showcase-lightbox-caption]');
    const closeButton = lightbox?.querySelector('[data-showcase-lightbox-close]');
    if (!lightbox || !lightboxImage) return;

    let lastFocused = null;

    const close = () => {
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('showcase-lightbox-open');
        lightboxImage.removeAttribute('src');
        if (caption) caption.textContent = '';
        lastFocused?.focus?.();
    };

    const open = (source, trigger) => {
        lastFocused = trigger;
        lightboxImage.src = source.currentSrc || source.src;
        lightboxImage.alt = source.alt || '';
        if (caption) {
            caption.textContent = source.closest('figure')?.querySelector('figcaption')?.textContent || '';
        }
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.classList.add('showcase-lightbox-open');
        closeButton?.focus();
    };

    document.querySelectorAll('.showcase-card__media img').forEach((image) => {
        image.setAttribute('role', 'button');
        image.setAttribute('tabindex', '0');
        const activate = () => open(image, image);
        image.addEventListener('click', activate);
        image.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            activate();
        });
    });

    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox) close();
    });
    closeButton?.addEventListener('click', close);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && lightbox.classList.contains('is-open')) close();
    });
}

function initGsapHomeMotion() {
    if (window.__viceSystemMotionReady || !window.gsap) return;

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    window.__viceSystemMotionReady = true;

    const media = gsap.matchMedia();
    media.add({
        isDesktop: '(min-width: 901px)',
        isMobile: '(max-width: 900px)',
        reduceMotion: '(prefers-reduced-motion: reduce)'
    }, (context) => {
        const { isDesktop, reduceMotion } = context.conditions;
        const nav = document.getElementById('homeNav');
        const hero = document.querySelector('.system-hero');
        const flowPin = document.querySelector('.system-flow__pin');
        const flowScene = document.querySelector('.system-flow__scene');
        const nodes = gsap.utils.toArray('.system-node');

        if (reduceMotion) {
            gsap.set('.system-node, .suite-tile, .system-flow__route-step, .system-flow__route-beam', { clearProps: 'all' });
            return;
        }

        const reveal = (selector, triggerSelector = selector) => {
            gsap.utils.toArray(selector).forEach((element, index) => {
                const trigger = element.closest('section') || document.querySelector(triggerSelector) || element;
                const vars = {
                    autoAlpha: 0,
                    y: 24,
                    duration: 0.72,
                    delay: index * 0.05,
                    ease: 'power3.out',
                    clearProps: 'transform'
                };
                if (ScrollTrigger) vars.scrollTrigger = { trigger, start: 'top 84%', once: true };
                gsap.from(element, vars);
            });
        };

        const heroTimeline = gsap.timeline({ defaults: { duration: 0.65, ease: 'power3.out' } });
        heroTimeline
            .from('.home-hero__copy .home-kicker', { autoAlpha: 0, x: -22 })
            .from('.hero-title', { autoAlpha: 0, y: 28, duration: 0.85 }, '-=.35')
            .from('.home-hero__lede', { autoAlpha: 0, y: 18 }, '-=.45')
            .from('.home-hero__buttons > *', { autoAlpha: 0, y: 14, stagger: 0.1 }, '-=.28')
            .from('.home-hero__meta', { autoAlpha: 0, y: 12 }, '-=.25')
            .from('.system-hero-stage__orb, .system-hero-stage__core', { autoAlpha: 0, scale: 0.72, stagger: 0.12, duration: 1 }, '-=.8')
            .from('.hero-module', { autoAlpha: 0, y: 24, scale: 0.92, stagger: 0.12 }, '-=.62')
            .from('.scene-card--music', { autoAlpha: 0, x: -42, y: 28, z: -70, rotation: -8, duration: 0.9, ease: 'back.out(1.35)' }, '-=.56')
            .from('.music-art', { autoAlpha: 0, scale: 0.72, rotation: -18, duration: 0.55, ease: 'back.out(1.7)' }, '-=.54')
            .from('.music-copy > *', { autoAlpha: 0, x: 16, stagger: 0.06, duration: 0.34, ease: 'power2.out' }, '-=.4');

        gsap.to('.home-hero__halo--one', { x: 36, y: -24, scale: 1.12, duration: 7, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        gsap.to('.home-hero__halo--two', { x: 25, y: -14, scale: 1.14, duration: 9, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        gsap.to('.system-hero-stage__orb', { rotation: 360, duration: 32, repeat: -1, ease: 'none' });
        gsap.to('.system-hero-stage__core img', { y: -7, duration: 2.8, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        gsap.to('.music-progress i', { scaleX: 1.08, transformOrigin: 'left center', duration: 1.5, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        gsap.to('.home-live-dot, .system-flow__core > i', { scale: 1.7, opacity: 0.48, duration: 1.1, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        gsap.to('.system-flow__route-end i', { scale: 1.22, opacity: 0.65, duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });

        if (hero) {
            const pointerX = gsap.quickTo(hero, '--hero-pointer-x', { duration: 0.45, ease: 'power3.out' });
            const pointerY = gsap.quickTo(hero, '--hero-pointer-y', { duration: 0.45, ease: 'power3.out' });
            hero.addEventListener('pointermove', (event) => {
                const bounds = hero.getBoundingClientRect();
                pointerX(`${((event.clientX - bounds.left) / bounds.width) * 100}%`);
                pointerY(`${((event.clientY - bounds.top) / bounds.height) * 100}%`);
            }, { passive: true });
            hero.addEventListener('pointerleave', () => {
                pointerX('50%');
                pointerY('38%');
            });
        }

        if (nav && ScrollTrigger) {
            ScrollTrigger.create({
                trigger: document.body,
                start: 'top -24',
                end: 'max',
                onEnter: () => nav.classList.add('is-scrolled'),
                onLeaveBack: () => nav.classList.remove('is-scrolled')
            });
        }

        if (flowPin && flowScene && nodes.length && ScrollTrigger && isDesktop) {
            const sceneRect = flowScene.getBoundingClientRect();
            const sceneCenter = { x: sceneRect.left + sceneRect.width / 2, y: sceneRect.top + sceneRect.height / 2 };
            const collapseTargets = nodes.map((node) => {
                const nodeRect = node.getBoundingClientRect();
                return {
                    x: sceneCenter.x - (nodeRect.left + nodeRect.width / 2),
                    y: sceneCenter.y - (nodeRect.top + nodeRect.height / 2)
                };
            });
            const flowTimeline = gsap.timeline({
                scrollTrigger: {
                    trigger: flowPin,
                    start: 'top 10%',
                    end: '+=1100',
                    pin: true,
                    scrub: 1,
                    anticipatePin: 1,
                    invalidateOnRefresh: true
                }
            });
            gsap.set('.system-flow__route-beam', { scaleX: 0 });
            gsap.set('.system-flow__route-step', { autoAlpha: 0.45, scale: 0.9 });
            flowTimeline
                .to('.system-flow__route-beam', { scaleX: 1, duration: 2.4, ease: 'none' }, 0)
                .to('.system-flow__route-step', { autoAlpha: 1, scale: 1, duration: 0.42, stagger: 0.2, ease: 'back.out(1.4)' }, 0.12)
                .to(nodes, { x: (index) => collapseTargets[index].x, y: (index) => collapseTargets[index].y, rotation: 0, scale: 0.68, opacity: 0.2, duration: 0.95, stagger: 0.45, ease: 'power3.inOut' }, 0.32)
                .to('.system-flow__core', { scale: 1.12, duration: 0.8, ease: 'power2.out' }, 1.45)
                .to('.system-flow__hint', { autoAlpha: 0, y: 12, duration: 0.3 }, 0.05);
        } else {
            reveal('.system-node', '.system-flow__scene');
        }

        reveal('.suite-tile', '.suite-grid');
        reveal('.showcase-card', '.showcase-stack');
        reveal('.system-workflow .workflow-card > *', '.system-workflow');
        reveal('.system-final > *', '.system-final');

        if (ScrollTrigger) {
            gsap.utils.toArray('.suite-tile').forEach((card) => {
                card.addEventListener('pointermove', (event) => {
                    const bounds = card.getBoundingClientRect();
                    card.style.setProperty('--card-pointer-x', `${((event.clientX - bounds.left) / bounds.width) * 100}%`);
                    card.style.setProperty('--card-pointer-y', `${((event.clientY - bounds.top) / bounds.height) * 100}%`);
                }, { passive: true });
            });
            gsap.utils.toArray('[data-showcase-card]').forEach((card) => {
                const rotateX = gsap.quickTo(card, 'rotationX', { duration: 0.42, ease: 'power3.out' });
                const rotateY = gsap.quickTo(card, 'rotationY', { duration: 0.42, ease: 'power3.out' });
                const moveZ = gsap.quickTo(card, 'z', { duration: 0.42, ease: 'power3.out' });
                card.addEventListener('pointermove', (event) => {
                    const bounds = card.getBoundingClientRect();
                    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
                    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
                    rotateX(y * -5.5);
                    rotateY(x * 7);
                    moveZ(10);
                }, { passive: true });
                card.addEventListener('pointerleave', () => {
                    rotateX(0);
                    rotateY(0);
                    moveZ(0);
                });
            });
            document.querySelectorAll('.showcase-card__media img').forEach((image) => {
                image.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
            });
            window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
        }
    });
}

animateHeroTitleTyping();
initHomeInteractions();
initShowcaseLightbox();
initGsapHomeMotion();
if (!window.gsap) window.addEventListener('load', initGsapHomeMotion, { once: true });
bootstrapGlobal({ route: 'home' });
