(function () {
  'use strict';

  const key = 'nemu-creature-lab-v2';
  const ids = () => window.NemuCreatures.all.map(c => c.id);
  const creature = id => window.NemuCreatures.byId(id);
  const validOutcome = v => v === 'return' || v === 'stay';
  const rules = {
    original: 'Every creature springs back.',
    spots: 'Spotted creatures spring back. Striped creatures stay stretched.',
    stripes: 'Striped creatures spring back. Spotted creatures stay stretched.'
  };
  const baseRule = () => ({kind:'original', text:rules.original});
  const fresh = () => ({view:'opening', selectedId:'rose', rule:baseRule(), decisions:[], trials:[], pending:{}, asking:{}});
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
  const root = () => document.getElementById('game');
  const trayOrder = ['rose','moss','plum','bud','rose-stripe','lilac','ripple','moss-spot','reef','puff','cove','bud-stripe'];
  let state = fresh();
  let surface = null;
  let surfaceVersion = 0;
  let openingTimer;
  let activeDialog = null;
  let initialized = false;
  let debriefAnnounced = false;

  function readRule(raw) {
    if (!raw || typeof raw !== 'object') return baseRule();
    if (Object.hasOwn(rules,raw.kind)) return {kind:raw.kind,text:rules[raw.kind]};
    if (raw.kind === 'own' && typeof raw.text === 'string' && raw.text.trim()) {
      return {kind:'own',text:raw.text.trim().slice(0,220)};
    }
    return baseRule();
  }
  function sameRule(a,b) { return a.kind===b.kind && a.text===b.text; }
  function restore() {
    try {
      const raw = JSON.parse(localStorage.getItem(key));
      if (!raw || typeof raw !== 'object') return;
      const known = new Set(ids());
      state.view = raw.view === 'lab' ? 'lab' : 'opening';
      state.selectedId = known.has(raw.selectedId) ? raw.selectedId : 'rose';
      state.trials = Array.isArray(raw.trials) ? raw.trials.filter(t => t && known.has(t.id) && validOutcome(t.outcome)).map(t => ({
        id:t.id, prediction:validOutcome(t.prediction) ? t.prediction : null, outcome:t.outcome,
        rule:readRule(t.rule), afterDecision:Number.isSafeInteger(t.afterDecision) && t.afterDecision >= 0 ? t.afterDecision : 0
      })) : [];
      state.decisions = Array.isArray(raw.decisions) ? raw.decisions.filter(d => d && Number.isSafeInteger(d.afterTrial) && d.afterTrial >= 0 && d.afterTrial <= state.trials.length).map(d => {
        const before=readRule(d.before), after=readRule(d.after);
        return {afterTrial:d.afterTrial,before,after,change:!sameRule(before,after)};
      }) : [];
      state.rule = state.decisions.length ? copy(state.decisions[state.decisions.length-1].after) : baseRule();
      known.forEach(id => {
        if (validOutcome(raw.pending?.[id])) state.pending[id]=raw.pending[id];
        if (raw.asking?.[id]===true) state.asking[id]=true;
      });
      debriefAnnounced = sawBoth();
    } catch (_) { state=fresh(); }
  }
  function persist() {
    try { localStorage.setItem(key,JSON.stringify(state)); } catch (_) { /* An in-memory visit stays playable. */ }
  }
  function latest(id) {
    for(let i=state.trials.length-1;i>=0;i--) if(state.trials[i].id===id)return state.trials[i];
    return null;
  }
  function sawBoth() { return new Set(state.trials.map(t=>t.outcome)).size===2; }
  function guess(v) { return v==='return'?'Spring back':'Stay stretched'; }
  function result(v) { return v==='return'?'Sprang back':'Stayed stretched'; }
  function verb(v) { return v==='return'?'sprang back':'stayed stretched'; }
  function predicts(rule,c) {
    if(rule.kind==='original')return 'return';
    if(rule.kind==='spots')return c.pattern==='spot'?'return':'stay';
    if(rule.kind==='stripes')return c.pattern==='stripe'?'return':'stay';
    return null;
  }
  function ctrl(action,text,cls,value='',extra='') {
    return '<button type="button" class="'+cls+'" data-act="'+action+'"'+(value?' data-value="'+esc(value)+'"':'')+
      (extra?' '+extra:'')+'>'+esc(text)+'</button>';
  }
  function imageFill(img,id) {
    if(window.NemuPortrait?.fill) { window.NemuPortrait.fill(img,id); return; }
    img.src='art/'+creature(id).base+'.webp';
  }
  function destroySurface() {
    surfaceVersion++;
    if(openingTimer!==undefined){window.clearTimeout(openingTimer);openingTimer=undefined;}
    if(surface?.destroy)surface.destroy();
    surface=null;
  }
  function enterLab(token) {
    if(state.view!=='opening'||token!==surfaceVersion||openingTimer!==undefined)return;
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    openingTimer=window.setTimeout(()=>{
      openingTimer=undefined;
      if(token!==surfaceVersion||state.view!=='opening')return;
      state.view='lab';persist();drawPage(true);
    },reduced?0:230);
  }
  function focusHeading(el) {
    if(activeDialog)return;
    el?.focus({preventScroll:true});
  }
  function openScene(el) {
    el.innerHTML='<section class="scene scene-intro" aria-labelledby="opening-heading"><div class="scene-copy">'+
      '<h1 id="opening-heading" tabindex="-1">Peek inside<br><em>Nemu’s head.</em></h1>'+
      '<p>Nemu pulled Lilac’s ear. It sprang back. Now Nemu thinks every creature springs back. Will that idea hold up?</p>'+
      '</div><div class="play-space"><div id="touch-stage" class="touch-host"></div></div></section>';
    const host=document.getElementById('touch-stage'),token=surfaceVersion;
    if(window.NemuTouch?.mount)surface=window.NemuTouch.mount(host,{creature:'nemu',behavior:'peek',compact:false,label:'Lift the soft forehead fold above Nemu’s eyes to peek inside',onRelease:()=>enterLab(token)});
    else host.innerHTML='<img src="art/nemu.webp" alt="Nemu, a golden creature with a soft forehead fold">'+ctrl('enter','Peek inside','primary');
  }
  function tray() {
    const ordered=[...new Set([...trayOrder,...ids()])].map(creature).filter(Boolean);
    return ordered.map(c=>'<button type="button" class="specimen-tab" data-act="pick" data-value="'+esc(c.id)+'" data-color="'+esc(c.color)+'" aria-pressed="false">'+
      '<img class="specimen-portrait" data-portrait="'+esc(c.id)+'" alt="" draggable="false"><span class="specimen-tab-name">'+esc(c.name)+'</span>'+
      '<i class="seen-mark" aria-hidden="true" hidden>✓</i></button>').join('');
  }
  function drawLab(el) {
    el.innerHTML='<section class="challenge" aria-labelledby="lab-title"><div class="challenge-head"><h1 id="lab-title" tabindex="-1">Test Nemu’s idea</h1>'+
      ctrl('discover','Compare ideas and results','discover-inline text-button','','hidden aria-haspopup="dialog"')+'</div>'+
      '<div class="specimen-tray" role="group" aria-label="Choose a creature">'+tray()+'</div>'+
      '<div class="challenge-stage"><div class="creature-workspace"><div id="trial-touch" class="touch-host"></div>'+
      '<details class="creature-description"><summary>Creature details</summary><p></p></details></div>'+
      '<aside class="prediction-panel" aria-label="Prediction and evidence"><div class="working-idea"><span>Nemu’s working idea</span><blockquote></blockquote>'+
      ctrl('idea','Change idea','text-button','','aria-haspopup="dialog"')+'</div><div id="trial-panel" class="trial-panel"></div></aside></div>'+
      '<p class="lab-announcement" role="status" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);"></p></section>';
    el.querySelectorAll('[data-portrait]').forEach(img=>imageFill(img,img.dataset.portrait));
    drawSelected();
  }
  function drawPage(focus=false) {
    destroySurface();
    const el=root(); if(!el)return;
    el.dataset.view=state.view;
    document.body.dataset.view=state.view;
    if(state.view==='opening')openScene(el);else drawLab(el);
    if(focus){focusHeading(el.querySelector('h1'));if(window.scrollY>120)window.scrollTo(0,0);}
  }
  function updateTray() {
    const counts = new Map();
    state.trials.forEach(t=>counts.set(t.id,(counts.get(t.id)||0)+1));
    root().querySelectorAll('.specimen-tab').forEach(tab=>{
      const id=tab.dataset.value,seen=counts.get(id)||0,selected=id===state.selectedId;
      tab.classList.toggle('is-selected',selected);tab.classList.toggle('is-seen',seen>0);
      tab.setAttribute('aria-pressed',String(selected));
      tab.setAttribute('aria-label',creature(id).name+(seen?', tested '+seen+(seen===1?' time':' times'):', untested'));
      const mark=tab.querySelector('.seen-mark');if(mark)mark.hidden=!seen;
    });
    const link=root().querySelector('.discover-inline');if(link)link.hidden=!sawBoth();
  }
  function showRule() {
    const quote=root().querySelector('.working-idea blockquote');
    if(quote)quote.textContent='“'+state.rule.text+'”';
  }
  function recommend() {
    const list=window.NemuCreatures.all;
    const untried=list.find(c=>c.id!==state.selectedId&&!latest(c.id));
    if(untried)return untried;
    return list[(list.findIndex(c=>c.id===state.selectedId)+1)%list.length];
  }
  function describe(c) {
    const shape={nemu:'broad cheek',lilac:'folded ear',rose:'leaning canopy',moss:'wavy back',plum:'fan-shaped back'}[c.base];
    const marks=c.pattern==='spot'?'round spots':'short stripes';
    return c.name+' has '+marks+(shape?' and a '+shape:'')+'. Its body is '+c.color+'.';
  }
  function updatePanel() {
    const c=creature(state.selectedId),last=latest(c.id),pending=state.pending[c.id],asking=state.asking[c.id];
    const panel=document.getElementById('trial-panel');if(!panel)return;
    if(!last || pending || asking) {
      const picked=!!pending;
      panel.innerHTML='<h2 class="prediction-title" tabindex="-1">What will '+esc(c.name)+' do?</h2>'+
        '<div class="prediction-choices" role="group" aria-label="Predict what happens on release">'+['return','stay'].map(o=>
          ctrl('predict',guess(o),'choice'+(pending===o?' is-selected':''),o,'aria-pressed="'+(pending===o)+'"')).join('')+'</div>'+
        '<p class="trial-message" role="status">'+(picked?'Got your prediction. Stretch '+esc(c.name)+' and let go.':'You can make a prediction or try a stretch first.')+'</p>';
    } else {
      const next=recommend(), wasPrediction=!!last.prediction;
      const modelPrediction=predicts(last.rule,c);
      const modelComparison=modelPrediction && modelPrediction!==last.outcome ?
        '<p class="trial-message">The working idea predicted “'+guess(modelPrediction)+'” for '+esc(c.name)+'. Does that idea still fit?</p>' : '';
      panel.innerHTML='<h2 class="prediction-title" tabindex="-1">'+esc(c.name)+' '+verb(last.outcome)+'.</h2>'+
        '<dl class="trial-summary"><div><dt>Your prediction</dt><dd>'+esc(wasPrediction?guess(last.prediction):'Explored first')+'</dd></div>'+
        '<div><dt>What happened</dt><dd>'+result(last.outcome)+'</dd></div></dl>'+modelComparison+
        '<div class="trial-actions">'+ctrl('pick','Try '+next.name,'next-creature primary',next.id)+
        ctrl('retry','Make another prediction','text-button')+'</div>';
    }
    showRule();updateTray();
  }
  function announce(text) {
    const region=root()?.querySelector('.lab-announcement');if(region)region.textContent=text;
  }
  function drawSelected() {
    destroySurface();
    const c=creature(state.selectedId),host=document.getElementById('trial-touch'),token=surfaceVersion;
    const lab=root().querySelector('.challenge'),space=root().querySelector('.creature-workspace');
    [lab,space].forEach(e=>{ e.dataset.color=c.color;e.style.setProperty('--creature-hue',String(c.hue));});
    const details=space.querySelector('details'); details.open=false; details.querySelector('p').textContent=describe(c);
    updatePanel();
    // Each physical release produces one observation. Updating evidence leaves this surface mounted.
    let releaseInProgress=false, trialStart=null;
    const onStart=()=>{
      if(token!==surfaceVersion || state.selectedId!==c.id)return;
      trialStart={prediction:state.pending[c.id]||null,rule:copy(state.rule),afterDecision:state.decisions.length};
    };
    const onRelease=()=>{
      if(token!==surfaceVersion || state.view!=='lab' || state.selectedId!==c.id || releaseInProgress)return;
      releaseInProgress=true;
      Promise.resolve().then(()=>{releaseInProgress=false;});
      const started=trialStart || {prediction:state.pending[c.id]||null,rule:copy(state.rule),afterDecision:state.decisions.length};
      state.trials.push({id:c.id,...started,outcome:c.outcome});
      trialStart=null;
      delete state.pending[c.id];delete state.asking[c.id];persist();updatePanel();
      const unlocked=sawBoth()&&!debriefAnnounced;if(unlocked)debriefAnnounced=true;
      announce(c.name+' '+verb(c.outcome)+'.'+(unlocked?' You can now compare your ideas and results.':''));
    };
    if(window.NemuTouch?.mount)surface=window.NemuTouch.mount(host,{
      creature:c.id,behavior:c.outcome,compact:false,label:'Stretch '+c.name+' and let go',
      initiallyStretched:!!latest(c.id)&&c.outcome==='stay'&&!state.asking[c.id]&&!state.pending[c.id],onStart,onRelease
    });else{
      host.innerHTML='<img data-fallback-creature alt="'+esc(c.name)+'"><button type="button" class="secondary">Try a stretch</button>';
      imageFill(host.querySelector('img'),c.id);host.querySelector('button').addEventListener('click',onRelease);
    }
  }
  function pick(id,focus=false) {
    if(!creature(id)||state.view!=='lab')return;
    if(state.selectedId!==id){state.selectedId=id;persist();drawSelected();}
    if(focus)focusHeading(root().querySelector('#trial-panel h2'));
  }
  function predict(value) {
    if(state.view!=='lab'||!validOutcome(value))return;
    state.pending[state.selectedId]=value;
    state.asking[state.selectedId]=true;
    persist();updatePanel();
    root().querySelector('[data-act="predict"][data-value="'+value+'"]')?.focus({preventScroll:true});
  }
  function retryPrediction() {
    state.asking[state.selectedId]=true;delete state.pending[state.selectedId];persist();updatePanel();
    root().querySelector('[data-act="predict"]')?.focus({preventScroll:true});
  }
  function modal(className,label,html,opener) {
    if(activeDialog)return null;
    const dialog=document.createElement('dialog');dialog.className=className;
    dialog.setAttribute('aria-labelledby',label);dialog.innerHTML=html;document.body.append(dialog);
    activeDialog=dialog;
    const closeButton=dialog.querySelector('[data-close]');closeButton?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{
      if(activeDialog===dialog)activeDialog=null;dialog.remove();
      if(opener?.isConnected)opener.focus({preventScroll:true});
    },{once:true});
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
    dialog.showModal();return dialog;
  }
  function openIdea(opener) {
    const r=state.rule;
    const option=(kind,text)=>'<label class="idea-option"><input type="radio" name="idea" value="'+kind+'"'+(r.kind===kind?' checked':'')+'><span>'+esc(text)+'</span></label>';
    const showPresets=r.kind==='spots'||r.kind==='stripes';
    const dialog=modal('idea-dialog','idea-title',
      '<div class="dialog-head"><h2 id="idea-title">What is your working idea?</h2><button class="text-button" type="button" data-close aria-label="Close idea editor">Close</button></div>'+
      '<form id="idea-form"><fieldset class="idea-options"><legend>Choose or write a rule to test.</legend>'+
      option('original',rules.original)+option('own','Write my own idea')+
      '<label class="own-idea"'+(r.kind==='own'?'':' hidden')+'>Your idea<textarea name="own" rows="3" maxlength="220" '+(r.kind==='own'?'required':'disabled')+'>'+esc(r.kind==='own'?r.text:'')+'</textarea></label>'+
      '<details class="idea-examples"'+(showPresets?' open':'')+'><summary>Show two possible rules</summary>'+
      option('spots',rules.spots)+option('stripes',rules.stripes)+'</details></fieldset>'+
      '<div class="idea-actions"><button class="primary" type="submit">Save idea</button></div></form>',opener);
    if(!dialog)return;
    const form=dialog.querySelector('form'), custom=form.querySelector('.own-idea'), input=form.elements.own;
    form.addEventListener('change',()=>{
      const own=form.elements.idea.value==='own';custom.hidden=!own;input.disabled=!own;input.required=own;
      if(own)input.focus();
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();const kind=form.elements.idea.value;
      if(kind==='own'&&!input.value.trim()){input.setCustomValidity('Write an idea to test.');input.reportValidity();return;}
      const before=copy(state.rule),after=readRule({kind,text:input.value});
      const changed=!sameRule(before,after);
      state.decisions.push({afterTrial:state.trials.length,before,after,change:changed});state.rule=after;
      persist();showRule();dialog.close();announce(changed?'Working idea updated.':'Working idea kept.');
    });
    input.addEventListener('input',()=>input.setCustomValidity(''));
  }
  function trialRow(t,index) {
    const model=predicts(t.rule,creature(t.id));
    return '<tr><th scope="row">'+(index+1)+'. '+esc(creature(t.id).name)+'</th><td>'+esc(t.prediction?guess(t.prediction):'Explored first')+'</td><td>'+
      (model?guess(model):'User-written idea')+'</td><td>'+result(t.outcome)+'</td></tr>';
  }
  function trialTable(trials,offset) {
    return '<div class="trial-log"><table><thead><tr><th scope="col">Trial</th><th scope="col">Your prediction</th><th scope="col">Idea predicted</th><th scope="col">After release</th></tr></thead><tbody>'+
      trials.map((t,i)=>trialRow(t,offset+i)).join('')+'</tbody></table></div>';
  }
  function processReview() {
    const fit=state.trials.find(t=>predicts(t.rule,creature(t.id))===t.outcome);
    const changes=state.decisions.filter(d=>d.change && d.afterTrial>0);
    const changed=changes[changes.length-1];
    const fitText=fit ? esc(creature(fit.id).name)+' '+verb(fit.outcome)+' while your idea was “'+esc(fit.rule.text)+'” That observation already fit the idea.' :
      'Consider Nemu’s opening idea, “Every creature springs back.” Another spring-back case would already fit that idea.';
    let changeText;
    if(changed){
      const t=state.trials[changed.afterTrial-1];
      changeText='After trial '+changed.afterTrial+' ('+esc(creature(t.id).name)+' '+verb(t.outcome)+'), you changed “'+esc(changed.before.text)+'” to “'+esc(changed.after.text)+'” If this revision helped you account for the result, it is an example of accommodation.';
    } else {
      changeText='Your record shows no revision after an observation yet. For example, Nemu could revise “Every creature springs back” to allow both outcomes.';
    }
    return '<section class="discovery-section process-review"><h3>How ideas change</h3>'+
      '<p><strong>Schema.</strong> Nemu’s working idea is a schema: an expectation used to make sense of a new encounter.</p>'+
      '<p><strong>Assimilation.</strong> '+fitText+' Taking in a new example with an existing schema is assimilation.</p>'+
      '<p><strong>Accommodation.</strong> '+changeText+(changed?'':' Revising a schema to account for what happened is accommodation.')+'</p></section>';
  }
  function openDiscoveries(opener) {
    const n=state.trials.length,unique=new Set(state.trials.map(t=>t.id)).size;
    const selected=state.decisions.length;
    const countText=n?unique+' of '+ids().length+' creatures tested · '+n+' '+(n===1?'trial':'trials'):'Your first experiment will appear here.';
    let body='<div class="dialog-head"><div><h2 id="discoveries-title">My discoveries</h2><p>'+countText+'</p></div><button class="text-button" type="button" data-close>Close</button></div>'+
      '<section class="discovery-section"><h3>Your working idea</h3><blockquote>“'+esc(state.rule.text)+'”</blockquote></section>';
    if(sawBoth())body+=processReview();
    if(n){
      const offset=Math.max(n-7,0);
      body+='<section class="discovery-section"><h3>Your observations</h3>'+trialTable(state.trials.slice(offset),offset);
      if(offset)body+='<details><summary>Earlier trials ('+offset+')</summary>'+trialTable(state.trials.slice(0,offset),0)+'</details>';
      body+='</section>';
    }
    if(selected){
      body+='<details class="discovery-section decision-log"><summary>Your idea history ('+selected+')</summary><ol>'+
        state.decisions.map(d=>'<li><strong>'+(d.change?'Changed':'Kept')+' '+(d.afterTrial?'after trial '+d.afterTrial:'before testing')+'</strong><p>“'+esc(d.after.text)+'”</p></li>').join('')+'</ol></details>';
    }
    body+='<div class="idea-actions">'+ctrl('close-return',state.view==='lab'?'Keep testing':'Back to Nemu','primary')+'</div>';
    const dialog=modal('discoveries-dialog','discoveries-title',body,opener||document.activeElement);
    dialog?.querySelector('[data-act="close-return"]')?.addEventListener('click',()=>dialog.close());
  }
  function replayOpening(e) {
    e?.preventDefault?.();if(state.view==='opening')return;
    state.view='opening';persist();drawPage(true);
  }
  function click(e) {
    const target=e.target.closest('[data-act]');if(!target)return;
    switch(target.dataset.act){
      case 'enter':enterLab(surfaceVersion);break;
      case 'pick':pick(target.dataset.value,target.classList.contains('next-creature'));break;
      case 'predict':predict(target.dataset.value);break;
      case 'retry':retryPrediction();break;
      case 'idea':openIdea(target);break;
      case 'discover':openDiscoveries(target);break;
    }
  }
  function init() {
    if(initialized || !root() || !window.NemuCreatures?.all?.length)return;
    initialized=true;restore();
    root().addEventListener('click',click);
    document.getElementById('home')?.addEventListener('click',replayOpening);
    document.getElementById('discoveries')?.addEventListener('click',e=>openDiscoveries(e.currentTarget));
    drawPage();
  }
  window.NemuGame=Object.freeze({init,getState:()=>copy(state),openDiscoveries,replayOpening});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
