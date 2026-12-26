/* =========================================================
   Tropicana Travel – landing page interactions
   Requires: GSAP 3 + ScrollTrigger, svg-data.js
   ========================================================= */
(function () {
    'use strict';

    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

    /* ---------- 0. Inject inline SVGs (so their inner paths can be animated) ---------- */
    const SVG = window.SVG_DATA || {};
    $$('[data-svg]').forEach((el) => {
        const markup = SVG[el.dataset.svg];
        if (markup) el.innerHTML = markup;
    });

    if (hasGsap) gsap.registerPlugin(ScrollTrigger);

    /* =====================================================
       1. LOADER – logo mark only: pops in, then zooms out to reveal the page
       ===================================================== */
    const loader = $('#loader');
    const loaderLogo = $('#loaderLogo');
    let introPlayed = false;

    function finishLoading() {
        document.body.classList.remove('is-loading');
        if (loader) loader.remove();
        playIntro();
    }

    function runLoader() {
        const skip = /[?&]noloader\b/.test(location.search);
        if (!loader || !loaderLogo || !hasGsap || reduceMotion || skip) { finishLoading(); return; }

        // ready = hero image decoded + web fonts ready (capped), NOT window.load (which waits for every image)
        let loaded = false;
        const heroImg = $('.hero__bg');
        const heroReady = heroImg && !heroImg.complete
            ? new Promise((res) => { heroImg.addEventListener('load', res, { once: true }); heroImg.addEventListener('error', res, { once: true }); })
            : Promise.resolve();
        const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
        Promise.race([Promise.all([heroReady, fontsReady]), new Promise((res) => setTimeout(res, 2500))])
            .then(() => { loaded = true; });
        const minTime = 900;
        const start = performance.now();

        gsap.fromTo(loaderLogo, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'back.out(1.6)' });

        const zoomOut = () => {
            gsap.timeline({ onComplete: finishLoading })
                .to(loaderLogo, { scale: 0.9, duration: 0.25, ease: 'power2.out' })
                .to(loaderLogo, { scale: 18, duration: 0.75, ease: 'power3.in' })
                .to(loaderLogo, { autoAlpha: 0, duration: 0.3, ease: 'none' }, '-=0.3')
                .to(loader, { autoAlpha: 0, duration: 0.45 }, '-=0.4');
        };
        const wait = () => { if (loaded && performance.now() - start > minTime) zoomOut(); else setTimeout(wait, 100); };
        wait();
        // Safety net
        setTimeout(() => { if (document.body.classList.contains('is-loading')) finishLoading(); }, 6000);
    }

    /* =====================================================
       2. HEADER – scroll state, mobile menu, active link
       ===================================================== */
    const header = $('#siteHeader');
    const navToggle = $('#navToggle');
    const nav = $('#mainNav');

    const setHeaderH = () => document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
    const onScroll = () => {
        const was = header.classList.contains('is-scrolled');
        const now = window.scrollY > 40;
        if (was !== now) header.classList.toggle('is-scrolled', now);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', setHeaderH);
    header.addEventListener('transitionend', setHeaderH);
    onScroll();
    setHeaderH();

    /* back to top: shows while scrolling up, hides at the top, on scroll down, or shortly after scrolling stops */
    const goTop = $('#goTop');
    if (goTop) {
        const STEP = 8;            // ignore tiny movements (touch jitter)
        const IDLE = 2500;         // time left to reach the button once scrolling stops
        let lastY = window.scrollY;
        let idleTimer;
        let returning = false;     // the button was used: stay hidden on the way up
        const hide = () => { clearTimeout(idleTimer); goTop.classList.remove('is-visible'); };
        const hideWhenIdle = () => {
            clearTimeout(idleTimer);
            idleTimer = setTimeout(() => { if (goTop.matches(':hover, :focus-visible')) hideWhenIdle(); else hide(); }, IDLE);
        };
        window.addEventListener('scroll', () => {
            const y = window.scrollY;
            const down = y > lastY;
            if (y < window.innerHeight) { hide(); lastY = y; if (y < 2) returning = false; return; }
            if (Math.abs(y - lastY) < STEP) return;
            lastY = y;
            if (down) { returning = false; hide(); }
            else if (!returning) { goTop.classList.add('is-visible'); hideWhenIdle(); }
        }, { passive: true });
        ['wheel', 'touchstart'].forEach((t) => window.addEventListener(t, () => { returning = false; }, { passive: true }));
        goTop.addEventListener('click', () => {
            returning = true;
            hide();
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    }

    const setMenu = (open) => {
        nav.classList.toggle('is-open', open);
        navToggle.setAttribute('aria-expanded', String(open));
        navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    navToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        setMenu(!nav.classList.contains('is-open'));
    });
    $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('click', (e) => {
        if (nav.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) setMenu(false); });
    window.matchMedia('(min-width: 1101px)').addEventListener('change', () => setMenu(false));

    const navLinks = $$('.main-nav__item');
    const setActive = (id) => navLinks.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + id));
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((en) => { if (en.isIntersecting) setActive(en.target.id); });
        }, { rootMargin: '-45% 0px -50% 0px' });
        navLinks.map((l) => l.getAttribute('href').slice(1)).forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
    }

    /* =====================================================
       3. HERO h1 glow – gradient follows pointer
       ===================================================== */
    const glow = $('.hero-glow');
    const hero = $('.hero');
    if (glow && hero && !reduceMotion) {
        hero.addEventListener('pointermove', (e) => {
            const r = glow.getBoundingClientRect();
            const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
            const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
            glow.style.setProperty('--gradient-x', x.toFixed(2) + '%');
            glow.style.setProperty('--gradient-y', y.toFixed(2) + '%');
        });
        hero.addEventListener('pointerleave', () => {
            glow.style.removeProperty('--gradient-x');
            glow.style.removeProperty('--gradient-y');
        });
    }

    /* =====================================================
       4. INTRO after loader
       ===================================================== */
    function playIntro() {
        if (introPlayed) return;
        introPlayed = true;
        if (!hasGsap || reduceMotion) return;

        gsap.timeline()
            .from('.hero__bg', { scale: 1.15, duration: 2.2, ease: 'power3.out' }, 0)
            .from(window.matchMedia('(min-width: 1101px)').matches ? '.site-header__inner > *' : '.logo, .nav-toggle',
                { y: -30, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, 0.1)
            .from('.hero__eyebrow', { y: 30, duration: 0.8, ease: 'power3.out' }, 0.3)
            .from('.hero__h1', { y: 50, duration: 1, ease: 'power3.out' }, 0.4)
            .from($('.hero__price') ? '.hero__price' : '.hero__badges li', { scale: 0, autoAlpha: 0, stagger: 0.12, duration: 0.6, ease: 'back.out(2)' }, 0.6)
            .from('.intro__media', { y: 80, autoAlpha: 0, duration: 1.1, ease: 'power3.out' }, 0.5);
    }

    if (!hasGsap || reduceMotion) {
        document.documentElement.classList.add('no-gsap');
        finishLoading();
        initNonGsap();
        return;
    }

    /* decorative coin in intro (svg-animation 3d) */
    const introCoinSvg = $('.intro__coin svg');
    if (introCoinSvg) {
        gsap.set(introCoinSvg, { transformPerspective: 800 });
        gsap.to(introCoinSvg, { rotationY: 360, duration: 9, ease: 'none', repeat: -1 });
        gsap.to('.intro__coin', { rotation: 360, ease: 'none', scrollTrigger: { trigger: '.intro', start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
    }

    /* hero background parallax */
    // driven by the scroll position itself, not ScrollTrigger: a scrubbed tween could miss its last update
    // (refresh during a scroll to the top) and leave the image shifted down, showing a navy band above it
    const heroBg = $('.hero__bg');
    if (heroBg && hero) {
        const setHeroShift = gsap.quickSetter(heroBg, 'yPercent');
        const heroParallax = () => setHeroShift(12 * Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight)));
        ['scroll', 'resize', 'load', 'pageshow'].forEach((t) => window.addEventListener(t, heroParallax, { passive: true }));
        heroParallax();
    }

    /* =====================================================
       6. Generic reveals
       ===================================================== */
    $$('.section-title').forEach((t) => {
        gsap.from(t, { y: 40, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: t, start: 'top 88%', once: true } });
    });
    ScrollTrigger.batch('.gallery-card, .item-hotel, .price-card, .services, .why__video, .reviews__head p', {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => gsap.from(batch, { y: 60, autoAlpha: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' })
    });
    ScrollTrigger.batch('.bubble', {
        start: 'top 92%',
        once: true,
        onEnter: (batch) => gsap.from(batch, { scale: 0.4, autoAlpha: 0, duration: 0.9, stagger: 0.12, ease: 'back.out(1.8)' })
    });

    /* price counters */
    $$('.price-card__amount[data-count]').forEach((el) => {
        const target = +el.dataset.count;
        // currency / text around the number comes from the HTML itself (e.g. "USD 1,090", "1,090 €")
        const m = el.textContent.trim().match(/^(\D*?\s*)\d[\d.,]*(.*)$/);
        const before = m ? m[1] : '';
        const after = m ? m[2] : '';
        const obj = { v: 0 };
        ScrollTrigger.create({
            trigger: el, start: 'top 90%', once: true,
            onEnter: () => gsap.to(obj, {
                v: target, duration: 1.4, ease: 'power2.out',
                onUpdate: () => { el.textContent = before + Math.round(obj.v).toLocaleString('en-US') + after; }
            })
        });
    });

    /* =====================================================
       7. svg-animation-rotato – rotating text + icon
       ===================================================== */
    const rotato = $('.svg-animation-rotato svg');
    if (rotato) {
        const ring = rotato.querySelector('[id="BEST VALUE"]');
        const star = rotato.querySelector('[id="Star 2"]');
        const c = '47.0162 47.0162';
        if (ring) gsap.to(ring, { rotation: 360, svgOrigin: c, duration: 10, ease: 'none', repeat: -1 });
        if (star) {
            gsap.to(star, { rotation: -360, svgOrigin: c, duration: 6, ease: 'none', repeat: -1 });
            gsap.to(star, { scale: 1.35, svgOrigin: c, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        }
        gsap.to('.rotato-arrow', { x: -6, y: 4, rotation: -8, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }

    /* =====================================================
       8. svg animation-line – skyline drawn as one wiggly line
       ===================================================== */
    const sky = $('.svg-animation-line svg');
    if (sky) {
        const shapes = $$('path, line', sky);
        shapes.forEach((p) => {
            const len = typeof p.getTotalLength === 'function' ? p.getTotalLength() : 1000;
            p.dataset.len = len;
            const isLine = p.tagName.toLowerCase() === 'line';
            gsap.set(p, {
                attr: isLine ? {} : { 'fill-opacity': 0, stroke: '#9aa3ab', 'stroke-width': 1.2, 'stroke-linejoin': 'round' },
                strokeDasharray: len,
                strokeDashoffset: len
            });
        });
        // draw from the centre outwards: sort by horizontal distance to centre
        const box = sky.viewBox.baseVal;
        const cx = box.x + box.width / 2;
        const sorted = shapes.slice().sort((a, b) => {
            const ba = a.getBBox(), bb = b.getBBox();
            return Math.abs(ba.x + ba.width / 2 - cx) - Math.abs(bb.x + bb.width / 2 - cx);
        });
        const tl = gsap.timeline({
            scrollTrigger: { trigger: '.why__bubbles-wrap', start: 'top 75%', end: 'bottom 85%', scrub: 1.2 }
        });
        tl.to(sorted, { strokeDashoffset: 0, duration: 3, ease: 'none', stagger: { each: 0.05 } })
            .to(sorted.filter((p) => p.tagName.toLowerCase() === 'path'), { attr: { 'fill-opacity': 0.2, 'stroke-opacity': 0 }, duration: 1, ease: 'none' });
    }

    /* =====================================================
       9. map-animation + detail-tour – day-by-day route drawing
       ===================================================== */
    initMap();

    function initMap() {
        const svg = $('.map-animation__svg svg');
        const days = $$('.item-day');
        const steps = $$('#mapSteps li');
        if (!svg || !days.length) return;

        const q = (sel) => svg.querySelector(sel);
        const qa = (list) => list.map(q).filter(Boolean);

        // Route config (layer names from Figma: Line1, line2, Line3, line4, line4_2 …)
        const plan8 = {
            1: { lines: [['#Vector_63', 1]], show: ['#Vector_64', '#Group_35', '#Group_38', '#Group_25', '[id="Day 1,2"]'], focus: '#Group_38' },
            2: { lines: [], show: [], focus: '#Group_38' },
            3: { lines: [['#line2', -1]], show: ['#Group_39', '#Group_27', '[id="Day 3"]'], focus: '#Group_39' },
            4: { lines: [['#Line3', -1], ['#Vector_68', 1], ['#Vector_67', 1]], show: ['#Vector_69', '#Group_37', '#Group_41', '#Group_29', '#Group_43', '#Group_31', '[id="Day 4,5,6,7"]'], focus: '#Group_43' },
            5: { lines: [], show: [], focus: '#Group_43' },
            6: { lines: [], show: [], focus: '#Group_43' },
            7: { lines: [], show: [], focus: '#Group_43' },
            8: { lines: [['#Vector_76', 1]], show: ['#Vector_77', '#Group_46', '[id="Day 8"]'], focus: '#Group_46' }
        };
        // 10-day tour (assets/svg/map-10days.svg)
        const plan10 = {
            1: { lines: [['#Vector_63', 1]], show: ['#Vector_64', '#Group_35', '#Group_38', '#Group_25', '[id="Day 1,2"]'], focus: '#Group_38' },
            2: { lines: [['#Line3', 1]], show: ['#Group_39', '#Group_27', '[id="Day 3"]'], focus: '#Group_39' },
            3: { lines: [['#line2', 1]], show: [], focus: '#Group_38' },
            4: { lines: [['#Vector_68', 1], ['#Vector_67', 1]], show: ['#Vector_69', '#Group_37', '#Group_41', '#Group_29', '#Group_43', '#Group_31', '[id="Day 4,5,6,7"]'], focus: '#Group_43' },
            5: { lines: [], show: [], focus: '#Group_43' },
            6: { lines: [['#t10-bana', 1]], show: ['#t10-bana-dot', '#t10-bana-label'], focus: '#t10-bana-dot' },
            7: { lines: [['#t10-fly', 1]], show: ['#t10-fly-arrow', '#t10-fly-plane', '#t10-hcmc-dot', '#t10-hcmc-label'], focus: '#t10-hcmc-dot' },
            8: { lines: [['#t10-cuchi', 1]], show: ['#t10-cuchi-dot', '#t10-cuchi-label'], focus: '#t10-cuchi-dot' },
            9: { lines: [['#t10-bentre', 1]], show: ['#t10-bentre-dot', '#t10-bentre-label'], focus: '#t10-bentre-dot' },
            10: { lines: [['#t10-home', 1]], show: ['#t10-home-arrow', '#t10-home-plane', '#t10-home-label'], focus: '#t10-hcmc-dot' }
        };
        const plan = days.length === 10 ? plan10 : plan8;


        // ping ring that marks the current day's location
        const NS = 'http://www.w3.org/2000/svg';
        const ping = document.createElementNS(NS, 'circle');
        ping.setAttribute('class', 'map-ping');
        ping.setAttribute('r', '6');
        ping.setAttribute('fill', 'none');
        ping.setAttribute('stroke', '#F47727');
        ping.setAttribute('stroke-width', '2.5');
        ping.setAttribute('opacity', '0');
        svg.appendChild(ping);
        const pingTween = gsap.fromTo(ping, { attr: { r: 6 }, opacity: 0.9 }, { attr: { r: 26 }, opacity: 0, duration: 1.4, ease: 'power2.out', repeat: -1, paused: true });

        const setCurrent = (n) => {
            days.forEach((d) => d.classList.toggle('is-active', +d.dataset.day === n));
            steps.forEach((s, i) => {
                s.classList.toggle('is-done', i + 1 < n);
                s.classList.toggle('is-current', i + 1 === n);
            });
            const f = q(plan[n] && plan[n].focus);
            if (f) {
                const b = f.getBBox();
                ping.setAttribute('cx', b.x + b.width / 2);
                ping.setAttribute('cy', b.y + b.height / 2);
                pingTween.restart();
            }
        };

        // current day (all screen sizes)
        days.forEach((day) => {
            const n = +day.dataset.day;
            if (!plan[n]) return;
            ScrollTrigger.create({
                trigger: day,
                start: 'top 55%',
                end: 'bottom 55%',
                onToggle: (self) => { if (self.isActive) setCurrent(n); }
            });
        });

        // route drawing – desktop only (mobile shows the full map, no line animation)
        gsap.matchMedia().add('(min-width: 901px)', () => {
            Object.values(plan).forEach((p) => {
                p.lines.forEach(([sel, dir]) => {
                    const path = q(sel);
                    if (!path) return;
                    const len = path.getTotalLength();
                    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len * dir });
                });
                if (p.show.length) gsap.set(qa(p.show), { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 50%' });
            });
            days.forEach((day) => {
                const p = plan[+day.dataset.day];
                if (!p || (!p.lines.length && !p.show.length)) return;
                const tl = gsap.timeline({
                    scrollTrigger: { trigger: day, start: 'top 80%', end: 'top 30%', scrub: 0.8 }
                });
                p.lines.forEach(([sel]) => {
                    const path = q(sel);
                    if (path) tl.to(path, { strokeDashoffset: 0, duration: 1, ease: 'none' });
                });
                const shows = qa(p.show);
                if (shows.length) tl.to(shows, { autoAlpha: 1, scale: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(2.5)' }, p.lines.length ? '-=0.3' : 0);
            });
            return () => {
                // clear dash styles so the full route shows on mobile
                Object.values(plan).forEach((p) => p.lines.forEach(([sel]) => { const el = q(sel); if (el) gsap.set(el, { clearProps: 'strokeDasharray,strokeDashoffset' }); }));
            };
        });

        // click a step number → scroll to that day
        steps.forEach((s, i) => {
            s.style.cursor = 'pointer';
            s.addEventListener('click', () => {
                if (!days[i]) return;
                $('.journey').dispatchEvent(new CustomEvent('day:open', { detail: i }));
                const offset = (header.offsetHeight || 0) + ($('#journeyHead') ? $('#journeyHead').offsetHeight : 0) + (window.innerWidth <= 900 ? $('#mapSteps').offsetHeight + 12 : 24);
                window.scrollTo({ top: days[i].getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
            });
        });
    }

    /* =====================================================
       10. slider-testimonial – GSAP infinite marquee (left → right)
       ===================================================== */
    const track = $('#testimonialTrack');
    if (track) {
        $$('.review-card', track).forEach((card) => {
            const clone = card.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            $$('img', clone).forEach((img) => { img.loading = 'eager'; });
            track.appendChild(clone);
        });
        const slider = $('#testimonialSlider');
        const wrap = slider.closest('.slider-wrap') || slider;
        const BASE = 36;          // px/s – default drift, left → right
        let loopW = track.scrollWidth / 2;
        let x = -loopW / 2;
        let vel = BASE;
        let target = BASE;
        let boost = 0;            // extra velocity from arrow clicks (decays)
        let visible = false;
        let hovering = false;

        const cursor = $('.slider-cursor', wrap);
        const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        if (cursor && finePointer) wrap.classList.add('has-cursor');
        const moveX = cursor ? gsap.quickTo(cursor, 'x', { duration: 0.6, ease: 'power3.out' }) : null;
        const moveY = cursor ? gsap.quickTo(cursor, 'y', { duration: 0.6, ease: 'power3.out' }) : null;
        const setArrows = (dir, fast) => {
            if (cursor) {
                cursor.classList.toggle('is-left', dir < 0);
                cursor.classList.toggle('is-fast', !!fast);
            }
        };
        let lastDir = 1;

        // pointer position: left half → move left, right half → move right; near the edges → faster
        wrap.addEventListener('pointermove', (e) => {
            if (e.pointerType === 'touch') return;
            hovering = true;
            const r = wrap.getBoundingClientRect();
            if (cursor) {
                const px = e.clientX - r.left, py = e.clientY - r.top;
                if (!cursor.classList.contains('is-visible')) gsap.set(cursor, { x: px, y: py });
                moveX(px); moveY(py);
                cursor.classList.add('is-visible');
                cursor.classList.toggle('is-card', !!e.target.closest('.review-card'));
            }
            const rel = ((e.clientX - r.left) / r.width) * 2 - 1;      // -1 … 1
            const dir = rel < 0 ? -1 : 1;
            const a = Math.abs(rel);
            const speed = a < 0.12 ? BASE * 0.25 : BASE * (0.6 + 4.4 * Math.pow(a, 3));  // ~3× at the edges
            target = dir * speed;
            lastDir = dir;
            setArrows(dir, a > 0.75);
        });
        wrap.addEventListener('pointerleave', () => {
            hovering = false;
            if (cursor) cursor.classList.remove('is-visible');
            target = lastDir * BASE;
            setArrows(lastDir, false);
        });
        // click on the empty area = push in the cursor's direction (cards open the review modal)
        wrap.addEventListener('click', (e) => {
            if (!finePointer || e.target.closest('.review-card')) return;
            boost = lastDir * 520;
            if (cursor) { cursor.classList.add('is-press'); setTimeout(() => cursor.classList.remove('is-press'), 160); }
        });
        // pause while a review is open
        const reviewDlg = $('#reviewModal');
        if (reviewDlg) {
            reviewDlg.addEventListener('review:open', () => { visible = false; });
            reviewDlg.addEventListener('close', () => { visible = onScreen.isActive; });
        }

        gsap.ticker.add((time, dtMs) => {
            if (!visible) return;
            const dt = Math.min(dtMs, 64) / 1000;
            vel += (target - vel) * Math.min(1, dt * 2.2);   // softer speed changes
            boost *= Math.pow(0.12, dt);              // decays in ~1.5s
            x += (vel + boost) * dt;
            if (x > 0) x -= loopW;
            if (x < -loopW) x += loopW;
            gsap.set(track, { x });
        });
        window.addEventListener('resize', () => { loopW = track.scrollWidth / 2; });
        window.addEventListener('load', () => { loopW = track.scrollWidth / 2; });
        // pause when off-screen
        const onScreen = ScrollTrigger.create({ trigger: slider, start: 'top bottom', end: 'bottom top', onToggle: (st) => { visible = st.isActive && !(reviewDlg && reviewDlg.open); } });
        visible = onScreen.isActive;
    }


    initCommon();
    runLoader();

    // re-measure once fonts & images are in
    window.addEventListener('load', () => ScrollTrigger.refresh());

    /* =====================================================
       Shared (works without GSAP)
       ===================================================== */
    function initNonGsap() {
        initCommon();
    }

    function initCommon() {
        initDays();
        initLightbox();
        initHotelModal();
        initReviewModal();
        initVideo();
        initTourOptions();
    }

    /* ---------- 10-day tour: hotel category, departure dates, form helpers ---------- */
    function initTourOptions() {
        // 3-star / 4-star hotels
        const tiers = $$('[data-tier]');
        tiers.forEach((btn) => btn.addEventListener('click', () => {
            tiers.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
            $$('[data-tier-panel]').forEach((p) => { p.hidden = p.dataset.tierPanel !== btn.dataset.tier; });
            if (window.ScrollTrigger) ScrollTrigger.refresh();
        }));

        // departures: filter by month
        const month = $('#monthFilter');
        if (month) month.addEventListener('change', () => {
            $$('#datesTable tbody tr').forEach((tr) => { tr.hidden = month.value !== 'all' && tr.dataset.month !== month.value; });
            if (window.ScrollTrigger) ScrollTrigger.refresh();
        });

        // preferred departure → fills Year / Month (those fields only show for flexible dates / private tours)
        const dep = $('#ddlDeparture');
        if (!dep) return;
        const year = $('#ddlYear');
        const mon = $('#ddlMonth');
        const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        if (year.options.length < 2) ['2027', '2028'].forEach((y) => year.add(new Option(y, y)));
        if (mon.options.length < 2) MONTHS.forEach((m, i) => mon.add(new Option(m, i + 1)));
        const sync = () => {
            const m = dep.value.match(/^\d+ (\w{3})\w* (\d{4})$/);
            $('#rowMonthYear').style.display = dep.value && !m ? '' : 'none';
            year.value = m ? m[2] : '';
            mon.value = m ? String(MONTHS.findIndex((x) => x.startsWith(m[1])) + 1) : '';
        };
        dep.addEventListener('change', sync);
        sync();
        $$('[data-departure]').forEach((b) => b.addEventListener('click', () => {
            dep.value = b.dataset.departure;
            sync();
            $('#enquire').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
            dep.focus({ preventScroll: true });
        }));

        // − / + steppers: fallback only, the site's own form script wins when it is loaded
        if (typeof window.changeAdults !== 'function') {
            window.changeAdults = (d) => { const i = $('#txtAdult'); i.value = Math.min(12, Math.max(1, (+i.value || 0) + d)); };
        }
        if (typeof window.changeChildren !== 'function') {
            const ages = $$('#childrenAgeInputs > *');
            const show = (n) => {
                $('#childrenAgeContainer').style.display = n ? '' : 'none';
                ages.forEach((el, i) => { el.style.display = i < n ? '' : 'none'; });
            };
            window.changeChildren = (d) => {
                const i = $('#txtChildren');
                i.value = Math.min(ages.length, Math.max(0, (+i.value || 0) + d));
                show(+i.value);
            };
            show(+$('#txtChildren').value || 0);
        }
    }

    /* ---------- journey: collapsible days + sticky title ---------- */
    function initDays() {
        const days = $$('.item-day');
        const head = $('#journeyHead');
        const btnAll = $('#btnToggleDays');
        const section = $('.journey');
        if (!days.length) return;

        const refresh = () => { if (window.ScrollTrigger) ScrollTrigger.refresh(); };
        let refreshTimer;
        const refreshLater = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 480); };

        const setAllLabel = () => {
            if (!btnAll) return;
            const allOpen = days.every((d) => d.classList.contains('is-open'));
            const label = $('.journey__toggle-label', btnAll);
            label.textContent = allOpen ? 'Collapse all' : 'Expand all';
            btnAll.setAttribute('aria-expanded', String(allOpen));
        };
        const setOpen = (day, open) => {
            day.classList.toggle('is-open', open);
            $('.item-day__toggle', day).setAttribute('aria-expanded', String(open));
            $('.item-day__panel', day).inert = !open;
        };

        days.forEach((day) => {
            $('.item-day__toggle', day).addEventListener('click', () => {
                setOpen(day, !day.classList.contains('is-open'));
                setAllLabel();
                refreshLater();
            });
        });
        if (btnAll) btnAll.addEventListener('click', () => {
            const open = !days.every((d) => d.classList.contains('is-open'));
            days.forEach((d) => setOpen(d, open));
            setAllLabel();
            refreshLater();
        });

        // let other code open a day (map step click)
        section.addEventListener('day:open', (e) => {
            const day = days[e.detail];
            if (day && !day.classList.contains('is-open')) { setOpen(day, true); setAllLabel(); refreshLater(); }
        });

        // sticky title: expose its height (map / day steps stick below it) + shadow once stuck
        if (head) {
            const setH = () => section.style.setProperty('--journey-head-h', head.offsetHeight + 'px');
            setH();
            if (window.ResizeObserver) new ResizeObserver(setH).observe(head);
            else window.addEventListener('resize', setH);
            const onScroll = () => {
                const top = parseFloat(getComputedStyle(head).top) || 0;
                const r = head.getBoundingClientRect();
                head.classList.toggle('is-stuck', r.top <= top + 1 && section.getBoundingClientRect().bottom > r.bottom + 1);
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }
    }

    /* ---------- galeries-img lightbox ---------- */
    function initLightbox() {
        const cards = $$('#gallery .gallery-card');
        const box = $('#lightbox');
        if (!cards.length || !box) return;
        const img = $('.lightbox__img', box);
        const cap = $('.lightbox__caption', box);
        const count = $('.lightbox__count', box);
        let index = 0;
        let lastFocus;

        const show = (i) => {
            index = (i + cards.length) % cards.length;
            const c = cards[index];
            img.src = c.dataset.full;
            img.alt = c.dataset.caption;
            cap.textContent = c.dataset.caption;
            count.textContent = `${index + 1} / ${cards.length}`;
            if (window.gsap) gsap.fromTo(img, { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'power2.out' });
        };
        const open = (i) => {
            lastFocus = document.activeElement;
            box.hidden = false;
            document.body.style.overflow = 'hidden';
            show(i);
            $('.lightbox__close', box).focus();
        };
        const close = () => {
            box.hidden = true;
            document.body.style.overflow = '';
            if (lastFocus) lastFocus.focus();
        };

        cards.forEach((c, i) => c.addEventListener('click', () => open(i)));
        $('.lightbox__close', box).addEventListener('click', close);
        $('.lightbox__nav--prev', box).addEventListener('click', () => show(index - 1));
        $('.lightbox__nav--next', box).addEventListener('click', () => show(index + 1));
        box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('lightbox__figure')) close(); });
        document.addEventListener('keydown', (e) => {
            if (box.hidden) return;
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowLeft') show(index - 1);
            if (e.key === 'ArrowRight') show(index + 1);
        });
        // swipe
        let sx = null;
        box.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
        box.addEventListener('touchend', (e) => {
            if (sx === null) return;
            const dx = e.changedTouches[0].clientX - sx;
            if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
            sx = null;
        });
    }

    /* ---------- item-hotel modal ---------- */
    function initHotelModal() {
        // modal content per hotel (data-hotel="<id>")
        // NOTE: address / description are placeholder copy – replace them with the official hotel information.
        const HOTELS = {
            "hanoi": {
                "city": "Hanoi",
                "name": "Hong Ngoc Dynastie Hotel",
                "modalCity": "Hanoi · Day 1–3",
                "address": "Old Quarter, Hoan Kiem District, Hanoi, Vietnam",
                "desc": "A charming boutique hotel in the heart of Hanoi’s Old Quarter, only a few minutes’ walk from Hoan Kiem Lake. Elegant rooms blend warm wooden décor with modern comforts, making it the perfect base to explore the capital’s streets, temples and night markets.",
                "features": [
                    "Breakfast included",
                    "Free Wi-Fi",
                    "Air-conditioning",
                    "Walk to Hoan Kiem Lake",
                    "24h reception"
                ]
            },
            "halong": {
                "city": "Ha Long",
                "name": "Swan Cruise",
                "modalCity": "Ha Long · Day 3–4",
                "address": "Ha Long International Cruise Port, Bai Chay, Ha Long, Quang Ninh, Vietnam",
                "desc": "Spend a night aboard the Swan Cruise, sailing through the emerald waters and limestone karsts of Bai Tu Long Bay. Enjoy private cabins with sea views, Vietnamese cuisine on board, kayaking, a sunset party, a cooking class and morning Tai Chi on the sundeck.",
                "features": [
                    "Private cabin with window",
                    "All meals on board (L, D, B)",
                    "Kayaking",
                    "Cooking class",
                    "Sundeck"
                ]
            },
            "hoian": {
                "city": "Hoi An",
                "name": "Vinh Hung Old Town",
                "modalCity": "Hoi An · Day 4–8",
                "address": "Ancient Town, Hoi An, Quang Nam, Vietnam",
                "desc": "Set within walking distance of Hoi An’s lantern-lit Ancient Town, this hotel features bright rooms decorated with local touches and traditional tiles. Relax by the pool after a day exploring the old streets, tailors and riverside cafés.",
                "features": [
                    "Breakfast included",
                    "Outdoor pool",
                    "Free bicycles",
                    "Near the Ancient Town",
                    "Free Wi-Fi"
                ]
            }
        };
        const IMAGES = { hanoi: 'assets/img/hotel-1.jpg', halong: 'assets/img/hotel-2.jpg', hoian: 'assets/img/hotel-3.jpg' };
        const dlg = $('#hotelModal');
        if (!dlg) return;
        const fill = (id, h) => {
            $('#hotelModalImg').src = IMAGES[id];
            $('#hotelModalImg').alt = h.name;
            $('#hotelModalCity').textContent = h.modalCity || h.city;
            $('#hotelModalTitle').textContent = h.name;
            $('#hotelModalAddress').textContent = h.address;
            $('#hotelModalDesc').textContent = h.desc;
            $('#hotelModalFeatures').innerHTML = (h.features || []).map((f) => `<li>${f}</li>`).join('');
        };
        $$('.item-hotel').forEach((btn) => btn.addEventListener('click', () => {
            const id = btn.dataset.hotel;
            const h = HOTELS[id];
            if (!h) return;
            fill(id, h);
            if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
            document.body.style.overflow = 'hidden';
        }));
        const close = () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); };
        dlg.addEventListener('close', () => { document.body.style.overflow = ''; });
        $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', close));
        dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // backdrop click
    }

    /* ---------- slider-testimonial: click a review → modal ---------- */
    function initReviewModal() {
        const dlg = $('#reviewModal');
        const track = $('#testimonialTrack');
        if (!dlg || !track) return;
        // a real "Read more" button on every card (keyboard + screen readers); clones stay out of the tab order
        $$('.review-card', track).forEach((card) => {
            if ($('.review-card__more', card)) return;
            card.insertAdjacentHTML('beforeend', '<button type="button" class="review-card__more">Read more</button>');
            if (card.getAttribute('aria-hidden') === 'true') $('.review-card__more', card).tabIndex = -1;
        });
        const open = (card) => {
            const imgs = $$('.review-card__img img', card);
            $('#reviewModalImg').src = imgs[0] ? imgs[0].currentSrc || imgs[0].src : '';
            $('#reviewModalImg').alt = '';
            const badge = $('#reviewModalBadge');
            if (imgs[1]) { badge.src = imgs[1].src; badge.alt = imgs[1].alt; badge.hidden = false; } else badge.hidden = true;
            $('#reviewModalName').textContent = ($('h3', card) || {}).textContent || '';
            $('#reviewModalMeta').innerHTML = ($('.review-card__meta', card) || {}).innerHTML || '';
            $('#reviewModalText').innerHTML = ($('.review-card__text', card) || {}).innerHTML || '';
            $('#reviewModalText').scrollTop = 0;
            dlg.dispatchEvent(new Event('review:open'));
            if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
            document.body.style.overflow = 'hidden';
        };
        // delegated, so cloned (marquee) cards work too
        track.addEventListener('click', (e) => { const c = e.target.closest('.review-card'); if (c) open(c); });
        const close = () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); };
        dlg.addEventListener('close', () => { document.body.style.overflow = ''; });
        $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', close));
        dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    }

    /* ---------- video buttons (set data-video to a YouTube or .mp4 URL) ---------- */
    function initVideo() {
        const modal = $('#videoModal');
        if (!modal) return;
        const frame = $('.video-modal__frame', modal);
        const close = () => { modal.hidden = true; frame.innerHTML = ''; document.body.style.overflow = ''; };
        $$('.play-btn').forEach((btn) => btn.addEventListener('click', () => {
            const url = btn.dataset.video;
            if (!url) return;
            const yt = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
            frame.innerHTML = yt
                ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Video"></iframe>`
                : `<video src="${url}" controls autoplay playsinline></video>`;
            modal.hidden = false;
            document.body.style.overflow = 'hidden';
        }));
        $('.lightbox__close', modal).addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });
    }
})();
