'use strict';
// Fictional Moodle identity fixtures. These tests do not contact a real account.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '../moodle-local', name), 'utf8');

class Element {
  constructor(tag, attrs = {}, children = [], text = '') {
    this.tag = tag; this.attrs = attrs; this.children = children; this.textContent = text;
  }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
  matches(selector) {
    if (selector.startsWith('#')) return this.attrs.id === selector.slice(1);
    if (selector.startsWith('.')) return (this.attrs.class || '').split(' ').includes(selector.slice(1));
    const attribute = selector.match(/^(\w+)?\[([\w-]+)\]$/);
    if (attribute) return (!attribute[1] || this.tag === attribute[1]) && this.getAttribute(attribute[2]) !== null;
    return this.tag === selector;
  }
  querySelectorAll(selectors) {
    const all = this.children.flatMap(node => [node, ...node.descendants()]);
    return all.filter(node => selectors.split(',').some(selector => node.matches(selector.trim())));
  }
  descendants() { return this.children.flatMap(node => [node, ...node.descendants()]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
const link = href => new Element('a', {href});
const menu = (children = [], attrs = {class: 'usermenu'}) => new Element('div', attrs, children);
function documentFixture({scripts = [], body = {}, menus = [], content = []} = {}) {
  const bodyNode = new Element('body', body, [...menus, ...content]);
  const document = new Element('#document', {}, [new Element('head', {}, scripts.map(text => new Element('script', {}, [], text))), bodyNode]);
  document.body = bodyNode;
  return document;
}
function harness() {
  const context = vm.createContext({URL, AbortController, AbortSignal, setTimeout, clearTimeout,
    MFStudy46: {indexSections: () => []}});
  vm.runInContext(source('focus-utils.js'), context, {filename: 'focus-utils.js'});
  vm.runInContext(source('reader.js'), context, {filename: 'reader.js'});
  return context;
}

test('standard Moodle M.cfg.userId reaches the shared and reader identity APIs', () => {
  const context = harness();
  const document = documentFixture({scripts: ['var M = {}; M.cfg = {"courseId": 1, "userId": 123456};']});
  assert.equal(context.MFFocus47.accountKey(document), '123456');
  assert.equal(context.accountKey(document), '123456');
});

test('numeric, digit-string, legacy lowercase and explicit property forms remain supported', () => {
  const {MFFocus47: helper} = harness();
  for (const script of [
    'M.cfg = {"userId":123456};', 'M.cfg = {"userId":"123456"};',
    "M.cfg = {'userId':'123456'};", 'M.cfg = {userId:123456};',
    'M.cfg = {"userid":123456};', 'M.cfg = {userid:"123456"};',
    'M.cfg.userId = 123456;', 'M.cfg.userid = "123456";',
    'M.cfg["userId"] = "123456";', "M.cfg['userid'] = 123456;",
    'M /* comment */ . cfg = {userId:123456};',
  ]) assert.equal(helper.accountKey(documentFixture({scripts: [script]})), '123456', script);
});

test('config parsing skips strings, comments, unrelated variables and nested other-user IDs', () => {
  const context = harness(), helper = context.MFFocus47;
  for (const script of [
    'const note = \'M.cfg = {"userId":999999};\';',
    '// M.cfg = {userId:999999};\nM.cfg = {courseId:1};',
    '/* M.cfg = {userId:999999}; */ M.cfg = {courseId:1};',
    'M.cfg = {courseId:1}; const userid=999999;',
    'M.cfg = {participants:{userId:999999}};',
    'other.M.cfg = {userId:999999};',
  ]) assert.equal(helper.accountKey(documentFixture({scripts: [script]})), null, script);
  assert.equal(helper.accountKey(documentFixture({scripts: [
    'globalThis.executed=true; M.cfg = {participants:[{userId:999999}],label:"{userId:888888}",userId:123456};',
  ]})), '123456');
  assert.equal(context.executed, undefined, 'page script must never be executed');
});

test('computed bracket keys are ignored and cannot conflict with a standard account ID', () => {
  const {MFFocus47: helper} = harness();
  for (const key of ['userId', 'userid']) {
    const computed = 'const ' + key + '=\'courseId\'; M.cfg[' + key + ']=999999;';
    assert.equal(helper.accountKey(documentFixture({scripts: [computed]})), null);
    assert.equal(helper.accountKey(documentFixture({scripts: ['M.cfg={userId:123456}; ' + computed]})), '123456');
  }
});

test('body and current-user-menu attributes keep existing identity shapes', () => {
  const {MFFocus47: helper} = harness();
  for (const name of ['data-userid', 'data-user-id']) {
    assert.equal(helper.accountKey(documentFixture({body: {[name]: '123456'}})), '123456');
    assert.equal(helper.accountKey(documentFixture({menus: [menu([], {id: 'user-menu-toggle', [name]: '123456'})]})), '123456');
    assert.equal(helper.accountKey(documentFixture({menus: [menu([new Element('span', {[name]: '123456'})])]})), '123456');
  }
});

test('profile fallback is restricted to the official origin and current-user-menu roots', () => {
  const {MFFocus47: helper} = harness();
  for (const attrs of [{id: 'user-menu-toggle'}, {class: 'usermenu'}, {class: 'user-menu'}, {id: 'user-action-menu'}]) {
    assert.equal(helper.accountKey(documentFixture({menus: [menu([link('/user/profile.php?id=123456')], attrs)]})), '123456');
  }
  for (const href of [
    'https://other.example/user/profile.php?id=999999',
    'https://moodle.colman.ac.il.other.example/user/profile.php?id=999999',
    'http://moodle.colman.ac.il/user/profile.php?id=999999',
    'https://someone@moodle.colman.ac.il/user/profile.php?id=999999',
    '/course/view.php?id=999999', '/user/view.php?id=999999', '/user/profile.php',
  ]) assert.equal(helper.accountKey(documentFixture({menus: [menu([link(href)])]})), null, href);
});

test('ordinary profile links and participant metadata never identify the signed-in account', () => {
  const {MFFocus47: helper} = harness();
  const content = [link('/user/profile.php?id=999999'), new Element('div', {'data-userid': '999999'})];
  assert.equal(helper.accountKey(documentFixture({content, body: {'data-courseid': '999999'}})), null);
  assert.equal(helper.accountKey(documentFixture({content, scripts: ['M.cfg={userId:123456};']})), '123456');
});

test('guest zero, malformed values, expressions and out-of-range IDs are refused', () => {
  const {MFFocus47: helper} = harness();
  for (const value of ['0', '"000"', '-12', '1.5', '1e3', 'true', 'null', '"12x"', '123456+1', '1234567890123456']) {
    const document = documentFixture({scripts: ['M.cfg={userId:' + value + '};'], menus: [menu([link('/user/profile.php?id=123456')])]});
    assert.equal(helper.accountKey(document), null, value);
  }
  for (const value of [null, undefined, false, {}, [], 0, '0', '', '-1', '1.5', '1e3', NaN, Infinity, 1.5, '1234567890123456']) {
    assert.equal(helper.accountId(value), null, String(value));
  }
  assert.equal(helper.accountId(' 00123456 '), '123456');
});

test('conflicting current-user evidence fails closed while consistent sources agree', () => {
  const {MFFocus47: helper} = harness();
  assert.equal(helper.accountKey(documentFixture({scripts: ['M.cfg={userId:123456,userid:"123456"};'], body: {'data-userid': '123456'}, menus: [menu([link('/user/profile.php?id=123456')])]})), '123456');
  for (const document of [
    documentFixture({scripts: ['M.cfg={userId:123456};'], body: {'data-userid': '999999'}}),
    documentFixture({scripts: ['M.cfg={userId:123456,userid:999999};']}),
    documentFixture({scripts: ['M.cfg={userId:123456};', 'M.cfg={userId:999999};']}),
    documentFixture({scripts: ['M.cfg={userId:123456};'], menus: [menu([link('/user/profile.php?id=999999')])]}),
    documentFixture({menus: [menu([link('/user/profile.php?id=123456&id=999999')])]}),
    documentFixture({scripts: ['M.cfg={userId:0};'], body: {'data-userid': '123456'}}),
  ]) assert.equal(helper.accountKey(document), null);
});

test('collector carries standard camelcase identity into a ready course snapshot', async () => {
  const context = harness();
  vm.runInContext(source('collector.js'), context, {filename: 'collector.js'});
  const document = documentFixture({scripts: ['M.cfg = {"userId":123456,"courseId":1};']});
  context.dashboard42 = () => [{id: '101', title: 'קורס פיקטיבי', href: 'https://moodle.colman.ac.il/course/view.php?id=101', official: null}];
  context.timeline = () => [];
  context.enrolled = async () => null;
  context.readDoc = async () => documentFixture();
  for (const name of ['assignmentCandidates', 'assignmentIndex', 'courseSections', 'tracked', 'explicitExam']) context[name] = () => [];
  const result = await context.collect42({doc: document});
  assert.equal(result.phase, 'ready');
  assert.equal(result.account, '123456');
  assert.equal(result.courses.length, 1);
  assert.equal(result.failed, 0);
});

test('an unidentified collector result cannot replace a previously identified account', async () => {
  const context = harness();
  vm.runInContext(source('collector.js'), context, {filename: 'collector.js'});
  context.dashboard42 = () => [{id: '101', title: 'קורס פיקטיבי', href: 'https://moodle.colman.ac.il/course/view.php?id=101'}];
  context.timeline = () => [];
  context.enrolled = async () => null;
  const result = await context.collect42({doc: documentFixture(), previous: {account: '123456', courses: []}});
  assert.equal(result.phase, 'error');
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'courses'), false);
});
