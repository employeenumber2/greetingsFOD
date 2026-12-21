'use strict';

const $ = selector => document.querySelector(selector);
const title = 'Greetings from Outer Darkness';
const guide = $('#guide');
const promptInput = $('#command');
const response = $('#response');

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem('gfod.' + key);
    localStorage.setItem('gfod.' + key, value);
  } catch {
    // Private browsing and local files can disable storage.
  }
}

let translated = preference('script') === 'shaw';
function shavian(text) {
  return text.replace(/[a-z]+(?:['’][a-z]+)*/gi, word => {
    const key = word.toLowerCase().replace('’', "'");
    return Object.hasOwn(vocabulary, key) ? vocabulary[key] : word;
  });
}

function label(element, english) {
  element.dataset.text = english;
  element.textContent = translated ? shavian(english) : english;
}

function setScript(useShavian) {
  translated = useShavian;
  document.documentElement.classList.toggle('translated', translated);
  document.querySelectorAll('[data-text]').forEach(el => label(el, el.dataset.text || el.textContent));
  $('#echo').classList.toggle('shaw', !translated);
  $('#echo').textContent = translated ? title : shavian(title);
  const toggle = $('#language');
  toggle.title = translated ? 'Switch to English' : 'Switch to Reformed Deseret';
  toggle.setAttribute('aria-label', toggle.title);
  promptInput.placeholder = translated ? shavian('Enter command') : 'Enter command';
}

function toggleScript() {
  setScript(!translated);
  preference('script', translated ? 'shaw' : 'en');
}

$('#language').onclick = toggleScript;

// A hold takes effect on release. Scrolling, selecting text or a second
// finger cancels it, and the subsequent click must not follow a link.
let hold;
let cancelClick = false;
document.addEventListener('pointerdown', event => {
  hold = null;
  cancelClick = false;
  if (event.button !== 0 || !event.isPrimary || event.target.closest('input')) return;
  hold = { x: event.clientX, y: event.clientY, start: event.timeStamp };
});
document.addEventListener('pointermove', event => {
  if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 12) hold = null;
});
document.addEventListener('pointercancel', () => hold = null);
document.addEventListener('contextmenu', event => {
  if (hold && event.pointerType === 'touch') event.preventDefault();
});
document.addEventListener('pointerup', event => {
  if (hold && event.timeStamp - hold.start >= 550) {
    cancelClick = true;
    toggleScript();
  }
  hold = null;
});
document.addEventListener('click', event => {
  if (cancelClick && event.detail) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  cancelClick = false;
}, true);

// Quiet, opt-in sound. No audio context starts until a visitor asks for it.
let audio;
const sound = $('#sound');
if (!window.AudioContext) {
  sound.hidden = true;
  $('.split').hidden = true;
}
sound.onclick = async () => {
  if (!audio) {
    audio = new AudioContext();
    const volume = audio.createGain();
    volume.gain.value = 0;
    volume.gain.linearRampToValueAtTime(0.032, audio.currentTime + 1.5);
    volume.connect(audio.destination);
    for (const hz of [110, 110.16, 164.81, 220, 277.18]) {
      const tone = audio.createOscillator();
      tone.frequency.value = hz;
      tone.connect(volume);
      tone.start();
    }
  }
  const on = sound.getAttribute('aria-pressed') !== 'true';
  if (on) await audio.resume();
  else await audio.suspend();
  sound.setAttribute('aria-pressed', String(on));
  label(sound.lastElementChild, on ? 'Sound on' : 'Sound off');
};

// Reader. Zero is the postcard. Only page numbers and settings are saved.
const pages = [...$('#pages').children];
let page = Math.max(0, Math.min(pages.length, Number.parseInt(preference('page'), 10) || 0));
function updateBookmark() {
  const bookmark = $('#bookmark');
  bookmark.classList.toggle('saved', page > 0);
  label(bookmark, page ? 'Resume ' + page + '/' + pages.length : 'Book One');
}
function showPage(index, focus = true) {
  page = Math.max(0, Math.min(pages.length, index));
  preference('page', String(page));
  updateBookmark();
  $('#cover').hidden = page !== 0;
  $('#reader').hidden = page === 0;
  // Keep the controls in one place, even on the shortest page.
  pages.forEach((el, i) => {
    el.hidden = false;
    el.classList.toggle('off-page', i + 1 !== page);
  });
  $('#reader').style.setProperty('--progress', (page / pages.length) * 100 + '%');
  $('#page-count').textContent = page + ' / ' + pages.length;
  $('#previous').setAttribute('aria-label', page === 1 ? 'Back to title page' : 'Previous page');
  label($('#next span'), page === pages.length ? 'Finish' : 'Next');
  if (focus) {
    (page ? $('#pages') : $('#chapter h2')).focus({preventScroll:true});
    window.scrollTo(0, 0);
  }
}
$('#begin').onclick = () => showPage(1);
$('#previous').onclick = () => showPage(page - 1);
$('#next').onclick = () => {
  if (page < pages.length) showPage(page + 1);
  else {
    showPage(0, false);
    location.hash = 'home';
  }
};

// Only horizontal swipes on the prose change pages. Keep browser edge
// gestures, pinch zoom, vertical scrolling and the explicit Finish action.
const prose = $('#pages');
let swipe;
prose.addEventListener('pointerdown', event => {
  swipe = null;
  if (!event.isPrimary || event.pointerType !== 'touch' ||
      event.clientX < 25 || event.clientX > innerWidth - 25) return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
prose.addEventListener('pointercancel', () => swipe = null);
prose.addEventListener('pointerup', event => {
  if (swipe?.id !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < Math.max(48, Math.abs(dy) * 2)) return;
  hold = null;
  if (dx > 0) showPage(page - 1);
  else if (page < pages.length) showPage(page + 1);
});

function setSize(large) {
  $('#reader').classList.toggle('large', large);
  $('#text-size').setAttribute('aria-pressed', String(large));
}
$('#text-size').onclick = () => {
  const large = !$('#reader').classList.contains('large');
  setSize(large);
  preference('size', large ? 'large' : 'normal');
};

// Browsers can ignore the download attribute for a local file URL. Leave
// the reader open in that case and let the browser display the original.
const postcardLink = $('#cache .action');
const localFile = location.protocol === 'file:';
if (localFile) {
  postcardLink.removeAttribute('download');
  postcardLink.target = '_blank';
  postcardLink.rel = 'noopener';
  postcardLink.querySelector('use').setAttribute('href', '#arrow');
}
function postcardAction(back) {
  const action = localFile ? 'Open image' : 'Save postcard';
  const front = localFile ? 'Open front' : 'Save front';
  label(postcardLink.querySelector('span'), back ? front : action);
}
function flipPostcard() {
  const back = !$('#card img').hidden;
  $('#card img').hidden = back;
  $('.reverse').hidden = !back;
  $('#card').setAttribute('aria-pressed', String(back));
  $('#card').setAttribute('aria-label', back ? 'Show front' : 'Flip postcard');
  postcardAction(back);
  label($('#flip'), back ? 'Show front' : 'Flip postcard');
}
$('#card').onclick = $('#flip').onclick = flipPostcard;

// Each lesson entry contains the letter followed by the intended sound
// and two distractors. Keep the pronunciation examples in Latin script.
const lesson = [
  ['𐑗', 'ch chair', 'sh ship', 'k key'],
  ['𐑨', 'a cat', 'ah palm', 'ay day'],
  ['𐑐', 'p pen', 'b bed', 'f fish'],
  ['𐑑', 't tea', 'd door', 'th thin'],
  ['𐑼', 'er letter', 'ar car', 'or more'],
  ['𐑢', 'w wind', 'v van', 'y yes'],
  ['𐑳', 'u sun', 'oo moon', 'o hot'],
  ['𐑯', 'n net', 'm map', 'ng sing'],
];
// The key, practice rounds and review all share the same pronunciation examples.
function makeSoundKey() {
  for (const [word, sounds] of [['Chapter', lesson.slice(0, 5)], ['One', lesson.slice(5)]]) {
    const row = document.createElement('div');
    const heading = document.createElement('h3');
    heading.textContent = word;
    row.append(heading);
    for (const [letter, correct] of sounds) {
      const [sound, example] = correct.split(' ');
      const item = document.createElement('div');
      const symbol = document.createElement('span');
      symbol.className = 'shaw';
      symbol.textContent = letter;
      const cue = document.createElement('strong');
      cue.textContent = sound;
      const offset = example.indexOf(sound);
      const hint = document.createElement('span');
      hint.append(example.slice(0, offset), cue, example.slice(offset + sound.length));
      item.append(symbol, hint);
      row.append(item);
    }
    $('#sound-key').append(row);
  }
}

let round;
let step = 0;
const missed = new Set();
const answers = $('#answers');
function showLesson(panel) {
  for (const id of ['study', 'lesson', 'complete']) $('#' + id).hidden = id !== panel;
}
function focusLesson() {
  const target = $('#advance').hidden ? answers.querySelector('button:enabled') : $('#advance');
  target.focus({preventScroll:true});
}
function answer(button, show = false) {
  const current = round[step];
  if (button.disabled) return;
  if (show || button.value !== current[1]) missed.add(current);
  if (button.value !== current[1]) {
    button.disabled = true;
    button.classList.add('wrong');
    label($('#feedback span'), 'Try another sound.');
    focusLesson();
    return;
  }
  button.classList.add('right');
  for (const choice of answers.children) choice.disabled = true;
  $('#reveal').hidden = true;
  $('#advance').hidden = false;
  const [sound, example] = current[1].split(' ');
  label($('#feedback span'), show ? 'Answer shown. ' : 'Correct. ');
  $('#example').textContent = current[0] + ' → “' + sound + '” in “' + example + '”';
  focusLesson();
}
function question() {
  if (step === round.length) {
    showLesson('complete');
    const correct = round.length - missed.size;
    label($('#result'), correct + ' of ' + round.length + ' correct on the first try.');
    $('#retry').hidden = missed.size === 0;
    $('#complete a').focus({preventScroll:true});
    return;
  }
  showLesson('lesson');
  $('#letter').textContent = round[step][0];
  $('#score').textContent = (step + 1) + ' / ' + round.length;
  $('#reveal').hidden = false;
  $('#advance').hidden = true;
  label($('#advance span'), step === round.length - 1 ? 'Finish' : 'Next');
  $('#example').textContent = '';
  label($('#feedback span'), '');
  answers.replaceChildren();
  const remaining = round[step].slice(1);
  while (remaining.length) {
    const [value] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
    const [sound, example] = value.split(' ');
    const button = document.createElement('button');
    button.value = value;
    button.textContent = sound;
    button.setAttribute('aria-label', sound + ' as in ' + example);
    const hint = document.createElement('small');
    hint.textContent = example;
    button.append(hint);
    button.onclick = () => answer(button);
    answers.append(button);
  }
  focusLesson();
}
function startRound(sounds) {
  round = sounds;
  step = 0;
  missed.clear();
  question();
}
$('#practice').onclick = () => {
  if (!round) startRound(lesson);
  else {
    showLesson('lesson');
    focusLesson();
  }
};
$('#reference').onclick = () => {
  showLesson('study');
  label($('#practice span'), 'Back to practice');
  $('#principles h2').focus({preventScroll:true});
};
$('#reveal').onclick = () => answer([...answers.children].find(b => b.value === round[step][1]), true);
$('#advance').onclick = () => {
  step++;
  question();
};
$('#retry').onclick = () => startRound([...missed]);
$('#replay').onclick = () => startRound(lesson);

// Hash routes keep back/forward working on a plain static host.
const routes = { home: '', chapter: 'Chapter 1', principles: 'First Principles', cache: 'Cache' };
let route;
function resetPrompt() {
  promptInput.value = '';
  promptInput.blur();
  label(response, '');
}
function navigate() {
  const hash = location.hash.slice(1);
  const first = !route;
  route = Object.hasOwn(routes, hash) ? hash : 'home';
  document.title = routes[route] ? routes[route] + ' — ' + title : title;
  resetPrompt();
  guide.close();
  $('#home').hidden = route !== 'home';
  $('#section').hidden = route === 'home';
  document.querySelectorAll('#section section').forEach(section => section.hidden = section.id !== route);
  if (route === 'chapter') showPage(page, false);
  if (!first) {
    const heading = route === 'home' ? 'h1' : route === 'chapter' && page ? '#pages' : '#' + route + ' h2';
    $(heading).focus({preventScroll:true});
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', navigate);

const commands = {
  chapter: ['1','01','read','book','chapter','chapter one','chapter 1','story'],
  principles: ['2','02','play','game','first principles','principles','learn'],
  cache: ['3','03','cache','store','shop','postcard','postcards'],
  home: ['home','menu','main menu','back'],
  help: ['help','?','commands'],
};
function runCommand(text) {
  const command = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const match = Object.entries(commands).find(([, names]) =>
    names.some(name => name === command || shavian(name) === command));
  if (!match) {
    label(response, 'Unknown command. Try help.');
    promptInput.focus();
    promptInput.select();
    return;
  }
  guide.close();
  resetPrompt();
  if (match[0] === 'help') guide.showModal();
  else if (route === match[0]) navigate();
  else location.hash = match[0];
}
$('#help').onclick = () => guide.showModal();
$('.close').onclick = () => guide.close();
guide.addEventListener('click', event => {
  if (event.target === guide) {
    const box = guide.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) guide.close();
  }
});
document.querySelectorAll('[data-command]').forEach(el => {
  el.onclick = () => runCommand(el.dataset.command);
});
promptInput.oninput = () => {
  const text = promptInput.value.trim();
  const result = shavian(text);
  label(response, result === text ? '' : result);
};
$('#terminal').onsubmit = event => {
  event.preventDefault();
  runCommand(promptInput.value.trim() || 'help');
};
window.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || guide.open || event.isComposing) return;
  if (event.target === promptInput) {
    if (event.key === 'Escape') resetPrompt();
    return;
  }
  if (event.key === 'Escape' && route !== 'home') location.hash = 'home';
  else if (event.key === '?') {
    event.preventDefault();
    guide.showModal();
  } else if (route === 'chapter' && event.key === 'ArrowRight') {
    (page ? $('#next') : $('#begin')).click();
  } else if (route === 'chapter' && event.key === 'ArrowLeft' && page) {
    $('#previous').click();
  } else if (route === 'principles' && !$('#lesson').hidden && /^[123]$/.test(event.key)) {
    answers.children[Number(event.key) - 1].click();
  } else if (route === 'home' && /^[123]$/.test(event.key)) {
    runCommand(event.key);
  } else if (/^[a-z]$/i.test(event.key) || event.key === '/') {
    if (event.key === '/') event.preventDefault();
    promptInput.focus();
  }
});

setSize(preference('size') === 'large');
setScript(translated);
updateBookmark();
postcardAction(false);
makeSoundKey();
navigate();
