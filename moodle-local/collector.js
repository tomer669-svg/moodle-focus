'use strict';
// Only fixed Moodle read APIs and authorised GET pages; no writes or password collection.
const plain42=x=>JSON.parse(JSON.stringify(x));
function sessionKey(doc){for(const sc of doc.querySelectorAll('script')){const s=sc.textContent||'';if(s.includes('M.cfg')){const m=s.match(/['"]sesskey['"]\s*:\s*['"]([A-Za-z0-9]+)['"]/);if(m)return m[1]}}const v=doc.querySelector('input[name="sesskey"]')?.value;return /^[A-Za-z0-9]+$/.test(v||'')?v:null}
async function enrolled(doc,signal){const sesskey=sessionKey(doc);if(!sesskey)return null;const method='core_course_get_enrolled_courses_by_timeline_classification';const url=ORIGIN+'/lib/ajax/service.php?sesskey='+encodeURIComponent(sesskey)+'&info='+method;const r=await fetch(url,{method:'POST',credentials:'include',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify([{index:0,methodname:method,args:{classification:'all',limit:0,offset:0}}]),signal:AbortSignal.any([signal,AbortSignal.timeout(14000)])});if(r.type==='opaqueredirect'||r.status===401)throw new AuthRequired('auth');if(!r.ok)return null;const j=await r.json(),reply=j?.[0];if(reply?.error){if(/invalidsesskey|requirelogin|notloggedin/i.test(reply.exception?.errorcode||''))throw new AuthRequired('auth');return null}if(!Array.isArray(reply?.data?.courses))return null;return reply.data.courses.filter(c=>/^\d+$/.test(String(c.id))&&typeof(c.fullname||c.displayname)==='string').map(c=>({id:String(c.id),title:globalThis.MFFocus47.courseTitle(c.fullname||c.displayname),href:ORIGIN+'/course/view.php?id='+c.id,official:c.hasprogress!==false&&c.progress!=null&&Number.isFinite(Number(c.progress))&&Number(c.progress)>=0&&Number(c.progress)<=100?Math.round(Number(c.progress)):null,info:null}))}
function dashboard42(doc){const root=doc.querySelector('[data-block="myoverview"],.block_myoverview,[data-region="courses-view"]');const all=courseLinks(doc);if(!root)return all;const ids=new Set([...root.querySelectorAll('a[href*="/course/view.php"]')].map(a=>courseId(urlOf(a))).filter(Boolean));return all.filter(c=>ids.has(c.id))}
async function collect42({doc=null,previous=null,notify=()=>{},signal:outerSignal}={}){
 const controller=new AbortController(), signal=outerSignal?AbortSignal.any([outerSignal,controller.signal]):controller.signal;const deadline=setTimeout(()=>controller.abort(),110000);let expired=false;
 try{
  doc=doc||await readDoc(HOME,signal);if(doc.querySelector('form#login,form[action*="/login/index.php"],body#page-login-index,form input[type="password"]'))throw new AuthRequired('login');
  const account=accountKey(doc);let courses=dashboard42(doc),events=timeline(doc),limited=false,api=null;
  try{api=await enrolled(doc,signal)}catch(e){if(e instanceof AuthRequired)throw e}
  if(api?.length){const map=new Map(courses.map(c=>[c.id,c]));courses=api.map(c=>({...c,official:c.official??map.get(c.id)?.official??null}));}else if(!courses.length){try{const d=await readDoc(ORIGIN+'/my/courses.php',signal);courses=dashboard42(d)}catch(e){if(e instanceof AuthRequired)throw e}}
  const same=!!account&&account===previous?.account;
  if(!courses.length&&same&&previous?.courses?.length){courses=previous.courses.map(({id,title,href,official})=>({id,title,href,official,info:null}));limited=true}
  else if(!api&&same&&previous?.courses?.length>courses.length){const map=new Map(courses.map(c=>[c.id,c]));for(const c of previous.courses)if(!map.has(c.id))map.set(c.id,{...c,info:null});courses=[...map.values()];limited=true}
  if(!courses.length)return {phase:'error',message:'לא זוהו קורסים. פתח פעם אחת את עמוד Moodle הרשמי וסנכרן שוב.'};
  // Require evidence of the authenticated account before replacing stored data.
  if(!account&&previous?.account)return {phase:'error',message:'לא ניתן לאמת את החשבון. העותק השמור נשאר ללא שינוי.'};
  let finished=0,failed=limited?1:0;const send=()=>notify({finished,total:courses.length,failed});await send();
  const queue=[...courses];const oldCourses=same?previous?.courses||[]:[];let detailQueue=[];
  async function scanCourse(){while(queue.length&&!signal.aborted){const c=queue.shift();try{const d=await readDoc(c.href,signal);const found=assignmentCandidates(d,c.href);const by=new Map(found.map(a=>[a.href,a]));let indexOK=false;try{const u=ORIGIN+'/mod/assign/index.php?id='+encodeURIComponent(c.id);const idx=await readDoc(u,signal);for(const a of assignmentIndex(idx,u))by.set(a.href,combineAssignment(by.get(a.href),a));indexOK=true}catch(e){if(e instanceof AuthRequired)throw e;failed++}
    // Keep previously known assignments on partial scans, but label them stale.
    if(!indexOK){for(const a of oldCourses.find(x=>x.id===c.id)?.info?.assignments||[]){const href=assignmentKey(a.href);if(href&&!by.has(href))by.set(href,{...a,href,stale:true})}}
    const resources=MFStudy46.indexSections(courseSections(d,c.href),c.id),oldResources=oldCourses.find(x=>x.id===c.id)?.info?.resources||[];
    c.info={tracked:tracked(d),assignments:[...by.values()],exams:explicitExam(d,c.href),assignmentRead:indexOK,assignmentFailed:!indexOK,resources:resources.length?resources:oldResources,resourceStale:!resources.length&&oldResources.length>0};
    for(const a of c.info.assignments)detailQueue.push({c,a});
   }catch(e){if(e instanceof AuthRequired){expired=true;controller.abort()}c.info={error:true};failed++}finished++;await send()}}
  await Promise.all([scanCourse(),scanCourse(),scanCourse()]);if(expired)return {phase:'auth'};if(queue.length){failed+=queue.length;for(const c of queue)c.info={error:true};}
  // Prioritize not-known and newly discovered assignments; all assignment pages are read,
  // including those without a due date and those previously submitted, within a bounded job.
  detailQueue.sort((a,b)=>Number(a.a.statusKnown)-Number(b.a.statusKnown));let detailDone=0;const detailTotal=detailQueue.length;
  async function detailWorker(){while(detailQueue.length&&!signal.aborted){const {c,a}=detailQueue.shift();try{const d=await readDoc(a.href,signal);const fresh=assignmentDetail(d,a.href,a.title);if(fresh){const ix=c.info.assignments.findIndex(x=>x.href===a.href);c.info.assignments[ix]=combineAssignment(a,fresh)}}catch(e){if(e instanceof AuthRequired){expired=true;controller.abort()}failed++;a.stale=true}detailDone++;await notify({finished,total:courses.length,detailDone,detailTotal,failed})}}
  await Promise.all([detailWorker(),detailWorker(),detailWorker()]);if(expired)return {phase:'auth'};if(detailQueue.length){failed+=detailQueue.length;for(const x of detailQueue)x.a.stale=true}
  return plain42({phase:'ready',account,courses,events,at:Date.now(),finished,total:courses.length,failed});
 }catch(e){return {phase:e instanceof AuthRequired?'auth':'error',message:'לא ניתן לקרוא את Moodle כרגע. העותק השמור נשאר.'}}finally{clearTimeout(deadline)}
}
