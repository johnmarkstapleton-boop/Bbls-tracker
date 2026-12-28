(function () {
  'use strict';

  var B = window.BBLS;
  var KEY = 'bbls.v1';
  var view = document.getElementById('view');
  var tab = 'today';
  var state = load();
  var timer = null;
  var liftNames = [];

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { return JSON.parse(raw); }
    } catch (e) { /* fall through to a fresh state */ }
    return B.newState();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { alert('Could not save on this device: ' + e.message); }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function show(v) { return v == null ? '' : String(v); }
  function stepOf(name) { return state.increments[name] || 5; }
  function stamp() { return new Date().toISOString().slice(0, 10); }

  function render() {
    document.querySelectorAll('nav button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === tab);
    });
    if (tab === 'today') { renderToday(); }
    else if (tab === 'history') { renderHistory(); }
    else if (tab === 'lifts') { renderLifts(); }
    else { renderSettings(); }
    save();
  }

  // ---------- Today ----------

  // First launch: enter starting 1RMs before any session is built, so targets are never frozen with missing maxes.
  function renderSetup() {
    var rows = B.SETUP_LIFTS.map(function (n, i) {
      return '<div class="row"><span>' + esc(n) + '</span><input type="number" inputmode="decimal" data-setup="' + i + '" placeholder="lb"></div>';
    }).join('');
    view.innerHTML = '<div class="card"><h2>Starting 1RMs</h2>' +
      '<p class="muted">Enter your current maxes in pounds. Leave any blank to enter it later on the 1RM tab. Percent targets use these numbers.</p>' +
      rows +
      '<div class="actions"><button class="primary" data-act="setup-save">Save</button>' +
      '<button class="ghost" data-act="setup-skip">Skip for now</button></div></div>';
  }

  function renderToday() {
    if (!state.setupDone) { return renderSetup(); }
    var cur = B.ensureCurrent(state);
    var info = cur.info;
    if (info.done) {
      view.innerHTML = '<div class="card"><h2>Program complete</h2><p class="muted">All 48 weeks are logged. Export your data from Settings.</p></div>';
      return;
    }
    var tags = info.isStrength ? ' · Strength week' : (info.isDeload ? ' · Deload' : '');
    var head = '<p class="muted">Week ' + info.week + ' of ' + B.TOTAL_WEEKS + ' · ' + esc(info.macroName) + esc(tags) + '</p>';

    if (info.rest) {
      var nx = B.queueInfo(info.pos + 1);
      var nextLabel = nx.done ? 'Program complete' : (nx.rest ? 'Rest' : nx.sessionName);
      view.innerHTML = head +
        '<div class="card"><h2>Rest day</h2><p class="muted">Up next: ' + esc(nextLabel) + '</p>' +
        '<button class="primary" data-act="rest">Mark rest done</button></div>';
      return;
    }

    var s = cur.session;
    var html = head + '<h2>' + esc(s.name) + '</h2>';
    html += '<p class="muted">Session ' + (info.sessionIdx + 1) + ' of 6 this week</p>';
    s.exercises.forEach(function (ex, ei) { html += renderEx(ex, ei); });
    html += '<div class="actions"><button class="primary" data-act="finish">Finish session</button>' +
      '<button class="ghost" data-act="skip">Skip</button></div>';
    view.innerHTML = html;
  }

  function renderEx(ex, ei) {
    var tag = ex.scheme === 'primary' ? 'Primary' : 'Accessory';
    var tgt;
    if (ex.pct) {
      tgt = 'Target ' + ex.targetWeight + ' lb × ' + ex.targetReps + ' · ' +
        Math.round(ex.intensity * 100) + '% of ' + ex.oneRM + ' lb 1RM';
    } else if (ex.scheme === 'primary') {
      tgt = 'Reps ' + ex.targetReps + ' · weight by hand (no 1RM set, add one on the 1RM tab for auto weights)';
    } else {
      tgt = 'Reps ' + ex.targetReps + ' · weight by hand';
    }
    var sugg = '';
    if (ex.suggestion) {
      sugg = '<div class="sugg">You hit the top of the rep range on every set last time. Next: <strong>' +
        ex.suggestion.weight + ' lb</strong>. ' +
        '<button class="primary" data-act="sugg-apply" data-ex="' + ei + '">Use ' + ex.suggestion.weight + ' lb</button> ' +
        '<button class="ghost" data-act="sugg-dismiss" data-ex="' + ei + '">Keep my own</button></div>';
    }
    var rows = ex.sets.map(function (st, si) { return setRow(ex, st, ei, si); }).join('');
    return '<div class="ex"><div class="ex-head"><div><span class="badge ' + ex.slot + '">' + tag + '</span>' +
      '<strong>' + esc(ex.name) + '</strong></div>' +
      '<button class="ghost" data-act="all" data-ex="' + ei + '">All as planned</button></div>' +
      '<div class="target">' + esc(tgt) + '</div>' + sugg + rows + '</div>';
  }

  function setRow(ex, st, ei, si) {
    var d = 'data-ex="' + ei + '" data-set="' + si + '"';
    var tr = esc(String(ex.targetReps));
    return '<div class="set' + (st.done ? ' done' : '') + '">' +
      '<span class="n">' + st.n + '</span>' +
      '<div class="stepper"><button data-act="w-dec" ' + d + '>−</button>' +
      '<input type="number" inputmode="decimal" step="any" data-field="weight" ' + d + ' value="' + show(st.weight) + '" placeholder="lb" aria-label="Weight">' +
      '<button data-act="w-inc" ' + d + '>+</button></div>' +
      '<div class="stepper"><button data-act="r-dec" ' + d + '>−</button>' +
      '<input type="number" inputmode="numeric" data-field="reps" ' + d + ' value="' + show(st.reps) + '" placeholder="' + tr + '" aria-label="Reps">' +
      '<button data-act="r-inc" ' + d + '>+</button></div>' +
      '<button class="check" data-act="toggle" ' + d + '>' + (st.done ? '✓' : 'Done') + '</button></div>';
  }

  // ---------- History ----------

  function renderHistory() {
    var list = state.sessions.filter(function (s) { return s.status !== 'open'; }).reverse();
    if (!list.length) {
      view.innerHTML = '<p class="muted">No sessions logged yet.</p>';
      return;
    }
    view.innerHTML = list.map(function (s) {
      var body = s.exercises.map(function (ex) {
        var head = '<tr><td colspan="3"><strong>' + esc(ex.name) + '</strong> <span class="muted">target ' +
          (ex.pct ? ex.targetWeight + ' lb ' : '') + '× ' + esc(String(ex.targetReps)) + '</span></td></tr>';
        var sets = ex.sets.map(function (st) {
          var planned = (ex.pct ? ex.targetWeight + ' lb × ' : '') + esc(String(ex.targetReps));
          var actual = st.done ? show(st.weight) + ' lb × ' + show(st.reps) : 'not done';
          return '<tr><td>Set ' + st.n + '</td><td class="muted">' + planned + '</td><td>' + actual + '</td></tr>';
        }).join('');
        return head + sets;
      }).join('');
      return '<div class="card"><strong>Week ' + s.week + ' · ' + esc(s.name) + '</strong> ' +
        '<span class="muted">' + esc(s.status) + '</span>' +
        '<table class="hist-table">' + body + '</table></div>';
    }).join('');
  }

  // ---------- 1RM ----------

  function renderLifts() {
    liftNames = B.allExerciseNames(state);
    var html = '<p class="muted">Percent-based targets use these numbers. A change only affects sessions you haven\'t opened yet. Sessions you already opened keep their targets.</p>';
    liftNames.forEach(function (n, i) {
      var v = state.oneRM[n];
      var est = B.estimateOneRM(state, n);
      var pend = state.pending[n];
      html += '<div class="card"><div class="row"><strong>' + esc(n) + '</strong><span>' +
        (v == null ? 'not set' : v + ' lb') + '</span></div>' +
        '<div class="row"><input type="number" inputmode="decimal" data-i="' + i + '" placeholder="New 1RM (lb)">' +
        '<button data-act="lift-save" data-i="' + i + '">Save</button></div>';
      if (est && est.value !== v) {
        html += '<div class="sugg">Estimate from “' + esc(est.session) + '”: ' + est.value + ' lb. ' +
          '<button data-act="lift-use" data-i="' + i + '">Use estimate</button></div>';
      }
      if (pend) {
        html += '<div class="sugg">Strength test: ' + pend.reps + ' reps, suggests ' + pend.to + ' lb. ' +
          '<button class="primary" data-act="pend-accept" data-i="' + i + '">Accept</button> ' +
          '<button class="ghost" data-act="pend-dismiss" data-i="' + i + '">Dismiss</button></div>';
      }
      html += '</div>';
    });
    html += '<div class="card"><strong>Add a lift</strong>' +
      '<div class="row"><input id="newname" placeholder="Exercise name (exact)"></div>' +
      '<div class="row"><input id="newval" type="number" inputmode="decimal" placeholder="1RM (lb)">' +
      '<button data-act="lift-new">Add</button></div></div>';
    view.innerHTML = html;
  }

  // ---------- Settings ----------

  function renderSettings() {
    view.innerHTML =
      '<div class="card"><strong>Rest timer</strong><div class="row">' +
      '<input id="rest" type="number" inputmode="numeric" value="' + state.restSeconds + '"><span class="muted">seconds</span></div></div>' +
      '<div class="card"><strong>Backup</strong>' +
      '<p class="muted">Data lives in this browser on this phone. Export regularly.</p>' +
      '<div class="actions"><button data-act="export-json">Export JSON</button><button data-act="export-csv">Export CSV</button></div>' +
      '<div class="row"><span class="muted">Restore from JSON</span><input type="file" id="importfile" accept="application/json"></div></div>' +
      '<div class="card"><strong>Erase</strong><p class="muted">Deletes all sessions and 1RM history on this phone.</p>' +
      '<button data-act="reset">Erase everything</button></div>';
  }

  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }

  function importFile(f) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || d.v !== 1 || !Array.isArray(d.sessions) || typeof d.pos !== 'number') {
          throw new Error('This is not a BBLS backup.');
        }
        state = d;
        stopRest();
        render();
      } catch (err) { alert('Import failed: ' + err.message); }
    };
    r.readAsText(f);
  }

  // ---------- Rest timer ----------

  function startRest() {
    stopRest();
    var left = state.restSeconds || 90;
    var bar = document.getElementById('restbar');
    var t = document.getElementById('restt');
    bar.classList.add('on');
    function tick() {
      if (left <= 0) {
        stopRest();
        if (navigator.vibrate) { navigator.vibrate([300, 150, 300]); }
        return;
      }
      t.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      left--;
    }
    tick();
    timer = setInterval(tick, 1000);
  }

  function stopRest() {
    if (timer) { clearInterval(timer); timer = null; }
    document.getElementById('restbar').classList.remove('on');
  }

  // ---------- Actions ----------

  function sessionAction(act, t) {
    var cur = B.openSession(state);
    if (act === 'rest') {
      B.completeCurrent(state, 'rest');
      stopRest();
      return render();
    }
    if (act === 'finish') {
      if (!cur) { return render(); }
      var open = cur.exercises.some(function (e) { return e.sets.some(function (s) { return !s.done; }); });
      if (open && !confirm('Some sets are not marked done. Finish anyway?')) { return; }
      B.completeCurrent(state, 'done');
      stopRest();
      return render();
    }
    if (act === 'skip') {
      if (!cur) { return render(); }
      if (!confirm('Skip this session? It is logged as skipped and the queue moves on.')) { return; }
      B.completeCurrent(state, 'skipped');
      stopRest();
      return render();
    }
    if (!cur) { return render(); }

    var ex = cur.exercises[Number(t.dataset.ex)];
    var si = t.dataset.set != null ? Number(t.dataset.set) : null;
    var st = si != null ? ex.sets[si] : null;

    switch (act) {
      case 'w-inc': st.weight = (st.weight || 0) + stepOf(ex.name); break;
      case 'w-dec': st.weight = Math.max(0, (st.weight || 0) - stepOf(ex.name)); break;
      case 'r-inc':
        st.reps = st.reps == null ? (B.repsLow(ex.targetReps) || 1) : st.reps + 1;
        break;
      case 'r-dec': if (st.reps != null) { st.reps = Math.max(0, st.reps - 1); } break;
      case 'toggle':
        var res = B.toggleSet(ex, si);
        if (!res.ok) { alert(res.reason); return render(); }
        if (st.done) { startRest(); }
        break;
      case 'all':
        var n = B.allAsPlanned(ex);
        if (n < ex.sets.length) { alert('Enter AMRAP reps for the sets you did, then tap Done.'); }
        if (n > 0) { startRest(); }
        break;
      case 'sugg-apply': B.applySuggestion(ex); break;
      case 'sugg-dismiss': B.dismissSuggestion(ex); break;
    }
    render();
  }

  function setupSave() {
    var inputs = document.querySelectorAll('input[data-setup]');
    var bad = false;
    inputs.forEach(function (el) {
      var v = el.value.trim();
      if (v === '') { return; }
      var name = B.SETUP_LIFTS[Number(el.dataset.setup)];
      if (!B.setOneRM(state, name, v, 'entered at setup')) { bad = true; }
    });
    if (bad) { alert('Each 1RM must be a positive number.'); return; }
    state.setupDone = true;
    render();
  }

  function liftAction(act, t) {
    var i = t.dataset.i != null ? Number(t.dataset.i) : null;
    var name = i != null ? liftNames[i] : null;
    if (act === 'lift-save') {
      var v = document.querySelector('input[data-i="' + i + '"]').value;
      if (!B.setOneRM(state, name, v, 'manual')) { alert('Enter a positive weight.'); return; }
    } else if (act === 'lift-use') {
      var est = B.estimateOneRM(state, name);
      if (est) { B.setOneRM(state, name, est.value, 'estimate from logs'); }
    } else if (act === 'lift-new') {
      var nm = document.getElementById('newname').value.trim();
      var nv = document.getElementById('newval').value;
      if (!nm || !B.setOneRM(state, nm, nv, 'manual')) { alert('Enter an exercise name and a positive 1RM.'); return; }
    } else if (act === 'pend-accept') {
      B.acceptPending(state, name);
    } else if (act === 'pend-dismiss') {
      B.dismissPending(state, name);
    }
    render();
  }

  function settingsAction(act) {
    if (act === 'export-json') {
      download('bbls-backup-' + stamp() + '.json', JSON.stringify(state, null, 2), 'application/json');
    } else if (act === 'export-csv') {
      download('bbls-sets-' + stamp() + '.csv', B.toCSV(state), 'text/csv');
    } else if (act === 'reset') {
      if (confirm('Erase all sessions and 1RM history on this phone?') &&
          confirm('Are you sure? This cannot be undone without a backup.')) {
        state = B.newState();
        stopRest();
        render();
      }
    }
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-tab]');
    if (!t) { return; }
    if (t.dataset.tab) { tab = t.dataset.tab; return render(); }
    var act = t.dataset.act;
    if (act === 'setup-save') { return setupSave(); }
    if (act === 'setup-skip') { state.setupDone = true; return render(); }
    if (act.indexOf('lift') === 0 || act.indexOf('pend') === 0) { return liftAction(act, t); }
    if (act.indexOf('export') === 0 || act === 'reset') { return settingsAction(act); }
    sessionAction(act, t);
  });

  // Typing in a weight or reps box updates the snapshot without re-rendering (keeps the keyboard up).
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.field) {
      var cur = B.openSession(state);
      if (!cur) { return; }
      B.setField(cur.exercises[Number(el.dataset.ex)], Number(el.dataset.set), el.dataset.field, el.value);
      save();
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'rest') {
      state.restSeconds = Math.max(10, Number(el.value) || 90);
      save();
    }
    if (el.id === 'importfile' && el.files && el.files[0]) { importFile(el.files[0]); }
  });

  document.getElementById('restskip').addEventListener('click', stopRest);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ });
  }

  render();
})();
