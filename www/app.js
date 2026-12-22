// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();

// 막힌 곳 찾기. 글자를 먼저 보여준 뒤에 3D를 불러오고, 문제가 생기면 사진으로 바꾼다.
(function () {
  // 막힌 단원 하나마다, 그 단원을 받치는 단원 세 개를 바로 아래 칸부터 적는다.
  var UNITS = {
    '중1': [['소인수분해', [['약수와 배수', '초5'], ['자연수의 나눗셈', '초4'], ['곱셈구구', '초2']]], ['일차방정식', [['문자와 식', '중1'], ['정수와 유리수', '중1'], ['분수의 나눗셈', '초6']]], ['정비례와 반비례', [['좌표평면', '중1'], ['비례식', '초6'], ['비와 비율', '초6']]]],
    '중2': [['연립방정식', [['일차방정식', '중1'], ['문자와 식', '중1'], ['정수와 유리수', '중1']]], ['일차함수', [['정비례와 반비례', '중1'], ['일차방정식', '중1'], ['비와 비율', '초6']]], ['도형의 닮음', [['삼각형의 합동', '중1'], ['비례식', '초6'], ['비와 비율', '초6']]]],
    '중3': [['인수분해', [['다항식의 계산', '중2'], ['문자와 식', '중1'], ['소인수분해', '중1']]], ['이차함수', [['이차방정식', '중3'], ['인수분해', '중3'], ['일차함수', '중2']]], ['삼각비', [['피타고라스 정리', '중2'], ['도형의 닮음', '중2'], ['비와 비율', '초6']]]]
  };
  var CHALK = { '소인수분해': '12 = 2² × 3', '약수와 배수': '12 = 3 × 4', '자연수의 나눗셈': '84 ÷ 7 = 12', '곱셈구구': '7 × 8 = 56', '일차방정식': '2x + 3 = 11', '문자와 식': '3a + 2a = 5a', '정수와 유리수': '(-3) + 5 = 2', '분수의 나눗셈': '¾ ÷ ½ = 1½', '정비례와 반비례': 'y = 2x', '좌표평면': 'P(3, 2)', '비례식': '2 : 3 = 4 : 6', '비와 비율': '3 : 4 = ¾', '연립방정식': 'x + y = 5', '일차함수': 'y = ax + b', '도형의 닮음': '△ABC ∽ △DEF', '삼각형의 합동': '△ABC ≡ △DEF', '인수분해': '(x + 2)(x + 3)', '다항식의 계산': '2x(x + 3)', '이차함수': 'y = ax²', '이차방정식': 'x² = 9', '삼각비': 'sin 30° = ½', '피타고라스 정리': 'a² + b² = c²' };   // 교실 칠판에 적히는 식
  var GRADES = Object.keys(UNITS), root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var canvas = $('cv'), form = $('form'), message = form.elements.message, scene = null, g = 1, u = 1, weak = 1, lit = false, filled = '';   // weak 가 3이면 "잘 모르겠어요"
  function draw() {
    var list = UNITS[GRADES[g]], unit = list[u], under = unit[1], at = under[weak];
    [['grade', GRADES, g], ['unit', list.map(function (x) { return x[0]; }), u], ['weak', under.map(function (x) { return x[0]; }).concat('잘 모르겠어요'), weak]].forEach(function (x) {
      var box = $(x[0]), k = x[0]; while (box.children.length < x[1].length) add(box, k, box.children.length);
      x[1].forEach(function (t, i) { box.children[i].textContent = t; box.children[i].setAttribute('aria-pressed', String(i === x[2])); });
    });
    $('go').textContent = at ? at[0] : '40분 시험'; if (at) { var s = document.createElement('small'); s.textContent = at[1]; $('go').append(' ', s); }
    $('why').textContent = at ? unit[0] + '까지 ' + (weak + 1) + '층 올라갑니다.' : '어느 층이 꺼졌는지 먼저 찾습니다.';
    lit = false; $('light').textContent = '불 켜 보기'; $('light').disabled = !at;
    if (scene) scene.set(under.slice().reverse().concat([[unit[0], GRADES[g]]]), at ? 2 - weak : -1);
  }
  function add(box, k, i) { var b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', function () { if (k === 'grade') { g = i; u = 1; weak = 1; } else if (k === 'unit') { u = i; weak = 1; } else weak = i; draw(); }); box.appendChild(b); }
  $('light').addEventListener('click', function () { lit = !lit; scene.relight(lit); $('light').textContent = lit ? '불 끄기' : '불 켜 보기'; });
  $('book').addEventListener('click', function () {
    var unit = UNITS[GRADES[g]][u], text = '막힌 단원: ' + unit[0] + '\n자신 없는 단원: ' + (unit[1][weak] ? unit[1][weak].join(', ') : '잘 모르겠음') + '\n올 수 있는 때: ';
    if (!message.value || message.value === filled) { message.value = filled = text; form.elements.kind.value = GRADES[g]; message.dispatchEvent(new Event('input', { bubbles: true })); }
    $('ask').scrollIntoView();
  });
  // 미리 채운 글에 올 수 있는 때를 적지 않으면 보내지 않는다.
  function check() { message.setCustomValidity(/올 수 있는 때:\s*$/.test(message.value) ? '올 수 있는 때를 적어 주세요.' : ''); }
  message.addEventListener('input', check); form.addEventListener('reset', function () { setTimeout(check); });
  document.querySelectorAll('.find [hidden]').forEach(function (f) { f.hidden = false; }); draw();   // 고르는 칸은 3D가 없어도 쓸 수 있다.
  function flat() { scene = null; $('light').hidden = true; root.classList.remove('d3'); }
  if (!root.classList.contains('d3')) return;
  function load() {
    var words = JSON.stringify(UNITS).replace(/[^가-힣]/g, '') + '한걸음수학원들어가는문골목분식', font = document.fonts ? Promise.race([Promise.all([document.fonts.load('40px "Bagel Fat One"', words), document.fonts.load('650 40px "Pretendard Variable"', '초중123456')]).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { return all[0].start(canvas, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, onLost: flat, sign: '한걸음수학', chalk: CHALK }); }).then(function (s) { scene = s; draw(); canvas.classList.add('on'); $('light').hidden = false; }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 가격과 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  function drawMenu(items) {
    var box = document.getElementById('ct'), groups = {}; box.textContent = '';
    items.forEach(function (item) {
      var name = item.group || '수업', list = groups['$' + name];
      if (!list) { var one = add(box, 'article'); add(one, 'h3', name); list = groups['$' + name] = add(one, 'ul'); }
      var li = add(list, 'li'), price = item.soldout ? '자리가 찼습니다' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price;
      add(li, 'b', item.name); add(li, 'span', item.text, 'd'); add(li, 'span', price, 'p');
    });
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
