'use strict';
// DOM/observer facades verify lifecycle logic, not native-browser layout or portal access.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '../moodle-local', name), 'utf8');
const TOP = '--mf-native-top';

class Events {
  constructor() {this.listeners = new Map(); this.eventChanges = [];}
  addEventListener(type, fn, options) {
    const capture = typeof options === 'boolean' ? options : !!options?.capture;
    const entries = this.listeners.get(type) || [];
    if (!entries.some(item => item.fn === fn && item.capture === capture)) entries.push({fn,capture});
    this.listeners.set(type,entries); this.eventChanges.push(['add',type]);
  }
  removeEventListener(type, fn, options) {
    const capture = typeof options === 'boolean' ? options : !!options?.capture;
    this.listeners.set(type,(this.listeners.get(type) || []).filter(item => item.fn !== fn || item.capture !== capture));
    this.eventChanges.push(['remove',type]);
  }
  emit(type) {
    const event = {type,target:this};
    this['on'+type]?.(event);
    for (const {fn} of [...this.listeners.get(type) || []]) fn(event);
  }
  listenerCount() {return [...this.listeners.values()].reduce((sum,items) => sum + items.length,0);}
}
class Style {
  constructor(changed) {this.values = new Map(); this.changed = changed;}
  getPropertyValue(key) {return this.values.get(key)?.value || '';}
  getPropertyPriority(key) {return this.values.get(key)?.priority || '';}
  setProperty(key,value,priority='') {this.values.set(key,{value:String(value),priority}); this.changed(['style',key]);}
  removeProperty(key) {const value=this.getPropertyValue(key); this.values.delete(key); this.changed(['style',key]); return value;}
  get cssText() {return [...this.values].map(([key,item]) => key+':'+item.value+(item.priority?' !'+item.priority:'')).join(';');}
  set cssText(value) {this.values.clear(); this.changed(['cssText',value]);}
}
const cssName = key => key.replace(/[A-Z]/g,letter => '-'+letter.toLowerCase());
const style = changed => new Proxy(new Style(changed), {
  get(target,key,receiver) {return key in target ? Reflect.get(target,key,receiver) : target.getPropertyValue(cssName(key));},
  set(target,key,value,receiver) {
    if (key in target) return Reflect.set(target,key,value,receiver);
    target.setProperty(cssName(key),value); return true;
  }
});
class Element extends Events {
  constructor(tag,attrs={}) {
    super(); this.tagName=tag.toUpperCase(); this.nodeType=1; this.attributes=new Map(Object.entries(attrs));
    this.childNodes=[]; this.parentNode=null; this.writes=[]; this.style=style(change => this.writes.push(change));
    this.computed={position:'static',display:'block',visibility:'visible'};
    this.rect={top:0,bottom:0,left:0,right:0,width:0,height:0}; this.measurements=0; this._text='';
    this.classList={contains:value => this.className.split(/\s+/).includes(value),
      add:(...values) => {this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...values])].join(' ');},
      remove:(...values) => {this.className=this.className.split(/\s+/).filter(value => !values.includes(value)).join(' ');}};
  }
  get children() {return this.childNodes;}
  get parentElement() {return this.parentNode;}
  get isConnected() {return this.root === true || !!this.parentNode?.isConnected;}
  get id() {return this.getAttribute('id') || '';}
  set id(value) {this.setAttribute('id',value);}
  get className() {return this.getAttribute('class') || '';}
  set className(value) {this.setAttribute('class',value);}
  get hidden() {return this.hasAttribute('hidden');}
  set hidden(value) {value ? this.setAttribute('hidden','') : this.removeAttribute('hidden');}
  get inert() {return this.hasAttribute('inert');}
  set inert(value) {value ? this.setAttribute('inert','') : this.removeAttribute('inert');}
  get textContent() {if (this.forbidTextRead) throw Error('Native message/badge text must not be read'); return this._text + this.childNodes.map(node => node.textContent).join('');}
  set textContent(value) {this._text=String(value); this.writes.push(['text']);}
  getAttribute(key) {return this.attributes.get(key) ?? null;}
  hasAttribute(key) {return this.attributes.has(key);}
  setAttribute(key,value) {this.attributes.set(key,String(value)); this.writes.push(['attribute',key]);}
  removeAttribute(key) {this.attributes.delete(key); this.writes.push(['attribute',key]);}
  append(...nodes) {for (const node of nodes) {node.remove(); node.parentNode=this; this.childNodes.push(node); this.writes.push(['append',node]);}}
  remove() {if (this.parentNode) {const parent=this.parentNode; parent.childNodes=parent.childNodes.filter(node => node!==this); parent.writes.push(['remove',this]); this.parentNode=null;}}
  contains(node) {for (let current=node; current; current=current.parentNode) if (current===this) return true; return false;}
  matches(selectors) {
    return selectors.split(',').some(selector => {
      let rest=selector.trim();
      const attributes=[...rest.matchAll(/\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/g)];
      if (attributes.some(([,key,value]) => value===undefined ? !this.hasAttribute(key) : this.getAttribute(key)!==value)) return false;
      rest=rest.replace(/\[[^\]]+\]/g,'');
      const tag=rest.match(/^[\w-]+/), id=rest.match(/#([\w-]+)/), classes=[...rest.matchAll(/\.([\w-]+)/g)];
      return (!tag || tag[0].toUpperCase()===this.tagName) && (!id || id[1]===this.id) && classes.every(([,name]) => this.classList.contains(name));
    });
  }
  closest(selector) {for (let node=this; node; node=node.parentNode) if (node.matches(selector)) return node; return null;}
  querySelectorAll(selector) {return walk(this).slice(1).filter(node => node.matches(selector));}
  querySelector(selector) {return this.querySelectorAll(selector)[0] || null;}
  getClientRects() {
    for (let node=this; node; node=node.parentNode) if (node.hidden || node.computed.display==='none') return [];
    return this.isConnected && this.rect.width>0 && this.rect.height>0 ? [this.rect] : [];
  }
  getBoundingClientRect() {this.measurements++; return {...this.rect};}
}
const walk = node => [node,...node.childNodes.flatMap(walk)];
function harness() {
  const html=new Element('html'),body=new Element('body'),panel=new Element('section',{id:'mf-panel'});
  html.root=true; html.clientHeight=720; html.append(body); body.append(panel);
  const frames=new Map(),observers=[],resizeObservers=[],requests=[]; let nextFrame=0;
  class MutationObserver {
    constructor(callback) {this.callback=callback; this.observations=[]; observers.push(this);}
    observe(target,options) {this.observations.push({target,options});}
    disconnect() {this.observations=[];}
  }
  class ResizeObserver {
    constructor(callback) {this.callback=callback; this.targets=new Set(); resizeObservers.push(this);}
    observe(target) {this.targets.add(target);}
    unobserve(target) {this.targets.delete(target);}
    disconnect() {this.targets.clear();}
  }
  const window=new Events();
  Object.assign(window,{innerHeight:720,innerWidth:1280,MutationObserver,ResizeObserver,visualViewport:new Events(),
    requestAnimationFrame(callback) {const id=++nextFrame; frames.set(id,callback); return id;},
    cancelAnimationFrame(id) {frames.delete(id);},
    getComputedStyle(node) {
      let visibility=node.computed.visibility;
      for (let parent=node.parentNode; parent; parent=parent.parentNode) if (parent.computed.visibility==='hidden') visibility='hidden';
      return {...node.computed,visibility,display:node.hidden?'none':node.computed.display};
    }});
  const document={body,documentElement:html,
    querySelectorAll:selector => walk(html).filter(node => node.matches(selector)),
    querySelector:selector => walk(html).find(node => node.matches(selector)) || null,
    getElementById:id => walk(html).find(node => node.id===id) || null,
    createElement:tag => {const node=new Element(tag); requests.push(['created',node]); return node;}};
  const sandbox={document,window,MutationObserver,ResizeObserver,
    fetch() {requests.push(['fetch']); throw Error('No requests allowed');},
    XMLHttpRequest:function() {requests.push(['xhr']); throw Error('No requests allowed');}};
  Object.defineProperty(sandbox,'chrome',{get() {requests.push(['chrome']); throw Error('No extension APIs needed');}});
  const context=vm.createContext(sandbox); vm.runInContext(source('moodle-native-ui.js'),context);
  return {document,window,panel,html,body,frames,observers,resizeObservers,requests,
    attach:() => context.MFNativeMoodleUI.attach({document,window,panel}),
    top:() => panel.style.getPropertyValue(TOP),
    flush() {let turns=0; while(frames.size) {assert.ok(++turns<10,'animation callbacks must settle'); const batch=[...frames.values()]; frames.clear(); batch.forEach(callback => callback(0));}},
    mutate(records) {for (const observer of observers) if (observer.observations.length) observer.callback(records);},
    resize(target) {for (const observer of resizeObservers) if (observer.targets.has(target)) observer.callback([{target}]);}
  };
}
function toolbar(h,{tag='nav',marker={id:'usernavigation'},position='fixed',bottom=64,parent=h.body,attrs={}}={}) {
  const nav=new Element(tag,{class:'navbar native-theme',...attrs}),controls=new Element('div',marker || {});
  nav.computed.position=position; nav.rect={top:0,bottom,left:0,right:1280,width:1280,height:bottom};
  if (marker) nav.append(controls);
  parent.append(nav); return {nav,controls};
}
function resetChanges(nodes) {for (const node of nodes) {node.writes.length=0; node.eventChanges.length=0;}}
function nativeUnchanged(nodes) {
  for (const node of nodes) {assert.deepEqual(node.writes,[],'native DOM/style must not change'); assert.deepEqual(node.eventChanges,[],'native listeners must not change');}
}
test('native controls keep their identity, handlers, unread badges and hidden dialog state', () => {
  const h=harness(),{nav,controls}=toolbar(h);
  const trigger=new Element('button',{'aria-expanded':'false','aria-controls':'native-message-drawer'});
  const badge=new Element('span',{'data-region':'count-container'}),dialog=new Element('section',{id:'native-message-drawer',hidden:'','aria-hidden':'true',inert:''});
  badge._text='2'; badge.forbidTextRead=true; dialog.forbidTextRead=true;
  let clicks=0; const handler=()=>{clicks++;}; trigger.onclick=handler;
  trigger.append(badge); controls.append(trigger,dialog);
  const nodes=walk(nav),identity=[...nodes]; resetChanges(nodes);
  const cleanup=h.attach(); h.flush();
  assert.equal(h.top(),'64px'); assert.deepEqual(walk(nav),identity); assert.equal(trigger.onclick,handler);
  assert.equal(clicks,0); assert.equal(badge._text,'2'); assert.equal(dialog.hidden,true); assert.equal(dialog.inert,true);
  assert.equal(dialog.getAttribute('aria-hidden'),'true'); assert.equal(trigger.getAttribute('aria-expanded'),'false');
  nativeUnchanged(nodes); assert.deepEqual(h.requests,[]);
  badge.textContent='5'; resetChanges(nodes); h.mutate([{type:'childList',target:badge,addedNodes:[],removedNodes:[]}]); h.flush();
  assert.equal(badge._text,'5'); nativeUnchanged(nodes);
  trigger.emit('click'); assert.equal(clicks,1);
  cleanup(); nativeUnchanged(nodes); assert.deepEqual(walk(nav),identity); assert.equal(badge._text,'5');
});
test('selection excludes local, hidden, unmarked and non-fixed navigation', () => {
  const h=harness();
  toolbar(h,{marker:null,bottom:140});
  const hidden=toolbar(h,{bottom:120}).nav; hidden.hidden=true;
  toolbar(h,{position:'static',bottom:110}); toolbar(h,{parent:h.panel,bottom:100});
  const invisible=toolbar(h,{bottom:90}).nav; invisible.computed.visibility='hidden';
  const valid=toolbar(h,{tag:'header',position:'sticky',marker:{'data-region':'usermenu'},bottom:57.2}).nav;
  const before=walk(h.body).filter(node => !h.panel.contains(node)); resetChanges(before);
  const cleanup=h.attach(); h.flush(); assert.equal(h.top(),'58px'); nativeUnchanged(before);
  assert.ok(h.resizeObservers.some(observer => observer.targets.has(valid)));
  cleanup(); nativeUnchanged(before);
});
test('role navigation and each supported native marker are recognized from metadata only', () => {
  for (const marker of [{id:'usernavigation'},{id:'nav-notification-popover-container'},
    {'data-region':'popover-region-messages'},{'data-region':'usermenu'},{class:'usermenu'}]) {
    const h=harness(),{nav}=toolbar(h,{tag:'div',attrs:{role:'navigation'},marker,bottom:62});
    for (const node of walk(nav)) node.forbidTextRead=true;
    const cleanup=h.attach(); h.flush(); assert.equal(h.top(),'62px'); assert.deepEqual(h.requests,[]); cleanup();
  }
});
test('responsive offsets follow resize, scroll and observed geometry with safe viewport bounds', () => {
  const h=harness(),{nav}=toolbar(h,{bottom:63.2}),cleanup=h.attach(); h.flush(); assert.equal(h.top(),'64px');
  nav.rect.bottom=89.1; nav.rect.height=89.1; h.resize(nav); h.flush(); assert.equal(h.top(),'90px');
  nav.rect.bottom=75.3; h.window.emit('resize'); h.window.emit('resize');
  assert.equal(h.frames.size,1,'resize bursts share one scheduled measurement'); h.flush(); assert.equal(h.top(),'76px');
  nav.rect.top=-40; nav.rect.bottom=20.4; h.window.emit('scroll'); h.flush(); assert.equal(h.top(),'21px');
  nav.rect.top=0; nav.rect.bottom=900; nav.rect.height=900; h.window.innerHeight=480;
  h.window.visualViewport.emit('resize'); h.flush(); assert.equal(h.top(),'480px');
  nav.rect.top=-100; nav.rect.bottom=-10; h.window.emit('scroll'); h.flush(); assert.equal(h.top(),'0px');
  nav.rect.top=0; nav.rect.bottom=70; nav.rect.height=70; nav.rect.width=0;
  h.window.emit('resize'); h.flush(); assert.equal(h.top(),'0px');
  nav.rect.width=1280; nav.rect.bottom=NaN; h.window.emit('resize'); h.flush(); assert.equal(h.top(),'0px'); cleanup();
});
test('late toolbar insertion and replacement update observation without copying native nodes', () => {
  const h=harness(),before=walk(h.body),cleanup=h.attach(); h.flush();
  assert.equal(h.top(),'0px'); assert.deepEqual(walk(h.body),before); assert.deepEqual(h.requests,[]);
  const first=toolbar(h,{bottom:66}).nav;
  h.mutate([{type:'childList',target:h.body,addedNodes:[first],removedNodes:[]}]); h.flush(); assert.equal(h.top(),'66px');
  first.remove(); const next=toolbar(h,{tag:'header',position:'sticky',bottom:82}).nav;
  h.mutate([{type:'childList',target:h.body,addedNodes:[next],removedNodes:[first]}]); h.flush();
  assert.equal(h.top(),'82px'); assert.ok(h.resizeObservers.every(observer => !observer.targets.has(first)));
  assert.ok(h.resizeObservers.some(observer => observer.targets.has(next)));
  next.hidden=true; h.mutate([{type:'attributes',target:next,attributeName:'hidden'}]); h.flush(); assert.equal(h.top(),'0px');
  next.hidden=false; h.mutate([{type:'attributes',target:next,attributeName:'hidden'}]); h.flush(); assert.equal(h.top(),'82px');
  next.remove(); h.mutate([{type:'childList',target:h.body,addedNodes:[],removedNodes:[next]}]); h.flush(); assert.equal(h.top(),'0px');
  cleanup(); assert.deepEqual(h.requests,[]);
});
test('Focus-only mutations are ignored and observation is limited to layout metadata', () => {
  const h=harness(),{nav}=toolbar(h),cleanup=h.attach(); h.flush();
  const child=new Element('div'); h.panel.append(child); const measurements=nav.measurements;
  h.mutate([{type:'childList',target:child,addedNodes:[],removedNodes:[]},{type:'attributes',target:h.panel,attributeName:'style'}]);
  assert.equal(h.frames.size,0); h.flush(); assert.equal(nav.measurements,measurements);
  assert.equal(h.observers.length,1);
  const [{target,options}]=h.observers[0].observations;
  assert.equal(target,h.body); assert.equal(options.subtree,true); assert.equal(options.childList,true); assert.equal(options.attributes,true);
  assert.deepEqual(Array.from(options.attributeFilter).sort(),['class','hidden','style']);
  assert.notEqual(options.characterData,true); cleanup();
});
test('cleanup cancels queued work, preserves outside listeners, and restores the original property priority', () => {
  const h=harness(),{nav}=toolbar(h);
  h.panel.style.setProperty(TOP,'calc(2rem + 1px)','important'); h.panel.style.setProperty('--unrelated','kept');
  const outside=()=>{}; h.window.addEventListener('resize',outside); h.window.visualViewport.addEventListener('scroll',outside);
  const cleanup=h.attach(); h.flush(); assert.equal(h.top(),'64px');
  nav.rect.bottom=100; h.window.emit('resize'); assert.equal(h.frames.size,1);
  cleanup(); cleanup(); h.flush();
  assert.equal(h.top(),'calc(2rem + 1px)'); assert.equal(h.panel.style.getPropertyPriority(TOP),'important');
  assert.equal(h.panel.style.getPropertyValue('--unrelated'),'kept'); assert.equal(h.frames.size,0);
  assert.equal(h.window.listenerCount(),1); assert.equal(h.window.visualViewport.listenerCount(),1);
  assert.equal(h.window.listeners.get('resize')[0].fn,outside);
  assert.ok(h.observers.every(observer => observer.observations.length===0));
  assert.ok(h.resizeObservers.every(observer => observer.targets.size===0));
  h.window.emit('scroll'); h.resize(nav); h.mutate([{type:'childList',target:h.body}]); h.flush();
  assert.equal(h.top(),'calc(2rem + 1px)');
});
test('cleanup removes only the offset when it was originally absent', () => {
  const h=harness(); toolbar(h); const cleanup=h.attach(); h.flush(); assert.equal(h.top(),'64px');
  cleanup(); cleanup(); assert.equal(h.top(),''); assert.equal(h.panel.style.getPropertyPriority(TOP),'');
  const again=h.attach(); h.flush(); assert.equal(h.top(),'64px'); again(); assert.equal(h.top(),'');
});
test('Focus stacking stays below Moodle message backdrops and uses the measured top offset', () => {
  const css=source('style.css').replace(/\/\*[\s\S]*?\*\//g,''),rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const declarations=selector => {
    const result={};
    for (const [,selectors,body] of rules) if (selectors.split(',').map(value => value.trim()).includes(selector))
      for (const entry of body.split(';')) {const colon=entry.indexOf(':'); if (colon>=0) result[entry.slice(0,colon).trim()]=entry.slice(colon+1).trim();}
    return result;
  };
  const panel=declarations('#mf-panel'),toggle=declarations('#mf-toggle');
  const panelZ=Number(panel['z-index']),toggleZ=Number(toggle['z-index']);
  assert.ok(Number.isFinite(panelZ) && Number.isFinite(toggleZ));
  assert.ok(panelZ>1015 && panelZ<toggleZ && toggleZ<1020,'Focus must remain between desktop sidebars and the supported Moodle message backdrop');
  if (panel.top !== undefined) assert.match(panel.top,/^var\(--mf-native-top,\s*0px\)$/);
  else assert.match(panel.inset,/^var\(--mf-native-top,\s*0px\)\s+0(?:px)?\s+0(?:px)?(?:\s+0(?:px)?)?$/);
});
