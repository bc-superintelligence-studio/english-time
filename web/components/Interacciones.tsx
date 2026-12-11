'use client';

import { useEffect } from 'react';

/* Toda la vida de la página: entradas al hacer scroll, el día que cambia de color,
   la barra fija de WhatsApp, el mapa, el aviso de Juniors y la sección de niños. Es la misma lógica de la landing original;
   trabaja sobre el HTML que ya pintó el servidor y no renderiza nada. */
export default function Interacciones() {
  useEffect(() => {
    const limpiar: Array<() => void> = [];
    const escuchar = (el: EventTarget, tipo: string, fn: EventListener, opciones?: AddEventListenerOptions) => {
      el.addEventListener(tipo, fn, opciones);
      limpiar.push(() => el.removeEventListener(tipo, fn, opciones));
    };
    const temporizadores: number[] = [];
    const despues = (fn: () => void, ms: number) => { temporizadores.push(window.setTimeout(fn, ms)); };

    const movimiento = document.documentElement.classList.contains('anim');
    const dos = (n: number) => (n < 10 ? '0' : '') + n;
    const todos = <T extends Element = HTMLElement>(sel: string, raiz: ParentNode = document) => Array.from(raiz.querySelectorAll<T>(sel));

    /* 1. Entradas al hacer scroll: cada bloque se marca una sola vez cuando aparece. */
    const revelables = todos('.revelar, .aparece, .escena, .versus-fila, .pasos, .plan, .objetivo, .modalidad, .cierre, .juniors-logo, .jt, .mision, .nivel, .carpeta, .oferta-junior, .regla');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('visto');
          io.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      revelables.forEach((el) => io.observe(el));
      limpiar.push(() => io.disconnect());
    } else {
      revelables.forEach((el) => el.classList.add('visto'));
    }

    /* 2. Un día en inglés: cada escena cambia el color de la sección y mueve los relojes a su hora. */
    const dia = document.getElementById('dia');
    let revisarDia = () => {};
    if (dia) {
      const escenas = todos('.escena', dia);
      const ahora = escenas[escenas.length - 1];
      const miniHora = dia.querySelector('.mini-hora') as HTMLElement;
      const miniPasos = todos('.mini-pasos i', dia);
      let activa: HTMLElement | null = null;
      let minActual = 420, girado = 0;
      const etiqueta = (min: number) => { const h = Math.floor(min / 60) % 24; return (h % 12 || 12) + ':' + dos(min % 60) + ' ' + (h < 12 ? 'a.m.' : 'p.m.'); };
      // Las manecillas giran por el camino más corto (hasta 6 horas hacia adelante o hacia atrás).
      const mover = (min: number) => {
        let d = ((min - minActual) % 720 + 720) % 720;
        if (d > 360) d -= 720;
        girado += d; minActual = min;
        todos<SVGElement>('.mano-h', dia).forEach((x) => { x.style.transform = 'rotate(' + (210 + girado * 0.5) + 'deg)'; });
        todos<SVGElement>('.mano-m', dia).forEach((x) => { x.style.transform = 'rotate(' + (girado * 6) + 'deg)'; });
      };
      // La última escena es la hora real de quien visita: saludo y colores según el momento del día.
      const momentoDe = (h: number) => (h < 5 || h >= 19 ? 'noche' : h < 10 ? 'manana' : h < 14 ? 'mediodia' : h < 17 ? 'tarde' : 'atardecer');
      const saludoDe = (h: number) => (h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches');
      const pintarAhora = () => {
        const d = new Date(), h = d.getHours(), m = d.getMinutes(), min = h * 60 + m;
        (document.getElementById('previa-ahora') as HTMLElement).textContent = saludoDe(h) + '. ' + ((h % 12 || 12) === 1 ? 'Ahora mismo es la' : 'Ahora mismo son las');
        (document.getElementById('hora-ahora') as HTMLElement).innerHTML = (h % 12 || 12) + ':' + dos(m) + '<small>' + (h < 12 ? 'a.m.' : 'p.m.') + '</small>';
        ahora.dataset.min = String(min);
        ahora.dataset.momento = momentoDe(h);
        if (activa === ahora) { mover(min); miniHora.textContent = etiqueta(min); dia.dataset.momento = ahora.dataset.momento; }
      };
      pintarAhora();
      const relojAhora = window.setInterval(pintarAhora, 30000);
      limpiar.push(() => window.clearInterval(relojAhora));
      revisarDia = () => {
        const mitad = innerHeight / 2;
        let nueva: HTMLElement | null = null;
        for (const e of escenas) {
          const r = e.getBoundingClientRect();
          if (r.top <= mitad && r.bottom > mitad) { nueva = e; break; }
        }
        if (!nueva) nueva = escenas[0].getBoundingClientRect().top > mitad ? escenas[0] : ahora;
        if (nueva === activa) return;
        activa = nueva;
        const idx = escenas.indexOf(nueva);
        dia.dataset.momento = nueva.dataset.momento;
        mover(Number(nueva.dataset.min));
        miniHora.textContent = etiqueta(Number(nueva.dataset.min));
        miniPasos.forEach((p, i) => p.classList.toggle('on', i <= idx));
      };
    }

    /* Hora local de cada país del mapa. */
    const zonas = todos('[data-zona]');
    const pintarZonas = () => {
      const fecha = new Date();
      zonas.forEach((z) => {
        try {
          const p = new Intl.DateTimeFormat('en-US', { timeZone: z.dataset.zona, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(fecha);
          const v = (t: string) => p.find((x) => x.type === t)?.value ?? '';
          z.textContent = v('hour') + ':' + v('minute') + ' ' + (v('dayPeriod').toUpperCase() === 'AM' ? 'a.m.' : 'p.m.');
        } catch { /* zona horaria no soportada: se queda sin hora */ }
      });
    };
    if (zonas.length) {
      pintarZonas();
      const relojZonas = window.setInterval(pintarZonas, 30000);
      limpiar.push(() => window.clearInterval(relojZonas));
    }

    /* 3. Barra fija de WhatsApp: aparece cuando el primer botón de la página ([data-fija-desde]) sale de la pantalla
       y se esconde al llegar al cierre ([data-fija-hasta]). En la página de Juniors es la versión de niños. */
    const fija = document.getElementById('fija');
    const desde = document.querySelector('[data-fija-desde]');
    const hasta = document.querySelector('[data-fija-hasta]');
    let fijaVisible = false;
    const revisarFija = () => {
      if (!fija || !desde) return;
      const ver = desde.getBoundingClientRect().bottom < 0 && (!hasta || hasta.getBoundingClientRect().top > innerHeight * 0.55);
      if (ver === fijaVisible) return;
      fijaVisible = ver;
      fija.classList.toggle('visible', ver);
      fija.setAttribute('aria-hidden', String(!ver));
      if (ver) fija.removeAttribute('inert'); else fija.setAttribute('inert', '');
    };

    let pendiente = false, cuadro = 0;
    const alScroll = () => { pendiente = false; revisarDia(); revisarFija(); };
    const pedir = () => { if (!pendiente) { pendiente = true; cuadro = requestAnimationFrame(alScroll); } };
    escuchar(window, 'scroll', pedir, { passive: true });
    escuchar(window, 'resize', pedir);
    escuchar(window, 'load', pedir);
    limpiar.push(() => cancelAnimationFrame(cuadro));
    alScroll();

    /* 4. Aviso de Juniors: cambia de mensaje cada dos segundos y su anillo gira más rápido al pasar el mouse. */
    const avisos = todos('[data-rota]');
    if (movimiento) {
      let k = 0;
      const cambiarMensaje = window.setInterval(() => {
        if (document.hidden) return;
        k++;
        avisos.forEach((s) => {
          const mensajes = todos('.aviso-msj', s), n = mensajes.length;
          mensajes.forEach((o, i) => { o.classList.toggle('on', i === k % n); o.classList.toggle('sale', i === (k - 1) % n); });
        });
      }, 2000);
      limpiar.push(() => window.clearInterval(cambiarMensaje));
      avisos.forEach((s) => {
        const giro = s.querySelector('.aviso-anillo');
        const velocidad = (v: number) => giro?.getAnimations().forEach((a) => a.updatePlaybackRate(v));
        escuchar(s, 'pointerenter', () => velocidad(5));
        escuchar(s, 'pointerleave', () => velocidad(1));
      });
    }

    /* 5. Mapa: un punto de luz sale de Colombia hacia cada país, y después vuelve a salir de vez en cuando. */
    const mapa = document.getElementById('mapa');
    if (mapa) {
      const grupos = todos<SVGGElement>('.mapa-destino', mapa);
      const rutas = grupos.map((g) => g.querySelector('.mapa-ruta') as SVGPathElement);
      const puntos = grupos.map((g) => g.querySelector('.mapa-punto') as SVGGElement);
      const chips = todos<HTMLButtonElement>('.mapa-chip[data-i]');
      const largos = rutas.map((r) => r.getTotalLength());
      const vuelos: number[] = [];
      const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      let escala = 1;
      const medir = () => { escala = Math.min(2.6, Math.max(1, 900 / (mapa.clientWidth || 900))); };
      medir();
      escuchar(window, 'resize', medir);
      limpiar.push(() => vuelos.forEach((v) => cancelAnimationFrame(v)));

      const llegar = (i: number) => {
        const g = grupos[i];
        g.classList.add('llego');
        g.classList.remove('pulso'); void g.getBoundingClientRect(); g.classList.add('pulso');
      };
      const volar = (i: number, ms: number, dibujar: boolean) => {
        const ruta = rutas[i], punto = puntos[i], largo = largos[i], g = grupos[i];
        cancelAnimationFrame(vuelos[i]);
        g.classList.add('volando');
        const t0 = performance.now();
        const paso = (ahoraMs: number) => {
          const t = Math.min(1, (ahoraMs - t0) / ms), e = suave(t), l = e * largo;
          const p = ruta.getPointAtLength(l);
          punto.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${escala.toFixed(2)})`);
          if (dibujar) ruta.style.strokeDashoffset = String(largo * (1 - e));
          if (t < 1) { vuelos[i] = requestAnimationFrame(paso); return; }
          g.classList.remove('volando');
          llegar(i);
        };
        vuelos[i] = requestAnimationFrame(paso);
      };

      let armado = !movimiento, enVistaMapa = false, foco = -1;
      if (!movimiento) grupos.forEach((g) => g.classList.add('llego'));
      const despegar = () => {
        rutas.forEach((r, i) => { r.style.strokeDasharray = largos[i] + ' ' + largos[i]; r.style.strokeDashoffset = String(largos[i]); });
        mapa.classList.add('armado');
        grupos.forEach((_, i) => despues(() => volar(i, 1400 + largos[i] * 1.1, true), 300 + i * 280));
        // Después de la primera salida, cada pocos segundos sale otro punto por una ruta ya trazada.
        let siguiente = 0;
        despues(() => {
          const bucle = window.setInterval(() => {
            if (document.hidden || !enVistaMapa || foco >= 0) return;
            const i = siguiente++ % grupos.length;
            volar(i, 1600 + largos[i] * 1.6, false);
          }, 1900);
          limpiar.push(() => window.clearInterval(bucle));
        }, 300 + grupos.length * 280 + 2600);
      };
      if ('IntersectionObserver' in window) {
        const vistaMapa = new IntersectionObserver((es) => {
          enVistaMapa = es[0].isIntersecting;
          mapa.classList.toggle('en-vista', enVistaMapa);
          if (enVistaMapa && !armado) { armado = true; despegar(); }
        }, { threshold: 0.3 });
        vistaMapa.observe(mapa);
        limpiar.push(() => vistaMapa.disconnect());
      } else if (!armado) { armado = true; despegar(); }

      // Al pasar por (o tocar) un país de la lista, su ruta se destaca y sale un punto hacia allá.
      const enfocar = (i: number) => {
        foco = i;
        mapa.classList.toggle('con-foco', i >= 0);
        grupos.forEach((g, j) => g.classList.toggle('foco', j === i));
        chips.forEach((c, j) => c.classList.toggle('foco', j === i));
        if (i >= 0 && mapa.classList.contains('armado') && movimiento) volar(i, 1500 + largos[i] * 1.2, false);
      };
      let soltarFoco = 0;
      chips.forEach((c) => {
        const i = Number(c.dataset.i);
        escuchar(c, 'pointerenter', ((e: PointerEvent) => { if (e.pointerType === 'mouse') enfocar(i); }) as EventListener);
        escuchar(c, 'pointerleave', ((e: PointerEvent) => { if (e.pointerType === 'mouse') enfocar(-1); }) as EventListener);
        escuchar(c, 'focus', () => enfocar(i));
        escuchar(c, 'blur', () => enfocar(-1));
        escuchar(c, 'click', () => {
          enfocar(i);
          window.clearTimeout(soltarFoco);
          soltarFoco = window.setTimeout(() => { if (document.activeElement !== c) enfocar(-1); }, 2600);
        });
      });
      limpiar.push(() => window.clearTimeout(soltarFoco));
    }

    /* 6. English Time Juniors: las letras del título giran al tocarlas, las figuras flotan solo
       mientras la sección se ve, y la pregunta de "30 segundos en inglés" señala el grupo del niño. */
    const juniors = document.getElementById('juniors');
    if (juniors) {
      if ('IntersectionObserver' in window) {
        const vistaJuniors = new IntersectionObserver((es) => { juniors.classList.toggle('en-vista', es[0].isIntersecting); }, { threshold: 0.05 });
        vistaJuniors.observe(juniors);
        limpiar.push(() => vistaJuniors.disconnect());
      }
      if (movimiento) {
        const girar = (e: Event) => {
          const g = (e.target as Element).closest('.jt-l')?.querySelector('.jt-g');
          if (!g || g.classList.contains('gira')) return;
          g.classList.add('gira');
          g.addEventListener('animationend', () => g.classList.remove('gira'), { once: true });
        };
        const titulo = juniors.querySelector('.jt');
        if (titulo) { escuchar(titulo, 'pointerover', girar); escuchar(titulo, 'pointerdown', girar); }
      }
      const opciones = todos<HTMLButtonElement>('.nivel-opcion', juniors);
      const niveles = todos('.nivel', juniors);
      const lista = juniors.querySelector('.niveles-lista') as HTMLElement | null;
      opciones.forEach((b) => {
        escuchar(b, 'click', () => {
          const id = b.dataset.nivel;
          opciones.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
          niveles.forEach((n) => n.classList.toggle('elegido', n.id === 'nivel-' + id));
          lista?.classList.add('con-eleccion');
          const elegido = document.getElementById('nivel-' + id);
          // Si la tarjeta no se ve, se lleva a la vista: de lado dentro de la fila (celular) y, si hace falta, hacia abajo.
          // (Sin scrollIntoView, que en el celular también corría la página de lado.)
          if (elegido && lista) {
            const comportamiento: ScrollBehavior = movimiento ? 'smooth' : 'auto';
            if (lista.scrollWidth > lista.clientWidth) {
              const izquierda = lista.scrollLeft + elegido.getBoundingClientRect().left - lista.getBoundingClientRect().left - 16;
              lista.scrollTo({ left: izquierda, behavior: comportamiento });
            }
            const r = elegido.getBoundingClientRect();
            if (r.top < 0 || r.bottom > innerHeight) window.scrollBy({ top: r.top - Math.max(16, (innerHeight - r.height) / 2), behavior: comportamiento });
          }
        });
      });
    }

    return () => {
      temporizadores.forEach((t) => window.clearTimeout(t));
      limpiar.forEach((fn) => fn());
    };
  }, []);

  return null;
}
