/* MEDSIM 0.12 — public beta redesign
   Compatible with the Three.js r128 script in index.html.
   Uses only geometry available in r128 (no CapsuleGeometry).
*/
'use strict';

let scene, camera, renderer, clock, player, raycaster;
const keys = Object.create(null);
let yaw = 0, pitch = 0, locked = false;
let targets = [], currentCase = null, patient = {}, actions = {assess:[], tests:[], tx:[], skills:[]};
let scenarioStarted = 0, lastPhysiology = 0, gameMinutes = 480;
let activeProcedure = null, procedureStep = 0, demoIndex = 0, toastTimer = null;
const $ = id => document.getElementById(id);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));

const cases = {
  sepsis: {
    name:'Sepsis — community-acquired pneumonia', age:68,
    opening:'Doctor, this is Mr James Smith, 68. He has worsening breathlessness, productive cough and hypotension.',
    patientLine:'I can’t catch my breath. I’ve felt awful since yesterday.',
    v:{hr:122,bp:[88,52],rr:30,spo2:90,temp:38.9,gcs:14},
    diagnosis:'Sepsis secondary to community-acquired pneumonia',
    findings:{
      airway:'Airway patent. Speaking in short sentences; no stridor or obstruction.',
      breathing:'RR 30, SpO₂ 90% on air. Increased work of breathing, right basal crackles and bronchial breathing.',
      circulation:'HR 122, BP 88/52, cool peripheries and capillary refill 4 seconds.',
      disability:'GCS 14 (E4 V4 M6), glucose 6.4 mmol/L, pupils equal and reactive.',
      exposure:'Temperature 38.9°C. No rash. Right basal dullness to percussion.'
    },
    tests:{
      bloods:'Hb 132 g/L · WCC 19.4 ×10⁹/L · CRP 212 mg/L · Lactate 4.1 mmol/L · Creatinine 146 µmol/L · K⁺ 4.7 mmol/L',
      cxr:'Right lower-zone air-space consolidation with air bronchograms. No pleural effusion.',
      ecg:'Sinus tachycardia, rate 122 bpm. Normal axis. No acute ST elevation or depression.',
      gas:'pH 7.31 · PaO₂ 8.2 kPa · PaCO₂ 4.1 kPa · HCO₃⁻ 18 · Lactate 4.1 — metabolic acidosis with raised lactate.'
    }
  },
  asthma: {
    name:'Acute severe asthma', age:24,
    opening:'A 24-year-old has arrived struggling to breathe. Their inhaler has not helped.',
    patientLine:'I can’t get enough air. My chest feels really tight.',
    v:{hr:132,bp:[128,76],rr:32,spo2:91,temp:37.1,gcs:15},
    diagnosis:'Acute severe asthma',
    findings:{
      airway:'Patent. Able to speak in phrases only.',
      breathing:'RR 32, SpO₂ 91%. Widespread expiratory wheeze, accessory muscle use and reduced air entry.',
      circulation:'HR 132, BP 128/76. Warm peripheries, capillary refill 2 seconds.',
      disability:'Alert, anxious, GCS 15. Glucose 5.8 mmol/L.',
      exposure:'Afebrile. No urticaria or facial swelling.'
    },
    tests:{
      bloods:'FBC unremarkable. Potassium 3.4 mmol/L.',
      cxr:'Hyperinflation. No focal consolidation or pneumothorax.',
      ecg:'Sinus tachycardia. No acute ischaemic changes.',
      gas:'pH 7.46 · PaCO₂ 3.2 kPa · PaO₂ 9.1 kPa. A normalising or rising PaCO₂ is ominous.'
    }
  }
};

const procedures = {
 cannula:{name:'Peripheral IV cannulation',steps:[
 ['Confirm identity, indication and consent','Check the patient, explain the procedure, obtain consent and check allergies, including antiseptic and adhesive.'],
 ['Prepare equipment','Select an appropriate cannula, tourniquet, skin antiseptic, extension set, saline flush, dressing and sharps bin.'],
 ['Choose and inspect a vein','Select a suitable accessible vein; avoid infected, damaged or unsuitable sites. Apply tourniquet and inspect/palpate.'],
 ['Perform hand hygiene and aseptic preparation','Use appropriate PPE. Clean the site with approved antiseptic and allow it to dry. Maintain aseptic technique.'],
 ['Simulated insertion','In the training model, stabilise the simulated site, follow the device training and recognise the flashback cue.'],
 ['Advance catheter and release tourniquet','Follow the device-specific training sequence; release the tourniquet and apply pressure proximal to the tip as appropriate.'],
 ['Connect, flush and secure','Attach primed extension, flush gently while checking for pain, swelling or resistance; secure with a sterile dressing and label.'],
 ['Dispose and document','Activate safety device, dispose immediately into sharps bin, document site/size/time and monitor for complications.']
 ]},
 venepuncture:{name:'Venepuncture',steps:[
 ['Identify and consent','Use approved patient identifiers, explain the test and obtain consent.'],
 ['Prepare equipment','Select needle or butterfly, holder, correct blood tubes, tourniquet, antiseptic, gauze, gloves and sharps bin.'],
 ['Select site','Inspect and palpate a suitable vein. Avoid unsuitable sites and prolonged tourniquet time.'],
 ['Aseptic skin preparation','Clean the site and allow it to dry. Perform hand hygiene and use gloves.'],
 ['Collect samples — simulated','Practice the sequence on the training model and use the locally approved order of draw.'],
 ['Release tourniquet and withdraw','Release tourniquet before withdrawing the needle; apply gauze and ask the patient to apply pressure.'],
 ['Mix, label and dispose','Gently invert additive tubes as specified, label at the bedside and dispose of sharps safely.'],
 ['Check and document','Ensure bleeding has stopped, check the patient and send samples promptly with correct request details.']
 ]},
 drawup:{name:'Drawing up medication',steps:[
 ['Check prescription and patient','Confirm patient, medicine, indication, dose, route, allergies and expiry.'],
 ['Calculate the dose','Calculate the required volume from the labelled concentration; check units and maximum dose.'],
 ['Prepare equipment','Select the correct syringe and filter needle/straw if required for a glass ampoule.'],
 ['Open ampoule safely','Protect fingers and use an ampoule opener or gauze, following local policy.'],
 ['Withdraw medication — simulation','Practice identifying the correct volume and maintaining clean technique using the training scenario.'],
 ['Remove air and change needle','Follow local policy for air removal and changing to an appropriate administration device.'],
 ['Label and final checks','Label syringe immediately; verify drug, concentration, dose, route, patient and compatibility.'],
 ['Dispose and document','Dispose of glass and sharps correctly. Administer only when authorised and document administration.']
 ]},
 intubation:{name:'Endotracheal intubation simulation',steps:[
 ['Call for help and assign roles','Call experienced airway support and agree a primary and rescue plan.'],
 ['Prepare and check equipment','Check suction, oxygen, bag-mask, airway adjuncts, laryngoscope, tube, cuff, bougie, capnography and rescue devices.'],
 ['Assess and optimise','Assess airway difficulty, haemodynamics and aspiration risk. Position and pre-oxygenate.'],
 ['Agree induction and backup plan','Confirm drugs, doses, allergies, monitoring and failed-intubation plan with the senior clinician.'],
 ['Laryngoscopy — supervised simulation','Use the interactive training prompt to understand the sequence. This is not a procedural guide.'],
 ['Confirm tracheal placement','Use continuous waveform capnography as the key confirmation, alongside clinical assessment.'],
 ['Secure and ventilate','Secure tube and reassess oxygenation, haemodynamics and capnography.'],
 ['Document and communicate','Record attempts, device, tube size/depth, confirmation and complications.']
 ]},
 artline:{name:'Arterial line simulation',steps:[
 ['Confirm indication and consent','Review indication, contraindications, circulation and bleeding risk; explain and obtain consent.'],
 ['Prepare monitoring and equipment','Prepare transducer, pressure bag, flush system, sterile kit and monitoring.'],
 ['Choose site and assess perfusion','Select an appropriate site and assess circulation according to local policy.'],
 ['Aseptic preparation','Perform hand hygiene, PPE, sterile field and skin antisepsis.'],
 ['Insertion — supervised simulation','Use ultrasound and local protocol with a trained supervisor. This module does not teach unsupervised insertion.'],
 ['Connect and zero the system','Connect safely, level and zero the transducer at the phlebostatic axis.'],
 ['Assess waveform and distal perfusion','Check waveform quality, secure line and assess distal circulation.'],
 ['Label, document and monitor','Document site, date/time, operator, waveform and ongoing checks.']
 ]},
 culture:{name:'Blood culture collection',steps:[
 ['Confirm indication and patient','Check identifiers, indication, allergies and obtain consent.'],
 ['Prepare culture sets','Check bottle type, expiry and required volume. Prepare antiseptic, gloves and collection equipment.'],
 ['Aseptic skin preparation','Perform hand hygiene and use aseptic non-touch technique. Disinfect bottle tops and skin per local policy.'],
 ['Collect from appropriate site','Use a fresh venepuncture site and avoid contamination.'],
 ['Inoculate bottles correctly','Use locally recommended order and volumes; avoid touching bottle septa or sterile connections.'],
 ['Label at bedside','Record site, time, volume where required and clinical details.'],
 ['Dispose and send promptly','Dispose of sharps safely and send cultures to the laboratory without delay.'],
 ['Document and review','Document collection and ensure results are followed up and acted on.']
 ]}
};

function material(color, roughness=.82){return new THREE.MeshStandardMaterial({color,roughness});}
function addBox(x,y,z,w,h,d,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
function addPerson(x,y,z,color,lying=false){
 // Deliberately stylised, softly proportioned staff/patient models.
 // This avoids the unsettling featureless mannequin silhouette of 0.12.
 const g=new THREE.Group();
 const skin=material(0xc99578), uniform=material(color), dark=material(0x34443e), shoe=material(0x26332f);
 const torso=new THREE.Mesh(new THREE.CylinderGeometry(.27,.31,.78,16),uniform);
 torso.position.y=1.02;g.add(torso);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.16,12),skin);neck.position.y=1.47;g.add(neck);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.205,20,16),skin);head.scale.set(.9,1.12,.92);head.position.y=1.68;g.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.207,16,10,0,Math.PI*2,0,Math.PI*.48),material(0x4b4038));hair.position.set(0,1.79,-.012);g.add(hair);
 const eyeMat=new THREE.MeshBasicMaterial({color:0x27332f});
 for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.018,8,8),eyeMat);eye.position.set(side*.067,1.70,.18);g.add(eye);}
 const armGeo=new THREE.CylinderGeometry(.065,.085,.62,12);
 for(const side of [-1,1]){
   const upper=new THREE.Mesh(armGeo,uniform);upper.position.set(side*.34,1.02,0);upper.rotation.z=side*.13;g.add(upper);
   const hand=new THREE.Mesh(new THREE.SphereGeometry(.075,10,8),skin);hand.position.set(side*.39,.69,.015);g.add(hand);
   const leg=new THREE.Mesh(new THREE.CylinderGeometry(.085,.105,.68,12),dark);leg.position.set(side*.14,.34,0);g.add(leg);
   const foot=new THREE.Mesh(new THREE.BoxGeometry(.14,.09,.25),shoe);foot.position.set(side*.14,.045,.055);g.add(foot);
 }
 // Simple collar and ID badge make staff visually legible at game distance.
 const collar=new THREE.Mesh(new THREE.BoxGeometry(.18,.08,.035),material(0xf1f3ee));collar.position.set(0,1.36,.255);g.add(collar);
 const badge=new THREE.Mesh(new THREE.BoxGeometry(.09,.12,.018),material(0xe8f2ec));badge.position.set(.12,1.18,.27);g.add(badge);
 g.position.set(x,y,z);
 if(lying){g.rotation.z=Math.PI/2;g.position.y=.9;}
 scene.add(g);return g;
}
function addSign(label,x,y,z){const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#103b31';ctx.fillRect(0,0,512,96);ctx.fillStyle='#c6f4e1';ctx.font='bold 34px Arial';ctx.fillText(label,22,61);const tex=new THREE.CanvasTexture(c);const m=new THREE.Mesh(new THREE.PlaneGeometry(4,.75),new THREE.MeshBasicMaterial({map:tex}));m.position.set(x,y,z);scene.add(m);}
function buildHospital(){
 scene.add(new THREE.HemisphereLight(0xe8fff6,0x536c65,1.15));
 const sun=new THREE.DirectionalLight(0xffffff,1.35);sun.position.set(8,14,8);sun.castShadow=true;scene.add(sun);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(46,46),material(0xdce6e1));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 for(let z=-18;z<=18;z+=6){addBox(-12,2,z,.25,4,6,0xeaf2ee);addBox(12,2,z,.25,4,6,0xeaf2ee);}
 addBox(0,2,-19,24,4,.25,0xeaf2ee);addBox(0,2,19,24,4,.25,0xeaf2ee);
 // ED cubicle
 addBox(-6,.12,-5,9,.24,9,0xc7d8d1);addBox(-6,.75,-5,2.5,.25,1.15,0xf4f6f4);
 const patientMesh=addPerson(-6,1,-4.8,0x5e8f86,true);patientMesh.userData={kind:'patient',label:'Patient · ED cubicle 2'};targets.push(patientMesh);
 const nurse=addPerson(-3.7,0,-4.2,0x168b77);nurse.userData={kind:'nurse',label:'Nurse station'};targets.push(nurse);
 const monitor=addBox(-4.5,1.7,-5.6,.75,.65,.18,0x142b29);monitor.userData={kind:'monitor',label:'Bedside monitor'};targets.push(monitor);
 addBox(-8,.55,-3,1.1,1,.55,0xd4e0da);
 // Procedure bay
 addBox(6,.12,-6,9,.24,10,0xc7d8d1);addBox(5,.8,-6,2.4,.25,1.1,0xf3f5f2);
 const mannequin=addPerson(5,1,-5.8,0xd5b19a,true);mannequin.userData={kind:'skills',label:'Clinical skills training bay'};targets.push(mannequin);
 const trolley=addBox(7.4,1,-4.5,1.4,.12,.8,0xc5d5ce);trolley.userData={kind:'skills',label:'Procedure trolley'};targets.push(trolley);
 for(let i=0;i<3;i++){const x=-7+i*7;addBox(x,.55,8,2.2,.2,1,0xf1f4f1);addPerson(x,1,8,0x7a9cba,true);}
 addBox(0,.65,1,4,.12,1.5,0x9a8065);
 addSign('EMERGENCY DEPARTMENT',-6,3.2,-10);addSign('PROCEDURE BAY',6,3.2,-11);addSign('INPATIENT WARD',0,3.2,11);
}
function init(){
 const root=$('game-root');if(!root){console.error('MEDSIM: #game-root not found');return;}
 scene=new THREE.Scene();scene.background=new THREE.Color(0x9abbb2);scene.fog=new THREE.Fog(0x9abbb2,18,48);
 camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,150);
 try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){toast('WebGL could not start. Try Chrome with hardware acceleration enabled.');console.error(e);return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;
 // Critical fix: canvas is inserted into the same parent as its reference node.
 root.insertBefore(renderer.domElement,root.firstChild);
 renderer.domElement.id='game-canvas';renderer.domElement.style.position='absolute';renderer.domElement.style.inset='0';renderer.domElement.style.zIndex='0';
 // Keep the UI above the canvas.
 [...root.children].forEach(el=>{if(el!==renderer.domElement){el.style.position=el.style.position||'relative';el.style.zIndex='1';}});
 clock=new THREE.Clock();raycaster=new THREE.Raycaster();buildHospital();createPlayer();bindUI();addEventListener('resize',resize);animate();drawMiniECG();
}
function createPlayer(){player=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.29,.9,12),material(0xf5f7f4));body.position.y=.85;player.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.18,12,10),material(0xc99779));head.position.y=1.48;player.add(head);player.position.set(0,0,5);scene.add(player);camera.position.set(0,1.65,5);}
function bindUI(){
 $('start-btn').onclick=showCasePicker;
 $('case-back').onclick=()=>{$('case-select').classList.add('hidden');$('main-menu').classList.remove('hidden');};
 document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>{const id=b.dataset.case;$('case-select').classList.add('hidden');enterGame();startCase(id);});
 $('explore-btn').onclick=()=>{enterGame();$('objective').classList.remove('hidden');$('objective-text').textContent='Explore the hospital. Find the patient and clinical workstations.';};
 $('skills-btn').onclick=()=>{enterGame();openPanel('skills');};
 $('menu-btn').onclick=()=>{document.exitPointerLock?.();$('hud').classList.add('hidden');$('main-menu').classList.remove('hidden');$('case-select').classList.add('hidden');};
 $('close-actions').onclick=closePanel;$('close-chat').onclick=()=>$('chat-panel').classList.add('hidden');
 $('send-btn').onclick=sendChat;$('chat-input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat();}});
 document.querySelectorAll('#quickbar button').forEach(b=>b.onclick=()=>openPanel(b.dataset.open));
 document.addEventListener('keydown',e=>{const tag=(e.target&&e.target.tagName||'').toLowerCase();const typing=tag==='input'||tag==='textarea'||e.target?.isContentEditable;if(typing){if(e.key==='Escape'){e.target.blur();}return;}keys[e.code]=true;if(e.code==='KeyE')interact();if(e.code==='Escape'){closePanel();$('chat-panel').classList.add('hidden');}});
 document.addEventListener('keyup',e=>keys[e.code]=false);
 renderer.domElement.addEventListener('click',()=>{if(!$('main-menu').classList.contains('hidden')||!$('case-select').classList.contains('hidden')||!$('action-panel').classList.contains('hidden'))return;renderer.domElement.requestPointerLock?.();});
 document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);
 document.addEventListener('mousemove',e=>{if(locked){yaw-=e.movementX*.0022;pitch=clamp(pitch-e.movementY*.0022,-1.2,1.2);}});
}
function showCasePicker(){document.exitPointerLock?.();$('main-menu').classList.add('hidden');$('case-select').classList.remove('hidden');}
function enterGame(){$('main-menu').classList.add('hidden');$('case-select').classList.add('hidden');$('hud').classList.remove('hidden');$('objective').classList.remove('hidden');toast('Shift started. You are responsible for the decisions.');}
function startCase(id){
 currentCase=cases[id];
 patient={...currentCase.v,bp:[...currentCase.v.bp],improved:false,sbp:currentCase.v.bp[0]};
 actions={assess:[],tests:[],tx:[],skills:[],history:[],decisions:[],redFlags:[]};
 scenarioStarted=Date.now();lastPhysiology=Date.now();aiHistory=[];aiBusy=false;
 $('department-label').textContent='EMERGENCY DEPARTMENT · RESUSCITATION';
 $('obs-monitor').classList.remove('hidden');
 $('objective-text').textContent='Assess, reason and keep the patient safe';
 $('objective-bar').style.width='3%';updateObs();
 $('transcript').innerHTML='';$('chat-panel').classList.remove('hidden');
 $('chat-input').placeholder='Speak naturally. Ask, examine, order or instruct…';
 $('action-panel').classList.add('hidden');
 toast('New patient · AI encounter starting');
 aiTurn('__START__');
}
function interact(){const near=targets.map(o=>({o,d:player.position.distanceTo(o.position)})).filter(x=>x.d<3.8).sort((a,b)=>a.d-b.d)[0];if(!near){toast('Move closer to a patient or workstation.');return;}switch(near.o.userData.kind){case'patient':openPanel('actions');break;case'nurse':openPanel('nurse');break;case'monitor':openPanel('ecg');break;case'skills':openPanel('skills');break;}}
function openPanel(which){
 $('action-panel').classList.remove('hidden');
 $('chat-panel').classList.add('hidden');
 let title='CLINICAL WORKSPACE',html='';
 if(which==='actions'){title='PATIENT · CLINICAL WORKSPACE';html=patientActions();}
 else if(which==='chat'){closePanel();$('chat-panel').classList.remove('hidden');return;}
 else if(which==='skills'){title='CLINICAL SKILLS ACADEMY';html=skillsMenu();}
 else if(which==='ecg'){title='DIAGNOSTICS · ECG REVIEW';html=ecgPanel();}
 else if(which==='tasks'){title='SHIFT NOTES & PROGRESS';html=tasksPanel();}
 else if(which==='nurse'){title='NURSE HANDOVER';html=nursePanel();}
 $('action-title').textContent=title;$('action-content').innerHTML=html;wirePanel();
}
function closePanel(){$('action-panel').classList.add('hidden');}
function tile(icon,title,desc,action){return `<button class="action-tile" data-action="${action}"><span class="tile-icon">${icon}</span><b>${title}</b><small>${desc}</small></button>`;}
function patientActions(){
 return `<div class="clinical-note"><b>Clinical situation</b><br>Unwell patient in a monitored cubicle. You have not been given a diagnosis. Take a history, examine, request investigations and decide on management. The patient and nurse will respond to what you actually ask or do.</div>
 <div class="section-label">YOUR CLINICAL DECISION</div>
 <div class="free-command">
  <textarea id="clinical-command" rows="3" placeholder="Describe what you want to do. The patient and team will respond to your instruction…"></textarea>
  <div class="command-foot"><span>Free text · Your clinical judgement leads</span><button class="primary" id="clinical-submit">Perform action ↗</button></div>
 </div>
 <div class="section-label">PATIENT / TEAM CONVERSATION</div>
 <p class="clinical-note">Ask about symptoms, onset, past medical history, medication, allergies, risk factors or anything else relevant. You must interpret the answers.</p>
 <div class="clinical-log" id="clinical-log"><b>Actions and findings will appear here.</b></div>
 <div class="step-actions"><button data-action="nurse">Speak to nurse</button><button data-action="tasks">Review your notes</button><button class="primary" data-action="finish-case">End case & debrief</button></div>`;
}
function skillsMenu(){return `<div class="clinical-note">Practice each skill in a low-risk simulated environment. These modules are educational simulations, not substitutes for supervised clinical training.</div><div class="section-label">BEDSIDE PROCEDURES</div><div class="action-grid">${tile('↗','Peripheral cannulation','Equipment, site selection, asepsis, insertion','procedure-cannula')}${tile('◉','Venepuncture','Identify patient, select tubes, collect sample','procedure-venepuncture')}${tile('▤','Draw up medication','Ampoule, syringe, dose and checks','procedure-drawup')}${tile('✚','Endotracheal intubation','Preparation, pre-oxygenation, confirmation','procedure-intubation')}${tile('⌁','Arterial line','Set-up, sterile technique, waveform','procedure-artline')}${tile('⊙','Blood culture collection','Asepsis, bottles and contamination prevention','procedure-culture')}</div><div class="section-label">OBSERVATION & DIAGNOSTICS</div><div class="action-grid">${tile('⌁','Read a 12-lead ECG','Examine and interpret a tracing','ecg')}${tile('▣','Watch nurse demonstration','Observe a step-by-step cannulation demo','nurse-demo')}</div>`;}
function tasksPanel(){const done=actions.assess.length+actions.tests.length+actions.tx.length+actions.skills.length;return `<div class="result-card"><div class="score-big">${done}</div><b>Clinical actions completed</b><p class="clinical-note">Your decisions are recorded throughout the shift.</p></div><div class="section-label">CASE CHECKLIST</div>${['Complete A–E assessment','Request appropriate investigations','Treat immediate threats','Reassess response to treatment','Escalate when indicated'].map((s,i)=>`<div class="procedure-step ${[actions.assess.length>=5,actions.tests.length>=2,actions.tx.length>=2,patient.improved,actions.tx.includes('escalate')][i]?'done':''}"><span class="num">${i+1}</span><p>${s}</p></div>`).join('')}`;}
function nursePanel(){return `<div class="nurse-demo"><div class="nurse-avatar"></div><p><b>Sarah · ED Staff Nurse</b><br>Sarah is beside the workstation, waiting for your instructions.</p></div><div class="section-label">TEAM COMMUNICATION</div><div class="free-command"><textarea id="team-command" rows="3" placeholder="Tell the nurse what you need, ask for an update, delegate a task or request help…"></textarea><div class="command-foot"><span>No preset orders</span><button class="primary" id="team-submit">Send instruction ↗</button></div></div>`;}
function ecgPanel(){
 return `<div class="clinical-note">Review the tracing systematically. State the rhythm and any important abnormalities in your own words. The interpretation is not supplied as a multiple-choice list.</div><div class="ecg-paper"><div style="display:flex;justify-content:space-between;font:10px monospace;margin-bottom:8px"><b>12-LEAD ECG · TRAINING TRACE</b><span>25 mm/s · 10 mm/mV</span></div><canvas id="ecg-paper-canvas" width="900" height="330"></canvas><div class="ecg-leads"><span>I · aVR · V1 · V4</span><span>II · aVL · V2 · V5</span><span>III · aVF · V3 · V6</span></div></div><div class="section-label">YOUR INTERPRETATION</div><div class="free-command"><textarea id="ecg-interpretation" rows="3" placeholder="Describe rate, rhythm, axis, intervals and ST/T-wave changes…"></textarea><div class="command-foot"><span>Commit to an interpretation</span><button class="primary" id="ecg-submit">Submit interpretation ↗</button></div></div><div id="ecg-feedback" class="clinical-note">Your interpretation will be reviewed after submission.</div>`;
}
function wirePanel(){
 document.querySelectorAll('#action-content [data-action]').forEach(b=>b.onclick=()=>handleAction(b.dataset.action));
 const submit=$('clinical-submit'),field=$('clinical-command');
 const teamSubmit=$('team-submit'),teamField=$('team-command');
 if(teamSubmit&&teamField){teamSubmit.onclick=async()=>{const t=teamField.value.trim();if(!t||aiBusy)return;teamField.value='';say('you','To nurse: '+t);await aiTurn('The learner is addressing the nurse: '+t);};teamField.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')teamSubmit.click();});}
 if(submit&&field){submit.onclick=async()=>{const t=field.value.trim();if(!t||aiBusy)return;field.value='';say('you',t);await aiTurn(t);};field.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')submit.click();});}
 if($('ecg-paper-canvas'))drawLargeECG();
 const ecgSubmit=$('ecg-submit');
 if(ecgSubmit)ecgSubmit.onclick=()=>{const v=$('ecg-interpretation').value.trim();if(!v)return toast('Write your ECG interpretation first.');evaluateECG(v);};
}
function handleAction(a){
 if(a.startsWith('assess-')){const s=a.slice(7);if(!currentCase)return toast('Start a patient case first.');if(!actions.assess.includes(s))actions.assess.push(s);say('you',`I am assessing ${s}.`);say('nurse',currentCase.findings[s]);updateObjective();return;}
 if(a.startsWith('test-')){const t=a.slice(5);if(!currentCase)return toast('No active patient case.');if(!actions.tests.includes(t))actions.tests.push(t);say('you',`Please arrange ${t}.`);say('nurse',currentCase.tests[t]||'Result pending.');updateObjective();return;}
 if(a.startsWith('tx-')){if(!currentCase)return toast('Start a patient case first.');const tx=a.slice(3);if(!actions.tx.includes(tx))actions.tx.push(tx);if(tx==='oxygen'){patient.spo2=Math.min(98,patient.spo2+5);patient.rr=Math.max(18,patient.rr-3);say('nurse','Oxygen applied. Prescribe an appropriate target and reassess.');}if(tx==='fluids'){patient.bp=[Math.min(112,patient.bp[0]+12),Math.min(70,patient.bp[1]+8)];patient.sbp=patient.bp[0];patient.hr=Math.max(96,patient.hr-8);say('nurse','A prescribed crystalloid bolus has commenced. Reassess BP, perfusion, lungs and fluid balance.');}if(tx==='antibiotics'){patient.temp-=.3;patient.improved=true;say('nurse','Antibiotics administered after allergy check.');}if(tx==='escalate')say('nurse','Registrar and critical care outreach contacted.');updateObs();updateObjective();return;}
 if(a.startsWith('procedure-')){startProcedure(a.slice(10));return;}
 if(a==='ecg'){openPanel('ecg');return;}if(a==='nurse'||a==='nurse-demo'){openPanel('nurse');if(a==='nurse-demo')showNurseDemo();return;}
 if(a==='nurse-tray'){say('nurse','Cannulation tray ready: tourniquet, antiseptic, cannula, extension set, saline flush, dressing, gloves and sharps bin.');toast('Equipment prepared.');return;}
 if(a==='nurse-ecg'){say('nurse','ECG machine is at the bedside. I will attach the leads and print the tracing.');openPanel('ecg');return;}
 if(a==='nurse-senior'){if(!actions.tx.includes('escalate'))actions.tx.push('escalate');say('nurse','Registrar called for urgent bedside review.');return;}
 if(a.startsWith('ecg-answer-')){const n=Number(a.split('-').pop()),ok=n===0;document.querySelectorAll('#action-content [data-action^="ecg-answer"]').forEach(b=>b.classList.remove('correct','incorrect'));document.querySelectorAll('#action-content [data-action^="ecg-answer"]')[n]?.classList.add(ok?'correct':'incorrect');$('ecg-feedback').textContent=ok?'Correct. This is sinus tachycardia: a regular rhythm, P wave before each QRS and narrow QRS complexes.':'Not quite. Reassess regularity and look for a P wave before each QRS.';return;}
 if(a==='finish-case'){finishCase();return;}if(a==='skills'){openPanel('skills');return;}if(a==='procedure-next'||a==='procedure-back'){handleProcedureAction(a);return;}
 if(a==='demo-next'||a==='demo-prev'||a==='demo-restart'){handleDemo(a);return;}
 if(a==='new-case'){currentCase=null;patient={};$('obs-monitor').classList.add('hidden');closePanel();$('hud').classList.add('hidden');showCasePicker();return;}
 if(a.startsWith('case-')){startCase(a.slice(5));openPanel('actions');}
}
function startProcedure(id){const p=procedures[id];if(!p)return;activeProcedure=p;procedureStep=0;if(!actions.skills.includes(id))actions.skills.push(id);renderProcedure();}
function renderProcedure(){const s=activeProcedure.steps[procedureStep];$('action-title').textContent='SKILLS LAB · '+activeProcedure.name.toUpperCase();$('action-content').innerHTML=`<div class="clinical-note">Training simulation · ${procedureStep+1} of ${activeProcedure.steps.length} stages. Read the rationale, then confirm each stage.</div><div class="procedure-step done"><span class="num">✓</span><p><b>${s[0]}</b><small>${s[1]}</small></p></div><div class="section-label">PROCEDURE PROGRESS</div><div class="objective-progress"><i style="width:${(procedureStep+1)/activeProcedure.steps.length*100}%"></i></div><div class="step-actions"><button data-action="procedure-back" ${procedureStep===0?'disabled':''}>← Previous</button><button class="primary" data-action="procedure-next">${procedureStep===activeProcedure.steps.length-1?'Complete skill':'Confirm stage →'}</button></div><div class="clinical-note">Follow institutional policy and perform invasive procedures only with appropriate training, supervision, consent and competency sign-off.</div>`;wirePanel();}
function handleProcedureAction(a){if(a==='procedure-back'){procedureStep=Math.max(0,procedureStep-1);renderProcedure();}else if(a==='procedure-next'){if(procedureStep<activeProcedure.steps.length-1){procedureStep++;renderProcedure();}else{$('action-content').innerHTML=`<div class="result-card"><h2>Skill module complete</h2><div class="score-big">${activeProcedure.steps.length}/${activeProcedure.steps.length}</div><p>You completed all stages of ${activeProcedure.name}. Seek supervised practice before clinical performance.</p><button class="primary" data-action="skills">Back to skills academy</button></div>`;wirePanel();}}}
const demoLines=['Patient identity, explanation and consent. Sarah checks two identifiers, explains the procedure and confirms consent.','Equipment preparation. The tray is checked: cannula, tourniquet, antiseptic, extension set, flush, dressing, gloves and sharps bin.','Vein selection. Sarah inspects and palpates a suitable vein, avoiding compromised sites.','Aseptic preparation. Hand hygiene, PPE and skin antisepsis; she allows the antiseptic to dry.','Simulated insertion. Sarah demonstrates the training model sequence and identifies the flashback cue.','Aftercare. Tourniquet released, extension connected, flush assessed for pain or swelling, dressing applied and line labelled.','Safe completion. Sharps disposed of immediately, patient comfort checked and procedure documented.'];
function showNurseDemo(){demoIndex=0;$('action-title').textContent='NURSE DEMONSTRATION · CANNULATION';$('action-content').innerHTML=`<div class="nurse-demo"><div class="nurse-avatar"></div><p><b>Sarah demonstrates a simulated peripheral cannula set-up.</b><br>“Watch the sequence first. I will demonstrate each stage.”</p></div><div id="demo-stage" class="clinical-note">Stage 1 · ${demoLines[0]}</div><div class="step-actions"><button data-action="demo-prev" disabled>← Back</button><button class="primary" data-action="demo-next">Next demonstration step →</button></div>`;wirePanel();}
function handleDemo(a){if(a==='demo-restart'){demoIndex=0;}else demoIndex=clamp(demoIndex+(a==='demo-next'?1:-1),0,demoLines.length-1);if(!$('demo-stage'))return;$('demo-stage').textContent=`Stage ${demoIndex+1} · ${demoLines[demoIndex]}`;const bs=document.querySelectorAll('#action-content [data-action^="demo-"]');bs[0].disabled=demoIndex===0;bs[1].textContent=demoIndex===demoLines.length-1?'Restart demonstration':'Next demonstration step →';bs[1].dataset.action=demoIndex===demoLines.length-1?'demo-restart':'demo-next';}
function finishCase(){
 if(!currentCase)return toast('No active case to review.');
 const isSepsis=currentCase.name.toLowerCase().includes('sepsis');
 const required=isSepsis?['airway','breathing','circulation','disability','exposure']:['airway','breathing','circulation','disability'];
 const assessmentScore=required.filter(x=>actions.assess.includes(x)).length/required.length*25;
 const investigationScore=(actions.tests.includes('ecg')?5:0)+(actions.tests.includes('bloods')?7:0)+(actions.tests.includes('cxr')?5:0)+(actions.tests.includes('gas')?5:0);
 const managementScore=(actions.tx.includes('oxygen')?10:0)+(isSepsis&&actions.tx.includes('fluids')?12:0)+(isSepsis&&actions.tx.includes('antibiotics')?10:0)+(actions.tx.includes('escalate')?10:0);
 const penalty=Math.min(25,actions.decisions.length*8+actions.redFlags.length*5);
 const score=Math.max(0,Math.min(100,Math.round(assessmentScore+investigationScore+managementScore+20-penalty)));
 const grade=score>=85?'Excellent clinical reasoning':score>=70?'Good progress':score>=55?'Developing': 'Needs further practice';
 const missed=required.filter(x=>!actions.assess.includes(x)).map(x=>x.toUpperCase());
 const feedback=missed.length?'You did not document: '+missed.join(', ')+'.':'You completed the core primary survey.';
 $('action-title').textContent='CASE DEBRIEF';
 $('action-content').innerHTML=`<div class="result-card"><div class="eyebrow">SIMULATION COMPLETE</div><h2>${grade}</h2><div class="score-big">${score}<small>/100</small></div><p><b>Final working diagnosis:</b> ${currentCase.diagnosis}</p><p class="clinical-note">${feedback}</p><div class="section-label">YOUR PERFORMANCE</div><p class="clinical-note">A–E: ${actions.assess.length}/${required.length} · Investigations: ${actions.tests.length} · Management decisions: ${actions.tx.length} · Unjustified / unsafe decisions flagged: ${penalty?actions.decisions.length+actions.redFlags.length:0}</p><div class="section-label">CLINICAL REFLECTION</div><p class="clinical-note">Did you recognise instability early? Did you treat immediate threats before waiting for results? Did you ask about allergies and medication? Did you reassess after interventions? In real practice, use current local guidance and seek senior support early.</p><button class="primary" data-action="new-case">Start another case →</button></div>`;
 wirePanel();
}
function updateObjective(){const n=actions.assess.length+actions.tests.length+actions.tx.length;$('objective-bar').style.width=clamp(n/10*100,8,100)+'%';$('objective-text').textContent=n>=8?'Reassess and complete your case':n>=4?'Treat, investigate and reassess':'Continue your A–E assessment';}
function updateObs(){if(!currentCase)return;$('hr').textContent=Math.round(patient.hr);$('bp').textContent=patient.bp.map(Math.round).join('/');$('rr').textContent=Math.round(patient.rr);$('spo2').textContent=Math.round(patient.spo2);$('temp').textContent=patient.temp.toFixed(1);$('gcs').textContent=patient.gcs;let n=0;n+=patient.rr>=25?3:patient.rr>=21?2:patient.rr>=9?0:3;n+=patient.spo2<=91?3:patient.spo2<=92?2:patient.spo2<=94?1:0;n+=patient.sbp<90?3:patient.sbp<100?2:patient.sbp<110?1:0;n+=patient.hr>=131?3:patient.hr>=111?2:patient.hr>=91?1:0;n+=patient.temp<35?3:patient.temp>=39.1?2:patient.temp>=38.1?1:0;$('news').textContent=n;$('trend').textContent=patient.improved?'Responding to treatment':'Requires review';}
function say(who,text){const d=document.createElement('div');d.className='line '+who;d.textContent=(who==='nurse'?'Nurse Sarah: ':who==='patient'?'Patient: ':who==='you'?'You: ':'')+text;$('transcript').appendChild(d);$('transcript').scrollTop=$('transcript').scrollHeight;}
async function sendChat(){
 const input=$('chat-input'),t=input.value.trim();if(!t||aiBusy)return;input.value='';
 say('you',t);
 await aiTurn(t);
}


// Genuine AI encounter client. Set MEDSIM_AI_ENDPOINT in config.js.
let aiHistory=[],aiBusy=false,aiSessionId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'session-'+Date.now();
async function aiTurn(message){
 const endpoint=window.MEDSIM_AI_ENDPOINT;
 if(!endpoint){say('nurse','AI is not connected yet. Add your secure AI Worker URL in config.js.');toast('AI endpoint not configured');return;}
 aiBusy=true;const send=$('send-btn');if(send){send.disabled=true;send.textContent='Thinking…';}
 const status=document.createElement('div');status.className='line nurse ai-thinking';status.textContent='Clinical team is responding…';$('transcript').appendChild(status);
 try{
  const payload={session_id:aiSessionId,case_id:currentCase?Object.keys(cases).find(k=>cases[k]===currentCase):'sepsis',message,history:aiHistory.slice(-18),vitals:{hr:patient.hr,bp:patient.bp,rr:patient.rr,spo2:patient.spo2,temp:patient.temp,gcs:patient.gcs},actions};
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(!res.ok){const detail=await res.text();throw new Error('AI service '+res.status+': '+detail.slice(0,180));}
  const data=await res.json();
  status.remove();
  if(data.reply){const who=['patient','nurse','consultant'].includes(data.speaker)?data.speaker:'nurse';say(who,data.reply);aiHistory.push({role:'user',content:message},{role:'assistant',content:`${who}: ${data.reply}`});}
  if(data.action&&data.action.kind&&data.action.key){
   const map={assessment:'assess',investigation:'tests',treatment:'tx',procedure:'skills'};
   const target=map[data.action.kind];if(target&&!actions[target].includes(data.action.key))actions[target].push(data.action.key);
   if(data.action.finding)logClinical(data.action.kind,data.action.finding);
  }
  if(data.vitals){
   ['hr','rr','spo2','temp','gcs'].forEach(k=>{if(Number.isFinite(Number(data.vitals[k])))patient[k]=Number(data.vitals[k]);});
   if(Array.isArray(data.vitals.bp)&&data.vitals.bp.length===2){patient.bp=data.vitals.bp.map(Number);patient.sbp=patient.bp[0];}
   updateObs();
  }
  if(data.objective){$('objective-text').textContent=data.objective;}
  if(data.alert)toast(data.alert);
  if(data.clinical_note)logClinical('Clinical note',data.clinical_note);
  updateObjective();
 }catch(err){
  status.remove();console.error(err);
  say('nurse','I cannot reach the AI clinical team right now. Check the AI service configuration and connection, then try again.');
  toast(err.message||'AI connection failed');
 }finally{
  aiBusy=false;if(send){send.disabled=false;send.textContent='Send';}
 }
}

function interpretClinicalCommand(raw){
 const s=raw.toLowerCase().replace(/[’']/g,"'");
 const has=(...terms)=>terms.some(x=>s.includes(x));
 if(has('airway','assess a','check a','look at the airway'))return {type:'assess',key:'airway'};
 if(has('breathing','chest examination','auscultate','listen to the chest','respiratory examination'))return {type:'assess',key:'breathing'};
 if(has('circulation','pulse and blood pressure','check the blood pressure','capillary refill','peripheries'))return {type:'assess',key:'circulation'};
 if(has('disability','gcs','glucose','pupils','neurological assessment'))return {type:'assess',key:'disability'};
 if(has('exposure','temperature','examine the skin','examine the abdomen'))return {type:'assess',key:'exposure'};
 if(has('ecg','12 lead','electrocardiogram'))return {type:'test',key:'ecg'};
 if(has('chest x-ray','chest xray','cxr','chest radiograph'))return {type:'test',key:'cxr'};
 if(has('blood gas','vbg','abg','gas'))return {type:'test',key:'gas'};
 if(has('blood test','bloods','fbc','full blood count','urea and electrolytes','lactate','blood culture'))return {type:'test',key:'bloods'};
 if(has('oxygen','give o2','supplemental o2'))return {type:'treatment',key:'oxygen'};
 if(has('fluid','crystalloid','iv bolus','resuscitation bolus'))return {type:'treatment',key:'fluids'};
 if(has('antibiotic','antimicrobial'))return {type:'treatment',key:'antibiotics'};
 if(has('escalat','registrar','consultant','icu','critical care','senior review','call for help'))return {type:'treatment',key:'escalate'};
 if(has('cannula','iv access','venous access','insert a line'))return {type:'procedure',key:'cannula'};
 if(has('complete case','finish case','end the case','submit case'))return {type:'finish'};
 if(has('differential','diagnosis','what do you think'))return {type:'reasoning'};
 return null;
}
function executeClinicalIntent(intent,raw){
 if(!currentCase){say('nurse','There is no active patient. Start a shift and assess the new arrival.');return;}
 if(intent.type==='assess'){
  const k=intent.key;if(!actions.assess.includes(k))actions.assess.push(k);
  say('nurse',currentCase.findings[k]);logClinical('Examination',k.toUpperCase()+': '+currentCase.findings[k]);updateObjective();return;
 }
 if(intent.type==='test'){
  const k=intent.key;if(!actions.tests.includes(k))actions.tests.push(k);
  const result=currentCase.tests[k]||'The investigation has been requested. Result pending.';
  say('nurse',result);logClinical('Investigation',k.toUpperCase()+': '+result);
  if(k==='ecg'){openPanel('ecg');}updateObjective();return;
 }
 if(intent.type==='treatment'){
  const k=intent.key;if(!actions.tx.includes(k))actions.tx.push(k);
  if(k==='oxygen'){
   patient.spo2=Math.min(98,patient.spo2+4);patient.rr=Math.max(18,patient.rr-2);
   say('nurse','Oxygen commenced. Please specify and document a target saturation range and reassess the patient.');
   if(currentCase.name.toLowerCase().includes('asthma')&&patient.spo2>96)actions.redFlags.push('Oxygen target not specified in a patient at risk of hyperoxia.');
  } else if(k==='fluids'){
   if(currentCase.name.toLowerCase().includes('asthma')){say('nurse','There is no evidence of shock at present. What is your indication for an IV fluid bolus?');actions.decisions.push('Fluid bolus requested without clear indication');}
   else{patient.bp=[Math.min(112,patient.bp[0]+10),Math.min(70,patient.bp[1]+6)];patient.sbp=patient.bp[0];patient.hr=Math.max(96,patient.hr-7);say('nurse','A prescribed crystalloid bolus is running. Reassess perfusion, blood pressure, lungs and fluid balance.');}
  } else if(k==='antibiotics'){
   if(currentCase.name.toLowerCase().includes('asthma')){say('nurse','No clear indication for antibiotics has been established. Please explain your concern or review for evidence of infection.');actions.decisions.push('Antibiotics requested without established indication');}
   else{patient.temp-=.3;patient.improved=true;say('nurse','Before administration, please confirm allergies, cultures if appropriate, antimicrobial choice and local guidance. Antibiotic administration documented in this simulation.');}
  } else if(k==='escalate'){say('nurse','The registrar has been contacted for urgent review. Continue immediate assessment and treatment while help is on the way.');}
  updateObs();logClinical('Management',raw);updateObjective();return;
 }
 if(intent.type==='procedure'){startProcedure('cannula');return;}
 if(intent.type==='finish'){finishCase();return;}
 if(intent.type==='reasoning'){say('nurse','I want to hear your differential and reasoning, doctor. Use the notes to review the evidence, then tell me what you think is most likely and what dangerous alternatives you need to exclude.');return;}
}
function logClinical(label,text){
 const log=$('clinical-log');if(!log)return;
 if(log.innerHTML.includes('Actions and findings will appear here'))log.innerHTML='';
 const row=document.createElement('div');row.className='log-row';const b=document.createElement('b');b.textContent=label;const p=document.createElement('span');p.textContent=text;row.append(b,p);log.prepend(row);
}
function answerPatientQuestion(raw){
 const q=raw.toLowerCase();let r='I am not sure, doctor. I just feel really unwell.';
 if(q.match(/when|start|onset|how long/))r=currentCase.name.toLowerCase().includes('asthma')?'My breathing became much worse over the last six hours. I have had asthma since I was a child.':'I have had a cough for three days, but the breathlessness became much worse this morning.';
 else if(q.match(/pain|chest discomfort/))r=currentCase.name.toLowerCase().includes('asthma')?'My chest feels tight. It is difficult to get air out.':'No crushing chest pain. I feel sore from coughing.';
 else if(q.match(/allerg/))r=currentCase.name.toLowerCase().includes('asthma')?'I have no known drug allergies.':'I had a rash after penicillin when I was younger. I am not sure how severe it was.';
 else if(q.match(/history|medical|condition|past/))r=currentCase.name.toLowerCase().includes('asthma')?'I have had asthma since childhood and have been admitted once before.':'I have high blood pressure and type 2 diabetes.';
 else if(q.match(/medication|drug|tablet|inhaler/))r=currentCase.name.toLowerCase().includes('asthma')?'I use a blue reliever inhaler. I have needed it much more than usual today.':'I take ramipril and metformin. I have not taken anything extra today.';
 else if(q.match(/fever|sputum|cough|phlegm/))r=currentCase.name.toLowerCase().includes('asthma')?'I have had a runny nose and cough for two days, but no fever or coloured sputum.':'I have had a fever and have been coughing up thick yellow-green phlegm.';
 else if(q.match(/smok/))r='I used to smoke, about 20 pack-years, but I stopped five years ago.';
 else if(q.match(/family/))r='My father had heart disease. I do not know of any inherited lung conditions.';
 else if(q.match(/social|alcohol|home|live/))r='I live with my partner. I am normally independent. I drink occasionally and do not use recreational drugs.';
 else if(q.match(/pregnan/))r='I do not think that is relevant, but I can answer any other questions you need.';
 else if(q.match(/thank/))r='Thank you, doctor.';
 say('patient',r);logClinical('History',raw+' → '+r);
}


function evaluateECG(text){
 const s=text.toLowerCase(),has=(...a)=>a.some(x=>s.includes(x));
 const rhythm=has('sinus')&&(has('tachy','fast','rapid')||has('regular'));
 const rate=has('tachy','fast','rapid','120','122');
 const p=has('p wave','p waves');
 const regular=has('regular');
 const score=(rhythm?1:0)+(rate?1:0)+(p?1:0)+(regular?1:0);
 const feedback=score>=3?'Good interpretation. The training trace shows a regular sinus rhythm at a fast rate, with a P wave before each narrow QRS. Consider the clinical context and causes of sinus tachycardia.':'Not enough detail yet. Re-examine the rate, regularity, P waves and QRS width. State a rhythm diagnosis and explain the evidence you used.';
 $('ecg-feedback').textContent=feedback;
 if(!actions.tests.includes('ecg'))actions.tests.push('ecg');
 logClinical('ECG interpretation',text+' · '+feedback);
}

function drawMiniECG(){const c=$('mini-ecg');if(!c)return;const ctx=c.getContext('2d');let offset=0;function draw(){if(!c.isConnected)return;ctx.fillStyle='#06120f';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='#77e0bd';ctx.lineWidth=1.5;ctx.beginPath();for(let i=0;i<c.width;i++){const p=(i+offset)%90;let y=27;if(p>15&&p<22)y-=Math.sin((p-15)/7*Math.PI)*6;if(p>=34&&p<38)y+=p===36?15:0;if(p>=38&&p<43)y-=p===40?22:0;if(p>58&&p<72)y-=Math.sin((p-58)/14*Math.PI)*5;if(i===0)ctx.moveTo(i,y);else ctx.lineTo(i,y);}ctx.stroke();offset+=2;requestAnimationFrame(draw);}draw();}
function drawLargeECG(){const c=$('ecg-paper-canvas');if(!c)return;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='#efd0d0';ctx.lineWidth=1;for(let x=0;x<c.width;x+=10){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,c.height);ctx.stroke();}for(let y=0;y<c.height;y+=10){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(c.width,y);ctx.stroke();}ctx.strokeStyle='#b93e3e';ctx.lineWidth=2;const names=['I','aVR','V1','V4','II','aVL','V2','V5','III','aVF','V3','V6'];const w=c.width/4,h=c.height/3;names.forEach((name,i)=>{const col=i%4,row=Math.floor(i/4),x0=col*w,y0=row*h;ctx.fillStyle='#202020';ctx.font='14px monospace';ctx.fillText(name,x0+5,y0+17);ctx.beginPath();for(let x=0;x<w-5;x++){const p=x%92;let y=y0+h*.58;if(p>10&&p<17)y-=Math.sin((p-10)/7*Math.PI)*8;if(p>31&&p<35)y+=p===33?8:0;if(p>35&&p<40)y-=p===37?42:0;if(p>40&&p<44)y+=p===42?8:0;if(p>58&&p<74)y-=Math.sin((p-58)/16*Math.PI)*13;if(x===0)ctx.moveTo(x0+x,y);else ctx.lineTo(x0+x,y);}ctx.stroke();});}
function toast(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
function resize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function animate(){requestAnimationFrame(animate);if(!renderer)return;const dt=Math.min(clock.getDelta(),.04);if(!$('hud').classList.contains('hidden')){const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),move=new THREE.Vector3();if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq()){move.normalize().multiplyScalar((keys.ShiftLeft?5.2:2.8)*dt);player.position.add(move);player.position.x=clamp(player.position.x,-10.5,10.5);player.position.z=clamp(player.position.z,-16,16);}camera.position.set(player.position.x,player.position.y+1.65,player.position.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);const near=targets.some(o=>player.position.distanceTo(o.position)<3.8);$('interaction-prompt').classList.toggle('show',near);if(currentCase&&!patient.improved&&Date.now()-scenarioStarted>45000&&Date.now()-lastPhysiology>3000){lastPhysiology=Date.now();patient.hr+=1;patient.spo2=Math.max(82,patient.spo2-.3);patient.rr=Math.min(40,patient.rr+.2);updateObs();}gameMinutes+=dt*.35;$('clock').textContent=String(Math.floor(gameMinutes/60)%24).padStart(2,'0')+':'+String(Math.floor(gameMinutes%60)).padStart(2,'0');}renderer.render(scene,camera);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
