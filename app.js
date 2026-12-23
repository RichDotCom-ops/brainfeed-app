/* Brainfeed — learn-by-scrolling prototype.
   Vanilla JS, localStorage only. No account, no server, no analytics. */
(function(){
'use strict';

/* ---------------- topics ---------------- */
var GLYPHS = {
  science:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#2B50E0" stroke-width="1.7"><circle cx="12" cy="12" r="1.8" fill="#2B50E0" stroke="none"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(65 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-65 12 12)"/></svg>',
  space:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#F2A93B" stroke-width="1.7"><circle cx="12" cy="12" r="5.4"/><ellipse cx="12" cy="12" rx="10" ry="3" transform="rotate(-18 12 12)"/></svg>',
  history:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#F0563A" stroke-width="1.7" stroke-linecap="round"><path d="M4 20.5h16"/><path d="M5.5 20.5v-9"/><path d="M18.5 20.5v-9"/><path d="M9.5 20.5v-9"/><path d="M14.5 20.5v-9"/><path d="M3.5 11.5 12 4l8.5 7.5Z"/></svg>',
  body:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#2B50E0" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.3 4.8 13a4.9 4.9 0 0 1 0-6.9 5 5 0 0 1 7 0l.2.2.2-.2a5 5 0 0 1 7 0 4.9 4.9 0 0 1 0 6.9Z"/><path d="M4 12h4l1.6-2.8 2.2 5 1.7-2.2H20"/></svg>',
  psych:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#D9940D" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 5.2a5.4 5.4 0 1 1 3.6 9.5c-.7.3-1 .8-1.1 1.6l-.1.9h-1.2l-.1-.9c-.1-.8-.4-1.3-1.1-1.6a5.4 5.4 0 0 1 0-9.5Z"/><path d="M9.8 20.5h4.4"/></svg>',
  money:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.7"><circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3.4"/></svg>',
  words:'<span style="font-weight:800;font-size:16px;color:#F0563A;">Aa</span>',
  how:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#D9940D" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>'
};
var WELLS = {
  science:'background:rgba(43,80,224,.12);', space:'background:rgba(242,169,59,.16);',
  history:'background:rgba(240,86,58,.12);', body:'background:rgba(43,80,224,.12);',
  psych:'background:rgba(245,185,63,.18);', money:'background:rgba(17,17,17,.07);',
  words:'background:rgba(240,86,58,.12);', how:'background:rgba(245,185,63,.18);'
};
var TOPICS = [
  { id:'science', name:'Science',          desc:'How the natural world works' },
  { id:'space',   name:'Space',            desc:'Planets, stars, the big picture' },
  { id:'history', name:'History',          desc:'Stories stranger than fiction' },
  { id:'body',    name:'The Body',         desc:'Brain, sleep, senses, health' },
  { id:'psych',   name:'Psychology',       desc:'Why your mind does what it does' },
  { id:'money',   name:'Money',            desc:'How money and markets work' },
  { id:'words',   name:'Words',            desc:'Origins and language surprises' },
  { id:'how',     name:'How Things Work',  desc:'Everyday machines, explained' }
];
var TOPIC_NAME = {}; TOPICS.forEach(function(t){ TOPIC_NAME[t.id]=t.name; });
var ALL_CARDS = window.BF_CARDS.concat(window.BF_CARDS_EXTRA || []);
var CARDS = {}; ALL_CARDS.forEach(function(c){ CARDS[c.id]=c; });

/* ---------------- state ---------------- */
function load(k, dflt){ try{ var v=localStorage.getItem('bf_'+k); return v?JSON.parse(v):dflt; }catch(e){ return dflt; } }
function save(k, v){ try{ localStorage.setItem('bf_'+k, JSON.stringify(v)); }catch(e){} }
function todayKey(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }

var state = {
  onboarded: load('onboarded', false),
  topics: load('topics', { science:true, space:true, history:true, body:true, psych:true, money:false, words:true, how:false }),
  likes: load('likes', {}),
  saves: load('saves', []),           /* array of card ids, newest first */
  quiz: load('quiz', {}),             /* id -> {done:true, correct:true} */
  stats: load('stats', {})            /* dateKey -> {seen:[], seconds:0, passed:[]} */
};
function dayStats(){
  var k = todayKey();
  if(!state.stats[k]) state.stats[k] = { seen:[], seconds:0, passed:[] };
  return state.stats[k];
}
function persist(){ save('topics',state.topics); save('likes',state.likes); save('saves',state.saves);
  save('quiz',state.quiz); save('stats',state.stats); save('onboarded',state.onboarded); }

/* ---------------- no-repeat cycle memory ----------------
   Every card that becomes the active card is marked seen for the current
   cycle and never drawn again until the whole enabled pool has been seen.
   When the pool runs dry a new cycle starts: the seen-set clears, but the
   last 30 seen cards stay held out for the first stretch of the new cycle
   so nothing repeats back-to-back across the boundary. Likes and saves
   live in their own state and are untouched by cycle resets. */
var cycle = load('seenCycleV1', null);
if(!cycle || !Array.isArray(cycle.order) || !Array.isArray(cycle.hold))
  cycle = { n:1, order:[], hold:[], holdActive:false };
var seenSet = {};
cycle.order.forEach(function(id){ seenSet[id]=1; });
function saveCycle(){ save('seenCycleV1', cycle); }
function markSeen(id){
  if(seenSet[id]) return;
  seenSet[id] = 1;
  cycle.order.push(id);
  saveCycle();
}
function startNewCycle(){
  cycle.hold = cycle.order.slice(-30);
  cycle.order = [];
  seenSet = {};
  cycle.holdActive = cycle.hold.length > 0;
  cycle.n++;
  saveCycle();
}

/* ---------------- helpers ---------------- */
function $(s, r){ return (r||document).querySelector(s); }
function $$(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }
function fmt(n){ return n>=1000 ? (Math.round(n/100)/10).toString().replace(/\.0$/,'')+'k' : String(n); }
function readLabel(sec){ return sec>=60 ? Math.round(sec/60)+' min read' : sec+' sec read'; }
function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i];a[i]=a[j];a[j]=t; } return a; }
var toastTimer=null;
function toast(msg){ var t=$('#toast'); t.textContent=msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){ t.classList.remove('on'); },1900); }

var ICON = {
  heart:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.3 4.8 13a4.9 4.9 0 0 1 0-6.9 5 5 0 0 1 7 0l.2.2.2-.2a5 5 0 0 1 7 0 4.9 4.9 0 0 1 0 6.9Z"/></svg>',
  bookmark:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.9" stroke-linejoin="round"><path d="M6.8 4h10.4a.8.8 0 0 1 .8.8V20l-6-4.2L6 20V4.8a.8.8 0 0 1 .8-.8Z"/></svg>',
  share:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3.5"/><path d="m7 7.5 5-5 5 5"/><path d="M5 13.5v6A1.5 1.5 0 0 0 6.5 21h11A1.5 1.5 0 0 0 19 19.5v-6"/></svg>',
  check:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4.8 12.4 4.6 4.6L19.2 7"/></svg>',
  play:'<svg class="ic-play" width="21" height="21" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M8.6 5.4v13.2c0 .9 1 1.5 1.8 1L19.9 13a1.2 1.2 0 0 0 0-2L10.4 4.4c-.8-.5-1.8.1-1.8 1Z"/></svg>',
  playSm:'<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8.6 5.4v13.2c0 .9 1 1.5 1.8 1L19.9 13a1.2 1.2 0 0 0 0-2L10.4 4.4c-.8-.5-1.8.1-1.8 1Z"/></svg>',
  stopSm:'<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/></svg>',
  book:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-1.8-1.6-4-2.2-7-2.2v14c3 0 5.2.6 7 2.2 1.8-1.6 4-2.2 7-2.2v-14c-3 0-5.2.6-7 2.2Z"/><path d="M12 6v14"/></svg>'
};

/* ---------------- deck ---------------- */
var feedEl = $('#feed');
var deckIds = [];
function pool(){ return ALL_CARDS.filter(function(c){ return state.topics[c.topic]; }); }
/* Cards that can still be drawn: enabled topics, not seen this cycle, not
   already sitting in the deck. Held-out cards (the previous cycle's last
   30) only become eligible when includeHeld is true. */
function eligible(includeHeld){
  var inDeck = {};
  deckIds.forEach(function(id){ inDeck[id]=1; });
  return pool().filter(function(c){
    if(seenSet[c.id] || inDeck[c.id]) return false;
    if(!includeHeld && cycle.holdActive && cycle.hold.indexOf(c.id)>-1) return false;
    return true;
  });
}
function weave(p, size){
  var quizzes = shuffle(p.filter(function(c){ return c.type==='quiz'; }));
  var rest = shuffle(p.filter(function(c){ return c.type!=='quiz'; }));
  var batch = rest.slice(0, size);
  /* weave quizzes in every ~5-6 cards */
  var qi = 0;
  for(var pos=4; pos<batch.length && qi<quizzes.length; pos+=5){ batch.splice(pos,0,quizzes[qi++]); }
  if(qi<quizzes.length && batch.length>=3) batch.push(quizzes[qi]);
  return batch.map(function(c){ return c.id; });
}
function buildBatch(size){
  var batch = weave(eligible(false), size);
  if(batch.length < size && cycle.holdActive){
    /* running low: release the holdout early rather than starve the feed */
    cycle.holdActive = false; saveCycle();
    batch = weave(eligible(true), size);
  }
  if(!batch.length){
    var poolExhausted = !pool().some(function(c){ return !seenSet[c.id]; });
    if(poolExhausted){
      /* every enabled card has been seen — begin a new cycle. This fires
         exactly once per cycle: afterwards the pool is fully unseen, so
         repeated append calls near the end of a saturated deck cannot
         churn cycles and overwrite the holdout. */
      startNewCycle();
      batch = weave(eligible(false), size);
      if(!batch.length && cycle.holdActive){ cycle.holdActive = false; saveCycle(); batch = weave(eligible(true), size); }
      if(!batch.length){
        /* last resort (pool barely bigger than the deck itself): allow any
           enabled card not already in the deck, seen or not */
        var inDeck = {}; deckIds.forEach(function(id){ inDeck[id]=1; });
        batch = weave(pool().filter(function(c){ return !inDeck[c.id]; }), size);
      }
    }
    /* otherwise everything unseen is already queued in the deck — nothing
       to append right now; the cycle turns over once those have been seen */
  }
  return batch;
}
function rebuildDeck(){
  stopSpeech();
  deckIds = [];
  deckIds = buildBatch(26);
  /* the octopus hero card opens the feed while it is still unseen,
     like the mockups */
  var oi = deckIds.indexOf('sci-octopus');
  if(oi>0){ deckIds.splice(oi,1); deckIds.unshift('sci-octopus'); }
  else if(oi===-1 && !seenSet['sci-octopus'] && !(cycle.holdActive && cycle.hold.indexOf('sci-octopus')>-1)
          && state.topics.science && deckIds.length){
    deckIds.pop(); deckIds.unshift('sci-octopus');
  }
  feedEl.innerHTML='';
  var fresh = [];
  deckIds.forEach(function(id){ var el = cardEl(CARDS[id]); feedEl.appendChild(el); fresh.push(el); });
  feedEl.scrollTop = 0;
  fitCards(fresh);
  observeCards(); updateProgress();
}
function appendDeck(){
  var more = buildBatch(14);
  var fresh = [];
  more.forEach(function(id){ deckIds.push(id); var el = cardEl(CARDS[id]); feedEl.appendChild(el); fresh.push(el); });
  fitCards(fresh);
  observeCards();
}

/* ---------------- card rendering ---------------- */
function chipHTML(c){
  if(c.type==='quiz') return '<span class="chip c-quiz"><span class="cdot"></span>QUICK CHECK · '+TOPIC_NAME[c.topic].toUpperCase()+'</span>';
  var label = TOPIC_NAME[c.topic].toUpperCase() + (c.type==='story' ? ' · STORY' : '');
  return '<span class="chip c-'+c.topic+'"><span class="cdot"></span>'+label+'</span>';
}
function hookHTML(c){
  var h = c.hook;
  if(c.hl && h.indexOf(c.hl)>-1) h = h.replace(c.hl, '<span class="hl">'+c.hl+'</span>');
  return h;
}
function railHTML(c){
  var liked = !!state.likes[c.id], saved = state.saves.indexOf(c.id)>-1;
  return '<div class="rail">'
    + '<div class="ract like'+(liked?' liked':'')+'" data-act="like" data-id="'+c.id+'"><button class="rbtn" aria-label="Like">'+ICON.heart+'</button><span class="rcount">'+fmt(c.likes+(liked?1:0))+'</span></div>'
    + '<div class="ract save'+(saved?' saved':'')+'" data-act="save" data-id="'+c.id+'"><button class="rbtn" aria-label="Save">'+ICON.bookmark+'</button><span class="rcount">'+fmt(c.saves+(saved?1:0))+'</span></div>'
    + '<div class="ract" data-act="share" data-id="'+c.id+'"><button class="rbtn" aria-label="Share">'+ICON.share+'</button><span class="rlabel">Share</span></div>'
    + '</div>';
}
function metaHTML(c){
  var title = TOPIC_NAME[c.topic] + (c.type==='story' ? ' · Story' : c.type==='quiz' ? ' · Quick check' : c.type==='word' ? ' · Word' : '');
  return '<div class="card-meta"><span class="cm-topic">'+title+'</span>'
    + '<span class="cm-sub">'+c.source+' · '+readLabel(c.read)+'</span></div>';
}
/* center play button row (narration) — in flow above the meta row; the
   speech module that drives it lives further down, past the sheet code */
function listenRowHTML(c){
  if(!SPEECH_OK) return '';
  return '<div class="listen-row"><button class="listen-btn" data-listen="'+c.id+'" aria-label="Listen to this card">'
    + ICON.play + '<span class="eq"><i></i><i></i><i></i></span></button>'
    + '<span class="listen-lab">Listen</span></div>';
}
function sheetListenHTML(c){
  if(!SPEECH_OK) return '';
  return '<button class="sheet-listen" data-listen-sheet="'+c.id+'">'+ICON.playSm+'<span>Listen</span></button>';
}
function cardEl(c){
  var el = document.createElement('article');
  el.className='fcard'; el.dataset.id=c.id;
  var inner = '<div class="fcard-inner">' + chipHTML(c);
  if(c.type==='quiz'){
    inner += '<h2 class="quiz-q">'+c.question+'</h2><div class="quiz-answers">'
      + c.options.map(function(o,i){
          return '<button class="answer" data-q="'+c.id+'" data-i="'+i+'"><span class="letter">'+'ABC'[i]+'</span><span>'+o+'</span></button>';
        }).join('')
      + '</div><div class="quiz-slot"></div>';
  } else if(c.type==='word'){
    inner += '<div class="word-big">'+c.word+'</div><div class="word-pron">'+c.pron+'</div>'
      + '<p class="word-meaning">'+c.meaning+'</p>'
      + '<div class="word-example"><b>DID YOU KNOW</b>'+c.example+'</div>';
  } else {
    inner += '<h2 class="hook">'+hookHTML(c)+'</h2>';
    if(c.img && window.BF_IMGS && window.BF_IMGS[c.img]) inner += '<img class="spot" src="'+window.BF_IMGS[c.img]+'" alt="">';
    inner += '<p class="nugget">'+c.body+'</p>';
    if(c.type==='story') inner += '<button class="read-story" data-story="'+c.id+'">'+ICON.book+' Read the story</button>';
  }
  inner += '</div>' + listenRowHTML(c) + metaHTML(c) + railHTML(c);
  el.innerHTML = inner;
  if(c.type==='quiz') restoreQuiz(el, c);
  return el;
}
/* ---------------- card fit ----------------
   A card's meta row sits in normal flow under a clipped content zone, so text
   can never print over it. fitCard shrinks the headline through size steps
   when the content still overflows, then — last resort — line-clamps the
   longest text block (with a soft fade) until the card fits its zone.

   The overflow test is RECT-based (getBoundingClientRect of the zone's
   children), never scrollHeight: WebKit under-reports scrollHeight for a
   column-flex zone whose children are flex:none, so on iPhone the old test
   passed cards whose text genuinely ran ~10px past the zone — and the
   zone's overflow:hidden sliced the last line through the glyphs. Rects
   are layout truth in both engines. "Fits" also demands FIT_SLACK px of
   daylight under the content, never an exact-equality pass, and a clamp
   may only cut BETWEEN lines: its line count is floored from the exact
   line-height and the space actually available above the zone's bottom. */
var FIT_SLACK = 6;
function contentOverflow(inner){
  var ir = inner.getBoundingClientRect();
  var bottom = ir.top, kids = inner.children;
  for(var i = 0; i < kids.length; i++){
    /* a display:none child (the spot art at fit step 3) reports a phantom
       0,0 rect in viewport coordinates — for a card sitting above the
       scroll position that 0 wins the max() and the card looks thousands
       of px over, so it gets clamped to shreds for no reason. Skip them. */
    if(getComputedStyle(kids[i]).display === 'none') continue;
    var r = kids[i].getBoundingClientRect();
    if(r.bottom > bottom) bottom = r.bottom;
  }
  return bottom - ir.bottom; /* > 0: lowest content edge is this far past the zone */
}
function clampables(inner){
  var sel = ['.nugget', '.word-meaning', '.quiz-feedback', '.word-example', '.quiz-q'];
  var out = [];
  sel.forEach(function(s){ var b = inner.querySelector(s); if(b) out.push(b); });
  return out;
}
function fitCard(el){
  var inner = el.querySelector('.fcard-inner');
  if(!inner || !inner.clientHeight) return; /* not laid out yet — the post-insert pass handles it */
  var blocks = clampables(inner);
  blocks.forEach(function(b){ b.classList.remove('clamp-block'); b.style.removeProperty('--clamp-lines'); });
  el.dataset.fit = '0';
  function over(){ return contentOverflow(inner) > -FIT_SLACK; }
  /* quiz cards get extra, tighter steps: in the answered state the
     feedback block joins question + three answers, and long-option quizzes
     from the big bank need the extra room at small phone sizes — step 5
     exists because the listen row took ~78px of zone height back */
  var cap = inner.querySelector('.quiz-answers') ? 5 : 3;
  var level = 0;
  while(over() && level < cap){ level++; el.dataset.fit = String(level); }
  for(var bi = 0; bi < blocks.length && over(); bi++){
    var block = blocks[bi];
    var cs = getComputedStyle(block);
    var lh = parseFloat(cs.lineHeight);
    if(!(lh > 0)) lh = parseFloat(cs.fontSize) * 1.4;
    var ir = inner.getBoundingClientRect();
    var br = block.getBoundingClientRect();
    /* natural line count of the unclamped block (its height is an exact
       multiple of the line-height, so round is safe here) */
    var natural = Math.max(1, Math.round(br.height / lh));
    /* whole lines that fit between the block's top and FIT_SLACK above the
       zone's bottom — floored, so the clamp cuts strictly between lines */
    var fittable = Math.floor(((ir.bottom - FIT_SLACK) - br.top) / lh);
    var lines = Math.max(1, Math.min(natural, fittable));
    block.style.setProperty('--clamp-lines', String(lines));
    block.classList.add('clamp-block');
    /* re-measure with rects after clamping; step down a whole line at a
       time until the block's bottom clears the zone with slack to spare */
    while(over() && lines > 1){ lines--; block.style.setProperty('--clamp-lines', String(lines)); }
  }
}
function fitCards(list){ Array.prototype.forEach.call(list, fitCard); }
function refitAll(){ fitCards(feedEl.querySelectorAll('.fcard')); }
var fitTimer = null;
window.addEventListener('resize', function(){
  clearTimeout(fitTimer); fitTimer = setTimeout(refitAll, 120);
});
if(document.fonts && document.fonts.ready) document.fonts.ready.then(refitAll);
if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refitAll);
/* a late font swap can land after fonts.ready resolved (slow network,
   service-worker cache) — refit once more shortly after load so the fit
   is always computed against the final rendered text */
window.addEventListener('load', function(){ setTimeout(refitAll, 400); });

function restoreQuiz(el, c){
  var st = state.quiz[c.id];
  if(!st || !st.done) return;
  paintQuizDone(el, c, true);
}
function paintQuizDone(el, c, silent){
  var answers = $$('.answer', el);
  answers.forEach(function(a, i){
    if(i===c.answer){ a.classList.add('correct'); a.insertAdjacentHTML('beforeend','<span class="check">'+ICON.check+'</span>'); }
    else a.classList.add('dim');
    a.disabled = true;
  });
  var slot = $('.quiz-slot', el);
  if(slot && !$('.quiz-feedback', el)){
    slot.innerHTML = '<div class="quiz-feedback"><b>Right.</b> '+c.why+'</div>'
      + '<div class="quiz-status">Check passed · '+dayStats().passed.length+' today · Keep going</div>';
  }
  fitCard(el); /* the feedback block changes the card's height needs */
}

/* ---------------- feed behaviour ---------------- */
var currentId = null;
var io = new IntersectionObserver(function(entries){
  entries.forEach(function(en){
    if(en.isIntersecting && en.intersectionRatio>=0.55){
      var id = en.target.dataset.id;
      if(id !== currentId){
        /* a new card landed: whatever was narrating stops, and if
           auto-listen is on the new card reads itself once it settles */
        stopSpeech();
        currentId = id;
        scheduleAutoplay();
      }
      var c = CARDS[id], ds = dayStats();
      /* nothing counts as seen while the welcome screens cover the feed —
         finishing onboarding rebuilds the deck and re-fires the observer */
      if(c && state.onboarded){
        if(ds.seen.indexOf(id)===-1){ ds.seen.push(id); ds.seconds += c.read; persist(); }
        markSeen(id);
      }
      updateProgress();
    }
  });
}, { root: feedEl, threshold:[0.55] });
function observeCards(){ $$('.fcard', feedEl).forEach(function(el){ io.observe(el); }); }

feedEl.addEventListener('scroll', function(){
  if(feedEl.scrollTop + feedEl.clientHeight > feedEl.scrollHeight - feedEl.clientHeight*2.5) appendDeck();
}, { passive:true });

function updateProgress(){
  var p = pool();
  var seenInPool = 0;
  p.forEach(function(c){ if(seenSet[c.id]) seenInPool++; });
  var pct = p.length ? Math.min(100, Math.round(seenInPool / p.length * 100)) : 0;
  $('#deckProgress').style.width = pct + '%';
}

/* rail + card actions (event delegation) */
document.addEventListener('click', function(e){
  var listenBtn = e.target.closest('[data-listen]');
  if(listenBtn){ toggleCardSpeech(listenBtn.dataset.listen); return; }
  var sheetListenBtn = e.target.closest('[data-listen-sheet]');
  if(sheetListenBtn){ toggleSheetSpeech(sheetListenBtn.dataset.listenSheet); return; }
  var act = e.target.closest('[data-act]');
  if(act){
    var id = act.dataset.id, c = CARDS[id];
    if(act.dataset.act==='like'){
      state.likes[id] = !state.likes[id]; if(!state.likes[id]) delete state.likes[id];
      persist(); refreshRail(id);
      if(state.likes[id]){ act.classList.add('pop'); setTimeout(function(){ act.classList.remove('pop'); },320); }
    } else if(act.dataset.act==='save'){
      var i = state.saves.indexOf(id);
      if(i>-1){ state.saves.splice(i,1); toast('Removed from Saved'); }
      else { state.saves.unshift(id); toast('Saved for later'); }
      persist(); refreshRail(id);
    } else if(act.dataset.act==='share'){
      shareCard(c);
    }
    return;
  }
  var storyBtn = e.target.closest('[data-story]');
  if(storyBtn){ openStory(CARDS[storyBtn.dataset.story]); return; }
  var ans = e.target.closest('.answer');
  if(ans && !ans.disabled){ answerQuiz(ans); return; }
});
function refreshRail(id){
  $$('.fcard[data-id="'+id+'"] .rail').forEach(function(r){
    var tmp = document.createElement('div'); tmp.innerHTML = railHTML(CARDS[id]);
    r.replaceWith(tmp.firstChild);
  });
}
function shareCard(c){
  var text = (c.type==='quiz' ? c.question : c.type==='word' ? c.hook : c.hook) + ' — via Brainfeed';
  var data = { title:'Brainfeed', text:text, url: location.href };
  if(navigator.share){ navigator.share(data).catch(function(){}); }
  else if(navigator.clipboard){
    navigator.clipboard.writeText(text+' '+location.href)
      .then(function(){ toast('Copied — share it anywhere'); })
      .catch(function(){ toast('Sharing not available here'); });
  } else toast('Sharing not available here');
}
function answerQuiz(btn){
  var id = btn.dataset.q, i = parseInt(btn.dataset.i,10), c = CARDS[id];
  var card = btn.closest('.fcard');
  if(i === c.answer){
    state.quiz[id] = { done:true, correct:true };
    var ds = dayStats();
    if(ds.passed.indexOf(id)===-1){ ds.passed.push(id); }
    persist();
    paintQuizDone(card, c);
    toast('Check passed');
  } else {
    btn.classList.add('wrong','shake'); btn.disabled = true;
    setTimeout(function(){ btn.classList.remove('shake'); }, 450);
    var slot = $('.quiz-slot', card);
    if(slot) slot.innerHTML = '<div class="quiz-status">Not that one — try again.</div>';
    fitCard(card);
  }
}

/* ---------------- sheet ---------------- */
var sheetWrap = $('#sheetWrap'), sheet = $('#sheet');
var sheetCardId = null;
function openSheet(html){ stopSpeech(); sheet.innerHTML = '<div class="grab"></div>' + html; sheetWrap.classList.add('on'); sheet.scrollTop=0; }
function closeSheet(){ stopSpeech(); sheetCardId = null; sheetWrap.classList.remove('on'); }
$('#sheetBg').addEventListener('click', closeSheet);
function openStory(c){
  sheetCardId = c.id;
  openSheet(chipHTML(c) + '<h2 style="margin-top:14px;">'+hookHTML(c)+'</h2>'
    + '<div class="sheet-meta">'+c.source+' · '+readLabel(c.read)+'</div>'
    + sheetListenHTML(c)
    + '<div class="story-body">'+c.story+'</div>');
}
function openSavedCard(c){
  var html = chipHTML(c);
  if(c.type==='quiz'){
    html += '<h2 style="margin-top:14px;">'+c.question+'</h2><div class="quiz-answers">'
      + c.options.map(function(o,i){
          return '<div class="answer'+(i===c.answer?' correct':' dim')+'"><span class="letter">'+'ABC'[i]+'</span><span>'+o+'</span>'
            + (i===c.answer?'<span class="check">'+ICON.check+'</span>':'') + '</div>';
        }).join('') + '</div>'
      + '<div class="quiz-feedback"><b>The answer.</b> '+c.why+'</div>';
  } else if(c.type==='word'){
    html += '<div class="word-big">'+c.word+'</div><div class="word-pron">'+c.pron+'</div>'
      + '<p class="word-meaning">'+c.meaning+'</p><div class="word-example"><b>DID YOU KNOW</b>'+c.example+'</div>';
  } else {
    html += '<h2 style="margin-top:14px;">'+hookHTML(c)+'</h2><p class="nugget">'+c.body+'</p>';
    if(c.type==='story') html += '<div class="story-body">'+c.story+'</div>';
  }
  html += '<div class="sheet-meta">'+c.source+' · '+readLabel(c.read)+'</div>'
    + sheetListenHTML(c)
    + '<button class="read-story" id="sheetUnsave" style="margin-top:18px;">Remove from Saved</button>';
  sheetCardId = c.id;
  openSheet(html);
  $('#sheetUnsave').addEventListener('click', function(){
    var i = state.saves.indexOf(c.id); if(i>-1) state.saves.splice(i,1);
    persist(); refreshRail(c.id); renderSaved(); closeSheet(); toast('Removed from Saved');
  });
}

/* ---------------- listen — card narration (Web Speech API) ----------------
   Narration is the phone's own speech synthesis: no server, no recordings,
   nothing leaves the device. The best installed English voice is picked
   programmatically (enhanced/premium Siri voices first, then Google US
   English, then the default), and rate/pitch are tuned slightly per topic
   so Space sounds a touch slower and deeper than Words without ever
   turning cartoonish. Long text is chunked at sentence boundaries —
   Safari silently truncates single long utterances. */
var SPEECH_OK = ('speechSynthesis' in window) && ('SpeechSynthesisUtterance' in window);
if(!SPEECH_OK) document.body.classList.add('no-speech');

var VOICE_TUNE = {
  science:{ rate:1.02, pitch:1.00 },
  space:  { rate:0.94, pitch:0.86 },
  history:{ rate:0.98, pitch:0.94 },
  body:   { rate:1.00, pitch:1.00 },
  psych:  { rate:1.00, pitch:1.06 },
  money:  { rate:1.03, pitch:0.95 },
  words:  { rate:1.00, pitch:1.12 },
  how:    { rate:1.02, pitch:1.00 }
};
var voiceCache = null;
function pickVoice(){
  if(!SPEECH_OK) return null;
  var voices = [];
  try{ voices = speechSynthesis.getVoices() || []; }catch(e){}
  if(!voices.length) return null;
  if(voiceCache){
    for(var i=0;i<voices.length;i++) if(voices[i]===voiceCache) return voiceCache;
  }
  var en = voices.filter(function(v){ return /^en([-_]|$)/i.test(v.lang || ''); });
  var pool = en.length ? en : voices;
  function score(v){
    var n = (v.name || '').toLowerCase(), s = 0;
    if(/premium|enhanced|natural|neural/.test(n)) s += 60;
    if(/samantha|\bava\b|nicky|allison|serena/.test(n)) s += 50;
    if(n.indexOf('google us english') > -1) s += 45;
    else if(n.indexOf('google') > -1) s += 25;
    if(v.lang === 'en-US') s += 20;
    else if(/^en[-_]US/i.test(v.lang || '')) s += 15;
    else if(/^en[-_]GB/i.test(v.lang || '')) s += 8;
    if(v.default) s += 5;
    if(/compact/.test(n)) s -= 40;   /* iOS compact voices are the robotic ones */
    return s;
  }
  voiceCache = pool.slice().sort(function(a,b){ return score(b) - score(a); })[0] || null;
  return voiceCache;
}
if(SPEECH_OK && speechSynthesis.addEventListener)
  speechSynthesis.addEventListener('voiceschanged', function(){ voiceCache = null; pickVoice(); });

var plainDiv = document.createElement('div');
function plain(html){
  plainDiv.innerHTML = html || '';
  return (plainDiv.textContent || '').replace(/\s+/g, ' ').trim();
}
/* what the voice says for a feed card */
function narrationFor(c){
  if(c.type === 'quiz'){
    var st = state.quiz[c.id];
    var t = plain(c.question);
    if(st && st.done){
      t += ' The answer is ' + plain(c.options[c.answer]) + '. ' + plain(c.why);
    } else {
      t += ' ' + c.options.map(function(o, i){ return 'Option ' + 'ABC'[i] + ': ' + plain(o) + '.'; }).join(' ');
    }
    return t;
  }
  if(c.type === 'word'){
    var letters = (c.word || '').replace(/[^A-Za-zÀ-ÿ]/g, '').split('').join(' ');
    var w = 'The word is ' + plain(c.word) + '.';
    if(letters.length > 1) w += ' ' + letters + '.';
    return w + ' ' + plain(c.meaning) + ' ' + plain(c.example);
  }
  return (plain(c.hook) + ' ' + plain(c.body)).trim();
}
/* what the voice says inside a sheet: stories in full, saved quizzes with
   their answer revealed */
function sheetNarration(c){
  if(c.type === 'story') return (plain(c.hook) + ' ' + plain(c.story)).trim();
  if(c.type === 'quiz') return plain(c.question) + ' The answer is ' + plain(c.options[c.answer]) + '. ' + plain(c.why);
  return narrationFor(c);
}
/* split into sentence-sized chunks (Safari cuts off long utterances);
   chunks are queued in order and play as one narration */
function chunkText(text, max){
  max = max || 180;
  var sentences = text.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|\s*$)/g) || [text];
  var chunks = [], cur = '';
  function pushLong(s){
    while(s.length > max){
      var cut = s.lastIndexOf(' ', max);
      if(cut < 40) cut = max;
      chunks.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if(s) chunks.push(s);
  }
  sentences.forEach(function(s){
    s = s.trim(); if(!s) return;
    if((cur + ' ' + s).trim().length <= max){ cur = (cur + ' ' + s).trim(); }
    else { if(cur) chunks.push(cur); cur = ''; if(s.length > max) pushLong(s); else cur = s; }
  });
  if(cur) chunks.push(cur);
  return chunks.filter(function(x){ return !!x; });
}

var speech = { id:null, where:null, token:0, watchdog:null, keepAlive:null };
function paintListenUI(){
  $$('.listen-btn').forEach(function(b){
    var on = !!(speech.id && speech.where === 'card' && b.dataset.listen === speech.id);
    b.classList.toggle('playing', on);
    b.setAttribute('aria-label', on ? 'Stop narration' : 'Listen to this card');
    var lab = b.parentElement ? b.parentElement.querySelector('.listen-lab') : null;
    if(lab) lab.textContent = on ? 'Tap to stop' : 'Listen';
  });
  $$('.sheet-listen').forEach(function(b){
    var on = !!(speech.id && speech.where === 'sheet' && b.dataset.listenSheet === speech.id);
    b.classList.toggle('playing', on);
    b.innerHTML = on ? ICON.stopSm + '<span>Stop</span>' : ICON.playSm + '<span>Listen</span>';
  });
}
function stopSpeech(){
  speech.token++;
  if(SPEECH_OK){ try{ speechSynthesis.cancel(); }catch(e){} }
  speech.id = null; speech.where = null;
  clearTimeout(speech.watchdog); clearInterval(speech.keepAlive);
  paintListenUI();
}
function speakText(id, where, text, topic){
  if(!SPEECH_OK || !text) return;
  stopSpeech();
  var token = speech.token;
  var chunks = chunkText(text);
  if(!chunks.length) return;
  var tune = VOICE_TUNE[topic] || { rate:1.0, pitch:1.0 };
  var voice = pickVoice();
  speech.id = id; speech.where = where;
  chunks.forEach(function(txt, i){
    var u = new SpeechSynthesisUtterance(txt);
    if(voice){
      /* a voice object the engine refuses must never kill the narration */
      try{ u.voice = voice; }catch(e){}
      u.lang = voice.lang || 'en-US';
    }
    else u.lang = 'en-US';
    u.rate = tune.rate; u.pitch = tune.pitch;
    if(i === chunks.length - 1)
      u.onend = u.onerror = function(){ if(speech.token === token) stopSpeech(); };
    try{ speechSynthesis.speak(u); }catch(e){}
  });
  /* Chrome desktop can stall mid-utterance on long text; a gentle resume
     keeps it talking. Harmless elsewhere. */
  clearInterval(speech.keepAlive);
  speech.keepAlive = setInterval(function(){
    if(speech.token !== token){ clearInterval(speech.keepAlive); return; }
    try{ if(speechSynthesis.speaking && !speechSynthesis.paused) speechSynthesis.resume(); }catch(e){}
  }, 8000);
  /* iOS refuses speechSynthesis until a user gesture has unlocked it. If
     this call was silently refused, don't leave a stuck "playing" button. */
  clearTimeout(speech.watchdog);
  speech.watchdog = setTimeout(function(){
    var live = false;
    try{ live = !!(speechSynthesis.speaking || speechSynthesis.pending); }catch(e){}
    if(speech.token === token && !live) stopSpeech();
  }, 700);
  paintListenUI();
}
function toggleCardSpeech(id){
  var c = CARDS[id]; if(!c) return;
  if(speech.id === id && speech.where === 'card'){ stopSpeech(); return; }
  speakText(id, 'card', narrationFor(c), c.topic);
}
function toggleSheetSpeech(id){
  var c = CARDS[id]; if(!c) return;
  if(speech.id === id && speech.where === 'sheet'){ stopSpeech(); return; }
  speakText(id, 'sheet', sheetNarration(c), c.topic);
}

/* auto-listen: when the header toggle is on, the card that lands reads
   itself; scrolling, switching tabs or backgrounding stops it at once */
var listenOn = load('listen', false);
var autoplayTimer = null;
function scheduleAutoplay(){
  clearTimeout(autoplayTimer);
  if(!listenOn || !SPEECH_OK) return;
  autoplayTimer = setTimeout(function(){
    if(!state.onboarded || !currentId) return;
    if(!$('#view-feed').classList.contains('on')) return;
    if(sheetWrap.classList.contains('on')) return;
    if(speech.id === currentId && speech.where === 'card') return;
    var c = CARDS[currentId];
    if(c) speakText(c.id, 'card', narrationFor(c), c.topic);
  }, 350);
}
var listenPill = $('#listenPill');
function paintListenPill(){
  if(!listenPill) return;
  listenPill.classList.toggle('on', !!listenOn);
  listenPill.setAttribute('aria-pressed', listenOn ? 'true' : 'false');
}
if(listenPill) listenPill.addEventListener('click', function(){
  listenOn = !listenOn;
  save('listen', listenOn);
  paintListenPill();
  if(listenOn){
    toast('Auto-listen on — cards read themselves');
    /* this tap is the gesture that unlocks speech on iOS, so start the
       current card right away instead of waiting out the debounce */
    var c = currentId ? CARDS[currentId] : null;
    if(c && state.onboarded) speakText(c.id, 'card', narrationFor(c), c.topic);
    else scheduleAutoplay();
  } else {
    stopSpeech();
    toast('Auto-listen off');
  }
});
paintListenPill();
document.addEventListener('visibilitychange', function(){ if(document.hidden) stopSpeech(); });

/* ---------------- topics ---------------- */
function topicRow(t){
  var on = !!state.topics[t.id];
  return '<button class="topic'+(on?'':' off')+'" data-topic="'+t.id+'">'
    + '<span class="tic" style="'+WELLS[t.id]+'">'+GLYPHS[t.id]+'</span>'
    + '<span><h3>'+t.name+'</h3><p>'+t.desc+'</p></span><span class="sp"></span>'
    + '<span class="switch'+(on?' on':'')+'"><i></i></span></button>';
}
function renderTopics(){
  var html = TOPICS.map(topicRow).join('');
  $('#topicsList').innerHTML = html;
  $('#obTopicsList').innerHTML = html;
  var n = TOPICS.filter(function(t){ return state.topics[t.id]; }).length;
  var txt = '<b>'+n+' of 8</b> topics on';
  $('#mixCount').innerHTML = txt; $('#obMixCount').innerHTML = txt;
}
document.addEventListener('click', function(e){
  var row = e.target.closest('[data-topic]');
  if(!row) return;
  var id = row.dataset.topic;
  var onCount = TOPICS.filter(function(t){ return state.topics[t.id]; }).length;
  if(state.topics[id] && onCount<=1){ toast('Keep at least one topic on'); return; }
  state.topics[id] = !state.topics[id];
  persist(); renderTopics(); rebuildDeck();
});

/* ---------------- saved ---------------- */
function renderSaved(){
  var list = $('#savedList');
  if(!state.saves.length){
    list.innerHTML = '<div class="empty"><span class="big">Nothing saved yet</span>'
      + 'Tap the bookmark on any card and it will wait for you here.</div>';
    return;
  }
  list.innerHTML = '<div class="section-cap" style="margin-top:14px;">SAVED FOR LATER · '+state.saves.length+'</div>'
    + state.saves.map(function(id){
        var c = CARDS[id]; if(!c) return '';
        var title = c.type==='quiz' ? c.question : c.type==='word' ? c.hook : c.hook;
        return '<button class="saved-item" data-saved="'+id+'">'
          + '<span class="sic" style="'+WELLS[c.topic]+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="'+({science:'#2B50E0',space:'#B97A0E',history:'#F0563A',body:'#2B50E0',psych:'#D9940D',money:'#111111',words:'#F0563A',how:'#D9940D'})[c.topic]+'"><path d="M6.5 3.8h11a.6.6 0 0 1 .6.6v15.4a.5.5 0 0 1-.8.4L12 15.6l-5.3 4.6a.5.5 0 0 1-.8-.4V4.4a.6.6 0 0 1 .6-.6Z"/></svg></span>'
          + '<span><h4>'+title+'</h4><p>'+TOPIC_NAME[c.topic]+(c.type==='story'?' · Story':'')+' · '+readLabel(c.read)+'</p></span></button>';
      }).join('');
}
document.addEventListener('click', function(e){
  var item = e.target.closest('[data-saved]');
  if(item) openSavedCard(CARDS[item.dataset.saved]);
});

/* ---------------- you / stats ---------------- */
var BAR_COLORS = ['#2B50E0','#F5B93F','#F0563A','#F2A93B','#2B50E0','#F5B93F','#111111'];
function renderYou(){
  var ds = dayStats();
  $('#statCards').textContent = ds.seen.length;
  var mins = ds.seconds ? Math.max(1, Math.round(ds.seconds/60)) : 0;
  $('#statMins').innerHTML = mins + '<small> min</small>';
  $('#statChecks').textContent = ds.passed.length;
  $('#youSub').textContent = ds.seen.length
    ? 'That\u2019s '+ds.seen.length+' new things in your head today.'
    : 'Your scroll hasn\u2019t started yet today — the feed is waiting.';
  var days = [], total = 0, max = 1;
  for(var i=6;i>=0;i--){
    var d = new Date(); d.setDate(d.getDate()-i);
    var k = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    var s = state.stats[k];
    var n = s ? s.seen.length : 0;
    days.push({ n:n, label:'SMTWTFS'[d.getDay()], today:i===0 });
    total += n; if(n>max) max = n;
  }
  $('#weekTotal').textContent = total + ' cards this week';
  $('#weekChart').innerHTML = days.map(function(d, i){
    var h = Math.max(4, Math.round(d.n / max * 88));
    return '<div class="col"><div class="bar" style="height:'+h+'px;background:'+(d.today?'#111111':BAR_COLORS[i%7])+'"></div>'
      + '<div class="d'+(d.today?' t':'')+'">'+d.label+'</div></div>';
  }).join('');
}

/* ---------------- tabs ---------------- */
function showView(name){
  stopSpeech();
  clearTimeout(autoplayTimer);
  $$('.view').forEach(function(v){ v.classList.remove('on'); });
  $('#view-'+name).classList.add('on');
  $$('.tab').forEach(function(t){ t.classList.toggle('on', t.dataset.view===name); });
  if(name==='saved') renderSaved();
  if(name==='you') renderYou();
  if(name==='topics') renderTopics();
  if(name==='feed') scheduleAutoplay();
}
$$('.tab').forEach(function(t){ t.addEventListener('click', function(){ showView(t.dataset.view); }); });
$('#mixPill').addEventListener('click', function(){ showView('topics'); });

/* ---------------- settings ---------------- */
$('#replayBtn').addEventListener('click', function(){
  state.onboarded = false; persist(); showOnboarding();
});
$('#resetBtn').addEventListener('click', function(){
  if(!confirm('Reset everything — likes, saves, topics and your learning stats?')) return;
  Object.keys(localStorage).filter(function(k){ return k.indexOf('bf_')===0; })
    .forEach(function(k){ localStorage.removeItem(k); });
  location.reload();
});

/* ---------------- onboarding ---------------- */
var obWrap = $('#obWrap'), obTrack = $('#obTrack');
function showOnboarding(){
  obWrap.classList.add('on');
  $('#obTopics').classList.remove('on');
  obTrack.style.display='flex'; obTrack.scrollLeft = 0;
  renderTopics();
}
function hideOnboarding(){ obWrap.classList.remove('on'); }
$$('[data-obnext]').forEach(function(b){
  b.addEventListener('click', function(){
    obTrack.scrollBy({ left: obTrack.clientWidth, behavior:'smooth' });
  });
});
$('#obToTopics').addEventListener('click', function(){
  obTrack.style.display='none';
  $('#obTopics').classList.add('on');
  renderTopics();
});
$('#obStart').addEventListener('click', function(){
  state.onboarded = true; persist();
  hideOnboarding(); rebuildDeck();
  toast('Welcome to your smarter scroll');
});

/* ---------------- init ---------------- */
$$('img[data-img]').forEach(function(img){
  var key = img.dataset.img;
  if(window.BF_IMGS && window.BF_IMGS[key]) img.src = window.BF_IMGS[key];
});
if(window.BF_IMGS) $('#youArt').src = window.BF_IMGS.icon;
renderTopics();
rebuildDeck();
if(!state.onboarded) showOnboarding();
})();
