/* Almeida Interiores: ajudas de experiência para os formulários de orçamento.
   Usado pela página inicial e pela página de clínicas e escritórios.
   - formatPhone: aceita o WhatsApp digitado de qualquer jeito (com +55, espaço, traço)
   - parseArea:   aceita a metragem como 42, 42m, 42 m², 42,5 ou 1.200
   - steps:       divide o formulário em etapas com barra de progresso
   - sending:     mostra o que está acontecendo durante o envio
   - sendLead:    envia o pedido por e-mail (Web3Forms) */
(function () {
  'use strict';

  function formatPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2); // +55 do Brasil
    if (d.length > 11 && d.charAt(0) === '0') d = d.slice(1);    // 0 antes do DDD
    d = d.slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  function parseArea(v) {
    var s = String(v || '').toLowerCase().replace(/m²|m2|metros?|mt?s?/g, '').replace(/\s+/g, '');
    s = s.replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, ''); // 1.200 ou 1.200,5
    s = s.replace(',', '.');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function formatArea(n) {
    return (Math.round(n * 10) / 10).toString().replace('.', ',');
  }

  /* Etapas. Cada etapa é um <div class="form-step" data-title="...">.
     opts.validate(stepEl) devolve o primeiro campo inválido da etapa, ou null. */
  function steps(form, opts) {
    var list = Array.prototype.slice.call(form.querySelectorAll('.form-step'));
    var total = list.length;
    var bar = form.querySelector('.form-progress-bar span');
    var num = form.querySelector('.fp-num');
    var name = form.querySelector('.fp-name');
    var cur = 1;
    form.classList.add('stepped');

    function show(n, focus) {
      cur = Math.max(1, Math.min(total, n));
      list.forEach(function (s, i) {
        var on = i + 1 === cur;
        s.classList.toggle('active', on);
        s.hidden = !on;
      });
      form.setAttribute('data-step', String(cur));
      form.classList.toggle('on-last-step', cur === total);
      if (bar) bar.style.width = Math.round(cur / total * 100) + '%';
      if (num) num.textContent = String(cur);
      if (name) name.textContent = list[cur - 1].getAttribute('data-title') || '';
      if (focus) {
        var top = form.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.6) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var first = list[cur - 1].querySelector('input:not([type=hidden]):not([disabled]), select, textarea');
        if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
      }
    }

    function next() {
      var bad = opts.validate(list[cur - 1]);
      if (bad) { bad.focus(); return false; }
      show(cur + 1, true);
      return true;
    }

    form.querySelectorAll('.step-next').forEach(function (b) { b.addEventListener('click', next); });
    form.querySelectorAll('.step-back').forEach(function (b) {
      b.addEventListener('click', function () { show(cur - 1, true); });
    });
    show(1, false);

    return {
      current: function () { return cur; },
      isLast: function () { return cur === total; },
      next: next,
      reveal: function (el) { // abre a etapa onde está um campo (para mostrar um erro)
        for (var i = 0; i < list.length; i++) if (list[i].contains(el)) { show(i + 1, false); return; }
      },
      reset: function () { show(1, false); }
    };
  }

  /* Texto do botão durante o envio: mostra as etapas reais, sem prometer nada */
  function sending(labelEl) {
    var msgs = ['Enviando seus dados…', 'Registrando sua solicitação…', 'Quase pronto…'];
    var i = 0;
    labelEl.textContent = msgs[0];
    var t = setInterval(function () {
      if (i < msgs.length - 1) labelEl.textContent = msgs[++i];
    }, 1400);
    return function stop() { clearInterval(t); };
  }

  /* Envio do pedido por e-mail (Web3Forms). A chave de acesso é pública por natureza:
     ela só permite enviar para o e-mail cadastrado na conta da Almeida. */
  var WEB3FORMS_KEY = '94f1f355-c2f8-4253-9d91-f3bd77c7cd89';
  function sendLead(fields, botcheck) {
    // FormData = requisição "simples": sem pré-verificação de CORS, uma ida e volta só
    var body = new FormData();
    body.append('access_key', WEB3FORMS_KEY);
    body.append('from_name', 'Site Almeida Interiores');
    if (botcheck) body.append('botcheck', 'on'); // campo anti-spam marcado = robô
    Object.keys(fields).forEach(function (k) { if (fields[k] !== undefined && fields[k] !== '') body.append(k, fields[k]); });
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
    return fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Accept': 'application/json' },
      body: body,
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (timer) clearTimeout(timer);
        if (!res.ok || j.success !== true) throw new Error('Web3Forms recusou o envio (HTTP ' + res.status + (j.message ? ': ' + j.message : '') + ')');
      });
    }, function (err) { if (timer) clearTimeout(timer); throw err; });
  }

  window.AlmeidaUX = { formatPhone: formatPhone, parseArea: parseArea, formatArea: formatArea, steps: steps, sending: sending, sendLead: sendLead };
})();
