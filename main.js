/* =========================================================
   Esmalte Odontologia · orquestração da página
   Three.js (cena) + GSAP/ScrollTrigger (timelines) + Lenis (scroll)
   ========================================================= */
import { createToothScene } from './scene.js';

/* ---------- Configuração (troque aqui) ----------
   Clínica fictícia: tudo abaixo é placeholder até haver um cliente real.
   Nunca coloque um contato ou registro que não foi confirmado.
   Publicidade odontológica (CFO): mantenha nome e CRO do responsável técnico,
   não publique preços, promoções ou promessa de resultado. */
const CONFIG = {
  clinic: 'Esmalte Odontologia',
  dentist: 'Dra. Nome Sobrenome',
  cro: 'CRO-UF 00000',
  clinicReg: 'CRO-UF sob nº 0000', // inscrição da clínica (EPAO) no CRO
  school: '',     // ex.: 'Universidade Federal do Ceará'
  specialty: '',  // ex.: 'Dentística'
  city: '',       // ex.: 'Fortaleza, CE'
  since: '',      // ano de abertura, ex.: '2015'
  address: '',
  hours: '',
  insurance: '',  // texto da resposta sobre convênios
  // WhatsApp com DDI + DDD, só dígitos (ex.: '5585999999999').
  // Preenchido, o formulário e o botão flutuante abrem o WhatsApp com a mensagem pronta.
  whatsapp: '',
  email: '',      // usado quando não houver WhatsApp
  instagram: '',  // URL completa do perfil
  googleReviews: '', // URL das avaliações públicas no Google
  // Foto em assets/fotos/dentista.jpg. Enquanto false, aparece o monograma.
  photos: false,
  // true mostra o aviso "ilustrativo" nos depoimentos
  demo: true,
};

const { gsap, ScrollTrigger, Lenis } = window;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.matchMedia('(max-width: 768px)').matches;
const lowPower = (navigator.hardwareConcurrency || 8) <= 4;

const cleanups = [];
const on = (target, type, fn, opts) => {
  target.addEventListener(type, fn, opts);
  cleanups.push(() => target.removeEventListener(type, fn, opts));
};

/* ---------- Conteúdo vindo do CONFIG ---------- */
document.documentElement.classList.toggle('is-demo', CONFIG.demo);
document.querySelectorAll('[data-cfg]').forEach((el) => {
  const v = CONFIG[el.dataset.cfg];
  if (v) el.textContent = v;
});
// Kicker do hero: só mostra o que estiver preenchido
{
  const k = document.querySelector('.hero__kicker');
  const parts = [CONFIG.city || 'Clínica odontológica', CONFIG.since ? `desde ${CONFIG.since}` : 'com hora marcada'];
  k.innerHTML = '';
  const part = (t) => Object.assign(document.createElement('span'), { textContent: t });
  const sep = document.createElement('span');
  sep.className = 'sep';
  sep.setAttribute('aria-hidden', 'true');
  k.append(part(parts[0]), sep, part(parts[1]));
}
// Monograma com as iniciais do responsável técnico
{
  const words = CONFIG.dentist.replace(/^(Dra?\.?)\s+/i, '').split(/\s+/);
  const mono = document.querySelector('.portrait__mono');
  if (mono && words.length) {
    mono.querySelector('em').textContent = words[0][0] || 'N';
    mono.querySelector('span').textContent = (words.at(-1) || '')[0] || '';
  }
}

const hasWhats = /^\d{12,13}$/.test(CONFIG.whatsapp);
const hasEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(CONFIG.email);
const waLink = (text) => `https://wa.me/${CONFIG.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

const contacts = document.querySelector('[data-contacts]');
const addContact = (label, href) => {
  const p = document.createElement('p');
  const a = document.createElement('a');
  a.textContent = label;
  a.href = href;
  if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
  p.append(a);
  contacts.prepend(p);
};
if (CONFIG.instagram) addContact('Instagram', CONFIG.instagram);
if (hasEmail) addContact(CONFIG.email, `mailto:${CONFIG.email}`);
if (hasWhats) addContact('WhatsApp', waLink());
if (CONFIG.googleReviews) {
  const a = document.querySelector('[data-reviews]');
  a.href = CONFIG.googleReviews;
  a.parentElement.hidden = false;
}

const waFloat = document.querySelector('.wa-float');
if (hasWhats) {
  waFloat.href = waLink('Olá! Vim pelo site e gostaria de agendar uma avaliação.');
  waFloat.target = '_blank';
  waFloat.rel = 'noopener';
} else {
  waFloat.setAttribute('aria-label', 'Agendar avaliação');
}

if (CONFIG.photos) {
  document.querySelectorAll('[data-photo]').forEach((box) => {
    const img = new Image();
    img.decoding = 'async';
    img.loading = 'lazy';
    img.alt = box.dataset.alt || '';
    img.onload = () => box.querySelector('.portrait__art')?.remove();
    img.onerror = () => img.remove();
    img.src = box.dataset.photo;
    box.prepend(img);
  });
}

/* ---------- Título do hero: cada letra numa máscara ---------- */
const title = document.querySelector('.hero__title');
if (!reducedMotion) {
  title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
  const wrapChars = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...n.textContent].forEach((c) => {
          if (c === ' ') { frag.append(' '); return; }
          const s = document.createElement('span');
          s.className = 'ch';
          s.setAttribute('aria-hidden', 'true');
          s.textContent = c;
          frag.append(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) wrapChars(n);
    });
  };
  title.querySelectorAll('.ln').forEach(wrapChars);
}

/* ---------- Cena 3D ---------- */
let scene3d = null;
const canvas = document.getElementById('scene');
try {
  scene3d = createToothScene(canvas, { isMobile, lowPower, reducedMotion });
} catch (err) {
  console.warn('WebGL indisponível, usando a versão estática.', err);
  document.body.classList.add('no-webgl');
  canvas.remove();
}

/* ---------- Lenis + ScrollTrigger (um único loop: ticker do GSAP) ---------- */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (!reducedMotion) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
}

const hero = document.getElementById('hero');
let heroVisible = true;
let pageVisible = !document.hidden;
let needsRender = true;

const tick = (time, deltaTime) => {
  lenis?.raf(time * 1000);
  if (!scene3d || !heroVisible || !pageVisible) return;
  if (reducedMotion && !needsRender) return; // render sob demanda
  scene3d.render(Math.min(deltaTime / 1000, 0.05));
  needsRender = false;
};
gsap.ticker.add(tick);
gsap.ticker.lagSmoothing(0);
cleanups.push(() => gsap.ticker.remove(tick));

on(document, 'visibilitychange', () => { pageVisible = !document.hidden; });
const heroObserver = new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; }, { threshold: 0 });
heroObserver.observe(hero);
cleanups.push(() => heroObserver.disconnect());

let resizeRaf;
on(window, 'resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    scene3d?.resize();
    needsRender = true;
  });
});

// O dente acompanha o cursor; clique ou toque no hero dá uma volta completa nele
if (!reducedMotion) {
  const onPointer = (e) => {
    if (!heroVisible) return;
    scene3d?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  };
  on(window, 'pointermove', onPointer, { passive: true });
  on(hero, 'pointerdown', (e) => {
    if (!scene3d || e.target.closest('a, button')) return;
    gsap.to(scene3d.rig, { spin: `+=${Math.PI * 2}`, duration: 1.6, ease: 'power3.inOut', overwrite: true });
  }, { passive: true });
  on(document.documentElement, 'pointerleave', () => scene3d?.setPointer(0, 0));
}

/* ---------- Header e botão flutuante ---------- */
const header = document.querySelector('.site-header');
const agendar = document.getElementById('agendar');
const onScrollHeader = () => {
  header.classList.toggle('is-scrolled', window.scrollY > 40);
  const r = agendar.getBoundingClientRect();
  waFloat.classList.toggle('is-hidden', window.scrollY < hero.offsetHeight - window.innerHeight * 0.6 || (r.top < window.innerHeight && r.bottom > 0));
};
on(window, 'scroll', onScrollHeader, { passive: true });
onScrollHeader();

/* ---------- Âncoras com Lenis (e assunto pré-selecionado no formulário) ---------- */
const form = document.getElementById('contact-form');
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  on(a, 'click', (e) => {
    if (a.target === '_blank') return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    if (a.dataset.topic) {
      const radio = form.querySelector(`input[name="assunto"][value="${a.dataset.topic}"]`);
      if (radio) radio.checked = true;
    }
    // "Ver tratamentos" no hero pula a animação do dente
    if (lenis) lenis.scrollTo(el, { offset: id === '#topo' ? 0 : -10 });
    else el.scrollIntoView();
    if (id !== '#topo') history.replaceState(null, '', id);
  });
});

/* ---------- Dúvidas: uma resposta aberta por vez ---------- */
const qas = [...document.querySelectorAll('.qa')];
qas.forEach((d) => on(d, 'toggle', () => {
  if (d.open) qas.forEach((o) => { if (o !== d) o.open = false; });
  ScrollTrigger.refresh();
}));

/* ---------- Animações ---------- */
const layers = document.querySelector('.layers');
const layerItems = [...layers.querySelectorAll('.layer')];
const setLayer = (i) => layerItems.forEach((el, k) => el.classList.toggle('is-on', k === i));

if (!reducedMotion) {
  // O momento de abertura: o dente entra girando e as letras sobem da máscara
  if (scene3d) {
    scene3d.rig.intro = 1;
    gsap.to(scene3d.rig, { intro: 0, duration: 2.4, ease: 'power3.out', delay: 0.1 });
  }
  const intro = gsap.timeline({ delay: 0.25 });
  intro
    .from('.hero__title .ch', { yPercent: 110, rotate: 6, duration: 1.1, ease: 'power4.out', stagger: 0.028 })
    .from('.hero__kicker', { opacity: 0, y: 14, duration: 0.8, ease: 'power3.out' }, 0.2)
    .from('.hero__lead, .hero__actions', { opacity: 0, y: 22, duration: 0.9, ease: 'power3.out', stagger: 0.1 }, 0.7)
    .from('.site-header', { opacity: 0, y: -20, duration: 0.8, ease: 'power3.out' }, 0.5)
    .from('.hero__scroll', { opacity: 0, duration: 0.8 }, 1.2);

  // Scroll do hero: o scanner percorre o dente e as legendas trocam
  let shown = -1;
  ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      scene3d?.setScroll(p);
      const active = p > 0.12;
      layers.classList.toggle('is-active', active);
      layers.style.setProperty('--lp', Math.min(1, Math.max(0, (p - 0.12) / 0.8)).toFixed(3));
      const i = p < 0.36 ? 0 : p < 0.66 ? 1 : 2;
      if (i !== shown) { shown = i; setLayer(i); }
    },
  });
  gsap.to('.hero__content', {
    y: -60, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: hero, start: '2% top', end: '11% top', scrub: true },
  });
  gsap.to('.hero__scroll', {
    opacity: 0, ease: 'none',
    scrollTrigger: { trigger: hero, start: '1% top', end: '6% top', scrub: true },
  });

  // Títulos de seção: as linhas entram em sequência, a itálica um pouco depois
  gsap.utils.toArray('.sec-title, .cta__title').forEach((h) => {
    gsap.from(h.querySelectorAll('.ln'), {
      yPercent: 40, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: { trigger: h, start: 'top 86%', once: true },
    });
  });
  gsap.utils.toArray('[data-reveal]:not(.sec-title):not(.cta__title)').forEach((el) => {
    gsap.from(el, {
      y: 24, opacity: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  // Índice de tratamentos: a linha de cima se desenha e o nome entra
  gsap.utils.toArray('.tx').forEach((row) => {
    gsap.from(row.children, {
      y: 26, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06,
      scrollTrigger: { trigger: row, start: 'top 90%', once: true },
    });
  });

  // Etapas da consulta: os números se preenchem em ordem enquanto a seção passa
  const nums = gsap.utils.toArray('.step__n');
  ScrollTrigger.create({
    trigger: '.steps', start: 'top 75%', end: 'bottom 60%', scrub: true,
    onUpdate: (self) => nums.forEach((n, i) => n.classList.toggle('is-on', self.progress >= i / nums.length)),
  });
  gsap.from('.step', {
    y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1,
    scrollTrigger: { trigger: '.steps', start: 'top 85%', once: true },
  });

  gsap.from('.quote', {
    y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.12,
    scrollTrigger: { trigger: '.quotes', start: 'top 85%', once: true },
  });

  // Monograma do retrato com parallax leve
  gsap.fromTo('.portrait__mono', { yPercent: 8 }, {
    yPercent: -8, ease: 'none',
    scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true },
  });
  gsap.to('.cta__orb', {
    yPercent: -25, ease: 'none',
    scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true },
  });
} else {
  setLayer(0);
}

/* ---------- Formulário → WhatsApp (ou e-mail, se configurado) ---------- */
on(form, 'submit', (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const nome = String(fd.get('nome') || '').trim();
  const input = form.elements.nome;
  const note = form.querySelector('.form-note');
  const valid = nome.length > 1;
  input.setAttribute('aria-invalid', String(!valid));
  if (!valid) {
    input.focus();
    note.textContent = 'Escreva seu nome para continuar.';
    return;
  }
  const lines = [
    `Olá! Meu nome é ${nome} e gostaria de agendar uma avaliação.`,
    `Assunto: ${fd.get('assunto')}`,
    `Melhor período: ${fd.get('periodo')}`,
  ];
  const msg = String(fd.get('mensagem') || '').trim();
  if (msg) lines.push(msg);
  const text = lines.join('\n');

  if (hasWhats) {
    window.open(waLink(text), '_blank', 'noopener');
    note.textContent = 'Abrimos o WhatsApp em uma nova aba. É só enviar.';
    return;
  }
  if (hasEmail) {
    window.location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(`Agendamento: ${fd.get('assunto')}`)}&body=${encodeURIComponent(text)}`;
    note.textContent = 'Abrimos o seu e-mail com a mensagem pronta.';
    return;
  }
  note.textContent = 'Este é um modelo de demonstração: o contato da clínica ainda não foi configurado.';
});

document.getElementById('year').textContent = new Date().getFullYear();

/* ---------- Limpeza ao sair da página ---------- */
function destroy() {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.killTweensOf('*');
  lenis?.destroy();
  cleanups.forEach((fn) => fn());
  scene3d?.dispose();
  scene3d = null;
}
on(window, 'pagehide', (e) => { if (!e.persisted) destroy(); });

window.__esmalte = { destroy };
