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
  // 단원마다 한 문제: [문제, 보기 세 개, 맞는 보기 번호(0부터), 짧은 풀이, 칠판에 적을 글(문제와 다를 때만)]
  var QUIZ = {
    '곱셈구구': ['7 × 8은 얼마인가요?', ['54', '56', '63'], 1, '7을 여덟 번 더하면 56입니다.', '7 × 8 = ?'],
    '자연수의 나눗셈': ['84 ÷ 7은 얼마인가요?', ['12', '11', '14'], 0, '7 × 12 = 84입니다.', '84 ÷ 7 = ?'],
    '약수와 배수': ['12의 약수가 아닌 수는 무엇인가요?', ['4', '6', '8'], 2, '12는 8로 나누어떨어지지 않습니다.', '12의 약수'],
    '소인수분해': ['18을 소인수분해하면 무엇인가요?', ['2 × 9', '2 × 3²', '2² × 3'], 1, '9는 소수가 아니라서 3 × 3으로 더 나눕니다.', '18 = ?'],
    '정수와 유리수': ['(−3) + 5는 얼마인가요?', ['−8', '8', '2'], 2, '−3에서 오른쪽으로 5만큼 가면 2입니다.', '(−3) + 5 = ?'],
    '문자와 식': ['3a + 2a를 간단히 하면 무엇인가요?', ['5a', '6a', '5a²'], 0, 'a가 세 개와 두 개, 모두 다섯 개입니다.', '3a + 2a = ?'],
    '분수의 나눗셈': ['3/4 ÷ 1/2은 얼마인가요?', ['3/8', '3/2', '2/3'], 1, '1/2로 나누는 것은 2를 곱하는 것과 같습니다.', '3/4 ÷ 1/2 = ?'],
    '일차방정식': ['2x + 3 = 11이면 x는 얼마인가요?', ['4', '7', '5'], 0, '3을 빼면 2x = 8, 2로 나누면 x = 4입니다.', '2x + 3 = 11'],
    '비와 비율': ['비 3 : 4의 비율은 얼마인가요?', ['4/3', '3/7', '3/4'], 2, '기준이 되는 뒤의 수로 앞의 수를 나눕니다.', '3 : 4 = ?'],
    '비례식': ['2 : 3 = 4 : □에서 □는 얼마인가요?', ['5', '6', '8'], 1, '앞이 두 배가 되었으니 뒤도 두 배입니다.', '2 : 3 = 4 : □'],
    '좌표평면': ['점 (3, −2)는 어느 사분면에 있나요?', ['제2사분면', '제3사분면', '제4사분면'], 2, 'x는 양수, y는 음수이니 오른쪽 아래입니다.', '(3, −2)'],
    '정비례와 반비례': ['y = 2x에서 x가 3이면 y는 얼마인가요?', ['5', '6', '9'], 1, 'x 자리에 3을 넣으면 2 × 3 = 6입니다.', 'y = 2x'],
    '일차함수': ['y = 2x + 1의 기울기는 얼마인가요?', ['2', '1', '3'], 0, 'x 앞에 곱해진 수가 기울기입니다.', 'y = 2x + 1'],
    '삼각형의 합동': ['세 각의 크기가 각각 같은 두 삼각형은 어떤가요?', ['항상 합동이다', '합동이 아닐 수 있다', '넓이가 항상 같다'], 1, '모양은 같아도 크기가 다를 수 있습니다.', '△ABC ≡ △DEF ?'],
    '도형의 닮음': ['닮음비가 1 : 2이면 3cm인 변은 몇 cm가 되나요?', ['4cm', '5cm', '6cm'], 2, '대응하는 변의 길이는 모두 두 배입니다.', '1 : 2 = 3 : ?'],
    '다항식의 계산': ['2x(x + 3)을 풀면 무엇인가요?', ['2x² + 6x', '2x² + 3', '2x + 6x'], 0, '2x를 x와 3에 모두 곱합니다.', '2x(x + 3) = ?'],
    '인수분해': ['x² + 5x + 6을 인수분해하면 무엇인가요?', ['(x + 1)(x + 6)', '(x + 2)(x + 3)', '(x + 1)(x + 5)'], 1, '더해서 5, 곱해서 6이 되는 두 수는 2와 3입니다.', 'x² + 5x + 6'],
    '이차방정식': ['x² = 9의 해를 모두 고르면 무엇인가요?', ['3', '3과 −3', '9와 −9'], 1, '−3도 제곱하면 9입니다.', 'x² = 9'],
    '피타고라스 정리': ['직각을 낀 두 변이 3과 4이면 빗변은 얼마인가요?', ['5', '6', '7'], 0, '9 + 16 = 25이고, 25는 5의 제곱입니다.', '3² + 4² = ?²']
  };
  var GRADES = Object.keys(UNITS), root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var canvas = $('cv'), form = $('form'), message = form.elements.message, scene = null, g = 1, u = 1, weak = 1, solved = false, filled = '', quiz = null;   // weak 가 3이면 모름, 4면 아래 세 단원을 모두 맞힘
  function draw() {
    var list = UNITS[GRADES[g]], unit = list[u], under = unit[1], at = weak === 4 ? [unit[0], GRADES[g]] : under[weak];
    [['grade', GRADES, g], ['unit', list.map(function (x) { return x[0]; }), u], ['weak', under.map(function (x) { return x[0]; }).concat('문제로 찾아보기'), weak]].forEach(function (x) {
      var box = $(x[0]), k = x[0]; while (box.children.length < x[1].length) add(box, k, box.children.length);
      x[1].forEach(function (t, i) { box.children[i].textContent = t; box.children[i].setAttribute('aria-pressed', String(i === x[2])); });
    });
    $('go').textContent = at ? at[0] : '40분 시험'; if (at) { var s = document.createElement('small'); s.textContent = at[1]; $('go').append(' ', s); }
    $('why').textContent = weak === 4 ? '아래 세 문제를 맞혔습니다.' : at ? unit[0] + '까지 ' + (weak + 1) + '층 올라갑니다.' : '어느 층이 꺼졌는지 먼저 찾습니다.';
    if (scene) scene.set(under.slice().reverse().concat([[unit[0], GRADES[g]]]), weak === 4 ? 3 : at ? 2 - weak : -1);
  }
  function add(box, k, i) { var b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', function () { if (k === 'grade') { g = i; u = 1; weak = 1; } else if (k === 'unit') { u = i; weak = 1; } else if (i === 3) { ask(0); return; } else weak = i; solved = false; draw(); }); box.appendChild(b); }
  // 아래층부터 한 문제씩 푼다. 틀린 층이 시작할 단원이다. 3D가 없어도 풀 수 있다.
  function ask(floor) { quiz = { floor: floor, done: [null, null, null, null] }; $('pick').classList.add('on'); $('quiz').hidden = false; show(); if (innerWidth < 861) $('quiz').scrollIntoView({ block: 'end' }); }
  function show() {
    var unit = UNITS[GRADES[g]][u][1][2 - quiz.floor], q = QUIZ[unit[0]], box = $('qa'); quiz.q = q; box.textContent = '';
    $('qn').textContent = (quiz.floor + 2) + '층 교실, ' + unit[0] + ' ' + unit[1]; $('qt').textContent = q[0]; $('qr').textContent = ''; $('qnext').hidden = true;
    q[1].concat('모르겠어요').forEach(function (t, i) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', function () { answer(i); }); box.appendChild(b); });
    if (scene) scene.quiz(quiz.floor, quiz.done, q[4]); $('qt').focus({ preventScroll: true });
  }
  function answer(i) {
    var q = quiz.q, right = i === q[2], f = quiz.floor; quiz.done[f] = right;
    [].forEach.call($('qa').children, function (b, k) { b.disabled = true; if (k === q[2]) b.className = 'ok'; else if (k === i) b.className = 'no'; });
    $('qr').textContent = (right ? '맞았습니다. ' : '답은 ' + q[1][q[2]] + '입니다. ') + q[3] + (right && f < 2 ? '' : ' 한 문제로 짐작한 것이라 학원 시험에서 다시 봅니다.'); $('qnext').textContent = right && f < 2 ? '위층으로' : '결과 보기'; $('qnext').hidden = false; $('qnext').focus({ preventScroll: true });
    if (scene) scene.quiz(f, quiz.done);
  }
  function leave(to) { quiz = null; weak = to; solved = to !== 3; $('quiz').hidden = true; $('pick').classList.remove('on'); draw(); }
  $('qnext').addEventListener('click', function () { var f = quiz.floor; if (!quiz.done[f]) leave(2 - f); else if (f === 2) leave(4); else { quiz.floor++; show(); return; } $('book').focus({ preventScroll: true }); });
  $('qend').addEventListener('click', function () { leave(3); $('weak').lastChild.focus({ preventScroll: true }); });
  $('book').addEventListener('click', function () {
    var unit = UNITS[GRADES[g]][u], text = '막힌 단원: ' + unit[0] + '\n자신 없는 단원: ' + (weak === 4 ? '없음' : unit[1][weak] ? unit[1][weak].join(', ') : '잘 모르겠음') + (solved ? ' (문제를 풀어 봄)' : '') + '\n올 수 있는 때: ';
    if (!message.value || message.value === filled) { message.value = filled = text; form.elements.kind.value = GRADES[g]; message.dispatchEvent(new Event('input', { bubbles: true })); }
    $('ask').scrollIntoView();
  });
  // 미리 채운 글에 올 수 있는 때를 적지 않으면 보내지 않는다.
  function check() { message.setCustomValidity(/올 수 있는 때:\s*$/.test(message.value) ? '올 수 있는 때를 적어 주세요.' : ''); }
  message.addEventListener('input', check); form.addEventListener('reset', function () { setTimeout(check); });
  document.querySelectorAll('.pick>fieldset,#res').forEach(function (f) { f.hidden = false; }); draw();   // 고르는 칸은 3D가 없어도 쓸 수 있다.
  function flat() { scene = null; root.classList.remove('d3'); }
  if (!root.classList.contains('d3')) return;
  function load() {
    var words = JSON.stringify(UNITS).replace(/[^가-힣]/g, '') + '한걸음수학원들어가는문골목분식', font = document.fonts ? Promise.race([Promise.all([document.fonts.load('40px "Bagel Fat One"', words), document.fonts.load('650 40px "Pretendard Variable"', '초중123456')]).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { return all[0].start(canvas, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, onLost: flat, onFloor: function (f) { if (!quiz) ask(Math.min(f, 2)); }, sign: '한걸음수학', chalk: CHALK }); }).then(function (s) { scene = s; draw(); canvas.classList.add('on'); }).catch(flat);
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
