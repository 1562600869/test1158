(function () {
  var articleBox = document.getElementById("article-box");
  var hiddenInput = document.getElementById("hidden-input");
  var timerEl = document.getElementById("timer");
  var speedEl = document.getElementById("speed");
  var resultPanel = document.getElementById("result-panel");
  var resultSpeed = document.getElementById("result-speed");
  var resultAccuracy = document.getElementById("result-accuracy");
  var recordBadge = document.getElementById("record-badge");
  var btnRestart = document.getElementById("btn-restart");
  var chartCanvas = document.getElementById("chart-canvas");
  var bestSpeedEl = document.getElementById("best-speed");
  var bestAccuracyEl = document.getElementById("best-accuracy");

  var currentArticle = "";
  var charSpans = [];
  var pos = 0;
  var started = false;
  var finished = false;
  var startTime = 0;
  var timerInterval = null;
  var composing = false;
  var skipNextInput = false;
  var correctCount = 0;
  var wrongCount = 0;

  var STORAGE_KEY = "typing_test_history";
  var BEST_KEY = "typing_test_best";

  function loadHistory() {
    try {
      var data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(history) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  }

  function loadBest() {
    try {
      var data = localStorage.getItem(BEST_KEY);
      return data ? JSON.parse(data) : { speed: 0, accuracy: 0 };
    } catch (e) {
      return { speed: 0, accuracy: 0 };
    }
  }

  function saveBest(best) {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  }

  function updateBestDisplay() {
    var best = loadBest();
    bestSpeedEl.textContent = best.speed;
    bestAccuracyEl.textContent = best.accuracy + "%";
  }

  function pickArticle() {
    var idx = Math.floor(Math.random() * ARTICLES.length);
    return ARTICLES[idx];
  }

  function renderArticle(text) {
    articleBox.innerHTML = "";
    charSpans = [];
    for (var i = 0; i < text.length; i++) {
      var span = document.createElement("span");
      span.className = "char";
      span.textContent = text[i];
      articleBox.appendChild(span);
      charSpans.push(span);
    }
    if (charSpans.length > 0) {
      charSpans[0].classList.add("current");
    }
  }

  function initTest() {
    currentArticle = pickArticle();
    pos = 0;
    started = false;
    finished = false;
    correctCount = 0;
    wrongCount = 0;
    composing = false;
    skipNextInput = false;
    startTime = 0;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerEl.textContent = "0";
    speedEl.textContent = "0";
    resultPanel.classList.remove("show");
    recordBadge.style.display = "none";
    renderArticle(currentArticle);
    hiddenInput.value = "";
    hiddenInput.focus();
    updateBestDisplay();
    drawChart();
  }

  function startTimer() {
    startTime = Date.now();
    timerInterval = setInterval(function () {
      var elapsed = (Date.now() - startTime) / 1000;
      timerEl.textContent = elapsed.toFixed(1);
      var minutes = elapsed / 60;
      if (minutes > 0) {
        var typed = correctCount + wrongCount;
        speedEl.textContent = Math.round(typed / minutes);
      }
    }, 100);
  }

  function processInput(typed) {
    if (finished) return;
    for (var i = 0; i < typed.length; i++) {
      if (pos >= currentArticle.length) break;
      var expected = currentArticle[pos];
      var actual = typed[i];
      charSpans[pos].classList.remove("current");
      if (actual === expected) {
        charSpans[pos].classList.add("correct");
        correctCount++;
      } else {
        charSpans[pos].classList.add("wrong");
        wrongCount++;
      }
      pos++;
      if (pos < currentArticle.length) {
        charSpans[pos].classList.add("current");
      }
    }
    if (pos >= currentArticle.length) {
      finishTest();
    }
  }

  function finishTest() {
    finished = true;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    var elapsed = (Date.now() - startTime) / 1000;
    var minutes = elapsed / 60;
    var total = correctCount + wrongCount;
    var speed = minutes > 0 ? Math.round(total / minutes) : 0;
    var accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    resultSpeed.textContent = speed;
    resultAccuracy.textContent = accuracy + "%";

    var best = loadBest();
    var newRecord = false;
    if (speed > best.speed) {
      best.speed = speed;
      newRecord = true;
    }
    if (accuracy > best.accuracy) {
      best.accuracy = accuracy;
      newRecord = true;
    }
    if (newRecord) {
      saveBest(best);
      recordBadge.style.display = "inline-block";
    } else {
      recordBadge.style.display = "none";
    }

    var history = loadHistory();
    history.push({ speed: speed, accuracy: accuracy, time: Date.now() });
    saveHistory(history);

    resultPanel.classList.add("show");
    updateBestDisplay();
    drawChart();
  }

  function drawChart() {
    var history = loadHistory();
    var data = history.slice(-15);
    var ctx = chartCanvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var displayW = chartCanvas.clientWidth;
    var displayH = 260;
    chartCanvas.width = displayW * dpr;
    chartCanvas.height = displayH * dpr;
    chartCanvas.style.height = displayH + "px";
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, displayW, displayH);

    if (data.length === 0) {
      ctx.fillStyle = "#bbb";
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("暂无历史数据，完成测试后这里会显示成绩折线图", displayW / 2, displayH / 2);
      return;
    }

    var padL = 50, padR = 30, padT = 45, padB = 40;
    var chartW = displayW - padL - padR;
    var chartH = displayH - padT - padB;

    var maxSpeed = 0;
    for (var i = 0; i < data.length; i++) {
      if (data[i].speed > maxSpeed) maxSpeed = data[i].speed;
    }
    maxSpeed = Math.max(maxSpeed, 10);
    maxSpeed = Math.ceil(maxSpeed / 10) * 10 + 10;

    var startIdx = history.length - data.length + 1;

    ctx.strokeStyle = "#e0e0e0";
    ctx.lineWidth = 1;
    var gridLines = 5;
    for (var g = 0; g <= gridLines; g++) {
      var gy = padT + (chartH / gridLines) * g;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + chartW, gy);
      ctx.stroke();
      var label = Math.round(maxSpeed - (maxSpeed / gridLines) * g);
      ctx.fillStyle = "#999";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(label, padL - 8, gy + 4);
    }

    var step = data.length > 1 ? chartW / (data.length - 1) : chartW / 2;

    var points = [];
    for (var i = 0; i < data.length; i++) {
      var px = data.length > 1 ? padL + step * i : padL + chartW / 2;
      var py = padT + chartH - (data[i].speed / maxSpeed) * chartH;
      points.push({ x: px, y: py, speed: data[i].speed, idx: startIdx + i });
    }

    if (points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (var i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.strokeStyle = "#3498db";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    for (var i = 0; i < points.length; i++) {
      ctx.beginPath();
      ctx.arc(points[i].x, points[i].y, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#3498db";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#1a1a2e";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(points[i].speed + "字/分", points[i].x, points[i].y - 10);
    }

    for (var i = 0; i < points.length; i++) {
      ctx.fillStyle = "#999";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      var xlabel = points.length > 8 ? "" + points[i].idx : "第" + points[i].idx + "次";
      ctx.fillText(xlabel, points[i].x, padT + chartH + 18);
    }

    ctx.save();
    ctx.translate(14, padT + chartH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = "#999";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("字/分钟", 0, 0);
    ctx.restore();
  }

  hiddenInput.addEventListener("keydown", function (e) {
    if (!started && !finished) {
      started = true;
      startTimer();
    }
  });

  hiddenInput.addEventListener("compositionstart", function () {
    composing = true;
  });

  hiddenInput.addEventListener("compositionend", function (e) {
    composing = false;
    var val = hiddenInput.value;
    if (val && !finished) {
      processInput(val);
      hiddenInput.value = "";
      skipNextInput = true;
    }
  });

  hiddenInput.addEventListener("input", function (e) {
    if (composing) return;
    if (e.isComposing) return;
    if (skipNextInput) {
      skipNextInput = false;
      hiddenInput.value = "";
      return;
    }
    var val = hiddenInput.value;
    if (val && !finished) {
      processInput(val);
      hiddenInput.value = "";
    }
  });

  articleBox.addEventListener("click", function () {
    hiddenInput.focus();
  });

  btnRestart.addEventListener("click", function () {
    initTest();
  });

  document.addEventListener("keydown", function (e) {
    if (!finished && document.activeElement !== hiddenInput) {
      hiddenInput.focus();
    }
  });

  window.addEventListener("resize", function () {
    drawChart();
  });

  initTest();
})();
