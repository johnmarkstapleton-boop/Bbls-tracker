/* BBLS core logic. Pure functions, no DOM. Works in the browser and in Node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  else { root.BBLS = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TOTAL_WEEKS = 48;
  var WEEKS_PER_MACRO = 16;
  var QUEUE_LEN = 7;            // six training sessions, then one rest day
  var REST_IDX = 6;
  var QUEUE_TOTAL = TOTAL_WEEKS * QUEUE_LEN;
  var DEFAULT_STEP = 5;

  // Starting 1RMs are entered by the user on first launch. None are stored in the code.
  var SETUP_LIFTS = [
    'Barbell Bench Press',
    'Close-Grip Bench Press',
    'Barbell Back Squat',
    'Barbell Deadlift',
    'Incline Barbell Bench Press'
  ];

  // Periodization Plan, weeks 1-48.
  var INTENSITY = [
    0.7, 0.75, 0.8, 0.8, 0.75, 0.8, 0.85, 0.85, 0.8, 0.85, 0.9, 0.9, 0.85, 0.9, 0.95, 0.5,
    0.7, 0.75, 0.8, 0.8, 0.75, 0.8, 0.85, 0.85, 0.8, 0.85, 0.9, 0.9, 0.85, 0.9, 0.95, 0.5,
    0.7, 0.75, 0.8, 0.8, 0.75, 0.8, 0.85, 0.85, 0.8, 0.85, 0.9, 0.9, 0.85, 0.9, 0.95, 0.5
  ];
  var PRIMARY_REPS = [
    10, 8, 6, 3, 8, 6, 4, 2, 6, 4, 2, 1, 4, 2, 'AMRAP', 5,
    10, 8, 6, 'AMRAP', 8, 6, 4, 'AMRAP', 6, 4, 2, 'AMRAP', 4, 2, 'AMRAP', 5,
    10, 8, 6, 'AMRAP', 8, 6, 4, 'AMRAP', 6, 4, 2, 'AMRAP', 4, 2, 'AMRAP', 5
  ];
  var PRIMARY_SETS = [
    4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 1, 2,
    4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 2, 2,
    4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 2, 2
  ];
  var ACCESSORY_SETS = [
    4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 2, 2,
    4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 2, 2,
    4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 2, 2
  ];
  var ACCESSORY_REPS = [];
  [
    [1, 4, '10 to 12'], [5, 12, '8 to 10'], [13, 16, '6 to 8'],
    [17, 20, '10 to 12'], [21, 28, '8 to 10'], [29, 32, '6 to 8'],
    [33, 36, '10 to 12'], [37, 44, '8 to 10'], [45, 48, '6 to 8']
  ].forEach(function (b) {
    for (var w = b[0]; w <= b[1]; w++) { ACCESSORY_REPS[w - 1] = b[2]; }
  });

  // Session definitions. slot 'P' = primary (intensity and primary scheme), 'A' = accessory.
  function item(slot, name) { return { slot: slot, name: name }; }
  var PROGRAM = [
    { name: 'Macrocycle 1', sessions: [
      { name: 'Push A', items: [item('P', 'Barbell Bench Press'), item('A', 'Dumbbell Side Raise')] },
      { name: 'Push B', items: [item('P', 'Close-Grip Bench Press'), item('A', 'Triceps Pressdown')] },
      { name: 'Pull A', items: [item('P', 'Barbell Deadlift'), item('A', 'One-Arm Dumbbell Row')] },
      { name: 'Pull B', items: [item('P', 'Pull-up'), item('A', 'Seated Calf Raise')] },
      { name: 'Full Body A', items: [item('P', 'Barbell Back Squat'), item('A', 'Barbell Curl')] },
      { name: 'Full Body B', items: [item('P', 'Dumbbell Lunges'), item('A', 'Incline Barbell Bench Press')] }
    ] },
    { name: 'Macrocycle 2', sessions: [
      { name: 'Push A', items: [item('P', 'Barbell Bench Press'), item('A', 'Dumbbell Rear Delt Fly')] },
      { name: 'Push B', items: [item('P', 'Dip'), item('A', 'EZ-Bar Skullcrusher')] },
      { name: 'Pull A', items: [item('P', 'Trap-Bar Deadlift'), item('A', 'Seated Cable Row')] },
      { name: 'Pull B', items: [item('P', 'Chin-up'), item('A', 'Standing Calf Raise')] },
      { name: 'Full Body A', items: [item('P', 'Barbell Front Squat'), item('A', 'Reverse-Grip Bench Press')] },
      { name: 'Full Body B', items: [item('P', 'Romanian Deadlift'), item('A', 'Cable Curl')] }
    ] },
    { name: 'Macrocycle 3', sessions: [
      { name: 'Push A', items: [item('P', 'Barbell Bench Press'), item('A', 'Dumbbell Side Raise')] },
      { name: 'Push B', items: [item('P', 'Close-Grip Bench Press'), item('A', 'Triceps Overhead Press')] },
      { name: 'Pull A', items: [item('P', 'Sumo Deadlift'), item('A', 'T-Bar Row')] },
      { name: 'Pull B', items: [item('P', 'Pull-up'), item('A', 'Seated Calf Raise')] },
      { name: 'Full Body A', items: [item('P', 'Barbell Back Squat'), item('A', 'Barbell Bench Press')] },
      { name: 'Full Body B', items: [item('P', 'Walking Dumbbell Lunge'), item('A', 'EZ-Bar Preacher Curl')] }
    ] }
  ];

  function mround(x, m) { m = m || DEFAULT_STEP; return Math.round(x / m) * m; }
  function epley(w, r) { return r <= 1 ? w : w * (1 + r / 30); }

  function repsRange(t) {
    if (typeof t === 'number') { return [t, t]; }
    var m = /(\d+)\s*(?:to|-)\s*(\d+)/i.exec(String(t));
    return m ? [Number(m[1]), Number(m[2])] : null;
  }
  function repsTop(t) { var r = repsRange(t); return r ? r[1] : null; }
  function repsLow(t) { var r = repsRange(t); return r ? r[0] : null; }

  // Strength-week rule from the spreadsheet notes (AMRAP at 95% of 1RM).
  function repsDelta(r) {
    if (r <= 1) { return -10; }
    if (r === 2) { return 0; }
    if (r === 3) { return 10; }
    return 20;
  }

  function weekParams(week) {
    var i = week - 1;
    return {
      week: week,
      intensity: INTENSITY[i],
      primaryReps: PRIMARY_REPS[i],
      primarySets: PRIMARY_SETS[i],
      accessorySets: ACCESSORY_SETS[i],
      accessoryReps: ACCESSORY_REPS[i],
      isStrength: week % WEEKS_PER_MACRO === 15,
      isDeload: [4, 8, 12, 0].indexOf(week % WEEKS_PER_MACRO) !== -1
    };
  }

  // Queue position -> what comes next. No dates involved.
  function queueInfo(pos) {
    if (pos >= QUEUE_TOTAL) { return { done: true, pos: pos }; }
    var week = Math.floor(pos / QUEUE_LEN) + 1;
    var idx = pos % QUEUE_LEN;
    var macroIdx = Math.floor((week - 1) / WEEKS_PER_MACRO);
    var info = weekParams(week);
    info.done = false;
    info.pos = pos;
    info.macroIdx = macroIdx;
    info.macroName = PROGRAM[macroIdx].name;
    if (idx === REST_IDX) { info.rest = true; return info; }
    var def = PROGRAM[macroIdx].sessions[idx];
    info.rest = false;
    info.sessionIdx = idx;
    info.sessionName = def.name;
    info.items = def.items;
    return info;
  }

  function newState() {
    return { v: 1, pos: 0, setupDone: false, oneRM: {}, oneRMLog: [], pending: {}, increments: {}, sessions: [], restSeconds: 90 };
  }

  function setOneRM(state, name, value, source) {
    var v = Number(value);
    if (!name || !(v > 0)) { return false; }
    var prev = state.oneRM[name] == null ? null : state.oneRM[name];
    state.oneRM[name] = v;
    state.oneRMLog.push({ date: new Date().toISOString(), name: name, from: prev, to: v, source: source || 'manual', pos: state.pos });
    return true;
  }

  function openSession(state) {
    for (var i = state.sessions.length - 1; i >= 0; i--) {
      var s = state.sessions[i];
      if (s.status === 'open' && s.pos === state.pos) { return s; }
    }
    return null;
  }

  function lastCompletedEx(state, name) {
    for (var i = state.sessions.length - 1; i >= 0; i--) {
      var s = state.sessions[i];
      if (s.status !== 'done') { continue; }
      for (var j = 0; j < s.exercises.length; j++) {
        if (s.exercises[j].name === name) { return s.exercises[j]; }
      }
    }
    return null;
  }

  function lastWeight(ex) {
    for (var i = ex.sets.length - 1; i >= 0; i--) {
      var st = ex.sets[i];
      if (st.done && st.weight != null) { return st.weight; }
    }
    return null;
  }

  // True when every set last time reached the top of its rep range.
  function allHitTop(ex) {
    var top = repsTop(ex.targetReps);
    if (top == null || !ex.sets.length) { return false; }
    return ex.sets.every(function (st) { return st.done && st.reps != null && st.reps >= top; });
  }

  // Builds a session snapshot. Targets are frozen once the session is opened.
  function buildSession(info, state) {
    var exercises = info.items.map(function (it) {
      var isP = it.slot === 'P';
      var oneRM = state.oneRM[it.name] == null ? null : state.oneRM[it.name];
      var pct = isP && oneRM != null;
      var sets = isP ? info.primarySets : info.accessorySets;
      var targetReps = isP ? info.primaryReps : info.accessoryReps;
      var targetWeight = pct ? mround(info.intensity * oneRM) : null;
      var prev = lastCompletedEx(state, it.name);
      var prefill = prev ? lastWeight(prev) : null;
      var suggestion = null;
      if (!pct && prefill != null && prev && allHitTop(prev)) {
        var step = state.increments[it.name] || DEFAULT_STEP;
        suggestion = { weight: prefill + step, basis: prefill };
      }
      var list = [];
      for (var n = 1; n <= sets; n++) {
        list.push({ n: n, targetWeight: targetWeight, weight: pct ? targetWeight : prefill, reps: null, done: false });
      }
      return {
        name: it.name, slot: it.slot, scheme: isP ? 'primary' : 'accessory',
        pct: pct, oneRM: pct ? oneRM : null, intensity: pct ? info.intensity : null,
        targetReps: targetReps, targetWeight: targetWeight, suggestion: suggestion, sets: list
      };
    });
    return {
      pos: info.pos, week: info.week, macro: info.macroName, name: info.sessionName,
      isStrength: info.isStrength, isDeload: info.isDeload,
      status: 'open', startedAt: new Date().toISOString(), finishedAt: null, exercises: exercises
    };
  }

  // Returns the current queue item. Opening a session freezes its targets.
  function ensureCurrent(state) {
    var info = queueInfo(state.pos);
    if (info.done || info.rest) { return { info: info, session: null }; }
    var s = openSession(state);
    if (!s) {
      s = buildSession(info, state);
      state.sessions.push(s);
    }
    return { info: info, session: s };
  }

  function setField(ex, si, field, value) {
    var st = ex.sets[si];
    if (!st) { return; }
    var v = value === '' || value == null ? null : Number(value);
    if (v != null && !isFinite(v)) { return; }
    st[field] = v;
  }

  function toggleSet(ex, si) {
    var st = ex.sets[si];
    if (st.done) { st.done = false; return { ok: true }; }
    if (st.reps == null) {
      var low = repsLow(ex.targetReps);
      if (low == null) { return { ok: false, reason: 'Enter the AMRAP reps first.' }; }
      st.reps = low;
    }
    st.done = true;
    return { ok: true };
  }

  // Marks every set done at its planned weight and reps. AMRAP sets are skipped.
  function allAsPlanned(ex) {
    var n = 0;
    ex.sets.forEach(function (st) {
      if (st.weight == null && st.targetWeight != null) { st.weight = st.targetWeight; }
      if (st.reps == null) {
        var low = repsLow(ex.targetReps);
        if (low == null) { return; }
        st.reps = low;
      }
      st.done = true;
      n++;
    });
    return n;
  }

  function applySuggestion(ex) {
    if (!ex.suggestion) { return; }
    ex.sets.forEach(function (st) { st.weight = ex.suggestion.weight; });
    ex.suggestion = null;
  }

  function dismissSuggestion(ex) { ex.suggestion = null; }

  // status: 'done' | 'skipped' | 'rest'. Advances the queue either way.
  function completeCurrent(state, status) {
    var s = openSession(state);
    if (s && status !== 'rest') {
      s.status = status;
      s.finishedAt = new Date().toISOString();
      if (status === 'done' && s.isStrength) {
        s.exercises.forEach(function (ex) {
          if (!ex.pct || ex.scheme !== 'primary' || ex.targetReps !== 'AMRAP') { return; }
          var st = ex.sets.filter(function (x) { return x.done && x.reps != null; })[0];
          if (!st) { return; }
          state.pending[ex.name] = {
            from: ex.oneRM, to: ex.oneRM + repsDelta(st.reps), reps: st.reps,
            pos: s.pos, session: s.name, week: s.week
          };
        });
      }
    }
    state.pos += 1;
  }

  // Best Epley estimate from the most recent completed session that has usable sets.
  function estimateOneRM(state, name) {
    for (var i = state.sessions.length - 1; i >= 0; i--) {
      var s = state.sessions[i];
      if (s.status !== 'done') { continue; }
      var ex = s.exercises.filter(function (e) { return e.name === name; })[0];
      if (!ex) { continue; }
      var best = null;
      ex.sets.forEach(function (st) {
        if (st.done && st.weight != null && st.reps != null && st.reps >= 1 && st.reps <= 12) {
          var e = epley(st.weight, st.reps);
          if (best == null || e > best) { best = e; }
        }
      });
      if (best != null) { return { value: mround(best), session: s.name, date: s.finishedAt }; }
    }
    return null;
  }

  function acceptPending(state, name) {
    var p = state.pending[name];
    if (!p) { return false; }
    var ok = setOneRM(state, name, p.to, 'strength test, week ' + p.week);
    if (ok) { delete state.pending[name]; }
    return ok;
  }

  function dismissPending(state, name) { delete state.pending[name]; }

  function allExerciseNames(state) {
    var seen = {};
    PROGRAM.forEach(function (m) { m.sessions.forEach(function (s) { s.items.forEach(function (i) { seen[i.name] = true; }); }); });
    Object.keys(state.oneRM).forEach(function (n) { seen[n] = true; });
    return Object.keys(seen).sort();
  }

  function toCSV(state) {
    var rows = [['Finished', 'Week', 'Macrocycle', 'Session', 'Status', 'Exercise', 'Slot', 'Set',
      'Target weight', 'Target reps', 'Weight', 'Reps', 'Done']];
    state.sessions.forEach(function (s) {
      s.exercises.forEach(function (ex) {
        ex.sets.forEach(function (st) {
          rows.push([s.finishedAt || s.startedAt, s.week, s.macro, s.name, s.status, ex.name, ex.slot, st.n,
            st.targetWeight, ex.targetReps, st.weight, st.reps, st.done ? 'yes' : 'no']);
        });
      });
    });
    return rows.map(function (r) {
      return r.map(function (c) {
        c = c == null ? '' : String(c);
        return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
      }).join(',');
    }).join('\n');
  }

  return {
    PROGRAM: PROGRAM, SETUP_LIFTS: SETUP_LIFTS, INTENSITY: INTENSITY, PRIMARY_REPS: PRIMARY_REPS,
    PRIMARY_SETS: PRIMARY_SETS, ACCESSORY_SETS: ACCESSORY_SETS, ACCESSORY_REPS: ACCESSORY_REPS,
    TOTAL_WEEKS: TOTAL_WEEKS, QUEUE_TOTAL: QUEUE_TOTAL,
    newState: newState, setOneRM: setOneRM, queueInfo: queueInfo, openSession: openSession,
    ensureCurrent: ensureCurrent, buildSession: buildSession, setField: setField, toggleSet: toggleSet,
    allAsPlanned: allAsPlanned, applySuggestion: applySuggestion, dismissSuggestion: dismissSuggestion,
    completeCurrent: completeCurrent, estimateOneRM: estimateOneRM, acceptPending: acceptPending,
    dismissPending: dismissPending, allExerciseNames: allExerciseNames, lastCompletedEx: lastCompletedEx,
    lastWeight: lastWeight, toCSV: toCSV, mround: mround, repsRange: repsRange, repsTop: repsTop,
    repsLow: repsLow, repsDelta: repsDelta, epley: epley
  };
});
