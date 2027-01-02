/* Turns Garmin data into targets and advice.
   No page code here: the same data always gives the same advice, so the rules can be tested alone. */
(function (root) {
'use strict';
const PM = id => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;
// Findings are taken from the published abstracts.
const SRC = {
  hiit: ['Helgerud 2007, trial of 40 men', '4 × 4 minutes at 90 to 95% of maximum heart rate, three times a week, raised VO2 max by 7.2% in 8 weeks. The same amount of work at an easy or threshold pace did significantly less.', PM(17414804)],
  hiitMeta: ['Wen 2019, meta-analysis of trials', 'Intervals of 2 minutes or longer, 15 minutes or more in total, kept up for 4 to 12 weeks, gave the largest VO2 max gains.', PM(30733142)],
  easy: ['Silva Oliveira 2024, meta-analysis of 17 studies', 'Mostly easy training with a little very hard work had a small edge for VO2 peak, mainly in highly trained athletes. Race performance improved about equally with other mixes.', PM(38717713)],
  volume: ['Doherty 2020, 137 groups of runners', 'More runs, more distance and more hours a week all went with faster marathons. This is a link, not proof of cause.', PM(31704026)],
  spike: ['Schuster Brandt Frandsen 2025, 5,205 runners with Garmin watches', 'A run more than 10% longer than the longest of the past 30 days went with 52 to 128% more overuse injuries. Week-to-week jumps showed no link, and a high load ratio did not go with more injuries.', PM(40623829)],
  acsm: ['ACSM guideline 2026, 137 reviews', 'Strength: 80% of your one-rep maximum or more, 2 to 3 sets, at least 2 sessions a week. Size: at least 10 sets a week. Training to failure made no consistent difference.', PM(41843416)],
  dose: ['Pelland 2026, 67 studies', 'More weekly sets bring more muscle and strength, but each extra set adds less. Training a lift more often helps strength; for size it hardly matters.', PM(41343037)],
  protein: ['Morton 2018, 49 trials', 'Extra protein helped lifters gain muscle and strength, up to about 1.6 g per kg of body weight a day.', PM(28698222)],
  both: ['Schumann 2022, 43 studies', 'Endurance training did not hold back maximum strength or muscle size. Explosive strength suffered when both were done in the same session.', PM(34757594)],
  economy: ['Llanos-Lagos 2024, meta-analysis', 'Heavy lifting and jump training can improve running economy. Lighter weights seem less effective.', PM(38165636)],
  loss: ['Craven 2022, 69 studies', 'Losing sleep cut physical performance by 7.6% on average. The trials ranged from nights of 6 hours or less to no sleep at all.', PM(35708888)],
  amount: ['Walsh 2021, expert consensus for athletes', 'Needs differ between athletes, so aim for your own. Regularly sleeping under 7 hours goes with more respiratory infections.', PM(33144349)],
  regular: ['National Sleep Foundation panel 2023', 'Steady sleep and wake times matter for health and performance. After short nights, catching up on days off can help.', PM(37684151)],
  late: ['Leota 2025, 14,689 people over a year', 'Exercise ending at least 4 hours before sleep had no link with worse sleep. Later and harder sessions went with shorter sleep and lower HRV.', PM(40234380)],
  caffeine: ['Gardiner 2023, 24 studies', 'To protect your sleep, have a coffee (107 mg of caffeine) at least 8.8 hours before bed, and a pre-workout drink (217 mg) at least 13.2 hours before.', PM(36870101)],
  alcohol: ['Pietilä 2018, 4,098 people', 'Overnight recovery fell by 9, 24 and 39 percentage points after low, moderate and high alcohol intake. The effect was stronger in young people.', PM(29549064)],
  hrv: ['Düking 2021, meta-analysis', 'Letting HRV decide when to train hard gave fewer people who failed to improve. The average performance gain was small and not certain.', PM(34489178)],
  stages: ['Topalidis 2026, sleep tracker test', 'The Garmin watch matched lab sleep stages 63% of the time. Across trackers, deep sleep was the least reliable stage.', PM(43237583)],
  garminVo2: ['Garmin manual, VO2 max ratings', 'Ratings by age and sex, from The Cooper Institute. “Good” starts at the 60th percentile, “excellent” at the 80th and “superior” at the 95th.', 'https://www8.garmin.com/manuals/webhelp/forerunner35/EN-US/GUID-1FBCCD9E-19E1-4E4C-BD60-1793B5B97EB3.html']
};
// Where “good”, “excellent” and “superior” start, for ages 20-29, 30-39 ... 70-79.
const VO2 = {
  MALE: [[45.4, 51.1, 55.4], [44, 48.3, 54], [42.4, 46.4, 52.5], [39.2, 43.4, 48.9], [35.5, 39.5, 45.7], [32.3, 36.7, 42.1]],
  FEMALE: [[39.5, 43.9, 49.6], [37.8, 42.4, 47.4], [36.3, 39.7, 45.3], [33, 36.7, 41.1], [30, 33, 37.8], [28.1, 30.9, 36.7]]
};
const sum = a => a.reduce((x, y) => x + y, 0), avg = a => a.length ? sum(a) / a.length : null;
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
const sd = a => { const m = avg(a); return a.length > 1 ? Math.sqrt(avg(a.map(x => (x - m) ** 2))) : null; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), f15 = m => Math.floor(m / 15) * 15;
const has = x => x != null && !Number.isNaN(x);
const dn = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const dm = s => new Date(s.slice(0, 10) + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const ck = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const hm = m => { m = Math.round(m); return m < 60 ? `${m}\u00a0min` : `${m / 60 | 0}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}`; };
const num = x => Math.round(x).toLocaleString('en-US'), one = x => String(+x.toFixed(1));
// The units chosen in Garmin: metric, statute_us, or statute_uk, which is miles and pounds but climbs in metres.
const units = me => {
  const name = String((me && me.units) || 'metric'), miles = name.startsWith('statute'), feet = miles && !name.includes('uk');
  return { miles, feet, dist: miles ? 1609.344 : 1000, d: miles ? 'mi' : 'km', each: miles ? 'mile' : 'km', lap: miles ? 'Mile' : 'Kilometre', m: feet ? 3.28084 : 1, up: feet ? 'ft' : 'm',
    kg: miles ? 2.204623 : 1, w: miles ? 'lb' : 'kg', add: miles ? '5 lb' : '2.5 kg', body: kg => miles ? String(Math.round(kg * 2.204623)) : one(kg), protein: miles ? '0.73' : '1.6' };
};
const isRun = w => w.type.includes('running'), isStr = w => w.type === 'strength_training';

function coach(D, opt) {
  opt = opt || {};
  const today = dn(D.day), W = D.workouts || [], N = D.nights || [], me = D.me || {}, H = D.hrv || {}, R = D.readiness || {}, L = D.load || {}, E = D.endurance || {}, U = units(me);
  const since = n => W.filter(w => today - dn(w.start) < n);
  // ---- sleep
  const n7 = N.filter(n => today - dn(n.d) < 7), n14 = N.filter(n => today - dn(n.d) < 14);
  const sleep7 = avg(n7.map(n => n.min)), bed7 = avg(n7.map(n => n.start)), spread = n14.length > 4 ? sd(n14.map(n => n.start)) : null;
  const need = avg(N.map(n => n.need).filter(has)) || 480, awake = avg(N.map(n => n.awake).filter(has)) || 15;
  const usualWake = N.length ? f15(med(N.map(n => n.end)) + 7) : me.wake || 480, wake = has(opt.wake) ? opt.wake : usualWake;
  const latest = f15(wake - 420 - awake), goal = Math.min(latest, f15(wake - need - awake));
  // First the latest bedtime that still gives 7 hours, then half an hour earlier each week.
  const bed14 = med(n14.map(n => n.start)), step = Math.max(goal, Math.min(latest, has(bed14) && bed14 <= latest ? f15(bed14) - 30 : latest));
  const day = { wake, bed: step, goal, inBed: step - 15, train: step - 240, coffee: f15(step - 528), pre: f15(step - 792), usualWake, sleeps: wake - step - awake };
  const split = (() => { const o = N.filter(n => has(n.hrv) && has(n.score)); for (const at of [step, f15(med(o.map(n => n.start)) || 0)]) { const a = o.filter(n => n.start <= at), b = o.filter(n => n.start > at); if (a.length > 5 && b.length > 5) return { at, n: [a.length, b.length], hrv: [avg(a.map(n => n.hrv)), avg(b.map(n => n.hrv))], score: [avg(a.map(n => n.score)), avg(b.map(n => n.score))] }; } return null; })();
  // ---- recovery
  const hd = H.days || [], lastH = hd[hd.length - 1] || [], lo = lastH[3], hi = lastH[4], hrvLow = has(H.week) && has(lo) && H.week < lo;
  let lowDays = 0; for (let i = hd.length - 1; i >= 0 && has(hd[i][2]) && has(hd[i][3]) && hd[i][2] < hd[i][3]; i--) lowDays++;
  const full = R.at && R.recovery ? new Date(new Date(R.at.slice(0, 19)).getTime() + R.recovery * 6e4) : null, asOf = new Date(D.synced || D.day + 'T12:00');
  const fullDay = full && full > asOf ? dn(full.toLocaleDateString('sv')) : null;
  const known = has(R.score) || has(H.week) || has(L.ratio);
  const state = !known ? 'unknown' : (has(R.score) && R.score < 25) || (hrvLow && L.ratio > 1.5) ? 'red' : (has(R.score) && R.score < 50) || hrvLow || L.ratio > 1.5 ? 'amber' : 'green';
  const fmax = me.maxHr, bpm = p => Math.round(fmax * p / 5) * 5, easyLo = fmax ? bpm(.65) : null, easyHi = fmax ? bpm(.75) : null, hardLo = fmax ? bpm(.9) : null, hardHi = fmax ? bpm(.95) : null;
  const easyTxt = fmax ? `${easyLo} to ${easyHi} bpm` : 'a pace where you can talk', hardTxt = fmax ? `${hardLo} to ${hardHi} bpm` : '90 to 95% of your maximum heart rate';
  // ---- training
  const runs = W.filter(isRun), r28 = since(28).filter(isRun), s28 = since(28).filter(isStr), runWk = r28.length / 4, strWk = s28.length / 4;
  const z5 = sum(since(28).map(w => w.zones[4])) / 60 / 4, z5all = sum(W.map(w => w.zones[4])) / 60, topHr = Math.max(0, ...W.map(w => w.maxHr || 0));
  const zs = r28.reduce((a, w) => a.map((x, i) => x + w.zones[i]), [0, 0, 0, 0, 0]), easyShare = sum(zs) > 1800 ? sum(zs.slice(0, 3)) / sum(zs) * 100 : null;
  const dist30 = W.filter(w => isRun(w) && today - dn(w.start) <= 30).map(w => (w.dist || 0) / U.dist), longest = Math.max(0, ...dist30), cap = longest * U.dist > 1000 ? Math.floor(longest * 11) / 10 : null;
  const days = [...new Set(runs.map(w => dn(w.start)))].sort((a, b) => a - b), gaps = days.slice(1).map((d, i) => [d - days[i], days[i], d]);
  const gap = gaps.reduce((a, g) => g[0] > a[0] ? g : a, [0]), idle = days.length ? dn(D.synced || D.day) - days[days.length - 1] : null;
  const logged = s28.filter(w => (w.lifts || []).length).length;
  const ends = W.map(w => { const m = +w.start.slice(11, 13) * 60 + +w.start.slice(14, 16) + w.dur / 60, n = N.find(x => dn(x.d) === dn(w.start) + 1); return { w, gap: n ? n.start + 1440 - m : null }; }).filter(x => has(x.gap));
  const lateN = ends.filter(x => x.gap < 240).length;
  const V = (D.vo2 || []).filter(x => has(x[1])), vo = V.length ? V[V.length - 1][1] : null, voPeak = V.length ? V.reduce((a, x) => x[1] > a[1] ? x : a) : null;
  const decade = Math.floor(me.age / 10), rated = (VO2[me.sex] || [])[decade - 2], level = rated ? Math.max(0, [vo < rated[0], vo < rated[1], true].indexOf(true)) : null, voGoal = rated ? rated[level] : voPeak && voPeak[1];
  const tiers = (E.tiers || []).filter(t => has(t[1])), nextTier = tiers.find(t => t[1] > E.score), protein = me.kg ? Math.round(me.kg * 1.6) : null;
  const hb = L.high || [], kgOld = me.kgDate && today - dn(me.kgDate) > 60;
  const rhr28 = med(N.map(n => n.rhr).filter(has)), rhr7 = avg(n7.map(n => n.rhr).filter(has));
  const waits = [hrvLow && `your 7-day HRV is back above ${lo}`, has(R.score) && R.score < 50 && 'readiness is 50 or more', L.ratio > 1.5 && 'your load ratio is 1.5 or less'].filter(Boolean);
  const wait = waits.length > 1 ? `${waits.slice(0, -1).join(', ')} and ${waits[waits.length - 1]}` : waits[0] || 'you feel rested';

  // ---- today's headline
  const weekday = d => new Date(iso(d) + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' });
  const shortSleep = has(sleep7) && sleep7 < need - 30;
  let verdict = { red: fullDay > today ? `Rest until ${weekday(fullDay)}` : 'Rest today', amber: 'Keep today easy', green: 'You can train hard today', unknown: 'Train by feel today' }[state];
  if (shortSleep) verdict += `, and be asleep by ${ck(step)}`;
  const why = [];
  if (hrvLow) why.push(`Your 7-day HRV is ${H.week}, and it has been under your usual ${lo} to ${hi} for ${lowDays} ${lowDays === 1 ? 'day' : 'days'}.`); else if (has(H.week) && has(lo)) why.push(`Your 7-day HRV of ${H.week} is ${H.week > hi ? 'above' : 'inside'} your usual ${lo} to ${hi}.`);
  if (has(L.ratio)) why.push(`Training load is ${L.ratio} times what your body is used to${L.ratio > 1.5 ? ', and 1.5 is the upper limit' : ''}.`);
  if (has(sleep7)) why.push(`You slept ${hm(sleep7)} a night this week and need about ${hm(need)}.`);

  // ---- what to change, biggest first
  const P = [], add = (weight, short, o) => P.push({ ...o, rank: weight * (.5 + .5 * clamp(short, 0, 1)) });
  if (has(sleep7) && (shortSleep || bed7 > latest)) add(1, (need - sleep7) / 120, { id: 'sleep', title: 'Fall asleep earlier', from: ck(bed7), to: ck(step), unit: 'asleep by', brief: `Up at ${ck(wake)}, last coffee ${ck(day.coffee)}, in bed ${ck(day.inBed)}`,
    why: `${ck(step)} is ${step === latest ? 'the latest bedtime that still gives you 7 hours' : 'your next step'} if you get up at ${ck(wake)}.${step > goal ? ` Your full need of ${hm(need)} means ${ck(goal)}.` : ''}`,
    how: [`Get up at ${ck(wake)} every day, so your body learns the rhythm.`, `Have your last coffee by ${ck(day.coffee)}, and any pre-workout drink by ${ck(day.pre)}.`, `Be in bed, phone away, by ${ck(day.inBed)}.`, step > goal ? `Then go 30 minutes earlier each week until you reach ${ck(goal)}.` : 'Hold this time on weekends too.'],
    gain: split && split.hrv[0] - split.hrv[1] >= 3 && split.score[0] > split.score[1] ? `Your own nights back this up. Asleep by ${ck(split.at)}: HRV ${num(split.hrv[0])}, sleep score ${num(split.score[0])}. Later: HRV ${num(split.hrv[1])}, score ${num(split.score[1])}.` : 'Losing sleep cut physical performance by 7.6% on average across 69 studies.', src: ['loss', 'caffeine', 'regular'] });
  if (runWk < 2.5) add(.9, (3 - runWk) / 3, { id: 'runs', title: 'Run three times a week, every week', from: one(runWk), to: '3', unit: 'runs a week', brief: cap ? `Two easy, one hard, none over ${cap} ${U.d}` : 'Two easy, one hard',
    why: (gap[0] >= 14 ? `You didn’t run for ${gap[0]} days (${dm(iso(gap[1]))} to ${dm(iso(gap[2]))}), then ran ${days.filter(d => d >= gap[2]).length} times in ${today - gap[2] + 1} days.` : has(idle) ? `Your last run was ${idle === 0 ? 'today' : idle === 1 ? 'yesterday' : idle + ' days ago'}.` : 'You have no runs in the last 90 days.') + (voPeak && voPeak[1] - vo > .5 ? ` Your VO2 max has dropped from ${voPeak[1]} to ${vo} since ${dm(voPeak[0])}.` : ''),
    how: ['Start with three runs of 30 to 45 minutes.', `Keep two of them easy: ${fmax ? easyTxt + ', ' : ''}able to talk in full sentences.`, cap ? `Keep every run under ${cap} ${U.d} for now, 10% more than your recent longest.` : 'Add distance slowly: at most 10% over your longest recent run.'],
    gain: 'Runners who ran more often and further each week had faster marathons. Single runs that jump in length are the ones linked with injury.', src: ['volume', 'spike'] });
  if (z5 < 8) add(.75, (10 - z5) / 10, { id: 'hard', title: 'Make one run a week properly hard', from: one(z5), to: '10+', unit: 'zone 5 min a week', brief: `4 × 4 min at ${hardTxt}${state === 'green' ? '' : hrvLow ? ', once HRV is back in range' : ', once you are recovered'}`,
    why: (me.floors && z5all < 1 ? `You have spent no real time above ${me.floors[4]} bpm in 90 days.` : `You average ${one(z5)} minutes a week in zone 5.`) + (has(hb[0]) && hb[0] < hb[1] ? ` Garmin sees the same gap: your high-aerobic load is ${num(hb[0])}, and its target is ${num(hb[1])} to ${num(hb[2])}.` : ''),
    how: [`Warm up for 10 minutes. Then run 4 × 4 minutes at ${hardTxt}, with 3 minutes of easy jogging between.`, state === 'green' ? 'You are recovered enough to do it this week.' : `Wait until ${wait}.`, 'Once a week is enough while you build the habit.'],
    gain: `Men who did this three times a week raised their VO2 max by 7.2% in 8 weeks.${vo ? ` For you that would be ${one(vo * 1.072)}, but expect less from once a week.` : ''}`, src: ['hiit', 'hiitMeta'] });
  if (strWk < 2 || logged < s28.length) add(.6, Math.max((2 - strWk) / 2, s28.length ? 1 - logged / s28.length : 1), { id: 'strength', title: strWk < 2 ? 'Lift twice a week and log every set' : 'Log every set you lift', from: one(strWk), to: '2', unit: 'sessions a week', brief: '3 sets of 5 to 8 reps, with the weight saved on your watch', ...(strWk >= 2 ? { from: String(logged), to: String(s28.length), unit: 'sessions with weights' } : {}),
    why: s28.length && logged < s28.length ? `${logged ? `Only ${logged}` : 'None'} of your ${s28.length} sessions in the last four weeks ${logged === 1 ? 'has' : 'have'} weights saved, so there is no way to see if you are getting stronger.` : 'Two sessions a week is the point where strength gains clearly improve.',
    how: ['Main lifts: 3 sets of 5 to 8 reps, heavy enough that 8 is hard (about 80% of your maximum).', 'For size, reach at least 10 sets a week for each muscle.', `Press the lap button after each set and enter the weight. Add ${U.add} once you reach 8 reps in every set.`, ...(protein ? [`Eat about ${protein} g of protein a day.`] : [])],
    gain: 'Heavy loads, 2 to 3 sets and two or more sessions a week gave the best strength gains. Heavy lifting can also make your running more economical.', src: ['acsm', 'dose', 'protein', 'economy'] });
  if (lateN >= 3) add(.5, lateN / 8, { id: 'evening', title: 'Finish training earlier', from: String(lateN), to: '0', unit: 'late sessions', brief: `Be done by ${ck(day.train)}`, why: `For a ${ck(step)} bedtime, be done by ${ck(day.train)}.`, how: ['Move hard sessions to the afternoon.', 'If you can only train late, keep it light.'], gain: 'Exercise ending 4 hours or more before sleep showed no link with worse sleep.', src: ['late'] });
  P.sort((a, b) => b.rank - a.rank);

  // ---- every number worth watching
  const M = [], m = (group, name, when, o) => M.push({ group, name, when, ...o }), st = (good, close) => good ? 'good' : close ? 'close' : 'off';
  if (has(sleep7)) m('Recovery', 'Sleep per night', 'Daily, as a 7-night average', { now: hm(sleep7), goal: hm(need), v: sleep7, zone: [need, 600], scale: [240, 600], status: st(sleep7 >= need - 30, sleep7 >= 420), how: `Never plan for under 7 hours. ${hm(need)} is what Garmin estimates you need on average.`, src: ['amount', 'loss'] });
  if (has(bed7)) m('Recovery', 'Time you fall asleep', 'Daily, as a 7-night average', { now: ck(bed7), goal: `${ck(step)}, then ${ck(goal)}`, v: bed7, zone: [-120, step], scale: [-120, 300], status: st(bed7 <= step + 10, bed7 <= step + 45), how: `Coffee until ${ck(day.coffee)}, training until ${ck(day.train)}, in bed by ${ck(day.inBed)}.`, src: ['caffeine', 'late', 'alcohol'] });
  if (has(spread)) m('Recovery', 'How much your bedtime varies', 'Weekly', { now: `±${Math.round(spread)} min`, goal: 'under ±30 min', v: spread, zone: [0, 30], scale: [0, 120], status: st(spread <= 30, spread <= 45), how: 'The value of a steady rhythm is well supported. The 30 minutes is a rule of thumb.', src: ['regular'] });
  if (has(H.week) && has(lo)) m('Recovery', 'HRV, 7-day average', 'Daily, before you choose a session', { now: `${H.week} ms`, goal: `${lo} to ${hi} ms`, v: H.week, zone: [lo, hi], scale: [Math.min(lo - 30, H.week - 5), hi + 15], status: st(H.week >= lo, H.week >= lo - 4), how: 'Under your range: train easy or rest. Inside it: go ahead with the hard session.', src: ['hrv'] });
  if (has(rhr7) && has(rhr28)) m('Recovery', 'Resting heart rate, 7-day average', 'Weekly', { now: `${Math.round(rhr7)} bpm`, goal: `${Math.round(rhr28) + 2} or lower`, v: rhr7, zone: [rhr28 - 10, rhr28 + 2], scale: [rhr28 - 10, rhr28 + 14], status: st(rhr7 <= rhr28 + 2.5, rhr7 <= rhr28 + 4), how: `Your four-week normal is ${Math.round(rhr28)}. Several days well above it point to fatigue, alcohol or illness.`, src: [] });
  if (has(L.ratio)) m('Recovery', 'Training load ratio', 'Weekly', { now: `${L.ratio}×`, goal: '0.8 to 1.5×', v: L.ratio, zone: [.8, 1.5], scale: [0, 2.5], status: st(L.ratio >= .8 && L.ratio <= 1.5, L.ratio >= .6 && L.ratio <= 1.7), how: 'Garmin’s range for building fitness without digging a hole. Read it as a freshness guide, not an injury forecast.', src: ['spike'] });
  m('Endurance', 'Runs a week', 'Weekly', { now: one(runWk), goal: '3', v: runWk, zone: [3, 5], scale: [0, 5], status: st(runWk >= 2.75, runWk >= 2), how: 'Two easy runs and one hard one. Three a week is also what the interval study used.', src: ['volume', 'hiit'] });
  m('Endurance', 'Minutes in zone 5 a week', 'Weekly', { now: one(z5), goal: '10 or more', v: z5, zone: [10, 25], scale: [0, 25], status: st(z5 >= 9.5, z5 >= 5), how: `One session of 4 × 4 minutes at ${hardTxt}. Heart rate takes a minute or two to climb, so it shows up as roughly 10 minutes.`, src: ['hiit', 'hiitMeta'] });
  if (has(easyShare)) m('Endurance', 'Share of running that is easy', 'Weekly', { now: `${Math.round(easyShare)}%`, goal: 'about 80%', v: easyShare, zone: [75, 90], scale: [0, 100], status: st(easyShare >= 74, easyShare >= 60), how: `Zones 1 to 3${me.floors ? `, under ${me.floors[3]} bpm` : ''}. On easy days hold ${easyTxt}.`, src: ['easy'] });
  if (cap) m('Endurance', 'Longest run', 'Before every long run', { now: `${one(longest)} ${U.d}`, goal: `next at most ${cap} ${U.d}`, v: longest, zone: [0, cap], scale: [0, cap * 1.5], status: 'limit', how: 'This is a limit, not a goal: 10% over your longest run of the last 30 days.', src: ['spike'] });
  if (vo) m('Endurance', 'VO2 max', 'Monthly', { now: one(vo), goal: one(voGoal), v: vo, zone: [voGoal, Math.max(voGoal + 6, vo + 2)], scale: [Math.min(35, Math.floor(vo) - 5), Math.max(voGoal + 6, vo + 2)], status: st(vo >= voGoal, vo >= voGoal - 2), how: `${rated ? `${voGoal} is where Garmin’s ${['“good”', '“excellent”', '“superior”'][level]} rating starts for ${me.sex === 'MALE' ? 'men' : 'women'} aged ${decade * 10} to ${decade * 10 + 9}.` : 'Your best in the last 90 days.'}${voPeak && voPeak[1] - vo > .5 ? ` First get back to ${voPeak[1]}, where you were on ${dm(voPeak[0])}.` : ''}`, src: ['garminVo2', 'hiit'] });
  if (E.score) m('Endurance', 'Endurance score', 'Monthly', { now: num(E.score), goal: nextTier ? num(nextTier[1]) : 'hold', v: E.score, zone: [nextTier ? nextTier[1] : E.score, E.max], scale: [E.min, Math.min(E.max, (nextTier ? nextTier[1] : E.score) + 1500)], status: st(!nextTier, nextTier && nextTier[1] - E.score < 100), how: nextTier ? `${num(nextTier[1])} is where Garmin’s “${nextTier[0]}” level starts. It follows from the numbers above, so don’t chase it directly.` : 'You are at Garmin’s top level.', src: [] });
  m('Strength', 'Strength sessions a week', 'Weekly', { now: one(strWk), goal: '2 or more', v: strWk, zone: [2, 4], scale: [0, 4], status: st(strWk >= 2, strWk >= 1.5), how: 'Running on the same day is fine for strength and size. For jumps and sprints, do the two in separate sessions.', src: ['acsm', 'both'] });
  m('Strength', 'Sessions with weights saved', 'After every session', { now: `${logged} of ${s28.length}`, goal: 'all', v: s28.length ? logged / s28.length * 100 : 0, zone: [95, 100], scale: [0, 100], status: s28.length ? st(logged === s28.length, logged / s28.length >= .6) : 'off', how: 'Lap button after each set, then the weight. The two rows below can’t be measured without it.', src: [] });
  m('Strength', 'Weight on your main lifts', 'Every session', { now: 'Not logged', goal: '80% of max, 3 × 5 to 8', status: 'none', how: `Add ${U.add} when you reach 8 reps in every set. You don’t need to train to failure.`, src: ['acsm', 'dose'] });
  m('Strength', 'Sets for each muscle', 'Weekly', { now: 'Not logged', goal: '10 or more', status: 'none', how: 'Spread over two sessions. More still helps, but each extra set adds less.', src: ['acsm', 'dose'] });
  if (protein) m('Strength', 'Protein a day', 'Daily', { now: 'Not tracked', goal: `${protein} g`, status: 'none', how: `${U.protein} g for each of your ${U.body(me.kg)} ${U.w}.${kgOld ? ` That weight is from ${dm(me.kgDate)}, so update it in Garmin if it has changed.` : ''}`, src: ['protein'] });

  // ---- the next seven days
  const plan = [], ready = state === 'green', A = 'Squat, bench press, row', B = 'Deadlift, overhead press, pull-up', longTo = Math.min(75, Math.max(45, Math.round((avg(r28.map(w => w.dur / 60)) || 40) / 5) * 5 + 5));
  for (let i = 1; i <= 7; i++) {
    const d = today + i, wd = new Date(d * 864e5).getUTCDay(), resting = state === 'red' && (fullDay ? d < fullDay : i === 1);
    const S = resting ? ['rest', 'Rest', 'A walk is fine. Put the effort into sleep.']
      : [ready ? ['run', 'Long easy run', `${longTo} min at ${easyTxt}${cap ? `, at most ${cap} ${U.d}` : ''}.`] : ['run', 'Short easy run', `30 min at ${easyTxt}. Walk if it feels hard.`],
        ['str', 'Strength A', `${A}. ${ready ? '3' : '2 to 3'} sets of 5 to 8 reps.`], ['run', 'Easy run', `40 min at ${easyTxt}.`], ['rest', 'Rest', 'Keep legs fresh for tomorrow’s intervals.'],
        ['hard', ready ? 'Intervals' : 'Intervals, if recovered', `4 × 4 min at ${hardTxt}, 3 min easy between.${ready ? '' : ` Only if ${hrvLow ? `HRV is back above ${lo}` : 'you feel recovered'}. If not, run 40 min easy.`}`],
        ['str', 'Strength B', `${B}. 3 sets of 5 to 8 reps.`], ['rest', 'Rest', 'Sleep as long as you need.']][wd];
    plan.push({ d: iso(d), kind: S[0], title: S[1], text: S[2] });
  }

  // ---- one line of coaching for a workout
  const review = w => {
    const o = [], z = w.zones, t = sum(z), far = (w.dist || 0) > 1000, km = (w.dist || 0) / U.dist, id = dn(w.start);
    if (isRun(w)) {
      // Hard means zones 4 and 5 together: up to a fifth is still an easy run, more than 35% is a hard one.
      // In between, 5 minutes in zone 5 make it hard too: intervals often show up as little more than that.
      if (t > 600) { const fl = me.floors || [], hard = (z[3] + z[4]) / t, mins = `${Math.round((z[3] + z[4]) / 60)} of ${Math.round(t / 60)} minutes in zones 4 and 5`;
        if (z[4] >= 480) o.push(`Real interval work: ${Math.round(z[4] / 60)} minutes in zone 5. Follow it with an easy day.`);
        else if (z[3] / t > .35) o.push(`This was a tempo run: ${Math.round(z[3] / 60)} of ${Math.round(t / 60)} minutes in zone 4${fl[3] ? ` (${fl[3]} to ${fl[4]} bpm)` : ''}. It costs a lot of recovery, so count it as your hard run. For bigger VO2 max gains, swap it for 4 × 4 minutes at ${hardTxt}.`);
        else if (hard > .35 || (hard > .2 && z[4] >= 300)) o.push(`This was a hard run: ${mins}. Count it as your hard run of the week, and follow it with an easy day.`);
        else if (hard > .2) o.push(`In between: ${mins}. That is too much for an easy run and too little for a hard one. On easy days hold ${easyTxt}.`);
        else o.push(`Good easy run: ${Math.round(sum(z.slice(0, 3)) / t * 100)}% of it in zones 1 to 3.${w.hr > easyHi ? '' : ' This is how most of your runs should look.'}`); }
      const before = runs.filter(x => x !== w && x.start < w.start && id - dn(x.start) <= 30 && x.dist > 1000).map(x => x.dist / U.dist), mx = Math.max(0, ...before);
      if (far && mx && km > mx * 1.1) o.push(`It was ${Math.round((km / mx - 1) * 100)}% longer than your longest run in the 30 days before (${one(mx)} ${U.d}). Keep jumps under 10%.`);
      else if (far && !mx && id - dn(W[W.length - 1].start) > 30) o.push('It was your first outdoor run in over 30 days, so the distance was a jump in itself.');
    } else if (isStr(w)) o.push((w.lifts || []).length ? 'Weights are saved, so you can compare each lift with last time.' : `Saved as ${w.sets > 1 ? w.sets + ' sets' : 'one long set'} with no weights, so it can’t show progress. Press lap after each set and enter the weight.`);
    else o.push('This adds to your training load, but not to your running or strength targets.');
    const e = ends.find(x => x.w === w); if (e && e.gap < 240) o.push(`It ended ${one(e.gap / 60)} hours before you fell asleep. Aim for 4.`);
    return o;
  };
  const cautions = []; if (fmax) cautions.push(`The heart rate targets assume your maximum is ${fmax}, as set in Garmin.${topHr ? ` Your highest in the last 90 days is ${Math.round(topHr)}.` : ''} If an all-out last interval stays well below ${hardLo}, lower the maximum in Garmin and these targets follow.`);
  return { verdict, state, why, day, need, sleep7, bed7, split, lowDays, priorities: P, metrics: M, plan, review, cautions, cap, hrvRange: [lo, hi], runWk, z5, strWk, logged, str: s28.length };
}
coach.units = units; coach.SRC = SRC; coach.fmt = { ck, hm, num, one, dm, avg };
root.coach = coach;
if (typeof module !== 'undefined') module.exports = coach;
})(typeof window !== 'undefined' ? window : globalThis);
