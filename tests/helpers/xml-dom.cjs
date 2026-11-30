'use strict';
// Test-only XML DOM facade backed by Python's independent XML parser. This
// exercises production DOM calls without claiming native-browser verification.
const {spawnSync} = require('node:child_process');
const PYTHON = String.raw`
import json, sys
from xml.dom import minidom
def encode(node):
    result = {'nodeType': node.nodeType}
    if node.nodeType == 1:
        result.update(localName=node.localName, namespaceURI=node.namespaceURI,
          attributes=[{'name': a.name, 'localName': a.localName, 'namespaceURI': a.namespaceURI, 'value': a.value}
                      for a in node.attributes.values()])
    if node.nodeType in (3, 4):
        result['data'] = node.data
    else:
        result['childNodes'] = [encode(child) for child in node.childNodes if child.nodeType in (1, 3, 4)]
    return result
try:
    document = minidom.parseString(sys.stdin.buffer.read())
except Exception:
    document = minidom.parseString('<parsererror xmlns="http://www.mozilla.org/newlayout/xml/parsererror.xml">Invalid XML</parsererror>')
print(json.dumps(encode(document), ensure_ascii=False))
`;
class XmlNode {
  constructor(data) {
    Object.assign(this, data);
    this.childNodes = (data.childNodes || []).map(child => new XmlNode(child));
  }
  get documentElement() {return this.childNodes.find(child => child.nodeType === 1) || null;}
  get textContent() {return this.nodeType === 3 || this.nodeType === 4 ? this.data : this.childNodes.map(child => child.textContent).join('');}
  getAttribute(name) {return (this.attributes || []).find(attribute => attribute.name === name)?.value ?? null;}
  getAttributeNS(namespace, localName) {
    return (this.attributes || []).find(attribute => attribute.namespaceURI === namespace && attribute.localName === localName)?.value ?? null;
  }
  getElementsByTagNameNS(namespace, localName) {
    const found = [];
    for (const child of this.childNodes) {
      if (child.nodeType === 1 && (namespace === '*' || child.namespaceURI === namespace) &&
          (localName === '*' || child.localName === localName)) found.push(child);
      found.push(...child.getElementsByTagNameNS(namespace, localName));
    }
    return found;
  }
}
class PythonDOMParser {
  parseFromString(text, type) {
    if (type !== 'application/xml') throw Error('The fixture DOM supports only application/xml');
    const result = spawnSync(process.env.CODEX_PRIMARY_RUNTIME_PYTHON || 'python3', ['-c', PYTHON], {
      input: text, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 10000
    });
    if (result.error || result.status !== 0) throw Error('Test XML parser unavailable');
    return new XmlNode(JSON.parse(result.stdout));
  }
}
module.exports = {PythonDOMParser};
