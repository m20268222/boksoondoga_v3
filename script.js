/* ============================================================
   복순도가 v7 — 내비게이션 · 차트 · 인쇄 훅
   ============================================================ */
(function () {
  'use strict';

  var deck = document.querySelector('.deck');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var TOTAL = slides.length;
  var IS_HEADLESS = navigator.userAgent.includes('HeadlessChrome');

  /* ---------- 1920×1080 캔버스 스케일 ---------- */
  function fitScale() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    document.documentElement.style.setProperty('--s', s.toFixed(4));
  }
  fitScale();
  window.addEventListener('resize', fitScale);

  /* ---------- 진행바 / 인디케이터 ---------- */
  var progress = document.getElementById('progress');
  var indicator = document.getElementById('indicator');
  var current = 0;

  function setCurrent(idx) {
    current = idx;
    if (progress) progress.style.width = ((idx + 1) / TOTAL * 100) + '%';
    if (indicator) indicator.textContent = String(idx + 1).padStart(2, '0') + ' / ' + TOTAL;
    var scene = slides[idx].getAttribute('data-scene');
    if (window.threeScene) {
      if (scene === 'ongi') window.threeScene.show();
      else window.threeScene.hide();
    }
  }

  /* ---------- 키보드 내비 ---------- */
  function goTo(idx) {
    idx = Math.max(0, Math.min(TOTAL - 1, idx));
    slides[idx].scrollIntoView({ behavior: 'smooth' });
  }
  /* 숫자 입력 → 해당 페이지로 점프 (예: 2,1 입력 후 Enter 또는 잠시 멈추면 21쪽) */
  var jumpBuf = '';
  var jumpTimer = null;
  function commitJump() {
    clearTimeout(jumpTimer);
    if (!jumpBuf) return;
    var n = parseInt(jumpBuf, 10);
    jumpBuf = '';
    if (!isNaN(n) && n >= 1 && n <= TOTAL) goTo(n - 1);
    else setCurrent(current);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      jumpBuf += e.key;
      if (indicator) indicator.textContent = '→ ' + jumpBuf + ' 쪽';
      clearTimeout(jumpTimer);
      jumpTimer = setTimeout(commitJump, 1100);
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); commitJump(); return; }
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); goTo(current + 1); }
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(current - 1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(TOTAL - 1); }
  });
  /* 하단 인디케이터 클릭 → 페이지 번호 입력 */
  if (indicator) {
    indicator.style.cursor = 'pointer';
    indicator.title = '클릭하거나 숫자 입력 후 Enter로 페이지 이동';
    indicator.addEventListener('click', function () {
      var v = window.prompt('이동할 페이지 번호 (1 - ' + TOTAL + ')', String(current + 1));
      if (v === null) { setCurrent(current); return; }
      var n = parseInt(v, 10);
      if (!isNaN(n) && n >= 1 && n <= TOTAL) goTo(n - 1);
      else setCurrent(current);
    });
  }

  /* ---------- IntersectionObserver: reveal + 차트 lazy init ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('in-view');
        var idx = slides.indexOf(en.target);
        if (idx >= 0) setCurrent(idx);
        var chartId = en.target.getAttribute('data-chart');
        if (chartId) initChart(chartId);
      }
    });
  }, { threshold: 0.55 });
  slides.forEach(function (s) { io.observe(s); });

  /* ============================================================
     Chart.js
     ============================================================ */
  var drawn = {};
  var INK = '#221D16', SUB = '#5B5347', MUTED = '#978C7B';
  var RED = '#C03A2E', GOLD = '#A9854B', GOLDSOFT = '#C6AB7C', BORDER = '#E6DCC8';

  if (window.Chart) {
    if (window.ChartDataLabels) Chart.register(ChartDataLabels);
    Chart.defaults.font.family = "'Pretendard', sans-serif";
    Chart.defaults.font.size = 15;
    Chart.defaults.color = SUB;
    Chart.defaults.set('plugins.datalabels', { display: false });
  }

  var GRID = { color: BORDER, drawBorder: false };

  var CHART_DEFS = {
    /* 재무 진단 ① — 매출(bar) + 영업이익(line) */
    financeChart: function (ctx) {
      return new Chart(ctx, {
        data: {
          labels: ['2023', '2024', '2025'],
          datasets: [
            {
              type: 'bar', label: '매출액 (억 원)', order: 2,
              data: [101.1, 98.9, 87.3],
              backgroundColor: [GOLDSOFT, GOLDSOFT, RED],
              barPercentage: 0.5,
              datalabels: {
                display: true, anchor: 'end', align: 'top',
                color: INK, font: { size: 17, weight: 'bold' },
                formatter: function (v) { return v.toFixed(1); }
              }
            },
            {
              type: 'line', label: '영업이익 (억 원)', order: 1,
              data: [45.7, 30.2, 7.8],
              borderColor: INK, backgroundColor: '#FFFFFF',
              borderWidth: 3, pointRadius: 5, pointBackgroundColor: INK,
              pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5, tension: 0.1,
              datalabels: {
                display: true, align: 'bottom', offset: 10,
                color: INK, font: { size: 16, weight: 'bold' },
                textStrokeColor: '#FFFFFF', textStrokeWidth: 4,
                formatter: function (v) { return v.toFixed(1); }
              }
            }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 14, padding: 18, font: { size: 15 } } } },
          scales: {
            y: { beginAtZero: true, suggestedMax: 115, grid: GRID, ticks: { font: { size: 14 } } },
            x: { grid: { display: false }, ticks: { font: { size: 16 } } }
          }
        }
      });
    },

    /* 재무 진단 ② — 광고선전비(bar) + 광고비/매출 비율(line, 우축) */
    adChart: function (ctx) {
      return new Chart(ctx, {
        data: {
          labels: ['2023', '2024', '2025'],
          datasets: [
            {
              type: 'bar', label: '광고선전비 (억 원)', yAxisID: 'y', order: 2,
              data: [1.69, 4.52, 5.96],
              backgroundColor: [GOLDSOFT, '#B98E62', RED],
              barPercentage: 0.5,
              datalabels: {
                display: true, anchor: 'center', align: 'center',
                color: '#FFFFFF', font: { size: 17, weight: 'bold' },
                textStrokeColor: 'rgba(0,0,0,0.35)', textStrokeWidth: 2,
                formatter: function (v) { return v.toFixed(2); }
              }
            },
            {
              type: 'line', label: '광고비 ÷ 매출액 (%)', yAxisID: 'y2', order: 1,
              data: [1.67, 4.57, 6.83],
              borderColor: INK, backgroundColor: '#FFFFFF',
              borderWidth: 3, pointRadius: 5, pointBackgroundColor: INK,
              pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5, tension: 0.1,
              datalabels: {
                display: true, align: 'top', offset: 14,
                color: INK, font: { size: 15, weight: 'bold' },
                textStrokeColor: '#FFFFFF', textStrokeWidth: 4,
                formatter: function (v) { return v.toFixed(2) + '%'; }
              }
            }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 14, padding: 18, font: { size: 15 } } } },
          scales: {
            y: { beginAtZero: true, suggestedMax: 7.5, grid: GRID, ticks: { font: { size: 14 } } },
            y2: { position: 'right', beginAtZero: true, suggestedMax: 8.5, grid: { display: false }, ticks: { font: { size: 14 }, callback: function (v) { return v + '%'; } } },
            x: { grid: { display: false }, ticks: { font: { size: 16 } } }
          }
        }
      });
    },

    /* 시장 — 전통주 출고금액 (bar) */
    marketChart: function (ctx) {
      return new Chart(ctx, {
        type: 'bar',
        data: {
          labels: ['2021', '2022', '2023', '2024'],
          datasets: [{
            label: '전통주 출고금액 (억 원)',
            data: [941, 1629, 1475, 1374],
            backgroundColor: [GOLDSOFT, GOLD, '#B98E62', RED],
            barPercentage: 0.55,
            datalabels: {
              display: true, anchor: 'end', align: 'top',
              color: INK, font: { size: 17, weight: 'bold' },
              formatter: function (v) { return v.toLocaleString(); }
            }
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 14, padding: 18, font: { size: 15 } } } },
          scales: {
            y: { beginAtZero: true, suggestedMax: 1850, grid: GRID, ticks: { font: { size: 14 } } },
            x: { grid: { display: false }, ticks: { font: { size: 16 } } }
          }
        }
      });
    }
  };

  function initChart(id) {
    if (drawn[id] || !window.Chart) return;
    var el = document.getElementById(id);
    if (!el) return;
    try { drawn[id] = CHART_DEFS[id](el.getContext('2d')); } catch (e) {}
  }

  /* ============================================================
     인쇄/헤드리스 — 전 요소 강제 노출 + 전 차트 init (v4 교훈)
     ============================================================ */
  function initAll() {
    slides.forEach(function (s) { s.classList.add('in-view'); });
    void document.body.offsetHeight;               // 강제 리플로우
    Object.keys(CHART_DEFS).forEach(initChart);
    Object.keys(drawn).forEach(function (k) {
      try { drawn[k].resize(); } catch (e) {}
    });
    if (window.threeScene) window.threeScene.renderOnce();
  }
  window.addEventListener('beforeprint', initAll);
  if (IS_HEADLESS) setTimeout(initAll, 400);

  /* 초기 슬라이드 세팅 */
  setCurrent(0);
})();
