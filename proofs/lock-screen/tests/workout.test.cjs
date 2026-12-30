const {test}=require('node:test');const assert=require('node:assert/strict');
const {setLink,setForLink,weekDays,localDay}=require('../workoutModel.ts');
const {numberField}=require('../routineModel.ts');
test('exact-set links retain session/set identity and reject other surfaces',()=>{
 assert.deepEqual(setLink('swoldier-proof://set?session=old%3Asession&set=exact%3A2'),{sessionID:'old:session',setID:'exact:2'});
 for(const url of ['https://example.org/set?session=a&set=b','swoldier-proof://other?session=a&set=b','swoldier-proof://set?session=a','not a url'])assert.equal(setLink(url),null);
});
// Windows source-contract check for the native view. The persistence tests exercise the stored IDs.
test('saved-rest label and Undo share the confirmed row; older cards omit the ordinal', () => {
 const {readFileSync} = require('node:fs');
 const {join} = require('node:path');
 const source = file => readFileSync(join(__dirname, '../native', file), 'utf8');
 const coordinator = source('ProofCoordinator.swift');
 const state = source('ProofActivity.swift');
 const widget = source('ProofWidget.swift');
 const rest = widget.split('} else if showsRest(context) {')[1].split('} else if context.state.completed {')[0];
 assert.match(coordinator, /let savedSet = snapshot\.sets\.first\s*\{\s*\$0\.completed && snapshot\.restUndoneAt == nil && \$0\.setID == snapshot\.restSetID/);
 assert.match(coordinator, /savedRestSetID: savedSet\?\.setID,\s*savedRestSetPosition: savedSet\.map \{ set in\s*ProofActivity\.SavedSetPosition\(number: set\.ordinal,\s*count: snapshot\.sets\.filter \{ \$0\.exerciseID == set\.exerciseID \}\.count\)/);
 assert.match(state, /var savedRestSetPosition: SavedSetPosition\? = nil/);
 assert.ok(state.includes(String.raw`"Set \(number) of \(count) saved"`));
 assert.match(rest, /exerciseHeader\(context, showDraftPosition: false\)/);
 assert.match(rest, /context\.state\.restSetID == savedSetID \{\s*Label\(context\.state\.savedRestSetPosition\?\.confirmation \?\? "Set saved"/);
 assert.match(rest, /if let completedSetID = context\.state\.savedRestSetID \{\s*Button\(intent: ProofUndoSet\([^)]*setID: completedSetID,/);
});

test('calendar weeks use local dates and Monday boundary, including month/year rollover',()=>{
 assert.deepEqual(weekDays(0,new Date(2027,0,3,22)).map(localDay),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
 assert.equal(localDay(weekDays(1,new Date(2027,0,3))[0]),'2027-01-04');
});
test('exact-editor validation keeps blanks, zeros and decimals distinct and rejects invalid actuals',()=>{
 assert.equal(numberField('','Pounds',2000,true),null);assert.equal(numberField('0','Pounds',2000,true),0);assert.equal(numberField('42.5','Pounds',2000,true),42.5);
 for(const input of ['1.234','-1','Infinity','2001','abc'])assert.throws(()=>numberField(input,'Pounds',2000,true));
 assert.throws(()=>numberField('','Reps',1000,false,true));assert.equal(numberField('0','Reps',1000,false,true),0);
 assert.throws(()=>numberField('1.5','Reps',1000));assert.throws(()=>numberField('11','RIR',10));
});

const {editorHarness,descendants}=require('./editorHarness.cjs');
function editorProps(setID='a'){
 const set={setID,exerciseID:'exercise',number:1,pounds:40,reps:8,rir:null,completed:false,editRevision:0};const writes=[];
 return {set,snapshot:{sessionID:'session',actionToken:'legacy',exercises:[{exerciseID:'exercise',name:'Fictional',sourceExerciseID:'saved'}]},native:{getLockScreenRIRVisible:async()=>false,newRoutineStartRequest:async()=> '00000000-0000-4000-8000-000000000001',editWorkoutSet:async json=>{writes.push(JSON.parse(json));return{};}},saved(){},close(){},writes};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
for(const [route,initialRIR] of [['in-app Edit Set',0],['widget exact-set link',null]]){
 test(route+' opens the shared RIR visibility setting and preserves draft values',async()=>{
   const fixture=editorProps();
   const target={...fixture.set,rir:initialRIR};
   const neighbor={...target,setID:'next',number:2,rir:4};
   const snapshot={...fixture.snapshot,setID:target.setID,sets:[target,neighbor],restState:'idle'};
   let enabled=true;
   const preferenceWrites=[];
   const native={...fixture.native,read:async()=>snapshot,workoutHistory:async()=>[],
     getLockScreenRIRVisible:async()=>enabled,
     setLockScreenRIRVisible:async value=>{preferenceWrites.push(value);enabled=value;}};
   const app=editorHarness('App','default',{
     rn:{Platform:{OS:'ios'},Linking:{getInitialURL:async()=>route==='widget exact-set link'?'swoldier-proof://set?session=session&set=a':null,
       addEventListener:()=>({remove(){}})}},
     modules:{expo:{requireOptionalNativeModule:()=>native},'./SetEditor':{__esModule:true,default:'SetEditor'},
       './WeekPlanner':{__esModule:true,default:'WeekPlanner'},'./RoutineEditor':{__esModule:true,default:'RoutineEditor'}}
   });
   app.render();await flush();
   if(route==='in-app Edit Set'){
     descendants(app.render()).find(n=>n.type==='Pressable'&&n.props.accessibilityState?.expanded===false).props.onPress();
     descendants(app.render()).find(n=>n.props.title==='Edit Set').props.onPress();
   }
   const props=descendants(app.render()).find(n=>n.type==='SetEditor').props;
   assert.equal(props.native,native);assert.equal(props.set,target);
   const editor=editorHarness();
   const control=(h,label)=>descendants(h.render(props)).find(n=>n.props.accessibilityLabel===label);
   const label='Show RIR on Lock Screen';
   editor.render(props);await flush();
   for(const value of [false,true]){
     assert.equal(control(editor,label).props.disabled,false);
     await control(editor,label).props.onValueChange(value);
     assert.equal(control(editor,label).props.value,value);
     assert.equal(control(editor,'RIR (optional)').props.value,initialRIR===null?'':'0');
   }
   assert.deepEqual(preferenceWrites,[false,true]);assert.deepEqual(fixture.writes,[]);
   assert.deepEqual(snapshot.sets.map(s=>s.rir),[initialRIR,4]);
   const reopened=editorHarness();reopened.render(props);await flush();
   assert.equal(control(reopened,label).props.value,true);
 });
}
test('mounted exact editor never applies its existing buffer to a replacement target prop',async()=>{
 const harness=editorHarness(),a=editorProps('a'),b={...a,set:{...a.set,setID:'b',pounds:90}};
 let tree=harness.render(a);descendants(tree).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Pounds').props.onChangeText('77.5');
 tree=harness.render(b);descendants(tree).find(n=>n.type==='Button'&&n.props.title==='Save changes').props.onPress();await flush();
 assert.equal(a.writes.length,1);assert.equal(a.writes[0].setID,'a');assert.equal(a.writes[0].pounds,77.5);
 // A genuinely remounted editor starts from B's values, as App's unique key requests.
 const fresh=editorHarness();tree=fresh.render(b);assert.equal(descendants(tree).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Pounds').props.value,'90');
});
test('link navigation requires confirmation before discarding dirty exact edits and refuses while saving',async()=>{
 const h=editorHarness(),p=editorProps();let guard,moved=0;p.registerLeave=g=>{guard=g;};
 let tree=h.render(p);guard(()=>moved++);assert.equal(moved,1);
 descendants(tree).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Reps').props.onChangeText('12');tree=h.render(p);
 guard(()=>moved++);assert.equal(moved,1);assert.match(h.alerts.at(-1)[0],/Leave these set edits/);
 const choices=h.alerts.at(-1)[2];assert.equal(choices[0].text,'Keep editing');choices[1].onPress();assert.equal(moved,2);
 let release;p.native.editWorkoutSet=()=>new Promise(resolve=>{release=resolve;});
 descendants(tree).find(n=>n.type==='Button'&&n.props.title==='Save changes').props.onPress();await flush();guard(()=>moved++);assert.equal(moved,2);
 release({});await flush();
});
test('Cancel in Edit Set closes clean values immediately and protects unsaved changes',()=>{
 const h=editorHarness(),props=editorProps();let closed=0;
 props.close=()=>{closed++;};
 const nodes=()=>descendants(h.render(props));
 const cancel=()=>nodes().find(n=>n.type==='Button'&&n.props.title.startsWith('Cancel')).props.onPress();
 const rir=()=>nodes().find(n=>n.props.accessibilityLabel==='RIR (optional)').props;
 cancel();assert.equal(closed,1);assert.equal(h.alerts.length,0);
 rir().onChangeText('0');cancel();
 assert.equal(closed,1);assert.equal(rir().value,'0');
 const choices=h.alerts.at(-1)[2];
 assert.equal(choices[0].text,'Keep editing');assert.equal(choices[0].style,'cancel');assert.equal(choices[1].style,'destructive');
 choices[0].onPress?.();assert.equal(closed,1);assert.equal(rir().value,'0');
 rir().onChangeText('');cancel();assert.equal(closed,2);assert.equal(h.alerts.length,1);
 rir().onChangeText('0');cancel();h.alerts.at(-1)[2][1].onPress();
 assert.equal(closed,3);assert.equal(props.writes.length,0);
 const reopened=descendants(editorHarness().render(props));
 assert.equal(reopened.find(n=>n.props.accessibilityLabel==='RIR (optional)').props.value,'');
});
for(const [kind,sourceID,max,valid] of [['fixture',null,30,'0'],['routine','saved',1000,'42']]){
 test('recorded '+kind+' validates Reps before confirming one exact correction',async()=>{
  const h=editorHarness(),props=editorProps('recorded-b');
  props.set.completed=true;props.snapshot.exercises[0].sourceExerciseID=sourceID;
  const nodes=()=>descendants(h.render(props));
  const reps=()=>nodes().find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Reps').props;
  const errors=()=>nodes().filter(n=>n.props.accessibilityRole==='alert');
  const pressSave=()=>nodes().find(n=>n.props.title==='Save changes').props.onPress();
  let focuses=0,requests=0;
  reps().ref.current={focus(){focuses++;}};
  props.native.newRoutineStartRequest=async()=>{requests++;return 'correction-1';};

  for(const invalid of ['  ','-1','2.5','abc',String(max+1)]){
   reps().onChangeText(invalid);
   const previousFocuses=focuses;
   pressSave();pressSave();await flush();
   assert.equal(h.alerts.length,0);assert.equal(requests,0);assert.equal(props.writes.length,0);
   assert.ok(focuses>previousFocuses);assert.equal(reps().value,invalid);
   assert.equal(errors().length,1);
   const message=errors()[0].props.children;
   assert.match(message,new RegExp('whole number from 0 to '+max));
   assert.equal(reps().accessibilityHint,message);
   assert.equal(nodes().filter(n=>n.props.children===message).length,1);
  }
  reps().onChangeText(valid);assert.equal(errors().length,0);assert.equal(reps().accessibilityHint,undefined);
  pressSave();pressSave();assert.equal(h.alerts.length,1);
  const cancel=h.alerts[0][2].find(b=>b.style==='cancel');cancel.onPress?.();
  assert.equal(reps().value,valid);assert.equal(requests,0);assert.equal(props.writes.length,0);
  pressSave();assert.equal(h.alerts.length,2);
  const confirm=h.alerts[1][2].find(b=>b.text==='Save correction');
  confirm.onPress();await flush();confirm.onPress();await flush();
  assert.equal(requests,1);assert.equal(props.writes.length,1);
  const [write]=props.writes;
  assert.equal(write.sessionID,props.snapshot.sessionID);assert.equal(write.setID,props.set.setID);
  assert.equal(write.reps,Number(valid));assert.equal(write.pounds,40);assert.equal(write.rir,null);
 });
}
test('exact editor failure keeps values and reuses only the original action payload',async()=>{
 const h=editorHarness(),p=editorProps();let calls=[],attempt=0;p.native.editWorkoutSet=async payload=>{calls.push(payload);if(!attempt++)throw Error('injected failure');return{};};
 let tree=h.render(p);descendants(tree).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Pounds').props.onChangeText('0');tree=h.render(p);
 const press=()=>descendants(tree).find(n=>n.type==='Button'&&n.props.title==='Save changes').props.onPress();press();await flush();tree=h.render(p);
 assert.equal(descendants(tree).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Pounds').props.value,'0');press();await flush();assert.equal(calls.length,2);assert.equal(calls[0],calls[1]);
});

test('stale exact-set link never substitutes the new workout, another set or a skipped draft',()=>{
 const a={sessionID:'old',setID:'set-a'},b={sessionID:'new',sets:[{setID:'set-a',skippedAt:null},{setID:'set-b',skippedAt:null}]};
 assert.throws(()=>setForLink(b,a),/older workout/);assert.throws(()=>setForLink(null,a),/older workout/);
 assert.throws(()=>setForLink(b,{sessionID:'new',setID:'missing'}),/older workout/);
 assert.equal(setForLink(b,{sessionID:'new',setID:'set-b'}).set,b.sets[1]);
 b.sets[1].skippedAt=100;assert.throws(()=>setForLink(b,{sessionID:'new',setID:'set-b'}),/Undo this skip/);
});

test('routine leave guard protects unsaved values and refuses navigation during an in-flight save',async()=>{
 const h=editorHarness('RoutineEditor');let guard,moved=0,release;
 const p={native:{routineLibrary:async()=>JSON.stringify({routines:[],exercises:[]}),saveRoutine:json=>new Promise(resolve=>{release=()=>resolve(JSON.stringify({...JSON.parse(json),id:'routine',revision:1}));})},close(){},registerLeave:g=>{guard=g;}};
 let tree=h.render(p);await flush();tree=h.render(p);
 const create=descendants(tree).find(n=>n.type==='Pressable'&&descendants(n).some(x=>x.props?.children==='＋ New routine'));create.props.onPress();tree=h.render(p);
 descendants(tree).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Routine name').props.onChangeText('Fictional unsaved');tree=h.render(p);
 guard(()=>moved++);assert.equal(moved,0);assert.match(h.alerts.at(-1)[0],/Discard unsaved routine edits/);
 const save=descendants(tree).find(n=>n.type==='Pressable'&&descendants(n).some(x=>x.props?.children==='Save routine'));save.props.onPress();
 // Before a busy-state rerender, the synchronous lock must still block navigation.
 const alerts=h.alerts.length;guard(()=>moved++);assert.equal(moved,0);assert.equal(h.alerts.length,alerts);release();await flush();
});
test('exercise controls hide the seconds and target inputs while retaining dirty values and ownership after moving',async()=>{
 const h=editorHarness('RoutineEditor'), exercises=['First','Fictional long name for a seated exercise with a very long variation'].map((name,i)=>({id:String(i),name}));
 const plan={id:'routine',revision:1,name:'Fictional',exercises:exercises.map(e=>({exerciseID:e.id,trackRest:true,restSeconds:60,restSecondsInput:'60',sets:[{pounds:0,reps:null}]}))};
 const props={native:{routineLibrary:async()=>JSON.stringify({routines:[plan],exercises})},close(){}};
 const render=()=>descendants(h.render(props)),findLabel=(nodes,label)=>nodes.find(n=>n.props.accessibilityLabel===label);
 render();await flush();let tree=render();const library=tree.find(n=>n.type==='Groups').props.render(plan);findLabel(descendants(library),'Open Fictional').props.onPress();
 const name=exercises[1].name,rest=name+' rest seconds',toggle='Track rest for '+name;
 findLabel(render(),rest).props.onChangeText('090');findLabel(render(),toggle).props.onValueChange(false);assert.equal(findLabel(render(),rest),undefined);
 findLabel(render(),toggle).props.onValueChange(true);assert.equal(findLabel(render(),rest).props.value,'090');
 const card=()=>render().find(n=>n.type==='View'&&n.key==='1'),btn=t=>descendants(card()).find(n=>n.props.title===t);
 btn('▸ Set targets · Optional').props.onPress();findLabel(render(),name+' set 1 pounds').props.onChangeText('42.50');btn('▾ Set targets · Optional').props.onPress();assert.equal(findLabel(render(),name+' set 1 pounds'),undefined);
 btn('Move').props.onPress();btn('Move to Top').props.onPress();btn('▸ Set targets · Optional').props.onPress();
 assert.equal(findLabel(render(),name+' set 1 pounds').props.value,'42.50');assert.equal(findLabel(render(),rest).props.value,'090');assert.equal(plan.exercises[1].sets[0].pounds,0);
});


test('goal counts use half-open local periods, skip unfinished and count a session once',()=>{
 const {periodCompletions}=require('../workoutModel.ts');
 const completed=(id,date)=>({sessionID:id,workoutFinished:true,finishedAt:+new Date(date)/1000});
 const last=completed('last','2026-12-31T23:59:59');
 const workouts=[last,last,completed('first','2027-01-01T00:00:00'),completed('sunday','2027-01-03T23:59:59'),
   completed('monday','2027-01-04T00:00:00'),{...last,sessionID:'active',workoutFinished:false}];
 assert.equal(periodCompletions(workouts,'Weekly','2027-01-03'),3);
 assert.equal(periodCompletions(workouts,'Weekly','2027-01-04'),1);
 assert.equal(periodCompletions(workouts,'Monthly','2026-12-31'),1);
 assert.equal(periodCompletions(workouts,'Yearly','2027-01-01'),3);
});

function organizerFixture(value){
 let version=1;
 return {value,async organizer(){return JSON.stringify([[version,JSON.stringify(this.value)]]);},
   async saveOrganizer(key,revision,json){assert.equal(revision,version++);this.value=JSON.parse(json);}};
}
function actions(tree){return descendants(tree).filter(n=>typeof n.props.title==='string');}
test('workout target editing preserves other periods and legacy accountability entries',async()=>{
 const api=organizerFixture({goals:[],checks:[],scans:[{date:'2025-01-01'}]});
 const h=editorHarness('Organizer','Tracker'),props={api,day:'2026-11-20',workouts:[]};
 const render=()=>h.render(props),press=title=>actions(render()).find(n=>n.props.title===title).props.onPress();
 render();await flush();
 for(const [period,value] of [['Weekly','3'],['Monthly','12'],['Yearly','140']]){
   press(period);press('Set goal');
   descendants(render()).find(n=>n.props.accessibilityLabel===period+' workout target').props.onChangeText(value);
   press('Save goal');await flush();
 }
 assert.deepEqual(api.value.targets,{Weekly:3,Monthly:12,Yearly:140});
 press('Monthly');press('Edit target');press('Remove goal');await flush();
 assert.deepEqual(api.value.targets,{Weekly:3,Yearly:140});assert.deepEqual(api.value.scans,[{date:'2025-01-01'}]);
});

test('BodySpec demo preview cancels cleanly and reopens one journal entry per result ID', async t=>{
 const {DatabaseSync}=require('node:sqlite');
 const {mkdtempSync,rmSync}=require('node:fs');
 const {join}=require('node:path');
 const sql=require('../native/RoutineSQL.json');
 const dir=mkdtempSync(join(require('node:os').tmpdir(),'scan-test-'));
 const filename=join(dir,'journal.sqlite');
 let db=new DatabaseSync(filename);
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 sql.schema.forEach(statement=>db.exec(statement));
 const api={
   async organizer(key){
     const row=db.prepare('SELECT revision,document FROM organizer_sections WHERE section=?').get(key);
     return JSON.stringify(row?[[row.revision,row.document]]:[]);
   },
   async saveOrganizer(section,rev,doc){
     assert.equal(db.prepare(sql.organizerSave).run({section,rev,doc}).changes,1);
   },
 };
 const manual={date:'2026-11-18',source:'BodySpec (fictional)',fat:'23.4',lean:'120.5',rmr:'1512'};
 const original={scans:[manual],goals:[],checks:[],targets:{Weekly:3}};
 await api.saveOrganizer('accountability',0,JSON.stringify(original));
 const read=async()=>{const [[rev,doc]]=JSON.parse(await api.organizer('accountability'));return {rev,journal:JSON.parse(doc)};};
 const props={api,day:manual.date,workouts:[]};
 let harness;
 const render=()=>harness.render(props);
 const button=title=>actions(render()).find(node=>node.props.title===title).props;
 const press=async title=>{const action=button(title);assert.ok(!action.disabled,title);action.onPress();await flush();};
 async function mount(){
   harness=editorHarness('Organizer','Tracker');render();await flush();
   await press('▸ Accountability · 0 active goals');
 }
 const open='Import fictional BodySpec scan';
 await mount();await press(open);
 const preview=descendants(render()).filter(node=>node.type==='View');
 for(const [label,value] of [['Measurement date (YYYY-MM-DD)',manual.date],['Measurement source',manual.source],
   ['Body fat (%)',manual.fat],['Lean mass (lb)',manual.lean],['Estimated RMR (kcal/day)',manual.rmr]]){
   assert.ok(preview.some(row=>row.props.children?.[0]?.props?.children===label && row.props.children[1].props.children===value),label);
 }
 await press('Cancel');assert.deepEqual(await read(),{rev:1,journal:original});
 await press(open);await press('Save scan');
 db.close();db=new DatabaseSync(filename);await mount();
 const first={...manual,provider:'bodyspec-demo',resultID:'sample-a'};
 assert.deepEqual(await read(),{rev:2,journal:{...original,scans:[manual,first]}});
 await press(open);assert.equal(button('Save scan').disabled,true);
 await press('Sample 2');
 assert.ok(descendants(render()).some(row=>row.props.children?.[0]?.props?.children==='Estimated RMR (kcal/day)' && row.props.children[1].props.children===''));
 await press('Save scan');
 const second={...first,resultID:'sample-b',fat:'23.1',lean:'121',rmr:''};
 assert.deepEqual(await read(),{rev:3,journal:{...original,scans:[manual,first,second]}});
});

test('standalone routine rows survive category collapse, membership moves and removal',async()=>{
 const api=organizerFixture([{id:'group',name:'Strength',members:['a']}]);
 const h=editorHarness('Organizer','Groups'),props={api,plans:['b','a'].map(id=>({id})),render:p=>({type:'routine',props:{id:p.id}})};
 const render=()=>h.render(props),rows=()=>descendants(render()).filter(n=>n.type==='routine').map(n=>n.props.id);
 const press=match=>actions(render()).find(n=>n.props.title.includes(match)).props.onPress();
 render();await flush();assert.deepEqual(rows(),['b']);press('Strength');assert.deepEqual(rows(),['a','b']);
 press('Organize routines');press('Move routine');press('To Main list');await flush();assert.deepEqual(rows(),['b','a']);
 press('Move routine');press('To Strength');await flush();assert.deepEqual(rows(),['b','a']);
 press('Strength ·');assert.deepEqual(rows(),['a']);press('Remove group');await flush();assert.deepEqual(rows(),['b','a']);
});

test('Habit Tracker tab opens the labeled month screen and Today tasks share its selected date',async()=>{
 const day=localDay(new Date());
 let stored={items:[],goal:null},revision=0;
 const native={
   read:async()=>null,workoutHistory:async()=>[],routineLibrary:async()=>'{"routines":[],"exercises":[]}',
   scheduledWorkoutStates:async()=>({}),calendarDays:async()=>JSON.stringify(revision?[[day,revision,JSON.stringify(stored)]]:[]),
   saveCalendarDay:async(date,rev,json)=>{assert.equal(date,day);assert.equal(rev,revision);stored=JSON.parse(json);revision++;},
   newRoutineStartRequest:async()=>'fictional-task'
 };
 const app=editorHarness('App','default',{
   rn:{Platform:{OS:'ios'},Linking:{getInitialURL:async()=>null,addEventListener:()=>({remove(){}})}},
   modules:{expo:{requireOptionalNativeModule:()=>native},'./WeekPlanner':{__esModule:true,default:'WeekPlanner'},
     './RoutineEditor':{__esModule:true,default:'RoutineEditor'},'./SetEditor':{__esModule:true,default:'SetEditor'}}
 });
 app.render();await flush();
 const plannerProps=()=>descendants(app.render()).find(n=>n.type==='WeekPlanner').props;
 const today=plannerProps();assert.equal(today.today,day);
 const planner=editorHarness('WeekPlanner'),renderToday=()=>planner.render(today);
 renderToday();await flush();
 const heading=descendants(renderToday()).find(n=>n.type?.name==='AgendaHeading');
 const headingTree=descendants(heading.type(heading.props));
 assert.ok(headingTree.some(n=>n.props.accessibilityRole==='header'&&n.props.children==='Daily Goals'));
 headingTree.find(n=>n.props.accessibilityLabel==='Add Task'&&n.props.title==='+ Add Task').props.onPress();
 const formProps=descendants(renderToday()).find(n=>n.type?.name==='AddTask').props;
 const form=editorHarness('WeekPlanner','AddTask'),renderForm=()=>form.render(formProps);
 actions(renderForm()).find(n=>n.props.title==='Add water').props.onPress();
 descendants(renderForm()).find(n=>n.props.accessibilityLabel==='Portion (oz)').props.onChangeText('8');
 actions(renderForm()).find(n=>n.props.title==='Add Task').props.onPress();await flush();
 assert.equal(revision,1);assert.equal(stored.items[0].id,'fictional-task');
 const tab=descendants(app.render()).find(n=>n.props.accessibilityRole==='tab'&&n.props.accessibilityLabel==='Habit Tracker');
 assert.ok(descendants(tab).some(n=>n.props.children==='Habit Tracker'));tab.props.onPress();
 const tracker=editorHarness('WeekPlanner'),props=plannerProps(),renderTracker=()=>tracker.render(props);
 assert.equal(props.today,undefined);renderTracker();await flush();
 assert.ok(descendants(renderTracker()).some(n=>n.props.accessibilityRole==='header'&&n.props.children==='Habit Tracker'));
 const grid=descendants(renderTracker()).find(n=>n.type?.name==='MonthGrid');
 const cell=descendants(grid.type(grid.props)).find(n=>n.props.accessibilityLabel?.includes('Water · 8 oz'));
 assert.equal(cell.props.accessibilityHint,'Opens Daily Goals for this date');cell.props.onPress();
 const check=descendants(renderTracker()).find(n=>n.props.accessibilityRole==='checkbox');
 assert.equal(check.props.accessibilityState.checked,false);check.props.onPress();await flush();
 const reopened=editorHarness('WeekPlanner');reopened.render(today);await flush();
 assert.equal(descendants(reopened.render(today)).find(n=>n.props.accessibilityRole==='checkbox').props.accessibilityState.checked,true);
 assert.equal(revision,2);assert.equal(stored.items.length,1);assert.equal(stored.items[0].id,'fictional-task');
});

// Source-contract checks connect the executable SQL and JS tests to Swift on Windows.
function proofSource(file){
 return require('node:fs').readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
}
test('#26 native edit rotates within the receipt transaction, intents carry the originating token',()=>{
 const store=proofSource('native/ProofStore.swift');
 const edit=store.split('func editSet(')[1].split('\n    func ')[0];
 assert.match(edit,/try transaction [\s\S]*if let previous [\s\S]*return snapshot[\s\S]*run\(sql.editSet,[\s\S]*run\(sql.rebindEditSkip,[\s\S]*run\(sql.rotateActionToken,[\s\S]*INSERT INTO proof_edit_requests/);
 const apply=store.split('func apply(')[1].split('func editSet(')[0];
 assert.match(apply,/before\?\.actionToken == actionToken else\s*\{\s*return \(before,[\s\S]*switch action/);
 assert.match(proofSource('modules/LockScreenProofModule.swift'),/AsyncFunction\("editWorkoutSet"\)[\s\S]*?shared\.editSet\(json\)\.dictionary/);
 const coordinator=proofSource('native/ProofCoordinator.swift');
 assert.match(coordinator,/activity.update\(publication\(content\(snapshot, notice: result.notice/);
 assert.match(coordinator,/actionToken: snapshot.actionToken, undoSkipToken: snapshot.undoSkipToken/);
 assert.match(proofSource('native/ProofActivity.swift'),/var actionToken: String\? = nil/);
 const widget=proofSource('native/ProofWidget.swift');
 assert.ok(widget.includes('actionToken: failed.actionToken ?? "legacy"'));
 assert.ok(widget.includes('actionToken: context.state.actionToken ?? "legacy"'));
 const intents=proofSource('native/ProofIntents.swift').split('struct Proof').filter(body=>body.includes('shared.apply('));
 assert.ok(intents.length>0);
 for(const body of intents)assert.match(body,/default: "legacy"\) var actionToken: String[\s\S]*shared.apply\([\s\S]*actionToken: actionToken/);
});
test('#27 native Start and Resume return before publication and refresh checks the requested session',()=>{
 const swift=proofSource('native/ProofCoordinator.swift');
 const paths=swift.split('func resume(sessionID:')[1].split('func scheduledWorkoutStates')[0];
 assert.doesNotMatch(paths,/show\(|Activity\.request/);
 assert.match(paths,/snapshot.sessionID == sessionID,\s*!snapshot.workoutFinished/);
 assert.match(paths,/return try ProofStore\(\).startRoutine/);
 assert.match(paths,/ProofStore\(\).restartScheduledWorkout[\s\S]*return snapshot/);
 assert.match(swift,/func refreshEditedWorkoutCard[\s\S]*?ProofStore\(\).read\(\), snapshot.sessionID == sessionID else \{ return \}\s*try await show\(snapshot\)/);
 const bridge=proofSource('modules/LockScreenProofModule.swift');
 assert.match(bridge,/AsyncFunction\("restartScheduledWorkout"\)[\s\S]*?return active.dictionary[\s\S]*?"completed"[\s\S]*?"unfinished"/);
 assert.match(bridge,/AsyncFunction\("refreshEditedWorkoutCard"\)[\s\S]*?shared.refreshEditedWorkoutCard\(sessionID: sessionID\)/);
});

// Run the real App + planner callbacks. Simulate the bridge boundary, not ActivityKit.
async function scheduledApp(restart) {
 const day=localDay(new Date()), id='fictional-task', routineID='fictional-plan';
 const task={id,routineID,kind:'routine',slot:'Morning',name:'Fictional routine',children:[]};
 const state={active:null,available:false,error:null,starts:[],resumes:[],publications:[],historyReads:0};
 const prior={sessionID:'earlier',workoutFinished:true,sets:[]};
 async function publish(sessionID) {
  state.publications.push(sessionID);
  if(state.pending)await state.pending;
  if(!state.available)throw Error('publication unavailable');
 }
 async function commit(...args){
  state.starts.push(args);
  if(state.error)throw state.error;
  if(state.unfinished)return restart?{status:'unfinished'}:{startRejection:'workout_unfinished'};
  state.active??={sessionID:'persisted',routineID,routineName:task.name,sets:[],workoutFinished:false};
  return state.active;
 }
 const native={
  read:async()=>state.active,workoutHistory:async()=>{state.historyReads++;return [prior];},
  calendarDays:async()=>JSON.stringify([[day,1,JSON.stringify({goal:null,items:[task]})]]),
  routineLibrary:async()=>JSON.stringify({routines:[{id:routineID,revision:7}],exercises:[]}),
  scheduledWorkoutStates:async()=>state.active?{[id]:{sessionID:state.active.sessionID,status:'active'}}:
    restart?{[id]:{sessionID:'removed',status:'removed'}}:{},
  [restart?'restartScheduledWorkout':'startRoutine']:commit,
  resumeWorkout:async sessionID=>{
   state.resumes.push(sessionID);
   if(sessionID!==state.active?.sessionID)throw Error('no longer active');
   return state.active;
  },
  start:async()=>{await publish(state.active.sessionID);return state.active;},
  refreshEditedWorkoutCard:publish
 };
 let app;
 const nodes=()=>descendants(app.render());
 async function mount(){
  app=editorHarness('App','default',{
   rn:{Platform:{OS:'ios'},Linking:{getInitialURL:async()=>null,addEventListener:()=>({remove(){}})}},
   modules:{expo:{requireOptionalNativeModule:()=>native},'./WeekPlanner':{__esModule:true,default:'WeekPlanner'},
    './RoutineEditor':{__esModule:true,default:'RoutineEditor'},'./SetEditor':{__esModule:true,default:'SetEditor'}}
  });
  nodes();await flush();
 }
 const props=()=>nodes().find(n=>n.type==='WeekPlanner').props;
 async function planner(){
  const h=editorHarness('WeekPlanner'),p=props(),screen=()=>descendants(h.render(p));
  screen();await flush();
  return {tap:title=>screen().find(n=>n.props.title===title).props.onPress,
          has:text=>screen().some(n=>n.props.children===text)};
 }
 await mount();
 return {state,nodes,props,planner,mount,title:restart?'Start new workout':'Start workout',
  expected:restart?[day,id,'removed',routineID,7]:[routineID,7,id],
  ready:()=>nodes().some(n=>n.props.children==='Ready when you are'),
  warning:()=>nodes().some(n=>n.props.accessibilityRole==='alert'&&/Lock Screen/.test(n.props.children))};
}
const workoutWarning='Workout loaded. Lock Screen couldn’t update. Tap Resume workout to try again.';
async function pendingWorkout(restart){
 const app=await scheduledApp(restart);
 const {state,nodes}=app;
 const deferred=Promise.withResolvers();
 state.pending=deferred.promise;
 const start=(await app.planner()).tap(app.title);
 start();start();await flush();
 assert.deepEqual(state.starts,[app.expected]);
 assert.deepEqual(state.publications,['persisted']);
 assert.equal(app.ready(),false);
 const alerts=()=>nodes().filter(n=>n.props.accessibilityRole==='alert');
 async function tab(label){
  nodes().find(n=>n.props.accessibilityRole==='tab'&&n.props.accessibilityLabel===label).props.onPress();
  await flush();
 }
 async function fail(){
  deferred.reject(Error('card unavailable'));
  await flush();
 }
 return {...app,tab,fail,succeed:async()=>{state.available=true;deferred.resolve();await flush();},alerts,messages:()=>alerts().map(n=>n.props.children)};
}
for(const restart of [false,true]){
 const route=restart?'Start new workout':'Start workout';
 for(const tabs of [['Today'],['Habit Tracker','Today']]){
  test('#27 navigation '+route+' via '+tabs.join(' → ')+' preserves the warning',async()=>{
   const h=await pendingWorkout(restart);
   for(const tab of tabs)await h.tab(tab);
   assert.deepEqual(h.messages(),[]);
   await h.fail();
   assert.equal(h.props().workouts.at(-1).sessionID,'persisted');
   assert.deepEqual(h.state.starts,[h.expected]);
   assert.deepEqual(h.messages(),[workoutWarning]);
  });
 }
 test('#27 '+route+' and Resume show the persisted session even when the card fails',async()=>{
  const h=await scheduledApp(restart),s=h.state;
  const tap=(await h.planner()).tap(h.title);
  tap();tap();await flush();
  assert.equal(s.active.sessionID,'persisted');
  const readyAfterStart=h.ready(), warningAfterStart=h.warning();
  const resume=(await h.planner()).tap('Resume workout');
  resume();resume();await flush();
  assert.deepEqual(s.resumes,['persisted']);
  assert.deepEqual({readyAfterStart,readyAfterResume:h.ready()},{readyAfterStart:false,readyAfterResume:false});
  assert.ok(warningAfterStart&&h.warning());
  assert.deepEqual(s.starts,[h.expected]);
  assert.deepEqual(s.publications,['persisted','persisted']);
  assert.ok(s.historyReads>=2);
  assert.deepEqual(Array.from(h.props().workouts,w=>w.sessionID),['earlier','persisted']);
  await h.mount();
  assert.equal(h.ready(),false);
  s.available=true;
  (await h.planner()).tap('Resume workout')();await flush();
  assert.equal(h.warning(),false);
  assert.deepEqual(s.publications,['persisted','persisted','persisted']);
  assert.deepEqual(s.starts,[h.expected]);
 });
 test('#27 Habit Tracker '+route+' opens Today while publication is pending and can recover',async()=>{
  const h=await scheduledApp(restart),s=h.state;
  const openTracker=async()=>{
   h.nodes().find(n=>n.props.accessibilityRole==='tab'&&n.props.accessibilityLabel==='Habit Tracker').props.onPress();
   await flush();assert.equal(h.props().today,undefined);
  };
  await openTracker();
  let release;
  s.pending=new Promise(resolve=>{release=resolve;});
  (await h.planner()).tap(h.title)();await flush();
  assert.equal(h.props().today,localDay(new Date()));
  assert.equal(h.ready(),false);
  assert.ok(h.nodes().some(n=>n.props.children==='Fictional routine'));
  assert.equal(h.warning(),false);
  release();await flush();assert.ok(h.warning());
  await openTracker();
  s.available=true;
  (await h.planner()).tap('Resume workout')();await flush();
  assert.equal(h.warning(),false);
  assert.deepEqual(s.resumes,['persisted']);
  assert.deepEqual(s.starts,[h.expected]);
  assert.equal(h.props().workouts.at(-1).sessionID,'persisted');
 });
 test('#27 '+route+' distinguishes failed storage, unfinished protection and successful retry',async()=>{
  const h=await scheduledApp(restart),s=h.state,p=await h.planner();
  s.error=Error('database blocked');
  p.tap(h.title)();await flush();
  assert.ok(p.has('Error: database blocked'));
  s.error=null;s.unfinished=true;
  p.tap(h.title)();await flush();
  assert.ok(p.has('Error: Resume or finish the active workout in Today.'));
  assert.ok(h.ready());assert.equal(s.active,null);assert.deepEqual(s.publications,[]);
  s.unfinished=false;s.available=true;
  p.tap(h.title)();await flush();
  assert.deepEqual(s.starts,[h.expected,h.expected,h.expected]);
  assert.equal(h.ready(),false);assert.equal(h.warning(),false);
  assert.deepEqual(s.publications,['persisted']);
  await h.props().onResume('obsolete');
  assert.deepEqual(s.publications,['persisted']);
  assert.ok(h.nodes().some(n=>n.props.children==='Error: no longer active'));
 });
}

for(const away of ['Habit Tracker','Routines']){
 test('#27 navigation failure on '+away+' appears once on Today and stays dismissed',async()=>{
  const h=await pendingWorkout(false);
  await h.tab(away);
  await h.fail();
  assert.deepEqual(h.messages(),[]);
  await h.tab('Today');await h.tab('Today');
  assert.deepEqual(h.messages(),[workoutWarning]);
  h.alerts()[0].props.onPress();
  await h.tab(away);await h.tab('Today');
  assert.deepEqual(h.messages(),[]);
  assert.deepEqual(h.state.publications,['persisted']);
 });
}
test('#27 navigation a newer successful Resume supersedes a late failure for the same session',async()=>{
 const h=await pendingWorkout(true);
 h.state.pending=null;h.state.available=true;
 await h.props().onResume('persisted');await flush();
 await h.fail();
 assert.deepEqual(h.messages(),[]);
 assert.deepEqual(h.state.publications,['persisted','persisted']);
 assert.deepEqual(h.state.starts,[h.expected]);
});
test('#27 navigation a late success cannot clear a newer failed Resume warning',async()=>{
 const h=await pendingWorkout(false);
 h.state.pending=null;
 await h.props().onResume('persisted');await flush();
 assert.deepEqual(h.messages(),[workoutWarning]);
 await h.succeed();
 assert.deepEqual(h.messages(),[workoutWarning]);
 assert.deepEqual(h.state.starts,[h.expected]);
});
test('#27 navigation successful diagnostic publication supersedes an older pending failure',async()=>{
 const h=await pendingWorkout(false);
 h.state.pending=null;h.state.available=true;
 h.nodes().find(n=>n.props.title==='Proof diagnostics').props.onPress();
 h.nodes().find(n=>n.props.title==='Show / resume fictional fixture').props.onPress();
 await flush();await h.fail();
 assert.deepEqual(h.state.publications,['persisted','persisted']);
 assert.deepEqual(h.messages(),[]);
});
test('#27 navigation retry after warning clears it without another Start',async()=>{
 const h=await pendingWorkout(false);
 await h.tab('Routines');await h.fail();await h.tab('Today');
 assert.deepEqual(h.messages(),[workoutWarning]);
 h.state.pending=null;h.state.available=true;
 (await h.planner()).tap('Resume workout')();await flush();
 assert.deepEqual(h.messages(),[]);
 assert.deepEqual(h.state.resumes,['persisted']);
 assert.deepEqual(h.state.starts,[h.expected]);
});
for(const change of [{sessionID:'replacement'},{workoutFinished:true}]){
 test('#27 navigation no stale warning after '+(change.sessionID?'replacement':'completion'),async()=>{
  const h=await pendingWorkout(false);
  h.state.active={...h.state.active,...change};
  await h.tab('Today');
  assert.equal(h.props().workouts.at(-1),h.state.active);
  await h.fail();
  assert.deepEqual(h.messages(),[]);
 });
}
test('#27 navigation a delayed failure cannot overwrite a newer Resume error',async()=>{
 const h=await pendingWorkout(true);
 await h.props().onResume('obsolete');
 await h.fail();
 assert.deepEqual(h.messages(),['Error: no longer active']);
 assert.equal(h.props().workouts.at(-1).sessionID,'persisted');
});
test('#27 navigation a later Edit Set refresh supersedes pending Start publication',async()=>{
 const h=await pendingWorkout(false);
 const set={setID:'draft',exerciseID:'lift',number:1,pounds:40,reps:8};
 h.state.active={...h.state.active,sets:[set],exercises:[{exerciseID:'lift',name:'Fictional lift'}]};
 await h.tab('Today');
 h.nodes().find(n=>n.props.accessibilityState?.expanded===false).props.onPress();
 h.nodes().find(n=>n.props.title==='Edit Set').props.onPress();
 h.state.pending=null;h.state.available=true;
 const edited={...h.state.active,sets:[{...set,reps:9}]};
 h.state.active=edited;
 await h.nodes().find(n=>n.type==='SetEditor').props.saved(edited);
 await h.fail();
 assert.deepEqual(h.messages(),['Set updated.']);
 h.alerts()[0].props.onPress();
 assert.deepEqual(h.messages(),[]);
 assert.equal(h.props().workouts.at(-1).sets[0].reps,9);
});

test('#27 routine library Start and confirmed resolution also hand the saved session to Today',async()=>{
 const plan={id:'plan',revision:2,name:'Fictional',exercises:[
  {exerciseID:'lift',trackRest:true,restSeconds:60,sets:[{pounds:20,reps:8}]}
 ]};
 for(const resolve of [false,true]){
  const h=editorHarness('RoutineEditor'),closed=[],calls=[],saved={sessionID:'new-session'};
  const native={
   routineLibrary:async()=>JSON.stringify({routines:[plan],exercises:[{id:'lift',name:'Fictional lift'}]}),
   newRoutineStartRequest:async()=>'same-request',
   startRoutine:async(...args)=>{
    calls.push(args);
    return resolve?{startRejection:'workout_unfinished',activeSession:'old-session',resolutionToken:'guard'}:saved;
   },
   resolveAndStartRoutine:async(...args)=>{calls.push(args);return saved;}
  };
  const nodes=()=>descendants(h.render({native,close:value=>closed.push(value)}));
  nodes();await flush();
  const row=nodes().find(n=>n.type==='Groups').props.render(plan);
  descendants(row).find(n=>n.props.accessibilityLabel==='Open Fictional').props.onPress();
  const press=title=>nodes().find(n=>n.props.title===title).props.onPress();
  press('Start saved routine');await flush();
  assert.deepEqual(calls,[['plan',2,'same-request']]);
  if(resolve){
   assert.deepEqual(closed,[]);
   press('Finish and keep recorded sets');
   h.alerts.at(-1)[2][1].onPress();await flush();
   assert.deepEqual(calls[1],['plan',2,'same-request','finish','old-session','guard']);
  }
  assert.deepEqual(closed,[saved]);
 }
});

test('ordinary scheduled Start uses the original task ID and reopens as Resume in the other view',async()=>{
 const day=localDay(new Date()),id='scheduled-task',routineID='fictional-routine';
 const task={id,routineID,kind:'routine',slot:'Morning',name:'Fictional routine',children:[]};
 const agenda={goal:null,items:[task]},calls=[],resumes=[];
 let states={};
 const native={
   calendarDays:async()=>JSON.stringify([[day,1,JSON.stringify(agenda)]]),
   routineLibrary:async()=>JSON.stringify({routines:[{id:routineID,revision:7}],exercises:[]}),
   scheduledWorkoutStates:async()=>states,
   startRoutine:async(...args)=>{calls.push(args);states={[id]:{sessionID:'one',status:'active'}};return {sessionID:'one'};},
 };
 async function open(today){
   const planner=editorHarness('WeekPlanner');
   const props={today,native,workouts:[],onStart(){},onResume:id=>resumes.push(id)};
   planner.render(props);await flush();
   return descendants(planner.render(props));
 }
 const first=await open(day);
 assert.equal(calls.length,0);
 first.find(n=>n.props.title==='Start workout').props.onPress();await flush();
 assert.deepEqual(calls,[[routineID,7,id]]);
 const other=await open(undefined);
 other.find(n=>n.props.title==='Resume workout').props.onPress();
 assert.deepEqual(resumes,['one']);assert.equal(calls.length,1);
});

test('Today and Habit Tracker toggle the same date entry and preserve its ID and goal',async()=>{
 const day=localDay(new Date()),entry={id:'entry',kind:'water',name:'Cup',slot:'Morning',oz:8,children:[{id:'cup',label:'Cup',checked:false}]};
 let agenda={goal:40,items:[entry]},version=1;
 const native={scheduledWorkoutStates:async()=>({}),calendarDays:async()=>JSON.stringify([[day,version,JSON.stringify(agenda)]]),
   routineLibrary:async()=>JSON.stringify({routines:[],exercises:[]}),
   saveCalendarDay:async(d,rev,json)=>{assert.equal(d,day);assert.equal(rev,version++);agenda=JSON.parse(json);}};
 for(const today of [day,undefined]){
   const h=editorHarness('WeekPlanner'),props={today,native,workouts:[]};
   h.render(props);await flush();
   const row=descendants(h.render(props)).find(n=>n.props.accessibilityRole==='checkbox');
   assert.equal(row.props.accessibilityState.checked,today===undefined);
   row.props.onPress();await flush();
   assert.equal(agenda.items[0].id,'entry');assert.equal(agenda.goal,40);
 }
 assert.equal(agenda.items[0].children[0].checked,false);
});

test('routine Resume uses the active session for that routine without issuing Start',async()=>{
 const h=editorHarness('RoutineEditor'),plan={id:'routine',revision:2,name:'Fictional',exercises:[]};
 const resumes=[],props={native:{routineLibrary:async()=>JSON.stringify({routines:[plan],exercises:[]})},
   onResume:id=>resumes.push(id),workouts:[{sessionID:'other',routineID:'other'},{sessionID:'old',routineID:'routine',workoutFinished:true},{sessionID:'active',routineID:'routine',workoutFinished:false}]};
 h.render(props);await flush();
 const group=descendants(h.render(props)).find(n=>n.type==='Groups');
 actions(group.props.render(plan)).find(n=>n.props.title==='Resume workout').props.onPress();
 assert.deepEqual(resumes,['active']);
});

test('month cells show dated tasks, retain order within slots, announce overflow and select the right local date',()=>{
 const make=(id,name,kind,slot,checked=false)=>({id,name,kind,slot,children:[{checked}]});
 const entries=[make('w','Water · 8 oz','water','Night',true),make('r','Circuit','routine','Morning'),
   make('s','Morning stack','supplements','Morning',false),make('r2','Mobility','routine','Afternoon')];
 const selected=[], props={date:new Date(2024,1,1),days:{'2024-02-29':{agenda:{items:entries},rev:3}},
   workouts:{r:{sessionID:'done',status:'completed'}},selectDay:d=>selected.push(localDay(d)),busy:false};
 const tree=editorHarness('WeekPlanner','MonthGrid').render(props);
 const buttons=descendants(tree).filter(n=>n.type==='Pressable');
 assert.equal(buttons.length,29);
 const leap=buttons[28];assert.match(leap.props.accessibilityLabel,/Circuit, completed.*Morning stack.*Mobility.*Water · 8 oz, completed/);
 const text=descendants(leap).filter(n=>n.type==='Text').map(n=>[n.props.children].flat().join(''));
 assert.deepEqual(text,['29','✓ Circuit','Morning stack','Mobility','+1']);
 assert.equal(buttons[0].props.accessibilityState.selected,true);
 assert.equal(descendants(buttons[0]).filter(n=>n.type==='Text').length,1);
 leap.props.onPress();assert.deepEqual(selected,['2024-02-29']);
 assert.deepEqual(entries.map(i=>i.id),['w','r','s','r2']);
 const six=editorHarness('WeekPlanner','MonthGrid').render({...props,date:new Date(2026,7,31)});
 assert.equal(six.props.children[1].length,6);
 assert.equal(descendants(six).filter(n=>n.type==='Pressable').length,31);
});
